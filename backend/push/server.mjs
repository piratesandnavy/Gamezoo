// GameZoo web-push sender. Node 22, built-in modules only (no npm install).
// Internal service: reachable only on the Docker network, called by PocketBase.
//   POST /broadcast  Authorization: Bearer $PUSH_SHARED_SECRET
//        {subscriptions:[{id,endpoint,p256dh,auth}], payload:string, ttl:number}
//   ->   {sent, failed, staleIds}
// Implements RFC 8291 (aes128gcm message encryption) and RFC 8292 (VAPID).
import http from "node:http";
import crypto from "node:crypto";

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const unb64u = (s) => Buffer.from(String(s).trim(), "base64url");

export function vapidKey(publicKeyB64u, privateKeyB64u) {
  const pub = unb64u(publicKeyB64u);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("VAPID public key must be 65-byte uncompressed P-256");
  return crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", d: b64u(unb64u(privateKeyB64u)), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: "jwk",
  });
}

export function vapidHeader(endpoint, subject, publicKeyB64u, key, nowSec = Math.floor(Date.now() / 1000)) {
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSec + 12 * 3600, sub: subject }));
  const sig = crypto.sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${publicKeyB64u}`;
}

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

export function encrypt(payload, p256dhB64u, authB64u, { salt = crypto.randomBytes(16), ecdh } = {}) {
  const uaPublic = unb64u(p256dhB64u);
  const authSecret = unb64u(authB64u);
  const as = ecdh || crypto.createECDH("prime256v1");
  if (!ecdh) as.generateKeys();
  const asPublic = as.getPublicKey();
  const shared = as.computeSecret(uaPublic);
  const prkKey = hmac(authSecret, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from("Content-Encoding: aes128gcm\0"), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from("Content-Encoding: nonce\0"), Buffer.from([1])])).subarray(0, 12);
  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

async function sendOne(sub, payload, ttl, cfg) {
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      TTL: String(ttl),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      Authorization: vapidHeader(sub.endpoint, cfg.subject, cfg.publicKey, cfg.key),
    },
    body: encrypt(payload, sub.p256dh, sub.auth),
  });
  return { status: res.status, body: await res.text().catch(() => "") };
}

export async function broadcast({ subscriptions, payload, ttl = 86400 }, cfg) {
  let sent = 0, failed = 0;
  const staleIds = [];
  for (const sub of subscriptions || []) {
    try {
      const r = await sendOne(sub, payload, ttl, cfg);
      if (r.status >= 200 && r.status < 300) { sent++; continue; }
      failed++;
      // 404/410 = expired; 403 / VapidPkHashMismatch = subscribed with a different key (unrecoverable)
      if (r.status === 404 || r.status === 410 || r.status === 403 || r.body.includes("VapidPkHashMismatch")) staleIds.push(sub.id);
      console.error(`push failed ${sub.id}: ${r.status} ${r.body.slice(0, 200)}`);
    } catch (e) {
      failed++;
      console.error(`push error ${sub.id}: ${e.message}`);
    }
  }
  return { sent, failed, staleIds };
}

function start() {
  const secret = process.env.PUSH_SHARED_SECRET;
  const cfg = {
    subject: process.env.VAPID_SUBJECT || "mailto:nex3info@gmail.com",
    publicKey: (process.env.VAPID_PUBLIC_KEY || "").trim(),
    key: vapidKey(process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY),
  };
  if (!secret) throw new Error("PUSH_SHARED_SECRET missing");
  const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/health") { res.writeHead(200); return res.end("ok"); }
    if (req.method !== "POST" || req.url !== "/broadcast") { res.writeHead(404); return res.end(); }
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    const a = Buffer.from(token), b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { res.writeHead(401); return res.end(); }
    let raw = "";
    for await (const chunk of req) { raw += chunk; if (raw.length > 5e6) { res.writeHead(413); return res.end(); } }
    try {
      const out = await broadcast(JSON.parse(raw), cfg);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
  });
  server.listen(8787, "0.0.0.0", () => console.log("push service on :8787"));
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) start();
