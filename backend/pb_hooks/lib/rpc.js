// GameZoo server functions: 1:1 port of the Supabase/Postgres RPC functions
// (live definitions verified by md5 on 2026-12-09). Each function receives
// (ctx, args) where ctx = { app, uid, admin } and args are the same named
// parameters the frontend passed to supabase.rpc(). Return values keep the
// Postgres shapes: jsonb -> object, TABLE/SETOF -> array, scalar -> value.
// Note: DynamicModel infers column types from the placeholder (0 = integer, 0.1 = decimal).
// Every call runs inside one database transaction (see rpc.pb.js), which gives
// the same isolation as the original SELECT ... FOR UPDATE locks.

const U = require(`${__hooks}/lib/util.js`);
const NULLABLE = require(`${__hooks}/lib/nullable.js`);

// ---------------------------------------------------------------- helpers
// Marker lets rpc.pb.js return the original Postgres error text verbatim
// (PocketBase would otherwise capitalise it and add a full stop).
function fail(msg) { throw new Error("__gz__" + msg); }
function needAuth(c, msg) { if (!c.uid) fail(msg || "Not authenticated"); }
function find(app, coll, filter, params) {
  try { return app.findFirstRecordByFilter(coll, filter, params || {}); } catch (_) { return null; }
}
function byId(app, coll, id) {
  if (!id) return null;
  try { return app.findRecordById(coll, String(id)); } catch (_) { return null; }
}
function count(app, coll, sqlWhere, params) {
  return app.countRecords(coll, $dbx.exp(sqlWhere, params || {}));
}
function rows(app, sql, params, shape) {
  const res = arrayOf(new DynamicModel(shape));
  app.db().newQuery(sql).bind(params || {}).all(res);
  return JSON.parse(JSON.stringify(res));
}
function row(app, sql, params, shape) {
  const all = rows(app, sql, params, shape);
  return all.length ? all[0] : null;
}
function create(app, coll, data) {
  const r = new Record(app.findCollectionByNameOrId(coll));
  U.applyDefaults(r, [], "");
  for (const k in data) r.set(k, data[k]);
  app.save(r);
  return r;
}
function profile(app, uid) { return uid ? find(app, "profiles", "user_id = {:u}", { u: uid }) : null; }
function addTo(rec, field, delta) { rec.set(field, rec.getInt(field) + delta); }
function now() { return U.nowIso(); }
function ago(ms) { return U.nowIso(-ms); }
function isoT(pbDate) { return pbDate ? new Date(pbDate.replace(" ", "T")).toISOString() : null; }
function ms(pbDate) { return pbDate ? new Date(pbDate.replace(" ", "T")).getTime() : 0; }
function traits(rec) { return U.jsonOf(rec, "mutation_traits") || {}; }
function int(v) { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(n, lo, hi) { return Math.min(Math.max(n, lo), hi); }
function trim(s) { return (s === null || s === undefined) ? "" : String(s).trim(); }

// Record -> plain object shaped like the Postgres row (nullable "" -> null).
function out(rec) {
  if (!rec) return null;
  const o = JSON.parse(JSON.stringify(rec));
  const coll = rec.collection().name;
  delete o.collectionId; delete o.collectionName;
  for (const k of (NULLABLE[coll] || [])) if (o[k] === "") o[k] = null;
  for (const k in o) if (typeof o[k] === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(o[k])) o[k] = isoT(o[k]);
  if (coll === "challenges") {
    if (!o.challenger_scored) o.challenger_score = null;
    if (!o.opponent_scored) o.opponent_score = null;
  }
  return o;
}

function activePet(app, uid, extra) {
  const all = app.findRecordsByFilter("home_pets",
    "user_id = {:u} && is_active = true" + (extra || ""), "-awakened_at", 1, 0, { u: uid });
  return all.length ? all[0] : null;
}

// ---------------------------------------------------------------- pure helpers
function duel_rank_tier(r) {
  return r >= 1800 ? "Celestial" : r >= 1600 ? "Diamond" : r >= 1400 ? "Platinum"
    : r >= 1250 ? "Gold" : r >= 1100 ? "Silver" : "Bronze";
}
function pet_stage_duel_bonus(app, uid) {
  const p = activePet(app, uid, " && seized_at = ''");
  if (!p) return 0;
  const st = p.getString("stage");
  const base = st === "bonded" ? 0.2 : st === "playful" ? 0.1 : 0;
  return base + Math.min(0.25, int(traits(p).duelWins) * 0.01);
}
function pet_stage_exhibit_rate(stage) { return stage === "bonded" ? 2 : stage === "playful" ? 1.5 : 1; }

const F = {};

// ================================================================ economy
F.award_user_gems = (c, a) => {
  if (!c.admin) fail("Not authorized");
  const amt = a._amount;
  if (amt === null || amt === undefined || amt <= 0 || amt > 10000) fail("Invalid amount");
  const p = profile(c.app, a._user_id);
  if (!p) fail("User profile not found");
  addTo(p, "gems", amt);
  c.app.save(p);
  return { user_id: a._user_id, amount: amt, reason: a._reason === undefined ? null : a._reason,
           new_balance: p.getInt("gems"), awarded_at: new Date().toISOString() };
};

F.purchase_store_item = (c, a) => {
  needAuth(c);
  const it = byId(c.app, "gem_store_items", a._item_id);
  if (!it || !it.getBool("is_active") || (it.getString("available_until") && it.getString("available_until") < now())) {
    return { success: false, error: "Item unavailable" };
  }
  const p = profile(c.app, c.uid);
  const bal = p ? p.getInt("gems") : 0;
  const cost = it.getInt("cost");
  if (bal < cost) return { success: false, error: "Not enough gems" };
  if (it.getString("category") === "cosmetic" &&
      count(c.app, "user_purchases", "user_id = {:u} AND item_id = {:i} AND session_id = ''", { u: c.uid, i: it.id }) > 0) {
    return { success: false, error: "Already owned" };
  }
  addTo(p, "gems", -cost);
  c.app.save(p);
  create(c.app, "user_purchases", { user_id: c.uid, item_id: it.id, gems_spent: cost });
  return { success: true, gems: bal - cost };
};

// ================================================================ duels
F.create_challenge = (c, a) => {
  needAuth(c);
  const g = a._game_id;
  if (g === null || g === undefined || trim(g) === "" || String(g).length > 100) fail("Invalid game");
  const w = a._wager;
  if (w === null || w === undefined || w < 0 || w > 1000) fail("Invalid wager");
  const sc = a._score;
  const hasScore = sc !== null && sc !== undefined;
  if (hasScore && (sc < 0 || sc > 100000000)) fail("Invalid score");
  const p = profile(c.app, c.uid);
  if ((p ? p.getInt("gems") : 0) < w) fail("Not enough gems");
  addTo(p, "gems", -w);
  c.app.save(p);
  const ch = create(c.app, "challenges", {
    challenger_id: c.uid, game_id: g, wager_gems: w,
    challenge_slug: trim(a._slug).slice(0, 120),
    challenger_score: hasScore ? sc : 0, challenger_scored: hasScore,
    challenger_message: String(a._message || "").slice(0, 280),
    wager_label: String(a._wager_label || "").slice(0, 120),
    difficulty: a._difficulty || "",
  });
  return ch.id;
};

F.accept_challenge = (c, a) => {
  needAuth(c);
  const ch = byId(c.app, "challenges", a._challenge_id);
  if (!ch) fail("Challenge not found");
  if (ch.getString("opponent_id") === c.uid && ch.getString("status") === "accepted") return { accepted: true, already: true };
  if (ch.getString("status") !== "open" || ch.getString("opponent_id")) fail("Challenge is no longer open");
  if (ch.getString("expires_at") < now()) fail("Challenge expired");
  if (ch.getString("challenger_id") === c.uid) fail("Cannot accept your own challenge");
  const w = ch.getInt("wager_gems");
  const p = profile(c.app, c.uid);
  if ((p ? p.getInt("gems") : 0) < w) fail(`Need ${w} gems`);
  addTo(p, "gems", -w);
  c.app.save(p);
  ch.set("opponent_id", c.uid);
  ch.set("status", "accepted");
  c.app.save(ch);
  return { accepted: true, wager: w };
};

F.cancel_challenge = (c, a) => {
  needAuth(c);
  const ch = byId(c.app, "challenges", a.challenge_id);
  if (!ch) fail("Challenge not found");
  if (ch.getString("status") !== "open") fail("Can only cancel open challenges");
  if (ch.getString("challenger_id") !== c.uid) fail("Only the challenger can cancel");
  const p = profile(c.app, ch.getString("challenger_id"));
  if (p) { addTo(p, "gems", ch.getInt("wager_gems")); c.app.save(p); }
  ch.set("status", "cancelled");
  c.app.save(ch);
  return null;
};

F.resolve_challenge = (c, a) => {
  const ch = byId(c.app, "challenges", a.challenge_id);
  if (!ch) return null;
  const cid = ch.getString("challenger_id"), oid = ch.getString("opponent_id");
  if (!c.superuser && (!c.uid || (c.uid !== cid && c.uid !== oid))) fail("Only a duel participant can settle this duel");
  if (ch.getString("status") !== "accepted") return null;
  if (!ch.getBool("challenger_scored") || !ch.getBool("opponent_scored")) return null;
  const cs = ch.getInt("challenger_score"), os = ch.getInt("opponent_score"), wager = ch.getInt("wager_gems");
  if (cs === os) {
    ch.set("status", "completed");
    c.app.save(ch);
    for (const uid of [cid, oid]) {
      const p = profile(c.app, uid);
      if (p) { addTo(p, "gems", wager); addTo(p, "points", 15); c.app.save(p); }
    }
    return null;
  }
  const w = cs > os ? cid : oid;
  const l = w === cid ? oid : cid;
  const prize = wager * 2 + Math.floor(wager * 2 * pet_stage_duel_bonus(c.app, w));
  ch.set("status", "completed");
  ch.set("winner_id", w);
  c.app.save(ch);
  const pw = profile(c.app, w);
  if (pw) { addTo(pw, "gems", prize); addTo(pw, "points", 50); c.app.save(pw); }
  const petW = activePet(c.app, w), petL = activePet(c.app, l);
  const rw = petW ? petW.getInt("duel_rating") : 1000;
  const rl = petL ? petL.getInt("duel_rating") : 1000;
  const delta = Math.max(4, Math.round(32 * (1 - 1 / (1 + Math.pow(10, (rl - rw) / 400.0)))));
  if (petW) {
    const t = traits(petW);
    petW.set("games_played_count", petW.getInt("games_played_count") + 2);
    petW.set("bond_level", Math.min(100, (petW.getInt("bond_level") || 1) + 1));
    petW.set("duel_rating", petW.getInt("duel_rating") + delta);
    petW.set("happiness_value", 100);
    petW.set("happiness_updated_at", now());
    petW.set("mutation_traits", Object.assign(t, {
      duelWins: int(t.duelWins) + 1, duelPower: int(t.duelPower) + 5, lastDuelPrize: prize, lastRatingDelta: delta }));
    c.app.save(petW);
  }
  if (l) {
    const pl = profile(c.app, l);
    if (pl) { addTo(pl, "points", 10); c.app.save(pl); }
    if (petL) {
      const t = traits(petL);
      petL.set("duel_rating", Math.max(0, petL.getInt("duel_rating") - delta));
      petL.set("mutation_traits", Object.assign(t, {
        wounded: true, woundedAt: new Date().toISOString(), woundedBy: w, woundChallenge: ch.id,
        duelLosses: int(t.duelLosses) + 1, lastRatingDelta: -delta }));
      c.app.save(petL);
    }
  }
  return null;
};

F.record_challenge_attempt = (c, a) => {
  const sc = a._score;
  if (sc === null || sc === undefined || sc < 0 || sc > 100000000) fail("invalid score");
  const ch = byId(c.app, "challenges", a._challenge_id);
  if (!ch || ["open", "accepted"].indexOf(ch.getString("status")) < 0) fail("challenge not open");
  if (count(c.app, "challenge_attempts", "challenge_id = {:c}", { c: ch.id }) >= 200) fail("too many attempts");
  const r = create(c.app, "challenge_attempts", {
    challenge_id: ch.id, user_id: c.uid || "", score: sc,
    display_name: (trim(a._display_name) || "Guest").slice(0, 24) });
  return r.id;
};

F.get_challenge_attempts = (c, a) => rows(c.app,
  "SELECT id, display_name, score, played_at FROM challenge_attempts WHERE challenge_id = {:c} ORDER BY score DESC LIMIT 20",
  { c: String(a._challenge_id || "") }, { id: "", display_name: "", score: 0, played_at: "" })
  .map((r) => Object.assign(r, { played_at: isoT(r.played_at) }));

F.get_challenger_pet = (c, a) => {
  const ch = byId(c.app, "challenges", a._challenge_id);
  if (!ch) return null;
  const uid = ch.getString("challenger_id");
  const pets = c.app.findRecordsByFilter("home_pets", "user_id = {:u} && stage != 'dormant'", "", 0, 0, { u: uid });
  if (!pets.length) return null;
  pets.sort((x, y) => (y.getBool("is_active") - x.getBool("is_active")) ||
    ((!y.getString("seized_at")) - (!x.getString("seized_at"))) ||
    (ms(y.getString("awakened_at")) - ms(x.getString("awakened_at"))));
  const p = pets[0];
  const look = {};
  for (const r of rows(c.app,
    "SELECT ac.slot AS slot, json_extract(gi.metadata, '$.overlay') AS overlay FROM user_active_cosmetics ac " +
    "JOIN gem_store_items gi ON gi.id = ac.item_id WHERE ac.user_id = {:u} AND ac.slot IN ('pet_head','pet_face') " +
    "AND json_extract(gi.metadata, '$.overlay') IS NOT NULL", { u: uid }, { slot: "", overlay: "" })) look[r.slot] = r.overlay;
  return { name: p.getString("name") || p.getString("species"), species: p.getString("species"), emoji: p.getString("emoji"),
           rarity: p.getString("rarity"), level: p.getInt("bond_level"), mood: p.getString("dominant_mood") || null, look };
};

F.get_duel_ladder = (c, a) => {
  const lim = clamp(a._limit === undefined || a._limit === null ? 20 : a._limit, 1, 100);
  return rows(c.app,
    "SELECT p.user_id AS user_id, pr.username AS username, COALESCE(NULLIF(p.name,''), p.species) AS pet_name, " +
    "p.species AS species, p.rarity AS rarity, p.duel_rating AS rating, " +
    "CAST(COALESCE(json_extract(p.mutation_traits,'$.duelWins'),0) AS INTEGER) AS wins, " +
    "CAST(COALESCE(json_extract(p.mutation_traits,'$.duelLosses'),0) AS INTEGER) AS losses " +
    "FROM home_pets p JOIN profiles pr ON pr.user_id = p.user_id WHERE p.is_active = TRUE AND " +
    "(CAST(COALESCE(json_extract(p.mutation_traits,'$.duelWins'),0) AS INTEGER) + CAST(COALESCE(json_extract(p.mutation_traits,'$.duelLosses'),0) AS INTEGER)) > 0 " +
    "ORDER BY p.duel_rating DESC, p.awakened_at ASC LIMIT {:l}", { l: lim },
    { user_id: "", username: "", pet_name: "", species: "", rarity: "", rating: 0, wins: 0, losses: 0 })
    .map((r) => ({ user_id: r.user_id, username: r.username, pet_name: r.pet_name, species: r.species, rarity: r.rarity,
                   rating: r.rating, tier: duel_rank_tier(r.rating), wins: r.wins, losses: r.losses }));
};

// ================================================================ collectibles
function catalog(app, where, params) {
  return row(app, "SELECT species, COALESCE(name,'') AS name, emoji, COALESCE(rarity,'') AS rarity, COALESCE(zoo_emoji,'') AS zoo_emoji, " +
    "COALESCE(zoo_rarity,'') AS zoo_rarity, COALESCE(zoo_tier,'') AS zoo_tier FROM collectible_catalog WHERE " + where,
    params, { species: "", name: "", emoji: "", rarity: "", zoo_emoji: "", zoo_rarity: "", zoo_tier: "" });
}
function card(app, uid, name, icon, rarity, gameId) {
  return create(app, "collectibles", { user_id: uid, name, icon, rarity, game_id: gameId });
}

F.grant_collectible = (c, a) => {
  if (!c.uid) fail("not_authenticated");
  const uid = c.uid, app = c.app;
  const p = profile(app, uid);
  const tier = (p && p.getString("subscription_tier")) || "free";
  let nm = trim(a._name).slice(0, 24) || null;
  const species = a._species === undefined ? null : a._species;
  const day = U.todayUtc();
  const src = a._source;

  if (src === "welcome") {
    if (count(app, "welcome_gift_log", "user_id = {:u}", { u: uid }) > 0) return { ok: false, error: "already_granted" };
    const first = app.findRecordsByFilter("collectibles", "user_id = {:u}", "earned_at", 1, 0, { u: uid });
    if (first.length) {
      create(app, "welcome_gift_log", { user_id: uid, collectible_id: first[0].id });
      return { ok: false, error: "already_granted" };
    }
    let cat = catalog(app, "species = {:s} AND rarity IN ('common','uncommon')", { s: species || "" });
    if (!cat) {
      nm = null;
      const roll = Math.random() * 100;
      const rar = roll < 2 ? "legendary" : roll < 8 ? "epic" : roll < 20 ? "rare" : roll < 45 ? "uncommon" : "common";
      cat = catalog(app, "rarity = {:r} ORDER BY random() LIMIT 1", { r: rar });
    }
    const r = card(app, uid, nm || cat.name, cat.emoji, cat.rarity, "welcome-gift-" + cat.species);
    create(app, "welcome_gift_log", { user_id: uid, collectible_id: r.id });
    return { ok: true, id: r.id, species: cat.species, rarity: cat.rarity };
  }
  if (src === "guest-hatch") {
    const cat = catalog(app, "species = {:s} AND rarity IN ('common','uncommon')", { s: species || "" });
    if (!cat) return { ok: false, error: "invalid_species" };
    if (count(app, "collectibles", "user_id = {:u} AND game_id LIKE 'guest-hatch-%' AND earned_at > {:t}",
              { u: uid, t: ago(864e5) }) > 0) return { ok: false, error: "daily_limit" };
    const r = card(app, uid, nm || cat.name, cat.emoji, cat.rarity, "guest-hatch-" + cat.species);
    return { ok: true, id: r.id, species: cat.species, rarity: cat.rarity };
  }
  if (src === "zoo-take-home") {
    const cat = catalog(app, "species = {:s} AND COALESCE(zoo_rarity,'') != ''", { s: species || "" });
    if (!cat) return { ok: false, error: "invalid_species" };
    if (cat.zoo_tier === "ultra" && tier !== "ultra") return { ok: false, error: "tier_required" };
    const cap = tier === "ultra" ? null : tier === "pro" ? 3 : 1;
    const n = count(app, "collectibles", "user_id = {:u} AND game_id LIKE 'zoo-keeper-reborn-%' AND game_id NOT LIKE 'zoo-keeper-reborn-star-%' AND earned_at >= {:d}",
                    { u: uid, d: day });
    if (cap !== null && n >= cap) return { ok: false, error: "daily_limit" };
    const r = card(app, uid, cat.species, cat.zoo_emoji, cat.zoo_rarity, "zoo-keeper-reborn-" + cat.species);
    return { ok: true, id: r.id, species: cat.species, rarity: cat.zoo_rarity };
  }
  if (src === "zoo-star") {
    if (count(app, "collectibles", "user_id = {:u} AND game_id LIKE 'zoo-keeper-reborn-star-%' AND earned_at >= {:d}",
              { u: uid, d: day }) >= 5) return { ok: false, error: "daily_limit" };
    const cat = catalog(app, "species = 'penguin'", {});
    const r = card(app, uid, cat.species, cat.zoo_emoji, "uncommon", "zoo-keeper-reborn-star-" + cat.species);
    return { ok: true, id: r.id, species: cat.species, rarity: "uncommon" };
  }
  if (src === "spa-portrait") {
    const pet = a._pet_id ? find(app, "home_pets", "id = {:p} && user_id = {:u}", { p: String(a._pet_id), u: uid }) : null;
    if (!pet) return { ok: false, error: "invalid_pet" };
    const petName = trim(pet.getString("name")) || "Pet";
    if (count(app, "collectibles", "user_id = {:u} AND game_id LIKE 'spa-portrait-%' AND earned_at >= {:d}",
              { u: uid, d: day }) >= 3) return { ok: false, error: "daily_limit" };
    const gid = "spa-portrait-" + pet.id + "-" + Date.now();
    const r = card(app, uid, petName + "'s Spa Portrait · " + new Date().toISOString().slice(0, 10), "🖼️", "rare", gid);
    return { ok: true, id: r.id, rarity: "rare" };
  }
  fail("unknown_source");
};

F.conjure_card_for_ultra = (c, a) => {
  if (!c.uid || c.uid !== a._user_id) fail("Not authorized");
  const p = profile(c.app, c.uid);
  if (!p || p.getString("subscription_tier") !== "ultra") fail("Ultra subscription required");
  const latest = c.app.findRecordsByFilter("home_pets", "user_id = {:u}", "-awakened_at", 1, 0, { u: c.uid });
  const last = latest.length ? latest[0].getString("card_conjure_last") : "";
  if (last && last > ago(7 * 864e5)) fail("Weekly limit: try again later");
  const r = card(c.app, c.uid, "Conjured Card", "🎴", "uncommon", "ultra-conjure");
  for (const pet of c.app.findRecordsByFilter("home_pets", "user_id = {:u}", "", 0, 0, { u: c.uid })) {
    pet.set("card_conjure_last", now()); c.app.save(pet);
  }
  return { collectible_id: r.id, rarity: "uncommon" };
};

// ================================================================ hatch trials
F.begin_hatch_trial = (c, a) => {
  if (!c.uid) fail("Sign in first");
  const app = c.app;
  const pending = find(app, "hatch_trials", "user_id = {:u} && completed_at = ''", { u: c.uid });
  if (pending) return out(pending);
  const col = find(app, "collectibles", "id = {:i} && user_id = {:u}", { i: String(a._collectible_id || ""), u: c.uid });
  if (!col) fail("Card not found");
  const pet = find(app, "home_pets", "collectible_id = {:i} && user_id = {:u}", { i: col.id, u: c.uid });
  if (pet && (pet.getString("stage") !== "dormant" || pet.getString("seized_at") || pet.getString("donated_at"))) fail("Card already awakened");
  const r = col.getString("rarity");
  const d = r === "common" ? pick(["chill", "normal"]) : r === "uncommon" ? pick(["normal", "hard"]) : r === "rare" ? "hard" : "insane";
  const idx = { chill: 0, normal: 1, hard: 2 }[d] !== undefined ? { chill: 0, normal: 1, hard: 2 }[d] : 3;
  const g = pick(["flap-dash", "breakout", "checkers"]);
  let target = g === "flap-dash" ? [5, 8, 12, 18][idx] : g === "breakout" ? [300, 600, 1000, 1500][idx] : 0;
  if (r === "legendary") target = g === "flap-dash" ? 50 : g === "breakout" ? 2500 : 0;
  const t = create(app, "hatch_trials", { user_id: c.uid, collectible_id: col.id, pet_id: pet ? pet.id : "",
    game_id: g, difficulty: d, target_score: target, rarity: r });
  return out(t);
};

F.complete_hatch_trial = (c, a) => {
  if (!c.uid) fail("Sign in first");
  const app = c.app;
  const pr = profile(app, c.uid);
  const t = find(app, "hatch_trials", "user_id = {:u} && completed_at = ''", { u: c.uid });
  if (!t) return { completed: false };
  const s = find(app, "game_sessions", "id = {:s} && user_id = {:u}", { s: String(a._session_id || ""), u: c.uid });
  const md = s ? (U.jsonOf(s, "metadata") || {}) : {};
  if (!s || s.getString("played_at") < t.getString("created_at") || s.getString("game_id") !== t.getString("game_id") ||
      (md.hatch_trial_id === undefined || md.hatch_trial_id === null ? null : String(md.hatch_trial_id)) !== t.id ||
      (md.base_difficulty === undefined || md.base_difficulty === null ? null : String(md.base_difficulty)) !== t.getString("difficulty")) {
    return { completed: false };
  }
  const explicitWin = md.explicit_win === undefined || md.explicit_win === null ? "false" : String(md.explicit_win);
  if ((t.getString("game_id") === "checkers" && explicitWin !== "true") ||
      (t.getString("game_id") !== "checkers" && s.getInt("score") < t.getInt("target_score"))) return { completed: false };
  let pid = null;
  if (t.getString("pet_id")) {
    const pet = find(app, "home_pets", "id = {:p} && user_id = {:u} && stage = 'dormant'", { p: t.getString("pet_id"), u: c.uid });
    if (pet) { pet.set("stage", "awake"); pet.set("naming_complete", false); app.save(pet); pid = pet.id; }
  } else {
    const sub = pr.getBool("is_subscribed"), tier = pr.getString("subscription_tier");
    const lim = sub && tier === "ultra" ? 2147483647 : sub && tier === "pro" ? 5 : 2;
    if (count(app, "home_pets", "user_id = {:u}", { u: c.uid }) >= lim) return { completed: false, error: "Habitat full" };
    const cost = { common: 50, uncommon: 100, rare: 250, epic: 500 }[t.getString("rarity")] || 1000;
    if (pr.getInt("gems") < cost) return { completed: false, error: "Not enough gems to awaken" };
    const col = find(app, "collectibles", "id = {:i} && user_id = {:u}", { i: t.getString("collectible_id"), u: c.uid });
    const gid = col.getString("game_id");
    let species = gid.replace(/^.*-/, "");
    if (/cosmic-whale$/.test(gid)) species = "cosmic-whale"; else if (/white-rabbit$/.test(gid)) species = "white-rabbit";
    addTo(pr, "gems", -cost);
    app.save(pr);
    for (const old of app.findRecordsByFilter("home_pets", "user_id = {:u} && is_active = true", "", 0, 0, { u: c.uid })) {
      old.set("is_active", false); app.save(old);
    }
    const pet = create(app, "home_pets", { user_id: c.uid, collectible_id: col.id, species, emoji: col.getString("icon"),
      rarity: t.getString("rarity"), stage: "awake", naming_complete: false, is_active: true });
    pid = pet.id;
  }
  if (!pid) return { completed: false, error: "Pet no longer available" };
  t.set("completed_at", now()); t.set("session_id", s.id); t.set("pet_id", pid);
  app.save(t);
  return { completed: true, pet_id: pid };
};

F.reroll_hatch_trial = (c, a) => {
  if (!c.uid) fail("Sign in first");
  const t = find(c.app, "hatch_trials", "id = {:t} && user_id = {:u} && completed_at = ''", { t: String(a._trial_id || ""), u: c.uid });
  if (!t) fail("Trial unavailable");
  const p = profile(c.app, c.uid);
  if (!p || p.getInt("gems") < 10) fail("Need 10 gems");
  addTo(p, "gems", -10);
  c.app.save(p);
  const colId = t.getString("collectible_id");
  c.app.delete(t);
  return F.begin_hatch_trial(c, { _collectible_id: colId });
};

// ================================================================ pets & shelter
const BREED_TIER = { "prestige-corgi": "pro", "prestige-beagle": "pro", "prestige-schnauzer": "pro",
  "prestige-shiba": "ultra", "prestige-samoyed": "ultra", "prestige-rottweiler": "ultra" };
const BREED_NAME = { "prestige-corgi": "Corgi", "prestige-beagle": "Beagle", "prestige-schnauzer": "Schnauzer",
  "prestige-shiba": "Shiba Inu", "prestige-samoyed": "Samoyed", "prestige-rottweiler": "Rottweiler" };

F.adopt_prestige_breed = (c, a) => {
  if (!c.uid) fail("not_authenticated");
  const need = BREED_TIER[a._breed];
  if (!need) fail("unknown_breed");
  const p = profile(c.app, c.uid);
  const tier = (p && p.getString("subscription_tier")) || "free";
  if ((tier !== "pro" && tier !== "ultra") || (need === "ultra" && tier !== "ultra")) return { ok: false, error: "tier_required", tier: need };
  if (count(c.app, "collectibles", "user_id = {:u} AND game_id = {:g}", { u: c.uid, g: a._breed }) > 0) return { ok: false, error: "already_adopted" };
  const name = BREED_NAME[a._breed];
  const emoji = a._breed === "prestige-shiba" ? "🦊" : "🐕";
  const rarity = need === "ultra" ? "epic" : "rare";
  const col = card(c.app, c.uid, name, emoji, rarity, a._breed);
  const n = count(c.app, "home_pets", "user_id = {:u}", { u: c.uid });
  const lim = tier === "ultra" ? 2147483647 : 5;
  let placed = "collection";
  if (n < lim) {
    create(c.app, "home_pets", { user_id: c.uid, species: a._breed, emoji, rarity, collectible_id: col.id,
      naming_complete: false, is_active: n === 0, stage: "awake" });
    placed = "habitat";
  }
  return { ok: true, placed, name };
};

F.adopt_shelter_pet = (c, a) => {
  needAuth(c);
  const res = byId(c.app, "zoo_residents", a._resident_id);
  if (!res) fail("Resident not found");
  if (res.getString("adopted_by")) fail("Already adopted");
  if (res.getString("rescued_at")) fail("Already rescued by original owner");
  if (res.getString("original_owner_id") === c.uid) fail("Cannot adopt your own pet");
  const p = profile(c.app, c.uid);
  if (!p || p.getInt("gems") < 100) fail("Insufficient gems (need 100)");
  addTo(p, "gems", -100);
  c.app.save(p);
  res.set("adopted_by", c.uid); res.set("adopted_at", now());
  c.app.save(res);
  const pet = create(c.app, "home_pets", { user_id: c.uid, species: res.getString("species"), emoji: res.getString("emoji"),
    rarity: res.getString("rarity"), stage: "awake", awakened_at: now(), is_active: false, naming_complete: false, bond_level: 1 });
  create(c.app, "zoo_postcards", { resident_id: res.id, owner_id: res.getString("original_owner_id"), read: false,
    message: "💔 " + (res.getString("name") || res.getString("species")) + " was adopted by another player today. They'll be loved — promise." });
  return { new_pet_id: pet.id, gems_spent: 100, species: res.getString("species"), emoji: res.getString("emoji"), rarity: res.getString("rarity") };
};

F.get_adoptable_residents = (c, a) => {
  if (!c.uid) return [];
  const lim = clamp(a._limit === undefined || a._limit === null ? 40 : a._limit, 1, 100);
  return rows(c.app,
    "SELECT id, species, emoji, name, rarity FROM zoo_residents WHERE rescued_at = '' AND adopted_by = '' AND original_owner_id != {:u} " +
    "ORDER BY arrived_at DESC LIMIT {:l}", { u: c.uid, l: lim }, { id: "", species: "", emoji: "", name: "", rarity: "" })
    .map((r) => Object.assign(r, { name: r.name || null }));
};

F.buy_pet_treat_pack = (c, a) => {
  const pet = c.uid ? find(c.app, "home_pets", "id = {:p} && user_id = {:u}", { p: String(a._pet_id || ""), u: c.uid }) : null;
  if (!pet) fail("Pet not found");
  const cost = 30;
  const p = profile(c.app, c.uid);
  const bal = p ? p.getInt("gems") : 0;
  if (bal < cost) fail(`Need ${cost} gems`);
  addTo(p, "gems", -cost);
  c.app.save(p);
  pet.set("nourishment_value", 100); pet.set("nourishment_updated_at", now());
  pet.set("happiness_value", 100); pet.set("happiness_updated_at", now());
  c.app.save(pet);
  return { spent: cost, gems: bal - cost };
};

F.claim_pet_scavenge = (c, a) => {
  const pet = c.uid ? find(c.app, "home_pets", "id = {:p} && user_id = {:u} && seized_at = ''", { p: String(a._pet_id || ""), u: c.uid }) : null;
  if (!pet) fail("Pet not found");
  const last = pet.getString("last_scavenge_at");
  if (last && last > ago(20 * 3600e3)) fail("Scavenge is still on cooldown");
  const st = pet.getString("stage");
  const [lo, hi, odds] = st === "bonded" ? [40, 60, 0.35] : st === "playful" ? [25, 40, 0.2] : [15, 25, 0.1];
  const won = lo + Math.floor(Math.random() * (hi - lo + 1));
  let bonus = null;
  if (Math.random() < odds) {
    bonus = st === "bonded" ? pick(["explorer_cap", "mystery_shard", "rare_sticker"])
      : st === "playful" ? pick(["rare_sticker", "vip_spin_token"]) : pick(["treat_pack", "xp_booster"]);
  }
  const p = profile(c.app, c.uid);
  addTo(p, "gems", won); c.app.save(p);
  pet.set("last_scavenge_at", now()); pet.set("nourishment_value", 100); pet.set("nourishment_updated_at", now());
  c.app.save(pet);
  return { gems: won, bonus, stage: st, next_at: new Date(Date.now() + 20 * 3600e3).toISOString() };
};

// ================================================================ exhibit
F.start_pet_exhibit = (c, a) => {
  const pet = c.uid ? find(c.app, "home_pets", "id = {:p} && user_id = {:u} && seized_at = '' && exhibit_since = ''",
                           { p: String(a._pet_id || ""), u: c.uid }) : null;
  if (!pet) fail("Cannot exhibit this pet");
  const ts = now();
  pet.set("exhibit_since", ts); c.app.save(pet);
  return isoT(ts);
};

F.collect_pet_exhibit = (c, a) => {
  const pet = c.uid ? find(c.app, "home_pets", "id = {:p} && user_id = {:u}", { p: String(a._pet_id || ""), u: c.uid }) : null;
  if (!pet || !pet.getString("exhibit_since")) fail("Pet is not on exhibit");
  const end = a._end === true;
  const rate = pet_stage_exhibit_rate(pet.getString("stage"));
  const hrs = Math.min(24, (Date.now() - ms(pet.getString("exhibit_since"))) / 3600e3);
  const earned = Math.floor(hrs * rate);
  const p = profile(c.app, c.uid);
  addTo(p, "gems", earned); c.app.save(p);
  pet.set("exhibit_since", end ? "" : now()); c.app.save(pet);
  return { earned, ended: end, rate };
};

F.collect_exhibit_tips = (c, a) => {
  if (!c.uid) fail("Not signed in");
  let sum = 0;
  for (const t of c.app.findRecordsByFilter("exhibit_tips", "pet_id = {:p} && owner_id = {:u} && collected = false", "", 0, 0,
                                            { p: String(a._pet_id || ""), u: c.uid })) {
    sum += t.getInt("amount"); t.set("collected", true); c.app.save(t);
  }
  if (sum > 0) { const p = profile(c.app, c.uid); addTo(p, "gems", sum); c.app.save(p); }
  return sum;
};

F.tip_exhibit_pet = (c, a) => {
  if (!c.uid) fail("Sign in to tip");
  const app = c.app, pid = String(a._pet_id || "");
  const pet = find(app, "home_pets", "id = {:p} && exhibit_since != '' && seized_at = ''", { p: pid });
  if (!pet) fail("This pet is no longer on exhibit");
  const owner = pet.getString("user_id");
  if (owner === c.uid) fail("You cannot tip your own pet");
  const day = ago(864e5);
  if (count(app, "exhibit_tips", "pet_id = {:p} AND visitor_id = {:u} AND created_at > {:t}", { p: pid, u: c.uid, t: day }) > 0) {
    fail("You already treated this pet today");
  }
  let amt, emoji;
  if (a._kind === "snack") {
    if (count(app, "exhibit_tips", "visitor_id = {:u} AND kind = 'snack' AND created_at > {:t}", { u: c.uid, t: day }) >= 3) fail("No zoo snacks left today");
    amt = 1; emoji = "🥕";
  } else if (a._kind === "tip" && [1, 3, 5].indexOf(a._amount) >= 0) {
    amt = a._amount; emoji = amt === 1 ? "🍎" : amt === 3 ? "🥩" : "👑";
  } else fail("Invalid tip");
  const jar = row(app, "SELECT COALESCE(SUM(amount),0) AS s FROM exhibit_tips WHERE pet_id = {:p} AND created_at > {:t}", { p: pid, t: day }, { s: 0 });
  if (jar.s + amt > 30) fail("This pet's tip jar is full for today");
  if (a._kind === "tip") {
    const p = profile(app, c.uid);
    if (!p || p.getInt("gems") < amt) fail("Not enough gems");
    addTo(p, "gems", -amt); app.save(p);
  }
  create(app, "exhibit_tips", { pet_id: pid, owner_id: owner, visitor_id: c.uid, kind: a._kind, amount: amt, emoji });
  const snacks = count(app, "exhibit_tips", "visitor_id = {:u} AND kind = 'snack' AND created_at > {:t}", { u: c.uid, t: day });
  return { ok: true, amount: amt, emoji, snacks_left: 3 - snacks };
};

F.get_exhibit_pets = (c, a) => {
  const lim = clamp(a._limit === undefined || a._limit === null ? 6 : a._limit, 1, 12);
  return rows(c.app,
    "SELECT p.id AS id, p.user_id AS owner_id, COALESCE(NULLIF(pr.username,''), 'Keeper') AS owner_name, " +
    "COALESCE(NULLIF(p.name,''), p.species) AS name, p.species AS species, p.emoji AS emoji, p.rarity AS rarity, p.stage AS stage, " +
    "p.duel_rating AS duel_rating, COALESCE(p.current_streak,0) AS current_streak, COALESCE(p.mutation_traits,'{}') AS mutation_traits, " +
    "p.exhibit_since AS exhibit_since FROM home_pets p LEFT JOIN profiles pr ON pr.user_id = p.user_id " +
    "WHERE p.exhibit_since != '' AND p.seized_at = '' AND p.donated_at = '' ORDER BY random() LIMIT {:l}", { l: lim },
    { id: "", owner_id: "", owner_name: "", name: "", species: "", emoji: "", rarity: "", stage: "", duel_rating: 0,
      current_streak: 0, mutation_traits: "", exhibit_since: "" })
    .map((r) => Object.assign(r, { mutation_traits: JSON.parse(r.mutation_traits || "{}"), exhibit_since: isoT(r.exhibit_since) }));
};

F.get_exhibit_tip_summary = (c, a) => {
  const pid = String(a._pet_id || "");
  const agg = row(c.app, "SELECT COALESCE(SUM(amount),0) AS pending, COUNT(*) AS visitors FROM exhibit_tips " +
    "WHERE pet_id = {:p} AND owner_id = {:u} AND collected = FALSE", { p: pid, u: c.uid || "" }, { pending: 0, visitors: 0 });
  const last = row(c.app, "SELECT COALESCE(NULLIF(pr.username,''),'A visitor') AS name, t.emoji AS emoji FROM exhibit_tips t " +
    "LEFT JOIN profiles pr ON pr.user_id = t.visitor_id WHERE t.pet_id = {:p} AND t.collected = FALSE ORDER BY t.created_at DESC LIMIT 1",
    { p: pid }, { name: "", emoji: "" });
  return { pending: agg.pending, visitors: agg.visitors, last_name: last ? last.name : null, last_emoji: last ? last.emoji : null };
};

// ================================================================ rewards
F.claim_avatar_quest = (c) => {
  needAuth(c);
  const p = profile(c.app, c.uid);
  if (!p || trim(p.getString("avatar_url")) === "") return { claimed: false, reason: "no_avatar" };
  if (count(c.app, "avatar_quest_claims", "user_id = {:u}", { u: c.uid }) > 0) return { claimed: false, reason: "already" };
  create(c.app, "avatar_quest_claims", { user_id: c.uid });
  addTo(p, "gems", 25); addTo(p, "points", 50); c.app.save(p);
  return { claimed: true, gems: 25, xp: 50 };
};

F.claim_bug_report_reward = (c) => {
  needAuth(c);
  if (count(c.app, "bug_reports", "user_id = {:u} AND reward_claimed_at > {:t}", { u: c.uid, t: ago(864e5) }) >= 3) {
    return { claimed: false, reason: "daily_limit" };
  }
  const list = c.app.findRecordsByFilter("bug_reports", "user_id = {:u} && reward_claimed_at = '' && created_at > {:t}",
                                         "created_at", 1, 0, { u: c.uid, t: ago(3600e3) });
  if (!list.length) return { claimed: false, reason: "nothing_to_claim" };
  list[0].set("reward_claimed_at", now()); c.app.save(list[0]);
  const p = profile(c.app, c.uid); addTo(p, "gems", 5); c.app.save(p);
  return { claimed: true, gems: 5 };
};

F.claim_suggestion_reward = (c) => {
  needAuth(c);
  if (count(c.app, "game_suggestions", "user_id = {:u} AND reward_claimed_at > {:t}", { u: c.uid, t: ago(864e5) }) >= 3) {
    return { claimed: false, reason: "daily_limit" };
  }
  const list = c.app.findRecordsByFilter("game_suggestions", "user_id = {:u} && reward_claimed_at = ''", "created_at", 1, 0, { u: c.uid });
  if (!list.length) return { claimed: false, reason: "nothing_to_claim" };
  list[0].set("reward_claimed_at", now()); c.app.save(list[0]);
  const p = profile(c.app, c.uid); addTo(p, "gems", 10); c.app.save(p);
  return { claimed: true, gems: 10 };
};

const MILESTONE_GEMS = { 1: 50, 3: 0, 5: 500, 10: 1000, 25: 5000, 50: 15000, 100: 50000 };
F.claim_referral_milestone = (c, a) => {
  needAuth(c);
  const gems = MILESTONE_GEMS[a._milestone];
  if (gems === undefined) fail("Unknown milestone");
  if (count(c.app, "referrals", "referrer_id = {:u} AND referred_id != {:u}", { u: c.uid }) < a._milestone) fail("Milestone not reached");
  if (count(c.app, "referral_milestone_claims", "user_id = {:u} AND milestone_count = {:m}", { u: c.uid, m: a._milestone }) > 0) {
    return { claimed: false, reason: "already" };
  }
  create(c.app, "referral_milestone_claims", { user_id: c.uid, milestone_count: a._milestone,
    reward_text: String(a._reward_text === undefined || a._reward_text === null ? "" : a._reward_text).slice(0, 60) });
  if (gems > 0) { const p = profile(c.app, c.uid); addTo(p, "gems", gems); c.app.save(p); }
  return { claimed: true, gems };
};

F.claim_spa_ribbon = (c) => {
  needAuth(c);
  const item = row(c.app, "SELECT id FROM gem_store_items WHERE json_extract(metadata,'$.overlay') = 'ribbon' ORDER BY created_at LIMIT 1", {}, { id: "" });
  if (!item) return null;
  if (count(c.app, "user_purchases", "user_id = {:u} AND item_id = {:i}", { u: c.uid, i: item.id }) === 0) {
    create(c.app, "user_purchases", { user_id: c.uid, item_id: item.id, gems_spent: 0 });
  }
  return item.id;
};

// ================================================================ shared world (Push the Rock)
F.update_rock_state = (c, a) => {
  needAuth(c);
  const u = a._updates || {};
  const gs = find(c.app, "game_state", "state_key = 1", {});
  if (!gs) return null;
  for (const k of ["rock_col", "rock_row", "total_pushes", "idle_limit"]) if (u[k] !== undefined && u[k] !== null) gs.set(k, parseInt(u[k], 10));
  if (u.last_push_time !== undefined && u.last_push_time !== null) gs.set("last_push_time", u.last_push_time);
  if (Object.prototype.hasOwnProperty.call(u, "bomb_start_time")) gs.set("bomb_start_time", u.bomb_start_time || "");
  if (Object.prototype.hasOwnProperty.call(u, "destroyed_cells")) gs.set("destroyed_cells", (u.destroyed_cells || []).map(String));
  if (Object.prototype.hasOwnProperty.call(u, "polluted_cells")) gs.set("polluted_cells", (u.polluted_cells || []).map(String));
  if (u.game_over !== undefined && u.game_over !== null) gs.set("game_over", !!u.game_over);
  gs.set("updated_at", now());
  c.app.save(gs);
  return null;
};

// ================================================================ read-only / leaderboards
F.get_featured_game_ids = (c) => rows(c.app, "SELECT game_id, sort_order FROM featured_games ORDER BY sort_order", {}, { game_id: "", sort_order: 0 });
F.get_hidden_game_ids = (c) => rows(c.app, "SELECT game_id FROM hidden_games", {}, { game_id: "" }).map((r) => r.game_id);
F.get_nsfw_game_ids = (c) => rows(c.app, "SELECT game_id FROM nsfw_games", {}, { game_id: "" }).map((r) => r.game_id);

F.get_game_leaderboard = (c, a) => {
  const lim = clamp(a._limit === undefined || a._limit === null ? 10 : a._limit, 1, 50);
  return rows(c.app,
    "SELECT s.user_id AS user_id, COALESCE(p.username,'') AS username, COALESCE(p.avatar_url,'') AS avatar_url, s.score AS score, " +
    "s.played_at AS played_at FROM game_sessions s LEFT JOIN profiles p ON p.user_id = s.user_id WHERE s.game_id = {:g} " +
    "ORDER BY s.score DESC LIMIT {:l}", { g: String(a._game_id || ""), l: lim },
    { user_id: "", username: "", avatar_url: "", score: 0, played_at: "" })
    .map((r) => Object.assign(r, { played_at: isoT(r.played_at) }));
};

F.get_game_play_count = (c, a) => count(c.app, "game_sessions", "game_id = {:g}", { g: String(a._game_id || "") });

F.get_game_rating_summary = (c, a) => {
  const r = row(c.app, "SELECT COALESCE(ROUND(AVG(rating),1),0) AS avg, COUNT(*) AS n FROM game_ratings WHERE game_id = {:g}",
                { g: String(a._game_id || "") }, { avg: 0.1, n: 0 });
  return { avg: r.avg, count: r.n };
};

F.get_game_stats = (c) => {
  const plays = rows(c.app, "SELECT game_id, COUNT(*) AS n FROM game_sessions GROUP BY game_id", {}, { game_id: "", n: 0 });
  const ratings = rows(c.app, "SELECT game_id, ROUND(AVG(rating),1) AS avg FROM game_ratings GROUP BY game_id", {}, { game_id: "", avg: 0.1 });
  const map = {};
  for (const p of plays) map[p.game_id] = { game_id: p.game_id, total_plays: p.n, avg_rating: null };
  for (const r of ratings) (map[r.game_id] = map[r.game_id] || { game_id: r.game_id, total_plays: 0, avg_rating: null }).avg_rating = r.avg;
  return Object.keys(map).map((k) => map[k]);
};

F.get_my_game_rank = (c, a) => {
  if (!c.uid) return null;
  const g = String(a._game_id || "");
  const best = row(c.app, "SELECT MAX(score) AS b, COUNT(*) AS n FROM game_sessions WHERE game_id = {:g} AND user_id = {:u}",
                   { g, u: c.uid }, { b: 0, n: 0 });
  if (!best || best.n === 0) return null;
  const higher = count(c.app, "game_sessions", "game_id = {:g} AND score > {:b}", { g, b: best.b });
  return { score: best.b, rank: higher + 1 };
};

F.get_my_points_rank = (c) => {
  const p = profile(c.app, c.uid);
  if (!p) return 1;
  return count(c.app, "profiles", "points > {:p}", { p: p.getInt("points") }) + 1;
};

F.get_points_leaderboard = (c, a) => {
  const lim = clamp(a._limit === undefined || a._limit === null ? 10 : a._limit, 1, 100);
  return rows(c.app, "SELECT user_id, username, avatar_url, points, level FROM profiles ORDER BY points DESC LIMIT {:l}", { l: lim },
              { user_id: "", username: "", avatar_url: "", points: 0, level: 0 });
};

F.get_public_profiles = (c, a) => {
  const ids = (a._ids || []).map(String).slice(0, 200);
  if (!ids.length) return [];
  const params = {};
  const ph = ids.map((id, i) => { params["i" + i] = id; return "{:i" + i + "}"; }).join(",");
  return rows(c.app, "SELECT user_id, username, avatar_url FROM profiles WHERE user_id IN (" + ph + ") LIMIT 200", params,
              { user_id: "", username: "", avatar_url: "" });
};

F.get_score_context = (c, a) => {
  const g = String(a._game_id || ""), uid = String(a._user_id || ""), sc = a._score;
  const pb = row(c.app, "SELECT COALESCE(MAX(score),0) AS m FROM game_sessions WHERE user_id = {:u} AND game_id = {:g}", { u: uid, g }, { m: 0 }).m;
  const tot = row(c.app, "SELECT COUNT(DISTINCT user_id) AS n FROM game_sessions WHERE game_id = {:g}", { g }, { n: 0 }).n;
  const beat = row(c.app, "SELECT COUNT(DISTINCT user_id) AS n FROM game_sessions WHERE game_id = {:g} AND score < {:s}", { g, s: sc }, { n: 0 }).n;
  const sessions = count(c.app, "game_sessions", "game_id = {:g}", { g });
  const catRow = row(c.app, "SELECT category FROM score_genre_lookup WHERE game_id = {:g}", { g }, { category: "" });
  const cat = (catRow && catRow.category) || "Other";
  const today = rows(c.app,
    "SELECT s.user_id AS user_id, MAX(s.score) AS best FROM game_sessions s JOIN score_genre_lookup l ON l.game_id = s.game_id " +
    "WHERE l.category = {:c} AND s.played_at >= {:d} GROUP BY s.user_id", { c: cat, d: U.todayUtc() }, { user_id: "", best: 0 });
  const higher = today.filter((r) => r.best > sc).length;
  return { personal_best: pb, world_total_players: tot, world_beat_players: beat, world_total_sessions: sessions,
           category: cat, category_rank_today: higher + 1, category_total_today: today.length };
};

// ================================================================ admin
F.get_admin_pending_counts = (c) => {
  if (!c.admin) fail("Not authorized");
  return {
    pending_community: count(c.app, "community_games", "status = 'pending'"),
    pending_bugs: count(c.app, "bug_reports", "status IN ('new','confirmed')"),
    flagged_games: count(c.app, "nsfw_games", "flagged_at >= {:t}", { t: ago(7 * 864e5) }),
  };
};

F.get_admin_metrics = (c, a) => {
  if (!c.admin) fail("Not authorized");
  const app = c.app;
  const days = a.days === undefined || a.days === null ? 7 : a.days;
  const ps = ago(days * 864e5), pps = ago(days * 2 * 864e5);
  const one = (sql, p) => row(app, sql, p || {}, { n: 0 }).n;
  const dau = one("SELECT COUNT(DISTINCT user_id) AS n FROM game_sessions WHERE played_at >= {:a}", { a: ps });
  const pdau = one("SELECT COUNT(DISTINCT user_id) AS n FROM game_sessions WHERE played_at >= {:b} AND played_at < {:a}", { a: ps, b: pps });
  const su = count(app, "profiles", "created_at >= {:a}", { a: ps });
  const psu = count(app, "profiles", "created_at >= {:b} AND created_at < {:a}", { a: ps, b: pps });
  const ses = count(app, "game_sessions", "played_at >= {:a}", { a: ps });
  const pses = count(app, "game_sessions", "played_at >= {:b} AND played_at < {:a}", { a: ps, b: pps });
  const spent = one("SELECT COALESCE(SUM(gems_spent),0) AS n FROM user_purchases WHERE purchased_at >= {:a}", { a: ps });
  const top = rows(app, "SELECT game_id, COUNT(*) AS sessions FROM game_sessions WHERE played_at >= {:a} GROUP BY game_id ORDER BY sessions DESC LIMIT 10",
                   { a: ps }, { game_id: "", sessions: 0 });
  const feature = {
    ai_builds: count(app, "community_games", "created_at >= {:a}", { a: ps }),
    challenges_created: count(app, "challenges", "created_at >= {:a}", { a: ps }),
    paid_conversions: count(app, "profiles", "is_subscribed = TRUE AND updated_at >= {:a}", { a: ps }),
    pet_interactions: one("SELECT COALESCE(SUM(feed_today + play_today + bathe_today + rest_today),0) AS n FROM home_pets"),
    daily_challenge_plays: count(app, "challenge_attempts", "played_at >= {:a}", { a: ps }),
    gem_purchases: count(app, "user_purchases", "purchased_at >= {:a}", { a: ps }),
  };
  const played = one("SELECT COUNT(DISTINCT p.user_id) AS n FROM profiles p JOIN game_sessions s ON s.user_id = p.user_id WHERE p.created_at >= {:a}", { a: ps });
  const returned = one("SELECT COUNT(DISTINCT p.user_id) AS n FROM profiles p JOIN game_sessions s ON s.user_id = p.user_id " +
                       "WHERE p.created_at >= {:a} AND substr(s.played_at,1,10) > substr(p.created_at,1,10)", { a: ps });
  const paid = count(app, "profiles", "created_at >= {:a} AND is_subscribed = TRUE", { a: ps });
  return { days, dau: { current: dau, previous: pdau }, signups: { current: su, previous: psu },
           sessions: { current: ses, previous: pses }, gems_spent: spent, top_games: top, feature_usage: feature,
           funnel: { signups: su, played, returned, paid }, generated_at: new Date().toISOString() };
};

module.exports = { F, out, duel_rank_tier };
