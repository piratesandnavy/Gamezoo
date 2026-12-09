/// <reference path="../pb_data/types.d.ts" />
// Anti-tamper guards ported from the Supabase triggers (live schema 2026-12-09).
// Request hooks only run for client API calls, so trusted server code (custom routes,
// superuser scripts) bypasses them exactly like SECURITY DEFINER functions did.

// ---- profiles: guard_profile_protected_fields ----
onRecordCreateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    e.record.set("subscription_tier", "free");
    e.record.set("is_subscribed", false);
    e.record.set("gems", Math.min(e.record.getInt("gems"), 50));
    e.record.set("points", 0);
    e.record.set("level", 1);
    e.record.set("streak", 0);
  }
  e.next();
}, "profiles");

onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e) && !u.isAdmin(e)) {
    const o = e.record.original();
    const r = e.record;
    if (r.getString("user_id") !== o.getString("user_id")) u.deny("Profile owner cannot be changed");
    if (r.getString("subscription_tier") !== o.getString("subscription_tier") ||
        r.getBool("is_subscribed") !== o.getBool("is_subscribed")) {
      u.deny("Plans can only be changed through checkout");
    }
    if (r.getInt("gems") > o.getInt("gems")) u.deny("Gems can only be awarded by the game server");
    if (r.getInt("gems") < 0) u.deny("Not enough gems");
    // NOTE: points/level/streak stay client-writable to match the current app
    // (src/hooks/use-game-session.ts adds bonus points). Known weakness carried over
    // from Supabase; see docs/SECURITY.md.
  }
  e.next();
}, "profiles");

// ---- challenges: guard_challenge_updates (client may only post its own score) ----
onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const o = e.record.original();
    const r = e.record;
    const uid = e.auth ? e.auth.id : "";
    const fields = e.record.collection().fields;
    for (const f of fields) {
      const n = f.name;
      if (n === "challenger_score" || n === "opponent_score") continue;
      if ((n === "challenger_scored" || n === "opponent_scored") && r.getBool(n) === o.getBool(n)) continue;
      if (r.getString(n) !== o.getString(n)) u.deny("Only your own duel score can be changed");
    }
    const okScore = (v) => v >= 0 && v <= 100000000;
    if (r.getString("challenger_score") !== o.getString("challenger_score")) {
      if (uid !== o.getString("challenger_id") || ["open", "accepted"].indexOf(o.getString("status")) < 0 ||
          !okScore(r.getInt("challenger_score"))) u.deny("You cannot set this duel score");
    }
    if (r.getString("opponent_score") !== o.getString("opponent_score")) {
      if (uid !== o.getString("opponent_id") || o.getString("status") !== "accepted" ||
          !okScore(r.getInt("opponent_score"))) u.deny("You cannot set this duel score");
    }
    // A client posting its score (even 0) marks it as played.
    const body = e.requestInfo().body || {};
    if (body.challenger_score !== undefined) r.set("challenger_scored", true);
    if (body.opponent_score !== undefined) r.set("opponent_scored", true);
  }
  e.next();
}, "challenges");

// ---- challenges: lock_challenge_scores (applies to everyone, incl. server code) ----
// Postgres used NULL for "not played yet"; PocketBase uses the challenger_scored /
// opponent_scored flags, so a genuine score of 0 locks too.
onRecordUpdate((e) => {
  const o = e.record.original();
  const r = e.record;
  const pairs = [["challenger_score", "challenger_scored"], ["opponent_score", "opponent_scored"]];
  for (const [score, flag] of pairs) {
    if (o.getBool(flag) && (r.getInt(score) !== o.getInt(score) || !r.getBool(flag))) {
      throw new BadRequestError("This duel score was already played and locked");
    }
  }
  if (["completed", "cancelled", "expired"].indexOf(o.getString("status")) >= 0 &&
      (r.getInt("challenger_score") !== o.getInt("challenger_score") ||
       r.getInt("opponent_score") !== o.getInt("opponent_score"))) {
    throw new BadRequestError("This duel is already settled");
  }
  e.next();
}, "challenges");

// ---- collectibles: guard_collectible_writes (only the card name is editable) ----
onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const o = e.record.original();
    for (const f of e.record.collection().fields) {
      if (f.name !== "name" && e.record.getString(f.name) !== o.getString(f.name)) {
        u.deny("Only the card name can be changed");
      }
    }
  }
  e.next();
}, "collectibles");

// ---- community_games: guard_community_game_updates ----
onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e) && !u.isAdmin(e)) {
    const o = e.record.original();
    for (const f of ["status", "admin_notes", "creator_id", "plays", "html_code"]) {
      if (e.record.getString(f) !== o.getString(f)) u.deny("Only an admin can review or change a published game");
    }
  }
  e.next();
}, "community_games");

// ---- home_pets: guard_home_pet_rarity ----
onRecordCreateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const cid = e.record.getString("collectible_id");
    if (!cid) {
      e.record.set("rarity", "common");
    } else {
      let card = null;
      try { card = $app.findRecordById("collectibles", cid); } catch (_) {}
      if (!card || card.getString("user_id") !== e.record.getString("user_id")) u.deny("This card does not belong to you");
      e.record.set("rarity", card.getString("rarity"));
    }
  }
  e.next();
}, "home_pets");

onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const o = e.record.original();
    if (e.record.getString("rarity") !== o.getString("rarity") ||
        e.record.getString("collectible_id") !== o.getString("collectible_id")) {
      u.deny("A pet's rarity and card cannot be changed");
    }
  }
  e.next();
}, "home_pets");

// ---- home_pets: enforce_single_orphan_pet (applies to everyone) ----
onRecordCreate((e) => {
  if (!e.record.getString("collectible_id")) {
    const n = $app.countRecords("home_pets",
      $dbx.exp("user_id = {:u} AND collectible_id = '' AND id != {:id}",
               { u: e.record.getString("user_id"), id: e.record.id || "" }));
    if (n > 0) throw new BadRequestError("A starter pet (no collectible) already exists for this user");
  }
  e.next();
}, "home_pets");

// ---- user_active_cosmetics: may only equip items you bought (RLS WITH CHECK) ----
onRecordCreateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const n = $app.countRecords("user_purchases",
      $dbx.hashExp({ user_id: e.auth ? e.auth.id : "", item_id: e.record.getString("item_id") }));
    if (n < 1) u.deny("You don't own this item");
  }
  e.next();
}, "user_active_cosmetics");

onRecordUpdateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  if (!u.trusted(e)) {
    const n = $app.countRecords("user_purchases",
      $dbx.hashExp({ user_id: e.auth ? e.auth.id : "", item_id: e.record.getString("item_id") }));
    if (n < 1) u.deny("You don't own this item");
  }
  e.next();
}, "user_active_cosmetics");
