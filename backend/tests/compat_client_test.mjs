// Integration test for src/integrations/pocketbase/compat.ts (the Supabase-compatible client)
// against a running PocketBase. Node 22:
//   PB_URL=http://127.0.0.1:8099 PB_SU_EMAIL=.. PB_SU_PASSWORD=.. \
//   node --experimental-transform-types --experimental-eventsource backend/tests/compat_client_test.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "../../src/integrations/pocketbase");
const PB = process.env.PB_URL;

// --- minimal browser globals
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window = { location: { origin: "https://www.gamezoo.app", pathname: "/", search: "", hash: "", href: "https://www.gamezoo.app/", assign() {} },
                      history: { replaceState() {} }, dispatchEvent() {} };

// --- load the TypeScript module with the API URL pointed at the test server
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "compat-"));
fs.writeFileSync(path.join(tmp, "schema.ts"), fs.readFileSync(path.join(src, "schema.ts"), "utf8"));
fs.writeFileSync(path.join(tmp, "compat.ts"), fs.readFileSync(path.join(src, "compat.ts"), "utf8")
  .replace('from "./schema"', 'from "./schema.ts"')
  .replace(/const API = .*;/, `const API = ${JSON.stringify(PB)};`)
  .replace("if (typeof window !== \"undefined\") { completeOAuth()", "if (false) { completeOAuth()"));
const { supabase } = await import(path.join(tmp, "compat.ts"));

let pass = 0, fail = 0;
const check = (name, ok, d = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : " -> " + JSON.stringify(d)}`); };
const su = await (await fetch(`${PB}/api/collections/_superusers/auth-with-password`, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ identity: process.env.PB_SU_EMAIL, password: process.env.PB_SU_PASSWORD }) })).json();
const asSu = (m, p, b) => fetch(PB + p, { method: m, headers: { Authorization: su.token, "Content-Type": "application/json" }, body: b ? JSON.stringify(b) : undefined }).then((r) => r.json());

// ---------------- auth
const events = [];
supabase.auth.onAuthStateChange((ev) => events.push(ev));
let r = await supabase.auth.signUp({ email: "shim@example.test", password: "Player-Pass-1", options: { data: { username: "shimmy" } } });
check("signUp creates account without session (email confirmation)", !r.error && r.data.user && r.data.session === null, r);
r = await supabase.auth.signInWithPassword({ email: "shim@example.test", password: "Player-Pass-1" });
check("unconfirmed sign-in rejected", r.error && r.error.message === "Email not confirmed", r.error);
await asSu("PATCH", `/api/collections/users/records/${(await asSu("GET", "/api/collections/users/records?filter=" + encodeURIComponent('email="shim@example.test"'))).items[0].id}`, { verified: true });
r = await supabase.auth.signInWithPassword({ email: "shim@example.test", password: "Player-Pass-1" });
const uid = r.data.user?.id;
check("sign-in returns user + session", !r.error && uid && r.data.session.access_token, r.error);
check("auth events fired", events.includes("INITIAL_SESSION") && events.includes("SIGNED_IN"), events);
const { data: { session } } = await supabase.auth.getSession();
check("getSession", session?.user?.id === uid);
check("user_metadata.username from sign-up", session.user.user_metadata.username === "shimmy", session.user.user_metadata);

// ---------------- select / single / maybeSingle
let { data: prof, error } = await supabase.from("profiles").select("*").eq("user_id", uid).single();
check("profile single()", !error && prof.username === "shimmy" && prof.gems === 50, error || prof);
check("dates are ISO strings", typeof prof.created_at === "string" && prof.created_at.includes("T"), prof.created_at);
check("nullable columns come back as null", prof.last_played_at === null, prof.last_played_at);
r = await supabase.from("profiles").select("*").eq("user_id", "nope").maybeSingle();
check("maybeSingle() with no row -> null", r.data === null && !r.error, r);
r = await supabase.from("profiles").select("*").eq("user_id", "nope").single();
check("single() with no row -> PGRST116", r.error?.code === "PGRST116", r.error);
r = await supabase.from("profiles").select("username, gems").eq("user_id", uid).single();
check("column selection", JSON.stringify(Object.keys(r.data).sort()) === '["gems","username"]', r.data);

// ---------------- update (guards still apply)
r = await supabase.from("profiles").update({ gems: 999 }).eq("user_id", uid);
check("tampering blocked with error", !!r.error, r);
r = await supabase.from("profiles").update({ username: "shim2" }).eq("user_id", uid).select().single();
check("update + select().single()", !r.error && r.data.username === "shim2", r);

// ---------------- rpc
r = await supabase.rpc("grant_collectible", { _source: "guest-hatch", _species: "nope" });
check("rpc returns data", r.data?.error === "invalid_species", r);
r = await supabase.rpc("accept_challenge", { _challenge_id: "missing" });
check("rpc error message verbatim", r.error?.message === "Challenge not found", r.error);
r = await supabase.rpc("get_hidden_game_ids");
check("rpc setof -> array", Array.isArray(r.data), r);

// ---------------- insert / count / like / is / or / in
r = await supabase.from("home_pets").insert({ user_id: uid, species: "cat", emoji: "🐱", is_active: true }).select().single();
check("insert().select().single()", !r.error && r.data.species === "cat" && r.data.seized_at === null, r.error || r.data);
const petId = r.data?.id;
r = await supabase.from("home_pets").select("*", { count: "exact", head: true }).eq("user_id", uid);
check("count exact + head", r.count === 1 && r.data === null, r);
r = await supabase.from("home_pets").select("id").eq("user_id", uid).eq("is_active", true).is("seized_at", null);
check("is(null) filter", r.data?.length === 1, r);
r = await supabase.from("home_pets").select("id").eq("user_id", uid).or("seized_at.not.is.null,donated_at.not.is.null");
check("or() with not.is.null", r.data?.length === 0, r);
const ch = await supabase.rpc("create_challenge", { _game_id: "tetris", _wager: 0, _slug: "shim-tetris-1" });
r = await supabase.from("challenges").select("*").or(`challenger_id.eq.${uid},opponent_id.eq.${uid}`).in("status", ["open", "accepted"]);
check("or() + in() on challenges", r.data?.length === 1 && r.data[0].id === ch.data, r);
check("unplayed duel score is null", r.data?.[0]?.challenger_score === null && r.data?.[0]?.opponent_id === null, r.data?.[0]);
r = await supabase.from("challenges").select("id").like("challenge_slug", "shim-tetris-%");
check("like()", r.data?.length === 1, r);
r = await supabase.from("challenges").select("id").gte("created_at", new Date(Date.now() - 3600e3).toISOString());
check("gte() with ISO timestamp", r.data?.length === 1, r);
r = await supabase.from("challenges").select("id").gte("created_at", new Date(Date.now() + 3600e3).toISOString());
check("gte() future timestamp excludes", r.data?.length === 0, r);

// ---------------- embedded select (join) + range + order
const item = await asSu("POST", "/api/collections/gem_store_items/records", { name: "Hat", category: "cosmetic", cost: 5, metadata: { overlay: "hat" }, sub_category: "head" });
await supabase.rpc("purchase_store_item", { _item_id: item.id });
r = await supabase.from("user_purchases").select("item_id, gem_store_items!inner(metadata, sub_category)").eq("user_id", uid);
check("embedded select via relation", r.data?.[0]?.gem_store_items?.metadata?.overlay === "hat" && r.data[0].item_id === item.id, r);
const res = await asSu("POST", "/api/collections/zoo_residents/records", { original_owner_id: uid, species: "owl", emoji: "🦉", name: "Hoot" });
for (let i = 0; i < 3; i++) await asSu("POST", "/api/collections/zoo_postcards/records", { resident_id: res.id, owner_id: uid, message: `m${i}` });
r = await supabase.from("zoo_postcards").select("id, message, created_at, read, zoo_residents(name, emoji, species)")
  .eq("owner_id", uid).order("created_at", { ascending: false }).order("id").range(1, 2);
check("range() + order + embedded", r.data?.length === 2 && r.data[0].zoo_residents?.name === "Hoot", r);

// ---------------- upsert + delete
const sub = { user_id: uid, endpoint: "https://fcm.googleapis.com/fcm/send/x1", p256dh: "k1", auth: "a1" };
let r2;
r = await supabase.from("push_subscriptions").upsert(sub, { onConflict: "user_id,endpoint" });
r2 = await supabase.from("push_subscriptions").upsert({ ...sub, p256dh: "k2" }, { onConflict: "user_id,endpoint" });
// Supabase had no UPDATE policy on push_subscriptions either, so re-upserting failed there too.
check("push subscription upsert: insert ok, update refused (as on Supabase)", !r.error && !!r2.error, { r, r2 });
r = await supabase.from("game_ratings").upsert({ user_id: uid, game_id: "snake", rating: 3 }, { onConflict: "user_id,game_id" });
r2 = await supabase.from("game_ratings").upsert({ user_id: uid, game_id: "snake", rating: 5 }, { onConflict: "user_id,game_id" });
const rt = await supabase.from("game_ratings").select("rating").eq("user_id", uid).eq("game_id", "snake");
check("rating upsert inserts then updates", !r.error && !r2.error && rt.data.length === 1 && rt.data[0].rating === 5, { r, r2, rt });
r = await supabase.from("push_subscriptions").delete().eq("user_id", uid);
const left = await supabase.from("push_subscriptions").select("id").eq("user_id", uid);
check("delete().eq()", !r.error && left.data.length === 0, left);
r = await supabase.from("game_ratings").insert({ user_id: uid, game_id: "tetris", rating: 4 });
r2 = await supabase.from("game_ratings").insert({ user_id: uid, game_id: "tetris", rating: 5 });
check("unique violation maps to code 23505", r2.error?.code === "23505", r2.error);

// ---------------- game_state id mapping
r = await supabase.from("game_state").select("*").eq("id", 1).single();
check("game_state id=1 maps to state_key", r.data?.id === 1 && r.data.rock_col === 4, r);

// ---------------- realtime
const got = [];
const chan = supabase.channel(`duel-chat-${ch.data}`).on("postgres_changes",
  { event: "INSERT", schema: "public", table: "duel_messages", filter: `challenge_id=eq.${ch.data}` }, (p) => got.push(p)).subscribe();
await new Promise((res) => setTimeout(res, 1500));
r = await supabase.from("duel_messages").insert({ challenge_id: ch.data, body: "gg wp" });
for (let i = 0; i < 30 && !got.length; i++) await new Promise((res) => setTimeout(res, 200));
check("realtime INSERT delivered", got.length === 1 && got[0].new.body === "gg wp" && got[0].eventType === "INSERT", { got, err: r.error });
await supabase.removeChannel(chan);

// ---------------- storage
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==", "base64");
r = await supabase.storage.from("avatars").upload(`${uid}/avatar.png`, new Blob([png], { type: "image/png" }), { upsert: true, contentType: "image/png" });
check("storage upload", !r.error, r.error);
r = await supabase.storage.from("avatars").upload(`${uid}/avatar.png`, new Blob([png], { type: "image/png" }), { upsert: true, contentType: "image/png" });
check("storage upsert", !r.error, r.error);
const url = supabase.storage.from("avatars").getPublicUrl(`${uid}/avatar.png`).data.publicUrl;
const fileRes = await fetch(url);
check("public URL serves the file", fileRes.status === 200 && Buffer.from(await fileRes.arrayBuffer()).equals(png), fileRes.status);

// ---------------- functions
r = await supabase.functions.invoke("spark-idea", { body: { idea: "chess but in space" } });
check("functions.invoke error surfaces message", r.error && /temporarily unavailable/.test(r.error.message), r);

// ---------------- sign out
await supabase.auth.signOut();
r = await supabase.from("profiles").select("*");
check("after sign-out nothing visible", r.data?.length === 0, r);

fs.rmSync(tmp, { recursive: true });
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
