// OAuth2 redirect handler used by web.pb.js
function oauthBack(e) {
  const info = e.requestInfo();
  const q = e.request.url.query();
  const get = (k) => (info.body && info.body[k]) || q.get(k) || "";
  const code = get("code"), state = get("state"), error = get("error");
  // state = base64url(JSON {n: nonce, o: site origin, p: return path}), created by the browser
  const b64dec = (s) => {
    const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let bits = 0, acc = 0, out = "";
    for (const ch of s) {
      const v = A.indexOf(ch);
      if (v < 0) continue;
      acc = (acc << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; out += String.fromCharCode((acc >> bits) & 255); }
    }
    return decodeURIComponent(escape(out)); // UTF-8 bytes -> string
  };
  let st = {};
  try { st = JSON.parse(b64dec(state)); } catch (_) { st = {}; }
  const allowed = ["https://www.gamezoo.app", "https://gamezoo.app"]
    .concat(($os.getenv("FRONTEND_ORIGINS") || "").split(",").map((s) => s.trim()).filter(Boolean));
  const origin = allowed.indexOf(st.o) >= 0 || /^http:\/\/localhost(:\d+)?$/.test(st.o || "") ? st.o : allowed[0];
  const path = typeof st.p === "string" && /^\/(?!\/)/.test(st.p) ? st.p : "/";
  const sep = path.indexOf("?") >= 0 ? "&" : "?";
  const params = error ? "oauth_error=" + encodeURIComponent(error)
    : "oauth_code=" + encodeURIComponent(code) + "&oauth_state=" + encodeURIComponent(state);
  return e.redirect(302, origin + path + sep + params);
}

module.exports = { oauthBack };
