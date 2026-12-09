"""End-to-end checks of the ported Edge Functions (/api/gz/fn/*).

ONLY run against a FRESH scratch instance started with:
  STRIPE_WEBHOOK_SECRET=whsec_test  PUSH_SHARED_SECRET=<s>  PUSH_URL=<push service>  (AI_API_KEY and STRIPE_SECRET_KEY unset)
  PB_URL=... PB_SU_EMAIL=... PB_SU_PASSWORD=... python3 backend/tests/e2e_functions.py
No external service is contacted (Stripe/AI keys are deliberately unset).
"""
import hashlib, hmac, json, os, time, urllib.request, urllib.error

BASE = os.environ.get("PB_URL", "http://127.0.0.1:8090")
results = []


def call(method, path, body=None, token=None, headers=None, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.Request(BASE + path, data=data, method=method)
    r.add_header("Content-Type", "application/json")
    for k, v in (headers or {}).items():
        r.add_header(k, v)
    if token:
        r.add_header("Authorization", token)
    try:
        with urllib.request.urlopen(r) as resp:
            return resp.status, resp.headers, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read()


def j(b):
    try:
        return json.loads(b)
    except Exception:
        return {}


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))


def login(email, pw, coll="users"):
    s, h, b = call("POST", f"/api/collections/{coll}/auth-with-password", {"identity": email, "password": pw})
    d = j(b)
    return d.get("token"), d.get("record", {}).get("id")


su, _ = login(os.environ["PB_SU_EMAIL"], os.environ["PB_SU_PASSWORD"], "_superusers")
call("POST", "/api/collections/users/records", {"email": "fn@example.test", "password": "Player-Pass-1", "passwordConfirm": "Player-Pass-1", "verified": True}, su)
A, aid = login("fn@example.test", "Player-Pass-1")

# ---- Stripe
s, h, b = call("POST", "/api/gz/fn/create-gem-payment", {"priceId": "price_x"})
check("checkout requires sign-in", s == 500 and j(b).get("error") == "User not authenticated", (s, b))
s, h, b = call("POST", "/api/gz/fn/create-gem-payment", {"priceId": "price_x"}, A)
check("checkout reports missing Stripe key (no call made)", s == 500 and "STRIPE_SECRET_KEY" in j(b).get("error", ""), (s, b))

payload = json.dumps({"type": "payment_intent.created", "data": {"object": {}}})
s, h, b = call("POST", "/api/gz/fn/stripe-gem-webhook", raw=payload.encode())
check("webhook rejects missing signature", s == 400 and j(b).get("error") == "No signature", (s, b))
s, h, b = call("POST", "/api/gz/fn/stripe-gem-webhook", raw=payload.encode(), headers={"Stripe-Signature": f"t={int(time.time())},v1=deadbeef"})
check("webhook rejects bad signature", s == 400 and j(b).get("error") == "Invalid signature", (s, b))
t = int(time.time())
sig = hmac.new(b"whsec_test", f"{t}.{payload}".encode(), hashlib.sha256).hexdigest()
s, h, b = call("POST", "/api/gz/fn/stripe-gem-webhook", raw=payload.encode(), headers={"Stripe-Signature": f"t={t},v1={sig}"})
check("webhook accepts a correctly signed event", s == 200 and j(b) == {"received": True}, (s, b))
old = t - 1000
sig_old = hmac.new(b"whsec_test", f"{old}.{payload}".encode(), hashlib.sha256).hexdigest()
s, h, b = call("POST", "/api/gz/fn/stripe-gem-webhook", raw=payload.encode(), headers={"Stripe-Signature": f"t={old},v1={sig_old}"})
check("webhook rejects replayed (old) events", s == 400, (s, b))
gp = json.dumps({"type": "checkout.session.completed", "data": {"object": {"id": "cs_1", "metadata": {"type": "other"}}}})
sig = hmac.new(b"whsec_test", f"{t}.{gp}".encode(), hashlib.sha256).hexdigest()
s, h, b = call("POST", "/api/gz/fn/stripe-gem-webhook", raw=gp.encode(), headers={"Stripe-Signature": f"t={t},v1={sig}"})
check("webhook ignores non-gem purchases", s == 200 and j(b) == {"received": True}, (s, b))

# ---- AI
s, h, b = call("POST", "/api/gz/fn/spark-idea", {"idea": "chess on the moon"})
check("spark-idea requires sign-in", s == 401 and j(b).get("error") == "Sign in required", (s, b))
s, h, b = call("POST", "/api/gz/fn/spark-idea", {"idea": "hi"}, A)
check("spark-idea validates idea", s == 400 and j(b).get("error") == "Idea too short", (s, b))
s, h, b = call("POST", "/api/gz/fn/spark-idea", {"idea": "chess on the moon"}, A)
check("spark-idea reports AI switched off (503)", s == 503 and "temporarily unavailable" in j(b).get("error", ""), (s, b))
s, h, b = call("POST", "/api/gz/fn/generate-quiz", {"count": 5}, A)
check("generate-quiz reports AI switched off (503)", s == 503 and "temporarily unavailable" in j(b).get("error", ""), (s, b))
s, h, b = call("POST", "/api/gz/fn/generate-game", {"prompt": "a long enough game prompt"}, A)
check("generate-game needs Pro/Ultra", s == 403 and j(b).get("error") == "Pro or Ultra subscription required", (s, b))

# ---- share page + image
s, h, b = call("GET", "/api/collections/profiles/records", token=A)
call("POST", "/api/collections/challenges/records", {"game_id": "tetris", "challenger_id": aid, "challenge_slug": "fn-tetris-1",
     "challenger_score": 1234, "challenger_scored": True, "wager_gems": 10, "wager_label": "<b>pizza</b>"}, su)
s, h, b = call("GET", "/api/gz/fn/challenge-share?slug=fn-tetris-1")
html = b.decode()
check("share page has OG tags and redirect", s == 200 and 'og:image' in html and "scored 1234" in html and "/challenge/fn/tetris" in html, html[:300])
check("share page escapes user text", "<b>pizza</b>" not in html and "&lt;b&gt;pizza" in html)
s, h, b = call("GET", "/api/gz/fn/challenge-share?slug=missing")
check("share page 404 for unknown slug", s == 404)
s, h, b = call("GET", "/api/gz/fn/challenge-og-image?slug=fn-tetris-1")
check("og image is an SVG scorecard", s == 200 and h.get("Content-Type", "").startswith("image/svg+xml") and b"1234" in b, (s, h.get("Content-Type")))

# ---- daily reminder
s, h, b = call("POST", "/api/gz/fn/send-daily-reminder", {}, A)
check("reminder trigger is superuser-only", s == 401)
s, h, b = call("POST", "/api/gz/fn/send-daily-reminder", {}, su)
check("reminder with no subscriptions", j(b).get("message") == "No subscriptions found", b)
call("POST", "/api/collections/push_subscriptions/records",
     {"user_id": aid, "endpoint": "https://fcm.googleapis.com/fcm/send/fake", "p256dh": "BKf", "auth": "x"}, su)
s, h, b = call("POST", "/api/collections/push_subscriptions/records",
     {"user_id": aid, "endpoint": "https://evil.example.test/x", "p256dh": "BKf", "auth": "x"}, su)
check("non-push-service endpoints cannot be stored", s == 400, (s, b))
s, h, b = call("POST", "/api/gz/fn/send-daily-reminder", {}, su)
d = j(b)
# the fake subscription keys are invalid, so the push service reports a failure (no network used)
check("reminder reaches the push service", s == 200 and d.get("sent") == 0 and d.get("failed") == 1, d)

ok = sum(1 for r in results if r[1])
for n, p, d in results:
    print(("PASS " if p else "FAIL ") + n + ("" if p else f"  -> {d}"))
print(f"\n{ok}/{len(results)} passed")

import sys
sys.exit(0 if ok == len(results) else 1)
