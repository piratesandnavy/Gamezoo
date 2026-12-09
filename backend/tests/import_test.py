"""Builds a synthetic Supabase dump (same JSON shapes as export_supabase.sql produces)
and checks that import_supabase.py loads it completely into a fresh PocketBase
started with GAMEZOO_IMPORT=1.
  PB_URL=... PB_SU_EMAIL=... PB_SU_PASSWORD=... python3 backend/tests/import_test.py
"""
import json, os, subprocess, sys, tempfile, urllib.request, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
u1, u2 = str(uuid.uuid4()), str(uuid.uuid4())
ts = "2026-10-06T12:34:56.789012+00:00"
cid, pid, sid, ch, res, item = (str(uuid.uuid4()) for _ in range(6))
dump = {"dump": {
    "auth_users": [{"id": u1, "email": "a@example.test", "email_confirmed_at": ts, "created_at": ts, "raw_user_meta_data": {"username": "alpha"}, "provider": "email"},
                   {"id": u2, "email": "b@example.test", "email_confirmed_at": ts, "created_at": ts, "raw_user_meta_data": {}, "provider": "google"}],
    "storage_objects": [],
    "profiles": [{"id": str(uuid.uuid4()), "user_id": u1, "username": "alpha", "avatar_url": "", "points": 1200, "streak": 3, "level": 2,
                  "is_subscribed": True, "subscription_tier": "pro", "created_at": ts, "updated_at": ts, "gems": 340, "last_played_at": "2026-12-08", "pet_strikes": 0},
                 {"id": str(uuid.uuid4()), "user_id": u2, "username": "beta", "avatar_url": None, "points": 0, "streak": 0, "level": 1,
                  "is_subscribed": False, "subscription_tier": "free", "created_at": ts, "updated_at": ts, "gems": 50, "last_played_at": None, "pet_strikes": 0}],
    "user_roles": [{"id": str(uuid.uuid4()), "user_id": u1, "role": "admin"}],
    "game_state": [{"id": 1, "rock_col": 7, "rock_row": 2, "total_pushes": 99, "last_push_time": ts, "bomb_start_time": None, "idle_limit": 3600,
                    "destroyed_cells": ["1,2", "3,4"], "polluted_cells": [], "game_over": False, "updated_at": ts}],
    "game_sessions": [{"id": sid, "user_id": u1, "game_id": "tetris", "score": 1200, "duration_seconds": 60, "metadata": {"gems_awarded": 12},
                       "played_at": ts, "device_type": None, "is_win": True}],
    "collectibles": [{"id": cid, "user_id": u1, "name": "Mochi", "icon": "🐱", "rarity": "common", "game_id": "welcome-gift-cat", "earned_at": ts}],
    "home_pets": [{"id": pid, "user_id": u1, "collectible_id": cid, "name": "Mochi", "species": "cat", "emoji": "🐱", "rarity": "common",
                   "naming_complete": True, "nourishment_value": 87.5, "room_items": ["rug"], "rare_mood_log": [], "stage": "awake",
                   "mutation_traits": {"duelWins": 2}, "games_played_count": 5, "is_active": True, "awakened_at": ts, "bond_level": 3,
                   "mood_log": [], "duel_rating": 1040, "interaction_day_reset": "2026-12-08", "seized_at": None}],
    "welcome_gift_log": [{"user_id": u1, "granted_at": ts, "collectible_id": cid}],
    "gem_store_items": [{"id": item, "name": "Hat", "description": "", "icon": "🎩", "category": "cosmetic", "sub_category": "pet_head", "game_id": None,
                         "cost": 20, "rarity": "common", "is_active": True, "is_limited": False, "available_until": None, "metadata": {"overlay": "hat"}, "created_at": ts}],
    "user_purchases": [{"id": str(uuid.uuid4()), "user_id": u1, "item_id": item, "purchased_at": ts, "gems_spent": 20, "session_id": None}],
    "challenges": [{"id": ch, "game_id": "tetris", "challenger_id": u1, "opponent_id": None, "wager_gems": 10, "challenger_score": 500,
                    "opponent_score": None, "status": "open", "winner_id": None, "expires_at": ts, "created_at": ts, "challenger_message": None,
                    "wager_label": None, "challenge_slug": "alpha-tetris-1", "difficulty": None}],
    "challenge_attempts": [{"id": str(uuid.uuid4()), "challenge_id": ch, "user_id": None, "display_name": "Guest", "score": 10, "played_at": ts}],
    "zoo_residents": [{"id": res, "original_owner_id": u1, "species": "owl", "emoji": "🦉", "name": None, "rarity": "common", "reason": "donated",
                       "arrived_at": ts, "rescued_at": None, "adopted_by": None, "adopted_at": None}],
    "zoo_postcards": [{"id": str(uuid.uuid4()), "resident_id": res, "owner_id": u1, "message": "hi", "created_at": ts, "read": False}],
    "collectible_catalog": [{"species": "cat", "name": "Cat", "emoji": "🐱", "rarity": "common", "zoo_emoji": None, "zoo_rarity": None, "zoo_tier": None}],
    "score_genre_lookup": [{"game_id": "tetris", "category": "Puzzle"}],
}}

with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
    json.dump(dump, f)
proc = subprocess.run([sys.executable, "-I", os.path.join(HERE, "..", "scripts", "import_supabase.py"), f.name], capture_output=True, text=True)
os.unlink(f.name)
print(proc.stdout[-1800:], proc.stderr[-800:])
ok = proc.returncode == 0

# spot checks through the API
PB = os.environ["PB_URL"]
def get(path, tok):
    r = urllib.request.Request(PB + path); r.add_header("Authorization", tok)
    return json.loads(urllib.request.urlopen(r).read())
tok = json.loads(urllib.request.urlopen(urllib.request.Request(PB + "/api/collections/_superusers/auth-with-password",
      data=json.dumps({"identity": os.environ["PB_SU_EMAIL"], "password": os.environ["PB_SU_PASSWORD"]}).encode(),
      headers={"Content-Type": "application/json"})).read())["token"]
prof = get(f"/api/collections/profiles/records?filter=(user_id='{u1}')", tok)["items"][0]
gs = get("/api/collections/game_state/records", tok)["items"]
chal = get(f"/api/collections/challenges/records/{ch}", tok)
usr = get(f"/api/collections/users/records/{u1}", tok)
checks = [
    ("import script exit 0", ok),
    ("profile values kept (gems/points not re-awarded)", prof["gems"] == 340 and prof["points"] == 1200 and prof["subscription_tier"] == "pro"),
    ("date-only column kept", prof["last_played_at"].startswith("2026-12-08")),
    ("game_state singleton replaced with live state", len(gs) == 1 and gs[0]["state_key"] == 1 and gs[0]["rock_col"] == 7 and gs[0]["destroyed_cells"] == ["1,2", "3,4"]),
    ("duel score flags", chal["challenger_scored"] is True and chal["opponent_scored"] is False),
    ("user id preserved, verified, admin flag", usr["id"] == u1 and usr["verified"] is True and usr["is_admin"] is True),
]
for n, p in checks:
    print(("PASS " if p else "FAIL ") + n)
good = sum(1 for _, p in checks if p)
print(f"\n{good}/{len(checks)} passed")
sys.exit(0 if good == len(checks) else 1)
