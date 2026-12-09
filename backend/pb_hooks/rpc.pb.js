/// <reference path="../pb_data/types.d.ts" />
// POST /api/gz/rpc/{fn}  - replacement for supabase.rpc(fn, args).
// Body: the same named arguments as before (JSON). Response: the function result as JSON.
// Errors: HTTP 400 {"message": "..."} with the original Postgres error text, unchanged.
routerAdd("POST", "/api/gz/rpc/{fn}", (e) => {
  const { F } = require(`${__hooks}/lib/rpc.js`);
  const name = e.request.pathValue("fn");
  const fn = F[name];
  if (!fn) throw new NotFoundError("Unknown function");
  const args = e.requestInfo().body || {};
  const auth = e.auth;
  let result = null;
  try {
    $app.runInTransaction((tx) => {
      const ctx = {
        app: tx,
        uid: auth && auth.collection().name === "users" ? auth.id : "",
        admin: !!(auth && auth.collection().name === "users" && auth.getBool("is_admin")),
        superuser: e.hasSuperuserAuth(),
      };
      result = fn(ctx, args);
    });
  } catch (err) {
    const m = /__gz__(.*)$/.exec(String(err && err.message ? err.message : err));
    if (m) return e.json(400, { message: m[1], status: 400, data: {} });
    throw err;
  }
  return e.json(200, result === undefined ? null : result);
});
