/// <reference path="../pb_data/types.d.ts" />
// Column defaults (PocketBase has no SQL defaults). Generated table: lib/defaults.js

// API creates: fill every default the client did not send, before access rules are checked.
onRecordCreateRequest((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  const body = e.requestInfo().body || {};
  u.applyDefaults(e.record, Object.keys(body), e.auth ? e.auth.id : "");
  e.next();
});

// Server-side creates (hooks, routes, imports): fill blank timestamps/text/json only.
onRecordCreate((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  u.applyDefaults(e.record, null, "");
  e.next();
});

// Supabase trigger update_profiles_updated_at.
onRecordUpdate((e) => {
  const u = require(`${__hooks}/lib/util.js`);
  e.record.set("updated_at", u.nowIso());
  e.next();
}, "profiles");
