#!/usr/bin/env python3
"""Generate the PocketBase initial-schema migration from the live Supabase catalog.

Input:  backend/schema/supabase_columns_2026-12-09.txt (read from the live DB, schema only)
Output: backend/pb_migrations/1765310000_initial_schema.js
        backend/pb_hooks/lib/defaults.js

Run:    python3 backend/schema/generate_pb_migration.py

Mapping rules (see docs/DATABASE.md for the reasoning):
- Every collection keeps a text `id` that accepts the original 36-char UUIDs
  (so relations and links survive the import) and auto-generates 15-char ids
  for new records.
- PocketBase has no column defaults: defaults are applied by pb_hooks/defaults.pb.js
  using the table generated into pb_hooks/lib/defaults.js.
- PocketBase `required` on number/bool means non-zero/true, so NOT NULL is only
  mapped to `required` for text/relation/date columns that have no default.
- Empty text/date is stored as "" (not NULL); partial indexes are rewritten to match.
"""
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, "supabase_columns_2026-12-09.txt")

# ---------- relationships (from live FOREIGN KEY constraints) ----------
# field -> (target collection, cascadeDelete)
FKS = {
    ("bug_reports", "user_id"): ("users", False),            # ON DELETE SET NULL
    ("collectibles", "user_id"): ("users", True),
    ("home_pets", "user_id"): ("users", True),
    ("profiles", "user_id"): ("users", True),
    ("user_roles", "user_id"): ("users", True),
    ("challenge_attempts", "challenge_id"): ("challenges", True),
    ("duel_messages", "challenge_id"): ("challenges", True),
    ("exhibit_tips", "pet_id"): ("home_pets", True),
    ("hatch_trials", "session_id"): ("game_sessions", False),
    ("hatch_trials", "collectible_id"): ("collectibles", False),
    ("hatch_trials", "pet_id"): ("home_pets", False),
    ("home_pets", "collectible_id"): ("collectibles", False),
    ("user_active_cosmetics", "item_id"): ("gem_store_items", True),
    ("user_purchases", "item_id"): ("gem_store_items", True),
    ("zoo_postcards", "resident_id"): ("zoo_residents", True),
}

# ---------- CHECK constraints -> select values / numeric & length bounds ----------
SELECTS = {
    ("challenges", "difficulty"): ["chill", "normal", "hard", "insane"],
    ("collectibles", "rarity"): ["common", "uncommon", "rare", "epic", "legendary"],
    ("exhibit_tips", "kind"): ["snack", "tip"],
    ("gem_store_items", "category"): ["consumable", "cosmetic", "convenience", "content_unlock"],
    ("gem_store_items", "rarity"): ["common", "rare", "epic", "legendary"],
    ("profiles", "subscription_tier"): ["free", "pro", "ultra"],
    ("user_roles", "role"): ["admin", "moderator", "user"],
}
NUM_BOUNDS = {
    ("exhibit_tips", "amount"): (1, 5),
    ("game_ratings", "rating"): (1, 5),
    ("gem_store_items", "cost"): (1, None),
}
TEXT_BOUNDS = {
    ("duel_messages", "body"): (1, 280, ""),
    ("game_suggestions", "name"): (1, 100, ""),
    ("game_suggestions", "email"): (3, 255, r"^[^\s@]+@[^\s@]+\.[^\s@]+$"),
    ("game_suggestions", "idea"): (1, 2000, ""),
    ("push_subscriptions", "endpoint"): (
        0, 2048,
        r"^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/",
    ),
}

# ---------- tables whose primary key is not `id` ----------
# The natural key is kept as a normal field with a UNIQUE index.
NATURAL_PK = {
    "avatar_quest_claims": "user_id",
    "collectible_catalog": "species",
    "score_genre_lookup": "game_id",
    "welcome_gift_log": "user_id",
}
RENAME = {("game_state", "id"): "state_key"}  # integer singleton key (always 1)

# ---------- indexes (UNIQUE constraints + secondary indexes) ----------
# NULL -> "" rewrite: PocketBase stores empty text/date as "".
INDEXES = {
    "avatar_quest_claims": ["CREATE UNIQUE INDEX idx_aqc_user ON avatar_quest_claims (user_id)"],
    "challenges": ["CREATE UNIQUE INDEX challenges_slug_unique ON challenges (challenge_slug) WHERE challenge_slug != ''"],
    "collectible_catalog": ["CREATE UNIQUE INDEX idx_catalog_species ON collectible_catalog (species)"],
    "community_games": [
        "CREATE INDEX idx_community_games_creator ON community_games (creator_id)",
        "CREATE INDEX idx_community_games_status ON community_games (status)",
    ],
    "duel_messages": ["CREATE INDEX duel_messages_challenge_idx ON duel_messages (challenge_id, created_at)"],
    "exhibit_tips": [
        "CREATE INDEX exhibit_tips_visitor_idx ON exhibit_tips (visitor_id, created_at DESC)",
        "CREATE INDEX exhibit_tips_pet_idx ON exhibit_tips (pet_id, created_at DESC)",
    ],
    "featured_games": ["CREATE UNIQUE INDEX idx_featured_game ON featured_games (game_id)"],
    "game_achievements": ["CREATE UNIQUE INDEX idx_achv_unique ON game_achievements (user_id, game_id, achievement_key)"],
    "game_ratings": ["CREATE UNIQUE INDEX idx_rating_unique ON game_ratings (user_id, game_id)"],
    "game_sessions": [
        "CREATE INDEX idx_sessions_user_played ON game_sessions (user_id, played_at)",
        "CREATE INDEX idx_sessions_game_score ON game_sessions (game_id, score)",
    ],
    "game_state": ["CREATE UNIQUE INDEX idx_game_state_key ON game_state (state_key)"],
    "game_suggestions": ["CREATE INDEX game_suggestions_user_id_idx ON game_suggestions (user_id)"],
    "hatch_trials": [
        "CREATE UNIQUE INDEX hatch_trials_one_pending ON hatch_trials (user_id) WHERE completed_at = ''",
        "CREATE UNIQUE INDEX idx_hatch_collectible ON hatch_trials (collectible_id)",
    ],
    "hidden_games": ["CREATE UNIQUE INDEX idx_hidden_game ON hidden_games (game_id)"],
    "home_pets": [
        "CREATE UNIQUE INDEX one_active_pet_per_user ON home_pets (user_id) WHERE is_active = TRUE",
        "CREATE INDEX idx_home_pets_user_id ON home_pets (user_id)",
    ],
    "nsfw_games": ["CREATE UNIQUE INDEX idx_nsfw_game ON nsfw_games (game_id)"],
    "profiles": ["CREATE UNIQUE INDEX idx_profiles_user ON profiles (user_id)"],
    "push_subscriptions": ["CREATE UNIQUE INDEX idx_push_sub_unique ON push_subscriptions (user_id, endpoint)"],
    "referral_milestone_claims": ["CREATE UNIQUE INDEX idx_ref_milestone ON referral_milestone_claims (user_id, milestone_count)"],
    "referrals": ["CREATE UNIQUE INDEX idx_referrals_referred ON referrals (referred_id)"],
    "score_genre_lookup": ["CREATE UNIQUE INDEX idx_genre_game ON score_genre_lookup (game_id)"],
    "user_active_cosmetics": ["CREATE UNIQUE INDEX idx_cosmetic_slot ON user_active_cosmetics (user_id, slot, game_id)"],
    "user_roles": ["CREATE UNIQUE INDEX idx_user_role ON user_roles (user_id, role)"],
    "welcome_gift_log": ["CREATE UNIQUE INDEX idx_welcome_user ON welcome_gift_log (user_id)"],
}

# ---------- access rules (translated from the 74 live RLS policies) ----------
AUTH = '@request.auth.id != ""'
ADMIN = "@request.auth.is_admin = true"

def own(f):
    return f'({AUTH} && {f} = @request.auth.id)'

def keep(f):  # owner field may not be reassigned on update
    return f'(@request.body.{f}:isset = false || @request.body.{f} = @request.auth.id)'

def own_or_default(f):
    """Owner column whose Supabase default is auth.uid(): the client may omit it
    (the defaults hook then fills in the caller). Create rules see only submitted data."""
    return f'({AUTH} && (@request.body.{f}:isset = false || {f} = @request.auth.id))'

def default_eq(f, v):
    """Column with a Supabase default: omitted -> hook applies the default."""
    return f'(@request.body.{f}:isset = false || {f} = "{v}")'

def either(*parts):
    return " || ".join(parts)

R = {}  # name -> dict(list, view, create, update, delete); missing = superuser only (None)
def rules(name, read=None, create=None, update=None, delete=None):
    R[name] = dict(listRule=read, viewRule=read, createRule=create, updateRule=update, deleteRule=delete)

rules("avatar_quest_claims", read=own("user_id"))
rules("bug_reports",
      read=either(own("user_id"), ADMIN),
      create=f'{own("user_id")} && {default_eq("status", "new")} && admin_notes = "" && admin_response = "" && reward_claimed_at = ""',
      update=ADMIN, delete=ADMIN)
rules("challenge_attempts", read=own("user_id"), create=own_or_default("user_id"))
rules("challenges",
      read=either('(@request.auth.id = "" && challenge_slug != "")', 'status = "open"',
                  f'({AUTH} && (challenger_id = @request.auth.id || opponent_id = @request.auth.id))'),
      update=f'{AUTH} && (challenger_id = @request.auth.id || opponent_id = @request.auth.id)',
      delete=f'{AUTH} && (challenger_id = @request.auth.id || opponent_id = @request.auth.id) && status = "completed"')
rules("collectible_catalog")
rules("collectibles", read=own("user_id"), update=f'{own("user_id")} && {keep("user_id")}')
rules("community_games",
      read=either('status = "approved"', own("creator_id"), ADMIN),
      create=f'{own("creator_id")} && {default_eq("status", "pending")} && admin_notes = "" && plays = 0',
      update=either(f'{own("creator_id")} && {keep("creator_id")}', ADMIN),
      delete=ADMIN)
rules("daily_gift_claims", read=own("user_id"), create=own("user_id"))
DUEL = f'({AUTH} && (challenge_id.challenger_id = @request.auth.id || challenge_id.opponent_id = @request.auth.id))'
rules("duel_messages", read=DUEL, create=f'{DUEL} && {own_or_default("sender_id")}')
rules("exhibit_tips", read=f'{AUTH} && (owner_id = @request.auth.id || visitor_id = @request.auth.id)')
for t in ("featured_games", "hidden_games", "nsfw_games"):
    rules(t, read=ADMIN, create=ADMIN, update=ADMIN, delete=ADMIN)
rules("game_achievements", read=own("user_id"), create=own("user_id"))
rules("game_ratings", read=own("user_id"), create=own("user_id"), update=f'{own("user_id")} && {keep("user_id")}')
rules("game_sessions", read=either(own("user_id"), ADMIN), create=own("user_id"))
rules("game_state", read=AUTH)
rules("game_suggestions", read=ADMIN, create='(@request.body.user_id:isset = false || user_id = @request.auth.id) && reward_claimed_at = ""')
rules("gem_store_items", read="is_active = true")
rules("hatch_trials", read=own("user_id"))
rules("home_pets", read=own("user_id"), create=own("user_id"), update=f'{own("user_id")} && {keep("user_id")}')
rules("profiles", read=either(own("user_id"), ADMIN), create=own("user_id"),
      update=either(own("user_id"), ADMIN))
rules("push_log", read=own("user_id"), create=own_or_default("user_id"))
rules("push_subscriptions", read=own("user_id"), create=own("user_id"), delete=own("user_id"))
rules("referral_milestone_claims", read=own("user_id"))
rules("referrals", read=own("referrer_id"),
      create=f'{own("referred_id")} && referrer_id != @request.auth.id')
rules("score_genre_lookup")
rules("user_active_cosmetics", read=own("user_id"), create=own("user_id"),
      update=f'{own("user_id")} && {keep("user_id")}', delete=own("user_id"))
rules("user_purchases", read=own("user_id"))
rules("user_roles", read=ADMIN)
rules("welcome_gift_log", read=own("user_id"))
rules("zoo_postcards", read=own("owner_id"), create=own("owner_id"), update=f'{own("owner_id")} && {keep("owner_id")}')
rules("zoo_residents", read=either(own("original_owner_id"), own("adopted_by")),
      create=own("original_owner_id"), update=f'{own("original_owner_id")} && {keep("original_owner_id")}')

# ---------- parse ----------
def parse():
    tables = {}
    for line in open(SRC, encoding="utf-8"):
        line = line.strip()
        if not line:
            continue
        name, cols = line.split("|", 1)
        out = []
        for c in cols.split(" ; "):
            m = re.match(r"([a-z_0-9]+):([a-z_0-9]+)(!?)(?:=(.*))?$", c.strip())
            col, typ, nn, dflt = m.group(1), m.group(2), m.group(3) == "!", m.group(4)
            out.append(dict(name=col, type=typ, notnull=nn, default=dflt))
        tables[name] = out
    return tables

def js_default(typ, d):
    """Translate a Postgres default to a token understood by pb_hooks/lib/defaults.js."""
    if d is None:
        return None
    if d.startswith("now()"):
        return "@now"
    if "now() + '24:00:00'" in d:
        return "@now+24h"
    if d == "CURRENT_DATE":
        return "@today"
    if d == "auth.uid()":
        return "@auth"
    if d == "gen_random_uuid()":
        return None
    m = re.match(r"'(.*)'::(text|jsonb|text\[\]|timestamp with time zone\[\])$", d)
    if m:
        v = m.group(1)
        if m.group(2) == "jsonb":
            return json.loads(v)
        if m.group(2).endswith("[]"):
            return []  # '{}' arrays
        return v
    if d in ("true", "false"):
        return d == "true"
    if re.match(r"^-?\d+(\.\d+)?$", d):
        return int(d) if "." not in d else float(d)
    raise ValueError(f"unhandled default {d!r}")

ID_FIELD = dict(name="id", type="text", system=True, primaryKey=True, required=True,
                min=15, max=36, pattern="^[a-z0-9-]+$", autogeneratePattern="[a-z0-9]{15}")

def field(table, col):
    n, typ = col["name"], col["type"]
    n = RENAME.get((table, n), n)
    has_default = col["default"] is not None
    f = dict(name=n)
    key = (table, col["name"])
    if key in FKS:
        target, cascade = FKS[key]
        f.update(type="relation", collectionId=f"@@{target}", cascadeDelete=cascade, maxSelect=1,
                 required=col["notnull"] and not has_default)
    elif key in SELECTS:
        f.update(type="select", values=SELECTS[key], maxSelect=1,
                 required=col["notnull"] and not has_default and table != "challenges")
    elif typ in ("int4", "int8", "numeric"):
        f.update(type="number", onlyInt=typ != "numeric")
        if key in NUM_BOUNDS:
            lo, hi = NUM_BOUNDS[key]
            f["min"] = lo
            if hi is not None:
                f["max"] = hi
    elif typ == "bool":
        f.update(type="bool")
    elif typ in ("timestamptz", "date"):
        f.update(type="date", required=col["notnull"] and not has_default)
    elif typ in ("jsonb", "_text", "_timestamptz"):
        f.update(type="json", maxSize=2_000_000 if n in ("html_code",) else 0)
    elif typ in ("text", "uuid", "app_role"):
        f.update(type="text", required=col["notnull"] and not has_default)
        if typ == "uuid":
            f["max"] = 36
        if key in TEXT_BOUNDS:
            lo, hi, pat = TEXT_BOUNDS[key]
            f.update(min=lo, max=hi)
            if pat:
                f["pattern"] = pat
        if n in ("html_code",):
            f["max"] = 2_000_000
        elif n in ("prompt", "description", "idea", "admin_notes", "admin_response", "message"):
            f.setdefault("max", 20000)
    else:
        raise ValueError(f"unhandled type {table}.{n}: {typ}")
    return f

def build():
    tables = parse()
    collections, defaults, nullable = [], {}, {}
    for t, cols in tables.items():
        fields = [dict(ID_FIELD)]
        dmap = {}
        for c in cols:
            if c["name"] == "id" and t != "game_state":
                continue
            fields.append(field(t, c))
            if (not c["notnull"] and c["type"] not in ("int4", "int8", "numeric", "bool")
                    and not (c["default"] or "").startswith("'")):
                nullable.setdefault(t, []).append(RENAME.get((t, c["name"]), c["name"]))
            d = js_default(c["type"], c["default"])
            if d is not None:
                dmap[RENAME.get((t, c["name"]), c["name"])] = d
        if t == "game_state":
            dmap["state_key"] = 1
        if t == "challenges":
            fields.append(dict(name="challenger_scored", type="bool"))
            fields.append(dict(name="opponent_scored", type="bool"))
        if t == "profiles":
            fields.append(dict(name="avatar_file", type="file", maxSelect=1, maxSize=2_097_152,
                               mimeTypes=["image/jpeg", "image/png", "image/webp", "image/gif"],
                               thumbs=["100x100", "256x256"]))
        if dmap:
            defaults[t] = dmap
        c = dict(type="base", name=t, fields=fields, indexes=INDEXES.get(t, []))
        c.update(R.get(t, {}))
        collections.append(c)
    # Supabase Storage buckets (avatars, bug-screenshots) -> one collection keyed by (bucket, path).
    # Files are public by exact path (served via /api/gz/storage/<bucket>/<path>); listing is owner-only.
    collections.append(dict(
        type="base", name="storage_objects",
        fields=[dict(ID_FIELD),
                dict(name="bucket", type="select", values=["avatars", "bug-screenshots"], maxSelect=1, required=True),
                dict(name="path", type="text", required=True, max=512),
                dict(name="file", type="file", maxSelect=1, maxSize=10_485_760, required=True,
                     mimeTypes=["image/jpeg", "image/png", "image/webp", "image/gif"]),
                dict(name="owner", type="relation", collectionId="@@users", cascadeDelete=True, maxSelect=1, required=True),
                dict(name="created", type="autodate", onCreate=True, onUpdate=False),
                dict(name="updated", type="autodate", onCreate=True, onUpdate=True)],
        indexes=["CREATE UNIQUE INDEX idx_storage_path ON storage_objects (bucket, path)"],
        listRule=own("owner"), viewRule=own("owner"),
        createRule=f'{own("owner")}', updateRule=f'{own("owner")} && {keep("owner")}', deleteRule=own("owner")))
    missing = set(tables) - set(R)
    assert not missing, f"no rules defined for {missing}"
    return collections, defaults, nullable

def topo(collections):
    """Order so that relation targets are created first."""
    names = {c["name"] for c in collections}
    deps = {c["name"]: {f["collectionId"][2:] for f in c["fields"]
                        if f.get("type") == "relation" and f["collectionId"][2:] in names
                        and f["collectionId"][2:] != c["name"]} for c in collections}
    out, seen = [], set()
    def visit(n):
        if n in seen:
            return
        seen.add(n)
        for d in sorted(deps[n]):
            visit(d)
        out.append(n)
    for n in sorted(deps):
        visit(n)
    by = {c["name"]: c for c in collections}
    return [by[n] for n in out]

HEADER = """/// <reference path="../pb_data/types.d.ts" />
// GENERATED by backend/schema/generate_pb_migration.py from the live Supabase
// catalog (2026-12-09). Edit the generator, not this file.
// Target: PocketBase v0.40.x
"""

def write():
    collections, defaults, nullable = build()
    ordered = topo(collections)
    body = "[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in ordered) + "\n]"
    js = HEADER + f"""
const COLLECTIONS = {body};

migrate((app) => {{
  // Allow the original Supabase UUIDs as record ids on the users collection,
  // and add the admin flag used by access rules (kept in sync from user_roles).
  const users = app.findCollectionByNameOrId("users");
  const uid = users.fields.getByName("id");
  uid.max = 36;
  uid.pattern = "^[a-z0-9-]+$";
  if (!users.fields.getByName("is_admin")) {{
    users.fields.add(new BoolField({{ name: "is_admin" }}));
  }}
  // Users may edit their own record but never their admin flag.
  users.updateRule = "id = @request.auth.id && @request.body.is_admin:isset = false";
  app.save(users);

  const ids = {{ users: users.id }};
  // Pass 1: create every collection without relation fields.
  for (const def of COLLECTIONS) {{
    const plain = Object.assign({{}}, def, {{
      fields: def.fields.filter((f) => f.type !== "relation"),
      indexes: [],
      listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    }});
    const col = new Collection(plain);
    app.save(col);
    ids[def.name] = col.id;
  }}
  // Pass 2: add relation fields (now that every target exists) and indexes.
  for (const def of COLLECTIONS) {{
    const col = app.findCollectionByNameOrId(def.name);
    for (const f of def.fields.filter((x) => x.type === "relation")) {{
      const target = f.collectionId.slice(2);
      col.fields.add(new RelationField(Object.assign({{}}, f, {{ collectionId: ids[target] }})));
    }}
    // Keep the original column order.
    const order = def.fields.map((f) => f.name);
    const sorted = order.map((n) => col.fields.getByName(n)).filter(Boolean);
    for (const f of col.fields) {{ if (order.indexOf(f.name) < 0) sorted.push(f); }}
    col.fields = sorted;
    col.indexes = def.indexes;
    for (const k of ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"]) {{
      col[k] = def[k] === undefined ? null : def[k];
    }}
    app.save(col);
  }}
}}, (app) => {{
  for (const def of COLLECTIONS.slice().reverse()) {{
    try {{ app.delete(app.findCollectionByNameOrId(def.name)); }} catch (_) {{}}
  }}
  const users = app.findCollectionByNameOrId("users");
  const flag = users.fields.getByName("is_admin");
  if (flag) {{ users.fields.removeById(flag.id); }}
  app.save(users);
}});
"""
    mig = os.path.join(ROOT, "pb_migrations", "1765310000_initial_schema.js")
    os.makedirs(os.path.dirname(mig), exist_ok=True)
    open(mig, "w", encoding="utf-8").write(js)

    lib = os.path.join(ROOT, "pb_hooks", "lib", "defaults.js")
    os.makedirs(os.path.dirname(lib), exist_ok=True)
    open(lib, "w", encoding="utf-8").write(
        "// GENERATED by backend/schema/generate_pb_migration.py - column defaults from Supabase.\n"
        "// Tokens: @now, @now+24h, @today, @auth (requesting user id).\n"
        f"module.exports = {json.dumps(defaults, indent=2, ensure_ascii=False)};\n")
    nl = os.path.join(ROOT, "pb_hooks", "lib", "nullable.js")
    open(nl, "w", encoding="utf-8").write(
        "// GENERATED by backend/schema/generate_pb_migration.py - columns that were NULLable in Postgres.\n"
        "// PocketBase stores them as \"\"; API helpers turn \"\" back into null for these columns.\n"
        f"module.exports = {json.dumps(nullable, indent=1)};\n")
    rel = {}
    for (t, f), (target, _) in FKS.items():
        rel.setdefault(t, {})[f] = target
    fe = os.path.join(os.path.dirname(ROOT), "src", "integrations", "pocketbase", "schema.ts")
    open(fe, "w", encoding="utf-8").write(
        "// GENERATED by backend/schema/generate_pb_migration.py - do not edit.\n"
        "// Columns that were NULLable in Postgres (PocketBase returns \"\" for them).\n"
        f"export const NULLABLE: Record<string, string[]> = {json.dumps(nullable, indent=2)};\n\n"
        "// Foreign keys: table -> { column -> referenced table } (used for embedded selects).\n"
        f"export const RELATIONS: Record<string, Record<string, string>> = {json.dumps(rel, indent=2, sort_keys=True)};\n")
    print(f"{len(ordered)} collections -> {mig}")
    print(f"defaults for {len(defaults)} collections -> {lib}")

if __name__ == "__main__":
    write()
