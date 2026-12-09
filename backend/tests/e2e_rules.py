"""End-to-end checks of GameZoo access rules and hooks against a running PocketBase.

ONLY run against a FRESH scratch instance (expects an empty database): it creates test users and records.
  PB_URL=http://127.0.0.1:8090 PB_SU_EMAIL=... PB_SU_PASSWORD=... python3 backend/tests/e2e_rules.py
Last run: 2026-12-09, PocketBase v0.40.6, fresh database -> 41/41 passed.
"""
import json, urllib.request, urllib.error, uuid

import os
BASE = os.environ.get("PB_URL", "http://127.0.0.1:8090") + "/api"
results = []

def req(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, method=method)
    r.add_header("Content-Type", "application/json")
    if token:
        r.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(r) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))

def login(email, pw, coll="users"):
    s, j = req("POST", f"/collections/{coll}/auth-with-password", {"identity": email, "password": pw})
    return j.get("token"), j.get("record", {}).get("id")

su, _ = login(os.environ["PB_SU_EMAIL"], os.environ["PB_SU_PASSWORD"], "_superusers")

def signup(email):
    # public sign-up, then confirm the email (as the verification link would)
    s, j = req("POST", "/collections/users/records",
               {"email": email, "password": "Player-Pass-1", "passwordConfirm": "Player-Pass-1"})
    req("PATCH", f"/collections/users/records/{j['id']}", {"verified": True}, su)
    return login(email, "Player-Pass-1")

A, aid = signup("alice@example.test")
Bt, bid = signup("bob@example.test")

def profile(uid):
    s, j = req("GET", f"/collections/profiles/records?filter=(user_id='{uid}')", token=su)
    return j["items"][0] if j.get("items") else None

pa = profile(aid)
check("signup creates profile with Supabase defaults",
      pa and pa["gems"] == 50 and pa["level"] == 1 and pa["subscription_tier"] == "free" and pa["username"] == "alice",
      json.dumps({k: pa.get(k) for k in ("gems", "level", "subscription_tier", "username")}) if pa else "none")

s, _ = req("PATCH", f"/collections/profiles/records/{pa['id']}", {"gems": 60}, A)
check("player cannot add gems to own profile", s == 400, s)
s, _ = req("PATCH", f"/collections/profiles/records/{pa['id']}", {"subscription_tier": "ultra"}, A)
check("player cannot change own plan", s == 400, s)
s, j = req("PATCH", f"/collections/profiles/records/{pa['id']}", {"gems": 45}, A)
check("player can spend gems", s == 200 and j.get("gems") == 45, s)
s, _ = req("PATCH", f"/collections/profiles/records/{pa['id']}", {"username": "hacked"}, Bt)
check("other player cannot edit my profile", s in (403, 404), s)

s, j = req("GET", "/collections/profiles/records", token=A)
check("player lists only own profile", s == 200 and j["totalItems"] == 1, j.get("totalItems"))
s, j = req("GET", "/collections/profiles/records")
check("signed-out visitor sees no profiles", s == 200 and j["totalItems"] == 0, j.get("totalItems"))

s, j = req("PATCH", f"/collections/users/records/{aid}", {"is_admin": True}, A)
check("player cannot make self admin", s in (400, 403, 404), s)

# scoring trigger
s, _ = req("POST", "/collections/game_sessions/records",
           {"user_id": aid, "game_id": "tetris", "score": 1500}, A)
pa = profile(aid)
check("session awards points/level/streak/gems",
      s == 200 and pa["points"] == 1500 and pa["level"] == 2 and pa["streak"] == 1 and pa["gems"] == 60,
      json.dumps({k: pa[k] for k in ("points", "level", "streak", "gems")}))
for _ in range(3):
    req("POST", "/collections/game_sessions/records",
        {"user_id": aid, "game_id": "snake", "score": 10, "metadata": {"gems_awarded": 50}}, A)
pa = profile(aid)
check("gem cap 100 per game per 24h", pa["gems"] == 160, pa["gems"])
s, _ = req("POST", "/collections/game_sessions/records", {"user_id": bid, "game_id": "x", "score": 5}, A)
check("cannot record a session for someone else", s in (400, 403), s)

# collectibles + pets
s, _ = req("POST", "/collections/collectibles/records",
           {"user_id": aid, "name": "x", "icon": "x", "rarity": "legendary", "game_id": "x"}, A)
check("player cannot grant self a card", s in (400, 403), s)
s, card = req("POST", "/collections/collectibles/records",
              {"user_id": aid, "name": "Fox", "icon": "🦊", "rarity": "rare", "game_id": "test"}, su)
s, j = req("PATCH", f"/collections/collectibles/records/{card['id']}", {"rarity": "legendary"}, A)
check("player cannot change card rarity", s == 400, s)
s, j = req("PATCH", f"/collections/collectibles/records/{card['id']}", {"name": "Foxy"}, A)
check("player can rename own card", s == 200 and j.get("name") == "Foxy", s)
s, pet = req("POST", "/collections/home_pets/records",
             {"user_id": aid, "collectible_id": card["id"], "species": "fox", "emoji": "🦊", "rarity": "legendary"}, A)
check("pet rarity comes from the card, not the client", s == 200 and pet.get("rarity") == "rare",
      f'{s} {pet.get("rarity")} {pet.get("message", "")}')
check("pet gets Supabase defaults", s == 200 and pet.get("duel_rating") == 1000 and pet.get("stage") == "dormant"
      and pet.get("is_active") is True, json.dumps({k: pet.get(k) for k in ("duel_rating", "stage", "is_active")}))
s, _ = req("PATCH", f"/collections/home_pets/records/{pet['id']}", {"rarity": "legendary"}, A)
check("pet rarity cannot be edited", s == 400, s)
s, _ = req("POST", "/collections/home_pets/records",
           {"user_id": bid, "collectible_id": card["id"], "species": "fox", "emoji": "🦊"}, Bt)
check("cannot hatch someone else's card", s == 400, s)
s1, _ = req("POST", "/collections/home_pets/records",
            {"user_id": bid, "species": "cat", "emoji": "🐱", "is_active": False}, Bt)
s2, _ = req("POST", "/collections/home_pets/records",
            {"user_id": bid, "species": "dog", "emoji": "🐶", "is_active": False}, Bt)
check("only one starter pet without a card", s1 == 200 and s2 == 400, f"{s1},{s2}")

# cosmetics ownership
s, item = req("POST", "/collections/gem_store_items/records",
              {"name": "Hat", "category": "cosmetic", "cost": 10}, su)
s, _ = req("POST", "/collections/user_active_cosmetics/records",
           {"user_id": aid, "slot": "hat", "item_id": item["id"]}, A)
check("cannot wear an item you don't own", s == 400, s)
req("POST", "/collections/user_purchases/records", {"user_id": aid, "item_id": item["id"], "gems_spent": 10}, su)
s, _ = req("POST", "/collections/user_active_cosmetics/records",
           {"user_id": aid, "slot": "hat", "item_id": item["id"]}, A)
check("can wear an owned item", s == 200, s)
s, j = req("GET", "/collections/gem_store_items/records")
check("store items are public when active", s == 200 and j["totalItems"] == 1, j.get("totalItems"))

# duels
s, ch = req("POST", "/collections/challenges/records",
            {"game_id": "tetris", "challenger_id": aid, "opponent_id": bid, "status": "accepted"}, su)
check("challenge defaults (wager 10, expires set)", ch.get("wager_gems") == 10 and ch.get("expires_at"),
      json.dumps({k: ch.get(k) for k in ("wager_gems", "expires_at")}))
s, _ = req("PATCH", f"/collections/challenges/records/{ch['id']}", {"wager_gems": 999}, A)
check("cannot edit duel wager", s == 400, s)
s, _ = req("PATCH", f"/collections/challenges/records/{ch['id']}", {"opponent_score": 500}, A)
check("cannot post opponent's score", s == 400, s)
s, _ = req("PATCH", f"/collections/challenges/records/{ch['id']}", {"challenger_score": 700}, A)
check("challenger can post own score", s == 200, s)
s, _ = req("PATCH", f"/collections/challenges/records/{ch['id']}", {"challenger_score": 900}, A)
check("posted score is locked", s == 400, s)
s, m = req("POST", "/collections/duel_messages/records", {"challenge_id": ch["id"], "body": "gg"}, Bt)
check("duel participant can chat (sender defaults to self)", s == 200 and m.get("sender_id") == bid, s)
C, cid = signup("carol@example.test")
s, _ = req("POST", "/collections/duel_messages/records", {"challenge_id": ch["id"], "body": "hi"}, C)
check("outsider cannot post in a duel chat", s in (400, 403), s)

# admin role
req("POST", "/collections/user_roles/records", {"user_id": bid, "role": "admin"}, su)
Bt, _ = login("bob@example.test", "Player-Pass-1")
s, j = req("GET", "/collections/profiles/records", token=Bt)
check("admin role (user_roles) grants admin rules", s == 200 and j["totalItems"] == 3, j.get("totalItems"))

# UUID preservation for import
u = str(uuid.uuid4())
s, j = req("POST", "/collections/game_ratings/records",
           {"id": u, "user_id": aid, "game_id": "tetris", "rating": 5}, su)
check("original Supabase UUIDs accepted as ids", s == 200 and j.get("id") == u, s)
uu = str(uuid.uuid4())
s, j = req("POST", "/collections/users/records",
           {"id": uu, "email": "imported@example.test", "password": "Import-Pass-1", "passwordConfirm": "Import-Pass-1", "verified": True}, su)
check("users keep their Supabase UUID", s == 200 and j.get("id") == uu, f"{s} {j.get('message','')}")
s, _ = req("POST", "/collections/game_ratings/records", {"user_id": aid, "game_id": "snake", "rating": 9}, A)
check("rating must be 1-5", s == 400, s)

# suggestions (signed-out allowed)
s, _ = req("POST", "/collections/game_suggestions/records", {"name": "Al", "email": "al@x.io", "idea": "Pong 2"})
check("signed-out visitor can suggest a game", s == 200, s)
s, _ = req("POST", "/collections/game_suggestions/records", {"name": "Al", "email": "bad", "idea": "x"})
check("suggestion email is validated", s == 400, s)

s, j = req("POST", "/collections/challenge_attempts/records", {"challenge_id": ch["id"], "score": 5}, A)
check("duel attempt defaults owner to caller", s == 200 and j.get("user_id") == aid, s)
s, _ = req("POST", "/collections/challenge_attempts/records", {"challenge_id": ch["id"], "user_id": bid, "score": 5}, A)
check("cannot record an attempt as someone else", s in (400, 403), s)
s, j = req("POST", "/collections/bug_reports/records", {"user_id": aid, "game_name": "Tetris", "description": "lag"}, A)
check("bug report gets status new", s == 200 and j.get("status") == "new", s)
s, _ = req("POST", "/collections/bug_reports/records", {"user_id": aid, "game_name": "T", "description": "d", "status": "confirmed"}, A)
check("cannot file a pre-confirmed bug report", s in (400, 403), s)
s, j = req("POST", "/collections/community_games/records", {"creator_id": aid, "title": "G", "prompt": "p", "html_code": "<p>"}, A)
check("community game starts pending", s == 200 and j.get("status") == "pending", s)
s, _ = req("POST", "/collections/community_games/records", {"creator_id": aid, "title": "G", "prompt": "p", "html_code": "<p>", "status": "approved"}, A)
check("cannot self-approve a community game", s in (400, 403), s)

# email confirmation required before password sign-in
s, j = req("POST", "/collections/users/records", {"email": "unconfirmed@example.test", "password": "Player-Pass-1", "passwordConfirm": "Player-Pass-1"})
tok, _ = login("unconfirmed@example.test", "Player-Pass-1")
check("unconfirmed email cannot sign in", tok is None, tok)

# storage: own folder only, public URL
import base64, uuid as _uuid
png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==")
def upload(token, owner, path):
    b = _uuid.uuid4().hex
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"bucket\"\r\n\r\navatars\r\n"
            f"--{b}\r\nContent-Disposition: form-data; name=\"path\"\r\n\r\n{path}\r\n"
            f"--{b}\r\nContent-Disposition: form-data; name=\"owner\"\r\n\r\n{owner}\r\n"
            f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"avatar.png\"\r\nContent-Type: image/png\r\n\r\n").encode() + png + f"\r\n--{b}--\r\n".encode()
    r = urllib.request.Request(BASE + "/collections/storage_objects/records", data=body, method="POST")
    r.add_header("Content-Type", f"multipart/form-data; boundary={b}")
    r.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(r) as resp: return resp.status
    except urllib.error.HTTPError as e: return e.code
check("upload into own folder", upload(A, aid, f"{aid}/avatar.png") == 200)
check("upload into someone else's folder refused", upload(A, aid, f"{bid}/avatar.png") in (400, 403))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None
op = urllib.request.build_opener(NoRedirect)
try:
    op.open(BASE + f"/gz/storage/avatars/{aid}/avatar.png"); st = 200; loc = ""
except urllib.error.HTTPError as e:
    st, loc = e.code, e.headers.get("Location", "")
check("public storage URL redirects to the file", st == 302 and "/api/files/" in loc, (st, loc))
with urllib.request.urlopen(BASE.replace("/api", "") + loc) as resp:
    check("file is publicly readable", resp.status == 200 and resp.read() == png)

# OAuth callback bounces code+state back to the site (allow-listed origin only)
import json as _json
def b64u(o): return base64.urlsafe_b64encode(_json.dumps(o).encode()).decode().rstrip("=")
for origin, expect in [("https://www.gamezoo.app", "https://www.gamezoo.app/vip-club?oauth_code=abc"),
                       ("https://evil.example.test", "https://www.gamezoo.app/vip-club?oauth_code=abc")]:
    stt = b64u({"n": "1", "o": origin, "p": "/vip-club"})
    try:
        op.open(BASE + f"/gz/oauth2-callback?code=abc&state={stt}"); loc = ""
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "")
    check(f"oauth callback redirect for {origin}", loc.startswith(expect), loc)

ok = sum(1 for r in results if r[1])
for n, p, d in results:
    print(("PASS " if p else "FAIL ") + n + ("" if p else f"  -> {d}"))
print(f"\n{ok}/{len(results)} passed")

import sys
sys.exit(0 if ok == len(results) else 1)
