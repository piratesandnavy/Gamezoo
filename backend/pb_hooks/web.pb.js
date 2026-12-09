/// <reference path="../pb_data/types.d.ts" />
// Routes used by the browser: public file URLs, OAuth redirect, email verification.

// ---- Public file URLs, same shape as Supabase Storage public URLs ----
// GET /api/gz/storage/{bucket}/{path...}  ->  302 to the PocketBase file
routerAdd("GET", "/api/gz/storage/{bucket}/{path...}", (e) => {
  const bucket = e.request.pathValue("bucket");
  const path = e.request.pathValue("path");
  let rec;
  try {
    rec = $app.findFirstRecordByFilter("storage_objects", "bucket = {:b} && path = {:p}", { b: bucket, p: path });
  } catch (_) {
    return e.string(404, "Object not found");
  }
  e.response.header().set("Cache-Control", "public, max-age=300");
  return e.redirect(302, `/api/files/${rec.collection().id}/${rec.id}/${rec.getString("file")}`);
});

// Uploads must go into the uploader's own folder ("<user id>/..."), as the Supabase bucket policies required.
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const uid = e.auth ? e.auth.id : "";
    if (!uid || e.record.getString("path").indexOf(uid + "/") !== 0) throw new ForbiddenError("Uploads must go to your own folder");
  }
  e.next();
}, "storage_objects");
onRecordUpdateRequest((e) => {
  if (!e.hasSuperuserAuth()) {
    const o = e.record.original();
    if (e.record.getString("path") !== o.getString("path") || e.record.getString("bucket") !== o.getString("bucket")) {
      throw new ForbiddenError("Path cannot be changed");
    }
  }
  e.next();
}, "storage_objects");

// ---- OAuth2 redirect target (Google uses GET, Apple uses POST form_post) ----
// Register https://api.gamezoo.app/api/gz/oauth2-callback as the redirect URI at Google and Apple.
// (handlers cannot see top-level functions in JSVM, so the logic lives in lib/web.js)
routerAdd("GET", "/api/gz/oauth2-callback", (e) => require(`${__hooks}/lib/web.js`).oauthBack(e));
routerAdd("POST", "/api/gz/oauth2-callback", (e) => require(`${__hooks}/lib/web.js`).oauthBack(e));

// ---- Email confirmation link ----
routerAdd("GET", "/api/gz/verify", (e) => {
  const front = $os.getenv("FRONTEND_URL") || "https://www.gamezoo.app";
  const token = e.request.url.query().get("token");
  try {
    const user = $app.findAuthRecordByToken(token, "verification");
    if (!user.verified()) { user.setVerified(true); $app.save(user); }
    return e.redirect(302, front + "/login?verified=1");
  } catch (_) {
    return e.redirect(302, front + "/login?verified=0");
  }
});
