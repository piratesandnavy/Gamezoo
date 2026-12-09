#!/usr/bin/env python3
"""Import the Supabase JSON dump (export_supabase.sql) into PocketBase.

Standard library only. Run on the server against the NEW, EMPTY PocketBase, which
must be started with GAMEZOO_IMPORT=1 so historical rows don't re-trigger rewards.

  PB_URL=http://127.0.0.1:8090 PB_SU_EMAIL=... PB_SU_PASSWORD=... \
  OLD_STORAGE_URL=https://<project>.supabase.co/storage/v1/object/public \
  python3 backend/scripts/import_supabase.py supabase_dump.json [--dry-run]

What it does
- users: same ids and emails, verified=true, random password (email users then use
  "Forgot password"; Google/Apple users simply sign in again with the same email)
- every table: same ids, every column, in dependency order; NULL handling per schema
- game_state.id -> state_key; duel scores get challenger_scored/opponent_scored flags
- storage: downloads avatars/bug screenshots from the old public URLs and re-uploads
  them; rewrites profiles.avatar_url / bug_reports.screenshot_url to the new URLs
- rebuilds users.is_admin from user_roles
- verifies row counts against the dump and exits non-zero on any mismatch
"""
import json, os, secrets, sys, urllib.error, urllib.parse, urllib.request, uuid

PB = os.environ.get("PB_URL", "http://127.0.0.1:8090").rstrip("/")
PUBLIC_API = os.environ.get("PUBLIC_API_URL", "https://api.gamezoo.app").rstrip("/")
OLD_STORAGE = os.environ.get("OLD_STORAGE_URL", "").rstrip("/")
DRY = "--dry-run" in sys.argv

ORDER = [  # parents before children (matches the migration's dependency order)
    "collectible_catalog", "score_genre_lookup", "gem_store_items", "featured_games", "hidden_games", "nsfw_games",
    "profiles", "user_roles", "game_state", "game_sessions", "collectibles", "home_pets", "hatch_trials",
    "welcome_gift_log", "avatar_quest_claims", "bug_reports", "game_suggestions", "community_games",
    "challenges", "challenge_attempts", "duel_messages", "exhibit_tips", "game_achievements", "game_ratings",
    "daily_gift_claims", "push_subscriptions", "push_log", "referrals", "referral_milestone_claims",
    "user_purchases", "user_active_cosmetics", "zoo_residents", "zoo_postcards",
]


def call(method, path, body=None, token=None, raw=None, ctype="application/json"):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.Request(PB + path, data=data, method=method)
    if data is not None:
        r.add_header("Content-Type", ctype)
    if token:
        r.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(r, timeout=60) as resp:
            b = resp.read()
            return resp.status, json.loads(b) if b else None
    except urllib.error.HTTPError as e:
        b = e.read()
        try:
            return e.code, json.loads(b)
        except Exception:
            return e.code, {"message": b.decode(errors="replace")}


def pg_date(v):
    """Postgres JSON timestamp/date -> PocketBase date string."""
    if v is None:
        return ""
    s = str(v)
    if len(s) == 10:  # date
        return s + " 00:00:00.000Z"
    from datetime import datetime, timezone
    s2 = s.replace("Z", "+00:00")
    if len(s2) >= 3 and s2[-3] in "+-" and ":" not in s2[-3:]:
        s2 += ":00"
    try:
        dt = datetime.fromisoformat(s2).astimezone(timezone.utc)
        return dt.strftime("%Y-%m-%d %H:%M:%S.") + f"{dt.microsecond // 1000:03d}Z"
    except ValueError:
        return s


def convert(table, row, fields):
    out = {}
    if table == "game_state":
        row = dict(row)
        out["state_key"] = row.pop("id")
    if table == "challenges":
        out["challenger_scored"] = row.get("challenger_score") is not None
        out["opponent_scored"] = row.get("opponent_score") is not None
    for k, v in row.items():
        f = fields.get(k)
        if f is None:
            raise SystemExit(f"{table}.{k}: column missing in PocketBase schema")
        t = f["type"]
        if v is None:
            if t in ("number",):
                v = 0
            elif t == "bool":
                v = False
            elif t == "json":
                v = None
            else:
                v = ""
        elif t == "date":
            v = pg_date(v)
        out[k] = v
    return out


def new_storage_url(old):
    if not old or not OLD_STORAGE or not str(old).startswith(OLD_STORAGE + "/"):
        return old
    rest = str(old)[len(OLD_STORAGE) + 1:]
    path_q = rest.split("?", 1)
    bucket, _, path = path_q[0].partition("/")
    url = f"{PUBLIC_API}/api/gz/storage/{bucket}/{path}"
    return url + ("?" + path_q[1] if len(path_q) > 1 else "")


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    dump = json.load(open(sys.argv[1], encoding="utf-8"))
    if isinstance(dump, dict) and "dump" in dump:
        dump = dump["dump"]
    s, j = call("POST", "/api/collections/_superusers/auth-with-password",
                {"identity": os.environ["PB_SU_EMAIL"], "password": os.environ["PB_SU_PASSWORD"]})
    if s != 200:
        raise SystemExit(f"superuser login failed: {j}")
    tok = j["token"]

    schema = {}
    s, cols = call("GET", "/api/collections?perPage=200", token=tok)
    for c in cols["items"]:
        schema[c["name"]] = {f["name"]: f for f in c["fields"]}

    errors = 0

    # ---- users
    users = dump.get("auth_users", [])
    print(f"users: {len(users)}")
    for u in users:
        meta = u.get("raw_user_meta_data") or {}
        body = {"id": u["id"], "email": u["email"], "emailVisibility": False, "verified": True,
                "name": meta.get("username") or "", "password": (pw := secrets.token_urlsafe(24)), "passwordConfirm": pw}
        if DRY:
            continue
        s, j = call("POST", "/api/collections/users/records", body, tok)
        if s != 200:
            errors += 1
            print(f"  user {u['id']}: {j.get('message')} {j.get('data')}")

    # ---- tables
    for table in ORDER:
        rows = dump.get(table, [])
        fields = schema[table]
        if table == "profiles":
            for r in rows:
                r["avatar_url"] = new_storage_url(r.get("avatar_url"))
        if table == "bug_reports":
            for r in rows:
                r["screenshot_url"] = new_storage_url(r.get("screenshot_url"))
        print(f"{table}: {len(rows)}")
        for r in rows:
            body = convert(table, r, fields)
            if DRY:
                continue
            if table == "profiles":
                # the signup hook may have created a profile already; replace it
                q = urllib.parse.quote(f'user_id="{body["user_id"]}"')
                s, ex = call("GET", f"/api/collections/profiles/records?filter={q}", token=tok)
                for it in (ex or {}).get("items", []):
                    call("DELETE", f"/api/collections/profiles/records/{it['id']}", token=tok)
            if table == "game_state":
                q = urllib.parse.quote(f"state_key={body['state_key']}")
                s, ex = call("GET", f"/api/collections/game_state/records?filter={q}", token=tok)
                for it in (ex or {}).get("items", []):
                    call("DELETE", f"/api/collections/game_state/records/{it['id']}", token=tok)
            s, j = call("POST", f"/api/collections/{table}/records", body, tok)
            if s != 200:
                errors += 1
                print(f"  {table} {r.get('id')}: {j.get('message')} {j.get('data')}")

    # ---- storage files
    objs = dump.get("storage_objects", [])
    print(f"storage objects: {len(objs)}")
    owners = {u["id"] for u in users}
    for o in objs:
        if DRY or not OLD_STORAGE:
            continue
        url = f"{OLD_STORAGE}/{o['bucket_id']}/{urllib.parse.quote(o['name'])}"
        try:
            data = urllib.request.urlopen(url, timeout=60).read()
        except Exception as e:  # noqa: BLE001
            errors += 1
            print(f"  download failed {url}: {e}")
            continue
        owner = o["name"].split("/")[0]
        b = uuid.uuid4().hex
        parts = [("bucket", o["bucket_id"]), ("path", o["name"]), ("owner", owner if owner in owners else "")]
        body = b"".join(f"--{b}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode() for k, v in parts)
        fname = o["name"].split("/")[-1]
        body += (f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{fname}\"\r\n"
                 f"Content-Type: {o.get('mimetype') or 'application/octet-stream'}\r\n\r\n").encode() + data + f"\r\n--{b}--\r\n".encode()
        s, j = call("POST", "/api/collections/storage_objects/records", raw=body, token=tok, ctype=f"multipart/form-data; boundary={b}")
        if s != 200:
            errors += 1
            print(f"  storage {o['name']}: {j.get('message')} {j.get('data')}")

    if DRY:
        print("dry run: nothing written")
        return

    # ---- admin flags
    for r in dump.get("user_roles", []):
        if r.get("role") == "admin":
            call("PATCH", f"/api/collections/users/records/{r['user_id']}", {"is_admin": True}, tok)

    # ---- verify counts
    print("\nverification")
    checks = [("users", len(users))] + [(t, len(dump.get(t, []))) for t in ORDER]
    if OLD_STORAGE:
        checks.append(("storage_objects", len(objs)))
    for t, expected in checks:
        s, j = call("GET", f"/api/collections/{t}/records?perPage=1", token=tok)
        got = j.get("totalItems") if s == 200 else None
        flag = "OK " if got == expected else "MISMATCH"
        if got != expected:
            errors += 1
        print(f"  {flag} {t}: expected {expected}, got {got}")
    print(f"\n{'IMPORT OK' if not errors else f'{errors} PROBLEM(S) - see above'}")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
