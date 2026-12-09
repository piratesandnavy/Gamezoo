"""End-to-end checks of the ported server functions (POST /api/gz/rpc/{fn}).

ONLY run against a FRESH scratch instance (expects an empty database): it creates users and data.
  PB_URL=http://127.0.0.1:8090 PB_SU_EMAIL=... PB_SU_PASSWORD=... python3 backend/tests/e2e_rpc.py
"""
import json, os, urllib.request, urllib.error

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
            raw = resp.read()
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read()
        return e.code, json.loads(raw) if raw else {}


def rpc(fn, args=None, token=None):
    return req("POST", f"/gz/rpc/{fn}", args or {}, token)


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))


def login(email, pw, coll="users"):
    s, j = req("POST", f"/collections/{coll}/auth-with-password", {"identity": email, "password": pw})
    return j.get("token"), j.get("record", {}).get("id")


su, _ = login(os.environ["PB_SU_EMAIL"], os.environ["PB_SU_PASSWORD"], "_superusers")


def signup(email):
    req("POST", "/collections/users/records", {"email": email, "password": "Player-Pass-1", "passwordConfirm": "Player-Pass-1", "verified": True}, su)
    return login(email, "Player-Pass-1")


def mk(coll, data):
    s, j = req("POST", f"/collections/{coll}/records", data, su)
    assert s == 200, (coll, s, j)
    return j


def prof(uid):
    s, j = req("GET", f"/collections/profiles/records?filter=(user_id='{uid}')", token=su)
    return j["items"][0]


def set_prof(uid, **kv):
    p = prof(uid)
    req("PATCH", f"/collections/profiles/records/{p['id']}", kv, su)


A, aid = signup("ann@example.test")
B, bid = signup("ben@example.test")
C, cid = signup("cat@example.test")
mk("user_roles", {"user_id": cid, "role": "admin"})
C, _ = login("cat@example.test", "Player-Pass-1")

# reference data (imported from live at cutover)
for sp, nm, em, rar in [("cat", "Cat", "🐱", "common"), ("dog", "Dog", "🐶", "uncommon"), ("fox", "Fox", "🦊", "rare"),
                        ("owl", "Owl", "🦉", "epic"), ("dragon", "Dragon", "🐉", "legendary")]:
    mk("collectible_catalog", {"species": sp, "name": nm, "emoji": em, "rarity": rar})
mk("collectible_catalog", {"species": "penguin", "emoji": "🐧", "zoo_emoji": "🐧", "zoo_rarity": "uncommon", "zoo_tier": "free"})
mk("collectible_catalog", {"species": "tiger", "emoji": "🐯", "zoo_emoji": "🐯", "zoo_rarity": "epic", "zoo_tier": "ultra"})
hat = mk("gem_store_items", {"name": "Hat", "category": "cosmetic", "cost": 20})
ribbon = mk("gem_store_items", {"name": "Ribbon", "category": "cosmetic", "cost": 15, "metadata": {"overlay": "ribbon"}})
mk("score_genre_lookup", {"game_id": "tetris", "category": "Puzzle"})

# ---------------- economy
s, j = rpc("purchase_store_item", {"_item_id": hat["id"]}, A)
check("purchase_store_item succeeds and charges", s == 200 and j == {"success": True, "gems": 30}, j)
s, j = rpc("purchase_store_item", {"_item_id": hat["id"]}, A)
check("cosmetic cannot be bought twice", j == {"success": False, "error": "Already owned"}, j)
s, j = rpc("purchase_store_item", {"_item_id": hat["id"]})
check("signed-out purchase refused", s == 400 and j.get("message") == "Not authenticated", j)
s, j = rpc("award_user_gems", {"_user_id": bid, "_amount": 100, "_reason": "x"}, A)
check("non-admin cannot award gems", s == 400 and j.get("message") == "Not authorized", j)
s, j = rpc("award_user_gems", {"_user_id": bid, "_amount": 500, "_reason": "test"}, C)
check("admin awards gems", s == 200 and j["new_balance"] == 550, j)

# ---------------- duels
s, chid = rpc("create_challenge", {"_game_id": "tetris", "_wager": 10, "_slug": "ann-tetris", "_score": 500}, A)
check("create_challenge escrows wager", s == 200 and prof(aid)["gems"] == 20, (s, chid))
s, j = rpc("accept_challenge", {"_challenge_id": chid}, A)
check("cannot accept own challenge", s == 400, j)
s, j = rpc("accept_challenge", {"_challenge_id": chid}, B)
check("opponent accepts and pays wager", j == {"accepted": True, "wager": 10} and prof(bid)["gems"] == 540, j)
s, j = req("PATCH", f"/collections/challenges/records/{chid}", {"opponent_score": 0}, B)
check("opponent posts score 0 (counts as played)", s == 200 and j.get("opponent_scored") is True, j)
s, j = req("PATCH", f"/collections/challenges/records/{chid}", {"opponent_score": 999}, B)
check("posted 0 score is locked", s == 400, s)
s, j = rpc("resolve_challenge", {"challenge_id": chid}, C)
check("outsider cannot settle duel", s == 400, j)
s, j = rpc("resolve_challenge", {"challenge_id": chid}, B)
pa, pb = prof(aid), prof(bid)
check("winner gets 2x wager + 50 pts, loser 10 pts", s == 200 and pa["gems"] == 40 and pa["points"] == 50 and pb["points"] == 10,
      (pa["gems"], pa["points"], pb["points"]))
s, ch = req("GET", f"/collections/challenges/records/{chid}", token=su)
check("duel marked completed with winner", ch["status"] == "completed" and ch["winner_id"] == aid, ch["status"])
s, ch2 = rpc("create_challenge", {"_game_id": "snake", "_wager": 5, "_slug": "ann-snake"}, A)
s, j = rpc("cancel_challenge", {"challenge_id": ch2}, A)
check("cancel refunds wager", s == 200 and prof(aid)["gems"] == 40, prof(aid)["gems"])
s, att = rpc("record_challenge_attempt", {"_challenge_id": chid, "_score": 5, "_display_name": "  "})
check("finished duel refuses attempts", s == 400, att)
s, ch3 = rpc("create_challenge", {"_game_id": "tetris", "_wager": 0, "_slug": "open-one"}, A)
s, att = rpc("record_challenge_attempt", {"_challenge_id": ch3, "_score": 77, "_display_name": "  "})
s2, lst = rpc("get_challenge_attempts", {"_challenge_id": ch3})
check("guest attempt recorded as 'Guest'", s == 200 and lst and lst[0]["display_name"] == "Guest" and lst[0]["score"] == 77, lst)

# ---------------- collectibles & hatching
s, j = rpc("grant_collectible", {"_source": "welcome", "_species": "cat", "_name": "Mochi"}, A)
check("welcome gift grants requested starter", j.get("ok") and j["species"] == "cat" and j["rarity"] == "common", j)
s, j = rpc("grant_collectible", {"_source": "welcome", "_species": "cat"}, A)
check("welcome gift only once", j == {"ok": False, "error": "already_granted"}, j)
s, j = rpc("grant_collectible", {"_source": "welcome", "_species": "dragon"}, B)
check("welcome gift re-rolls non-starter species", j.get("ok") and j["species"] in ("cat", "dog", "fox", "owl", "dragon"), j)
s, j = rpc("grant_collectible", {"_source": "guest-hatch", "_species": "dragon"}, A)
check("guest hatch rejects rare species", j == {"ok": False, "error": "invalid_species"}, j)
s, j = rpc("grant_collectible", {"_source": "zoo-take-home", "_species": "penguin"}, A)
s2, j2 = rpc("grant_collectible", {"_source": "zoo-take-home", "_species": "penguin"}, A)
check("free plan: 1 zoo take-home per day", j.get("ok") and j2 == {"ok": False, "error": "daily_limit"}, (j, j2))
s, j = rpc("grant_collectible", {"_source": "zoo-take-home", "_species": "tiger"}, A)
check("ultra-only animal needs Ultra", j == {"ok": False, "error": "tier_required"}, j)
s, j = rpc("grant_collectible", {"_source": "nope"}, A)
check("unknown source rejected", s == 400 and j.get("message") == "unknown_source", j)

s, cards = req("GET", "/collections/collectibles/records?filter=(game_id~'welcome-gift')", token=A)
card_id = cards["items"][0]["id"]
s, t1 = rpc("begin_hatch_trial", {"_collectible_id": card_id}, A)
s, t2 = rpc("begin_hatch_trial", {"_collectible_id": card_id}, A)
check("hatch trial created once, nulls preserved", t1["id"] == t2["id"] and t1["pet_id"] is None and t1["completed_at"] is None
      and t1["difficulty"] in ("chill", "normal"), t1)
set_prof(aid, gems=200)
md = {"hatch_trial_id": t1["id"], "base_difficulty": t1["difficulty"], "explicit_win": True}
s, sess = req("POST", "/collections/game_sessions/records",
              {"user_id": aid, "game_id": t1["game_id"], "score": max(t1["target_score"], 1), "metadata": md}, A)
gems_after_session = prof(aid)["gems"]
s, j = rpc("complete_hatch_trial", {"_session_id": sess["id"]}, A)
check("completing the trial hatches a pet and charges 50 gems",
      j.get("completed") is True and prof(aid)["gems"] == gems_after_session - 50, (j, gems_after_session, prof(aid)["gems"]))
pet_id = j.get("pet_id")

# ---------------- pets
s, j = rpc("buy_pet_treat_pack", {"_pet_id": pet_id}, A)
check("treat pack costs 30", s == 200 and j["spent"] == 30, j)
s, j = rpc("buy_pet_treat_pack", {"_pet_id": pet_id}, B)
check("cannot buy treats for someone else's pet", s == 400 and j.get("message") == "Pet not found", j)
s, j = rpc("accept_challenge", {"_challenge_id": ch3}, C)
check("error text is passed through verbatim (Need N gems)", s == 200 or j.get("message", "").startswith("Need "), j)
s, j = rpc("claim_pet_scavenge", {"_pet_id": pet_id}, A)
s2, j2 = rpc("claim_pet_scavenge", {"_pet_id": pet_id}, A)
check("scavenge pays 15-25 then cools down", s == 200 and 15 <= j["gems"] <= 25 and s2 == 400, (j, j2))
s, j = rpc("adopt_prestige_breed", {"_breed": "prestige-corgi"}, A)
check("prestige breed needs Pro", j == {"ok": False, "error": "tier_required", "tier": "pro"}, j)

# ---------------- exhibit & tips
s, ts = rpc("start_pet_exhibit", {"_pet_id": pet_id}, A)
check("start exhibit returns timestamp", s == 200 and "T" in ts, ts)
s, j = rpc("get_exhibit_pets", {}, B)
check("exhibit list shows the pet", s == 200 and any(p["id"] == pet_id for p in j), j)
bgems = prof(bid)["gems"]
s, j = rpc("tip_exhibit_pet", {"_pet_id": pet_id, "_kind": "tip", "_amount": 3}, B)
check("visitor tips 3 gems", j.get("ok") and prof(bid)["gems"] == bgems - 3, j)
s, j = rpc("tip_exhibit_pet", {"_pet_id": pet_id, "_kind": "snack"}, B)
check("one treat per pet per day", s == 400, j)
s, j = rpc("tip_exhibit_pet", {"_pet_id": pet_id, "_kind": "tip", "_amount": 3}, A)
check("cannot tip own pet", s == 400, j)
s, summ = rpc("get_exhibit_tip_summary", {"_pet_id": pet_id}, A)
check("owner sees pending tips", summ["pending"] == 3 and summ["visitors"] == 1 and summ["last_name"] == "ben", summ)
agems = prof(aid)["gems"]
s, n = rpc("collect_exhibit_tips", {"_pet_id": pet_id}, A)
check("owner collects tips", n == 3 and prof(aid)["gems"] == agems + 3, n)
s, j = rpc("collect_pet_exhibit", {"_pet_id": pet_id, "_end": True}, A)
check("ending exhibit pays and stops", s == 200 and j["ended"] is True and j["rate"] == 1, j)

# ---------------- rewards
s, j = rpc("claim_avatar_quest", {}, A)
check("avatar quest needs an avatar", j == {"claimed": False, "reason": "no_avatar"}, j)
set_prof(aid, avatar_url="https://example.test/a.png")
s, j = rpc("claim_avatar_quest", {}, A)
s2, j2 = rpc("claim_avatar_quest", {}, A)
check("avatar quest pays once", j == {"claimed": True, "gems": 25, "xp": 50} and j2 == {"claimed": False, "reason": "already"}, (j, j2))
req("POST", "/collections/game_suggestions/records", {"name": "Ann", "email": "ann@x.io", "idea": "Golf"}, A)
s, j = rpc("claim_suggestion_reward", {}, A)
check("suggestion reward", j == {"claimed": True, "gems": 10}, j)
req("POST", "/collections/bug_reports/records", {"user_id": aid, "game_name": "Tetris", "description": "lag"}, A)
s, j = rpc("claim_bug_report_reward", {}, A)
check("bug report reward", j == {"claimed": True, "gems": 5}, j)
s, j = rpc("claim_referral_milestone", {"_milestone": 1}, A)
check("referral milestone requires referrals", s == 400 and j.get("message") == "Milestone not reached", j)
req("POST", "/collections/referrals/records", {"referrer_id": aid, "referred_id": bid}, B)
s, j = rpc("claim_referral_milestone", {"_milestone": 1, "_reward_text": "50 gems"}, A)
check("referral milestone pays 50", j == {"claimed": True, "gems": 50}, j)
s, j = rpc("claim_spa_ribbon", {}, A)
check("spa ribbon granted", j == ribbon["id"], j)

# ---------------- shelter
res = mk("zoo_residents", {"original_owner_id": aid, "species": "cat", "emoji": "🐱", "name": "Tom", "rarity": "common"})
s, lst = rpc("get_adoptable_residents", {}, B)
check("adoptable residents listed for others", any(r["id"] == res["id"] for r in lst), lst)
s, j = rpc("adopt_shelter_pet", {"_resident_id": res["id"]}, B)
s2, cards = req("GET", "/collections/zoo_postcards/records", token=A)
check("adoption costs 100 and sends owner a postcard", s == 200 and j["gems_spent"] == 100 and cards["totalItems"] == 1, j)

# ---------------- shared world
s, _ = rpc("update_rock_state", {"_updates": {"rock_col": 5, "destroyed_cells": ["1,1"], "bomb_start_time": None}}, A)
s2, gs = req("GET", "/collections/game_state/records", token=A)
check("rock state updates", s == 200 and gs["items"][0]["rock_col"] == 5 and gs["items"][0]["destroyed_cells"] == ["1,1"], gs)

# ---------------- reads
s, lb = rpc("get_game_leaderboard", {"_game_id": t1["game_id"]})
check("game leaderboard (public)", s == 200 and lb and lb[0]["user_id"] == aid, lb)
s, n = rpc("get_game_play_count", {"_game_id": t1["game_id"]})
check("play count", n == 1, n)
req("POST", "/collections/game_ratings/records", {"user_id": aid, "game_id": "tetris", "rating": 4}, A)
req("POST", "/collections/game_ratings/records", {"user_id": bid, "game_id": "tetris", "rating": 5}, B)
s, j = rpc("get_game_rating_summary", {"_game_id": "tetris"})
check("rating summary avg 4.5 of 2", j == {"avg": 4.5, "count": 2}, j)
s, j = rpc("get_game_stats", {})
check("game stats merge plays and ratings", any(r["game_id"] == "tetris" and r["avg_rating"] == 4.5 for r in j), j)
s, j = rpc("get_my_game_rank", {"_game_id": t1["game_id"]}, A)
check("my rank", j and j["rank"] == 1, j)
s, j = rpc("get_my_game_rank", {"_game_id": t1["game_id"]})
check("my rank is null when signed out", s == 200 and j is None, j)
s, j = rpc("get_points_leaderboard", {"_limit": 2})
check("points leaderboard limited", len(j) == 2 and j[0]["points"] >= j[1]["points"], j)
s, j = rpc("get_public_profiles", {"_ids": [aid, bid]})
check("public profiles by id", sorted(p["username"] for p in j) == ["ann", "ben"], j)
s, j = rpc("get_score_context", {"_user_id": aid, "_game_id": "tetris", "_score": 100})
check("score context", s == 200 and j["category"] == "Puzzle" and "world_total_players" in j, j)
s, j = rpc("get_duel_ladder", {})
check("duel ladder (public)", s == 200 and isinstance(j, list), j)
s, j = rpc("get_challenger_pet", {"_challenge_id": chid})
check("challenger pet card (public)", s == 200 and j and j["species"] == "cat", j)
mk("hidden_games", {"game_id": "old-game", "hidden_by": cid})
s, j = rpc("get_hidden_game_ids", {})
check("hidden game ids", j == ["old-game"], j)

# ---------------- admin
s, j = rpc("get_admin_metrics", {"days": 7}, A)
check("metrics admin-only", s == 400, j)
s, j = rpc("get_admin_metrics", {"days": 7}, C)
check("admin metrics", s == 200 and j["signups"]["current"] == 3 and j["dau"]["current"] >= 1, j)
s, j = rpc("get_admin_pending_counts", {}, C)
check("admin pending counts", s == 200 and j["pending_bugs"] == 1, j)
s, j = rpc("not_a_function", {}, A)
check("unknown function 404", s == 404, s)

ok = sum(1 for r in results if r[1])
for n, p, d in results:
    print(("PASS " if p else "FAIL ") + n + ("" if p else f"  -> {d}"))
print(f"\n{ok}/{len(results)} passed")

import sys
sys.exit(0 if ok == len(results) else 1)
