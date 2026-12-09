/// <reference path="../pb_data/types.d.ts" />
// Server-side side effects ported from Supabase triggers.
// During the one-time data import set GAMEZOO_IMPORT=1 so historical rows
// do not re-award points/gems or create duplicate profiles.

// ---- handle_new_user: create a profile for every new account ----
onRecordAfterCreateSuccess((e) => {
  if ($os.getenv("GAMEZOO_IMPORT") === "1") return e.next();
  const u = require(`${__hooks}/lib/util.js`);
  const uid = e.record.id;
  if ($app.countRecords("profiles", $dbx.hashExp({ user_id: uid })) === 0) {
    const col = $app.findCollectionByNameOrId("profiles");
    const p = new Record(col);
    u.applyDefaults(p, [], uid); // all Supabase defaults first: gems 50, level 1, tier free...
    const email = e.record.getString("email");
    p.set("user_id", uid);
    p.set("username", e.record.getString("name") || (email ? email.split("@")[0] : ""));
    $app.save(p);
  }
  e.next();
}, "users");

// ---- update_profile_on_session: points, level, streak, capped gems ----
onRecordAfterCreateSuccess((e) => {
  if ($os.getenv("GAMEZOO_IMPORT") === "1") return e.next();
  const u = require(`${__hooks}/lib/util.js`);
  const s = e.record;
  const uid = s.getString("user_id");

  const proposed = (rec) => {
    const md = u.jsonOf(rec, "metadata") || {};
    let g = md.gems_awarded;
    g = (g === undefined || g === null) ? Math.trunc(rec.getInt("score") / 100) : parseInt(g, 10);
    if (isNaN(g)) g = 0;
    return Math.min(50, Math.max(0, g));
  };

  $app.runInTransaction((tx) => {
    let profile;
    try { profile = tx.findFirstRecordByFilter("profiles", "user_id = {:u}", { u: uid }); } catch (_) { return; }

    const today = u.todayUtc().slice(0, 10);
    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    const prev = profile.getString("last_played_at").slice(0, 10);
    let streak = profile.getInt("streak");
    if (!prev || prev < today) streak = prev === yesterday ? streak + 1 : 1;

    const points = profile.getInt("points") + Math.max(0, Math.min(s.getInt("score"), 100000000));
    const level = Math.max(1, Math.floor(points / 1000) + 1);

    // 50 per run, 100 per game and 500 overall per rolling 24 hours
    const recent = tx.findRecordsByFilter("game_sessions",
      "user_id = {:u} && id != {:id} && played_at > {:since}", "", 0, 0,
      { u: uid, id: s.id, since: u.nowIso(-24 * 3600 * 1000) });
    let usedGame = 0, usedTotal = 0;
    for (const r of recent) {
      const g = proposed(r);
      usedTotal += g;
      if (r.getString("game_id") === s.getString("game_id")) usedGame += g;
    }
    const earned = Math.max(0, Math.min(proposed(s), 100 - usedGame, 500 - usedTotal));

    profile.set("points", points);
    profile.set("level", level);
    profile.set("streak", streak);
    profile.set("gems", profile.getInt("gems") + earned);
    profile.set("last_played_at", u.todayUtc());
    tx.save(profile);
  });
  e.next();
}, "game_sessions");

// ---- has_role(): keep users.is_admin in sync with user_roles ----
onRecordAfterCreateSuccess((e) => {
  const uid = e.record.getString("user_id");
  const n = $app.countRecords("user_roles", $dbx.hashExp({ user_id: uid, role: "admin" }));
  try { const usr = $app.findRecordById("users", uid); usr.set("is_admin", n > 0); $app.save(usr); } catch (_) {}
  e.next();
}, "user_roles");
onRecordAfterUpdateSuccess((e) => {
  for (const uid of [e.record.getString("user_id"), e.record.original().getString("user_id")]) {
    const n = $app.countRecords("user_roles", $dbx.hashExp({ user_id: uid, role: "admin" }));
    try { const usr = $app.findRecordById("users", uid); usr.set("is_admin", n > 0); $app.save(usr); } catch (_) {}
  }
  e.next();
}, "user_roles");
onRecordAfterDeleteSuccess((e) => {
  const uid = e.record.getString("user_id");
  const n = $app.countRecords("user_roles", $dbx.hashExp({ user_id: uid, role: "admin" }));
  try { const usr = $app.findRecordById("users", uid); usr.set("is_admin", n > 0); $app.save(usr); } catch (_) {}
  e.next();
}, "user_roles");
