// Verifies backend/push/server.mjs crypto without network:
// 1) RFC 8291 encryption round-trips (decrypted by a simulated browser),
// 2) the VAPID JWT verifies against the public key,
// 3) a broadcast against a local fake push service returns stale ids for 410.
//   node backend/tests/push_crypto_test.mjs
import crypto from "node:crypto";
import http from "node:http";
import { encrypt, vapidKey, vapidHeader, broadcast } from "../push/server.mjs";

let pass = 0, fail = 0;
const check = (name, ok, d = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : " -> " + d}`); };
const b64u = (b) => Buffer.from(b).toString("base64url");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();

// --- simulated browser subscription
const ua = crypto.createECDH("prime256v1"); ua.generateKeys();
const auth = crypto.randomBytes(16);
const msg = JSON.stringify({ title: "🎮 Daily Challenge is Live!", url: "/?daily=true" });
const blob = encrypt(msg, b64u(ua.getPublicKey()), b64u(auth));

// --- browser-side decryption (RFC 8291 section 3)
const salt = blob.subarray(0, 16), idlen = blob[20], asPub = blob.subarray(21, 21 + idlen), ct = blob.subarray(21 + idlen);
const shared = ua.computeSecret(asPub);
const ikm = hmac(hmac(auth, shared), Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPub, Buffer.from([1])]));
const prk = hmac(salt, ikm);
const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
const d = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
d.setAuthTag(ct.subarray(ct.length - 16));
const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
check("aes128gcm payload decrypts in the browser", plain.subarray(0, -1).toString() === msg && plain[plain.length - 1] === 2);
check("record size header is 4096", blob.readUInt32BE(16) === 4096);

// --- VAPID
const server = crypto.createECDH("prime256v1"); server.generateKeys();
const pubB64 = b64u(server.getPublicKey()), privB64 = b64u(server.getPrivateKey());
const key = vapidKey(pubB64, privB64);
const hdr = vapidHeader("https://fcm.googleapis.com/fcm/send/abc", "mailto:test@example.test", pubB64, key);
const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(hdr);
const [h, c, s] = jwt.split(".");
const pubKey = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(server.getPublicKey().subarray(1, 33)), y: b64u(server.getPublicKey().subarray(33)) }, format: "jwk" });
const ok = crypto.verify("sha256", Buffer.from(`${h}.${c}`), { key: pubKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"));
const claims = JSON.parse(Buffer.from(c, "base64url"));
check("VAPID JWT signature verifies", ok);
check("VAPID claims (aud origin, sub, exp)", claims.aud === "https://fcm.googleapis.com" && claims.sub === "mailto:test@example.test" && claims.exp > Date.now() / 1000);
check("VAPID k= is the public key", k === pubB64);

// --- broadcast against a fake push service
const fake = http.createServer((req, res) => {
  let n = 0; req.on("data", (x) => (n += x.length)); req.on("end", () => {
    const okHdr = req.headers["content-encoding"] === "aes128gcm" && /^vapid t=/.test(req.headers.authorization || "") && req.headers.ttl === "86400";
    res.writeHead(req.url === "/gone" ? 410 : okHdr && n > 100 ? 201 : 400); res.end();
  });
});
await new Promise((r) => fake.listen(0, r));
const base = `http://127.0.0.1:${fake.address().port}`;
const sub = { p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) };
const out = await broadcast({ subscriptions: [{ id: "a", endpoint: `${base}/ok`, ...sub }, { id: "b", endpoint: `${base}/gone`, ...sub }],
                              payload: msg, ttl: 86400 }, { subject: "mailto:t@example.test", publicKey: pubB64, key });
fake.close();
check("broadcast: 1 sent, 1 failed, expired id reported", out.sent === 1 && out.failed === 1 && out.staleIds.join() === "b", JSON.stringify(out));
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
