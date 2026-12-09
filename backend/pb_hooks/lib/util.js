// Shared helpers for GameZoo pb_hooks (PocketBase v0.40 JSVM, CommonJS).
// JSVM handlers cannot see top-level variables, so every handler `require`s this file.

const DEFAULTS = require(`${__hooks}/lib/defaults.js`);

function nowIso(offsetMs) {
  // PocketBase date format: "2006-01-02 15:04:05.000Z"
  return new Date(Date.now() + (offsetMs || 0)).toISOString().replace("T", " ");
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10) + " 00:00:00.000Z";
}

function resolveToken(v, authId) {
  if (v === "@now") return nowIso();
  if (v === "@now+24h") return nowIso(24 * 3600 * 1000);
  if (v === "@today") return todayUtc();
  if (v === "@auth") return authId || undefined;
  return v;
}

function isBlank(record, key) {
  const s = record.getString(key);
  return s === "" || s === "null";
}

/**
 * Apply Supabase column defaults.
 * - bodyKeys = array of keys the client sent  -> fill every default the client did not send.
 * - bodyKeys = null (server/model level)       -> only fill blank text/date/json values;
 *   numeric/bool defaults are never guessed because 0/false may be intentional.
 */
function applyDefaults(record, bodyKeys, authId) {
  const defs = DEFAULTS[record.collection().name];
  if (!defs) return;
  for (const key in defs) {
    const raw = defs[key];
    if (bodyKeys) {
      if (bodyKeys.indexOf(key) >= 0) continue;
    } else {
      if (typeof raw === "number" || typeof raw === "boolean") continue;
      if (!isBlank(record, key)) continue;
    }
    const v = resolveToken(raw, authId);
    if (v !== undefined) record.set(key, v);
  }
}

function jsonOf(record, key) {
  try {
    const s = record.getString(key);
    return s && s !== "null" ? JSON.parse(s) : null;
  } catch (_) {
    return null;
  }
}

function isAdmin(e) {
  return !!(e.auth && e.auth.getBool("is_admin"));
}

function trusted(e) {
  // Superusers (dashboard / migration scripts) bypass client guards,
  // mirroring Supabase's "current_user NOT IN (authenticated, anon)" escape hatch.
  return e.hasSuperuserAuth();
}

function deny(msg) {
  throw new BadRequestError(msg);
}

module.exports = { applyDefaults, nowIso, todayUtc, jsonOf, isAdmin, trusted, deny };
