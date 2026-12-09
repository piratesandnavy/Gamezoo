/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Supabase-compatible client backed by PocketBase.
 *
 * GameZoo was written against supabase-js. This module implements the subset of
 * that API the app uses (query builder, rpc, functions.invoke, auth, storage,
 * realtime) on top of the PocketBase REST API, so the ~400 existing call sites
 * keep working unchanged. Uses only browser built-ins (fetch, EventSource).
 *
 * Differences from Postgres are absorbed here:
 *  - PocketBase stores NULL text/date/relation values as "" -> converted back to null
 *    for columns that were nullable (see ./schema.ts, generated from the live schema).
 *  - Dates come back as ISO strings ("2026-12-09T19:00:00.000Z").
 *  - game_state's integer key `id` is stored as `state_key`.
 *  - Duel scores use challenger_scored / opponent_scored flags for "not played yet".
 */
import { NULLABLE, RELATIONS } from "./schema";

const API = (import.meta as any).env?.VITE_POCKETBASE_URL?.replace(/\/$/, "") || "https://api.gamezoo.app";
const STORE_KEY = "gz_pb_auth";
const OAUTH_KEY = "gz_pb_oauth";

type Err = { message: string; code?: string; details?: any; hint?: string; status?: number };
type Result<T = any> = { data: T; error: Err | null; count?: number | null; status?: number };

// ------------------------------------------------------------------ http
function authToken(): string {
  return session?.access_token || "";
}

async function http(method: string, path: string, body?: any, extraHeaders?: Record<string, string>) {
  const headers: Record<string, string> = { ...(extraHeaders || {}) };
  const tok = authToken();
  if (tok) headers.Authorization = tok;
  let payload: any = undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(API + path, { method, headers, body: payload });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { ok: res.ok, status: res.status, json, res };
}

function pbError(r: { status: number; json: any }): Err {
  const j = r.json || {};
  const fields = j.data && typeof j.data === "object" ? j.data : {};
  const notUnique = Object.values(fields).some((f: any) => f?.code === "validation_not_unique");
  const firstField = Object.keys(fields)[0];
  const detail = firstField ? `${firstField}: ${fields[firstField]?.message || "invalid"}` : "";
  return {
    message: (notUnique ? "duplicate key value violates unique constraint" : j.message || `Request failed (${r.status})`) + (detail && !notUnique ? ` (${detail})` : ""),
    code: notUnique ? "23505" : r.status === 404 ? "PGRST116" : String(r.status),
    details: fields,
    status: r.status,
  };
}

// ------------------------------------------------------------------ value mapping
const PB_DATE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

function toPbDate(v: string): string {
  const d = new Date(v);
  return isNaN(d.getTime()) ? v : d.toISOString().replace("T", " ");
}

function colName(table: string, col: string): string {
  return table === "game_state" && col === "id" ? "state_key" : col;
}

/** PocketBase record -> Postgres-shaped row */
export function fromPb(table: string, rec: any): any {
  if (!rec || typeof rec !== "object") return rec;
  const out: any = {};
  for (const k of Object.keys(rec)) {
    if (k === "collectionId" || k === "collectionName" || k === "expand") continue;
    let v = rec[k];
    if (typeof v === "string" && PB_DATE.test(v)) v = v.replace(" ", "T");
    out[k] = v;
  }
  for (const k of NULLABLE[table] || []) if (out[k] === "") out[k] = null;
  if (table === "challenges") {
    if (out.challenger_scored === false) out.challenger_score = null;
    if (out.opponent_scored === false) out.opponent_score = null;
  }
  if (table === "game_state") { out.id = out.state_key; delete out.state_key; }
  if (rec.expand) {
    for (const field of Object.keys(rec.expand)) {
      const target = RELATIONS[table]?.[field];
      if (target) out[target] = fromPb(target, rec.expand[field]);
    }
  }
  return out;
}

/** Postgres-shaped row (insert/update payload) -> PocketBase body */
function toPb(table: string, row: any): any {
  const out: any = {};
  for (const k of Object.keys(row || {})) {
    let v = row[k];
    if (v === undefined) continue;
    if (v === null) v = (NULLABLE[table] || []).includes(k) || typeof v !== "number" ? "" : 0;
    if (v instanceof Date) v = v.toISOString();
    if (table === "challenges" && (k === "challenger_score" || k === "opponent_score") && row[k] === null) {
      out[k === "challenger_score" ? "challenger_scored" : "opponent_scored"] = false;
      v = 0;
    }
    out[colName(table, k)] = v;
  }
  if (table === "game_state" && "id" in (row || {})) delete out.id;
  return out;
}

function lit(v: any): string {
  if (v === null || v === undefined) return '""';
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  let s = String(v);
  if (ISO_DATE.test(s)) s = toPbDate(s);
  return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

function parseScalar(raw: string): any {
  if (raw === "null") return null;
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return raw.replace(/^"(.*)"$/, "$1");
}

// PostgREST-style condition -> PocketBase filter expression
function cond(table: string, col: string, op: string, value: any): string {
  const c = colName(table, col);
  const scoreFlag = table === "challenges" && (c === "challenger_score" || c === "opponent_score")
    ? (c === "challenger_score" ? "challenger_scored" : "opponent_scored") : null;
  switch (op) {
    case "eq": return value === null ? (scoreFlag ? `${scoreFlag} = false` : `${c} = ""`) : `${c} = ${lit(value)}`;
    case "neq": return `${c} != ${lit(value)}`;
    case "gt": return `${c} > ${lit(value)}`;
    case "gte": return `${c} >= ${lit(value)}`;
    case "lt": return `${c} < ${lit(value)}`;
    case "lte": return `${c} <= ${lit(value)}`;
    case "like": case "ilike": return `${c} ~ ${lit(value)}`;
    case "is":
      if (value === null) return scoreFlag ? `${scoreFlag} = false` : `${c} = ""`;
      return `${c} = ${lit(value)}`;
    case "not.is":
      if (value === null) return scoreFlag ? `${scoreFlag} = true` : `${c} != ""`;
      return `${c} != ${lit(value)}`;
    case "in": {
      const arr: any[] = value || [];
      return arr.length ? "(" + arr.map((v) => `${c} = ${lit(v)}`).join(" || ") + ")" : "id = \"__none__\"";
    }
    default: throw new Error(`Unsupported filter operator: ${op}`);
  }
}

// parse "a.eq.1,b.not.is.null,and(c.eq.2,d.eq.3)"
function parseOr(table: string, expr: string): string {
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (const ch of expr) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur) parts.push(cur);
  const one = (p: string): string => {
    p = p.trim();
    const group = /^(and|or)\((.*)\)$/.exec(p);
    if (group) {
      const inner = parseOr(table, group[2]);
      return group[1] === "and" ? "(" + inner.slice(1, -1).split(" || ").join(" && ") + ")" : inner;
    }
    const m = /^([a-zA-Z0-9_]+)\.(not\.)?([a-z]+)\.(.*)$/.exec(p);
    if (!m) throw new Error(`Unsupported or() clause: ${p}`);
    const op = (m[2] ? "not." : "") + m[3];
    const val = m[3] === "in" ? m[4].replace(/^\(|\)$/g, "").split(",").map(parseScalar) : parseScalar(m[4]);
    return cond(table, m[1], op === "not.eq" ? "neq" : op, val);
  };
  return "(" + parts.map(one).join(" || ") + ")";
}

// ------------------------------------------------------------------ query builder
type Op = "select" | "insert" | "update" | "upsert" | "delete";

class Query<T = any> implements PromiseLike<Result<T>> {
  private filters: string[] = [];
  private sorts: string[] = [];
  private _limit: number | null = null;
  private _range: [number, number] | null = null;
  private _single: "one" | "maybe" | null = null;
  private columns = "*";
  private countMode: string | null = null;
  private head = false;
  private returning = false;
  private op: Op = "select";
  private payload: any = null;
  private onConflict: string | null = null;

  constructor(private table: string) {}

  select(cols = "*", opts?: { count?: string; head?: boolean }) {
    if (this.op === "select") { this.columns = cols; this.countMode = opts?.count || null; this.head = !!opts?.head; }
    else { this.returning = true; this.columns = cols; }
    return this;
  }
  insert(rows: any) { this.op = "insert"; this.payload = rows; return this; }
  update(row: any) { this.op = "update"; this.payload = row; return this; }
  upsert(rows: any, opts?: { onConflict?: string }) { this.op = "upsert"; this.payload = rows; this.onConflict = opts?.onConflict || null; return this; }
  delete() { this.op = "delete"; return this; }

  eq(c: string, v: any) { this.filters.push(cond(this.table, c, "eq", v)); return this; }
  neq(c: string, v: any) { this.filters.push(cond(this.table, c, "neq", v)); return this; }
  gt(c: string, v: any) { this.filters.push(cond(this.table, c, "gt", v)); return this; }
  gte(c: string, v: any) { this.filters.push(cond(this.table, c, "gte", v)); return this; }
  lt(c: string, v: any) { this.filters.push(cond(this.table, c, "lt", v)); return this; }
  lte(c: string, v: any) { this.filters.push(cond(this.table, c, "lte", v)); return this; }
  like(c: string, v: string) { this.filters.push(cond(this.table, c, "like", v)); return this; }
  ilike(c: string, v: string) { this.filters.push(cond(this.table, c, "ilike", v)); return this; }
  is(c: string, v: any) { this.filters.push(cond(this.table, c, "is", v)); return this; }
  in(c: string, v: any[]) { this.filters.push(cond(this.table, c, "in", v)); return this; }
  not(c: string, op: string, v: any) { this.filters.push(cond(this.table, c, op === "is" ? "not.is" : op === "eq" ? "neq" : `not.${op}`, v)); return this; }
  match(obj: Record<string, any>) { for (const k of Object.keys(obj)) this.eq(k, obj[k]); return this; }
  or(expr: string) { this.filters.push(parseOr(this.table, expr)); return this; }
  order(c: string, opts?: { ascending?: boolean }) { this.sorts.push((opts?.ascending === false ? "-" : "") + colName(this.table, c)); return this; }
  limit(n: number) { this._limit = n; return this; }
  range(from: number, to: number) { this._range = [from, to]; return this; }
  single() { this._single = "one"; return this; }
  maybeSingle() { this._single = "maybe"; return this; }

  then<R1 = Result<T>, R2 = never>(ok?: ((v: Result<T>) => R1 | PromiseLike<R1>) | null, bad?: ((e: any) => R2 | PromiseLike<R2>) | null): PromiseLike<R1 | R2> {
    return this.run().then(ok as any, bad as any);
  }

  private filterStr() { return this.filters.join(" && "); }

  private expandFields(): { expand: string[]; pick: string[] | null } {
    const expand: string[] = [];
    const pick: string[] = [];
    if (this.columns.trim() === "*" || !this.columns.trim()) return { expand, pick: null };
    let depth = 0, cur = "";
    const parts: string[] = [];
    for (const ch of this.columns) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) { parts.push(cur.trim()); cur = ""; continue; }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    for (const p of parts) {
      const m = /^([a-zA-Z0-9_]+)(![a-z]+)?\s*\(/.exec(p);
      if (m) {
        const target = m[1];
        const field = Object.keys(RELATIONS[this.table] || {}).find((f) => RELATIONS[this.table][f] === target);
        if (field) { expand.push(field); pick.push(target); }
      } else if (p === "*") {
        return { expand, pick: null };
      } else {
        pick.push(p.split(":").pop()!.trim());
      }
    }
    return { expand, pick };
  }

  private async list(filter: string, wantCount: boolean): Promise<{ items: any[]; total: number | null; err?: Err }> {
    const { expand } = this.expandFields();
    const max = this._range ? this._range[1] + 1 : this._limit ?? Infinity;
    const perPage = Math.min(Number.isFinite(max) ? Math.max(max as number, 1) : 500, 500);
    const items: any[] = [];
    let page = 1, total: number | null = null;
    for (;;) {
      const qs = new URLSearchParams({ page: String(page), perPage: String(perPage) });
      if (filter) qs.set("filter", filter);
      if (this.sorts.length) qs.set("sort", this.sorts.join(","));
      if (expand.length) qs.set("expand", expand.join(","));
      if (!wantCount) qs.set("skipTotal", "1");
      const r = await http("GET", `/api/collections/${this.table}/records?${qs}`);
      if (!r.ok) return { items: [], total: null, err: pbError(r) };
      if (wantCount && total === null) total = r.json.totalItems;
      items.push(...r.json.items);
      if (r.json.items.length < perPage || items.length >= (max as number) || this.head) break;
      page++;
    }
    let out = items;
    if (this._range) out = out.slice(this._range[0], this._range[1] + 1);
    else if (this._limit !== null) out = out.slice(0, this._limit);
    return { items: out, total };
  }

  private shape(rows: any[]): any[] {
    const { pick } = this.expandFields();
    return rows.map((r) => {
      const row = fromPb(this.table, r);
      if (!pick) return row;
      const o: any = {};
      for (const k of pick) o[k] = row[k] === undefined ? null : row[k];
      return o;
    });
  }

  private finish(rows: any[] | null, count: number | null = null, status = 200): Result<any> {
    if (this.head) return { data: null, error: null, count, status };
    if (this._single) {
      const n = rows ? rows.length : 0;
      if (n === 1) return { data: rows![0], error: null, count, status };
      if (n === 0 && this._single === "maybe") return { data: null, error: null, count, status };
      return { data: null, error: { message: n === 0 ? "JSON object requested, multiple (or no) rows returned" : "multiple rows returned", code: "PGRST116" }, count, status: 406 };
    }
    return { data: rows, error: null, count, status };
  }

  private async run(): Promise<Result<any>> {
    try {
      if (this.op === "select") {
        const { items, total, err } = await this.list(this.filterStr(), !!this.countMode);
        if (err) return { data: null, error: err, count: null, status: err.status };
        return this.finish(this.shape(items), total);
      }
      if (this.op === "insert" || this.op === "upsert") {
        const rows = Array.isArray(this.payload) ? this.payload : [this.payload];
        const created: any[] = [];
        for (const row of rows) {
          let existingId: string | null = null;
          if (this.op === "upsert") {
            const keys = (this.onConflict || "id").split(",").map((s) => s.trim());
            if (keys.every((k) => row[k] !== undefined)) {
              const f = keys.map((k) => cond(this.table, k, "eq", row[k])).join(" && ");
              const r = await http("GET", `/api/collections/${this.table}/records?perPage=1&skipTotal=1&filter=${encodeURIComponent(f)}`);
              if (r.ok && r.json.items.length) existingId = r.json.items[0].id;
            }
          }
          const body = toPb(this.table, row);
          const r = existingId
            ? await http("PATCH", `/api/collections/${this.table}/records/${existingId}`, (() => { const b = { ...body }; delete b.id; return b; })())
            : await http("POST", `/api/collections/${this.table}/records`, body);
          if (!r.ok) return { data: null, error: pbError(r), status: r.status };
          created.push(r.json);
        }
        return this.returning ? this.finish(this.shape(created), null, 201) : { data: null, error: null, status: 201 };
      }
      // update / delete: find matching ids, then act on each
      const { items, err } = await this.list(this.filterStr(), false);
      if (err) return { data: null, error: err, status: err.status };
      const done: any[] = [];
      for (const it of items) {
        const r = this.op === "update"
          ? await http("PATCH", `/api/collections/${this.table}/records/${it.id}`, toPb(this.table, this.payload))
          : await http("DELETE", `/api/collections/${this.table}/records/${it.id}`);
        if (!r.ok) return { data: null, error: pbError(r), status: r.status };
        done.push(this.op === "update" ? r.json : it);
      }
      return this.returning ? this.finish(this.shape(done)) : { data: null, error: null, status: 204 };
    } catch (e: any) {
      return { data: null, error: { message: e?.message || String(e) }, status: 0 };
    }
  }
}

// ------------------------------------------------------------------ rpc / functions
class Rpc implements PromiseLike<Result<any>> {
  private _single = false;
  constructor(private fn: string, private args: any) {}
  single() { this._single = true; return this; }
  maybeSingle() { this._single = true; return this; }
  then<R1 = Result<any>, R2 = never>(ok?: ((v: Result<any>) => R1 | PromiseLike<R1>) | null, bad?: ((e: any) => R2 | PromiseLike<R2>) | null): PromiseLike<R1 | R2> {
    return (async (): Promise<Result<any>> => {
      try {
        const r = await http("POST", `/api/gz/rpc/${this.fn}`, this.args || {});
        if (!r.ok) return { data: null, error: { message: r.json?.message || `RPC ${this.fn} failed`, code: String(r.status) }, status: r.status };
        let data = r.json;
        if (this._single && Array.isArray(data)) data = data[0] ?? null;
        return { data, error: null, status: 200 };
      } catch (e: any) {
        return { data: null, error: { message: e?.message || String(e) }, status: 0 };
      }
    })().then(ok as any, bad as any);
  }
}

async function invoke(name: string, opts?: { body?: any }) {
  try {
    const r = await http("POST", `/api/gz/fn/${name}`, opts?.body ?? {});
    if (!r.ok) return { data: r.json, error: { name: "FunctionsHttpError", message: r.json?.error || "Edge Function returned a non-2xx status code", context: r.res } };
    return { data: r.json, error: null };
  } catch (e: any) {
    return { data: null, error: { name: "FunctionsFetchError", message: e?.message || String(e) } };
  }
}

// ------------------------------------------------------------------ auth
type Session = { access_token: string; token_type: "bearer"; expires_at: number; user: any };
let session: Session | null = null;
const listeners = new Set<(event: string, s: Session | null) => void>();

function decodeExp(token: string): number {
  try { return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp || 0; } catch { return 0; }
}

function toUser(rec: any) {
  return {
    id: rec.id,
    email: rec.email,
    created_at: (rec.created || "").replace(" ", "T"),
    email_confirmed_at: rec.verified ? (rec.updated || rec.created || "").replace(" ", "T") : null,
    user_metadata: { username: rec.name || "", full_name: rec.name || "", avatar_url: "" },
    app_metadata: {},
    aud: "authenticated",
    role: "authenticated",
  };
}

function setSession(token: string | null, record?: any, event = "SIGNED_IN") {
  session = token && record ? { access_token: token, token_type: "bearer", expires_at: decodeExp(token), user: toUser(record) } : null;
  try {
    if (session) localStorage.setItem(STORE_KEY, JSON.stringify({ token, record }));
    else localStorage.removeItem(STORE_KEY);
  } catch { /* storage unavailable */ }
  for (const l of listeners) { try { l(event, session); } catch { /* listener error */ } }
  realtime.reauth();
}

try {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) {
    const { token, record } = JSON.parse(raw);
    if (decodeExp(token) * 1000 > Date.now()) session = { access_token: token, token_type: "bearer", expires_at: decodeExp(token), user: toUser(record) };
    else localStorage.removeItem(STORE_KEY);
  }
} catch { /* ignore */ }

let refreshing: Promise<void> | null = null;
async function maybeRefresh() {
  if (!session) return;
  const left = session.expires_at * 1000 - Date.now();
  if (left > 24 * 3600e3) return;            // refresh when less than a day remains
  if (left <= 0) { setSession(null, null, "SIGNED_OUT"); return; }
  refreshing ??= (async () => {
    const r = await http("POST", "/api/collections/users/auth-refresh");
    if (r.ok) setSession(r.json.token, r.json.record, "TOKEN_REFRESHED");
    else if (r.status === 401) setSession(null, null, "SIGNED_OUT");
  })().finally(() => { refreshing = null; });
  await refreshing;
}

const ORIGIN_OK = () => window.location.origin;

const auth = {
  async getSession() { await maybeRefresh(); return { data: { session }, error: null }; },
  async getUser() {
    await maybeRefresh();
    return session ? { data: { user: session.user }, error: null } : { data: { user: null }, error: { message: "Auth session missing!" } };
  },
  onAuthStateChange(cb: (event: string, s: Session | null) => void) {
    listeners.add(cb);
    setTimeout(() => cb("INITIAL_SESSION", session), 0);
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },
  async signInWithPassword({ email, password }: { email: string; password: string }) {
    const r = await http("POST", "/api/collections/users/auth-with-password", { identity: email, password });
    if (!r.ok) {
      const msg = r.status === 403 ? "Email not confirmed" : "Invalid login credentials";
      return { data: { user: null, session: null }, error: { message: msg, status: r.status } };
    }
    setSession(r.json.token, r.json.record);
    return { data: { user: session!.user, session }, error: null };
  },
  async signUp({ email, password, options }: { email: string; password: string; options?: { data?: any } }) {
    const r = await http("POST", "/api/collections/users/records", {
      email, password, passwordConfirm: password, name: options?.data?.username || "",
    });
    if (!r.ok) {
      const e = pbError(r);
      return { data: { user: null, session: null }, error: { message: e.code === "23505" ? "User already registered" : e.message } };
    }
    await http("POST", "/api/collections/users/request-verification", { email });
    return { data: { user: toUser(r.json), session: null }, error: null };
  },
  async signOut() { setSession(null, null, "SIGNED_OUT"); return { error: null }; },
  async resetPasswordForEmail(email: string) {
    const r = await http("POST", "/api/collections/users/request-password-reset", { email });
    return { data: {}, error: r.ok ? null : pbError(r) };
  },
  async updateUser(attrs: { password?: string }) {
    if (!attrs.password) return { data: { user: session?.user ?? null }, error: null };
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return { data: { user: null }, error: { message: "Password reset link is missing or expired" } };
    const r = await http("POST", "/api/collections/users/confirm-password-reset", { token, password: attrs.password, passwordConfirm: attrs.password });
    if (!r.ok) return { data: { user: null }, error: pbError(r) };
    let email = "";
    try { email = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; } catch { /* ignore */ }
    if (email) await auth.signInWithPassword({ email, password: attrs.password });
    return { data: { user: session?.user ?? null }, error: null };
  },
  async setSession() { return { data: { session }, error: null }; },

  /** Full-page OAuth (Google/Apple) via the API's /api/gz/oauth2-callback route. */
  async signInWithOAuth(provider: string, opts?: { redirect_uri?: string }) {
    const r = await http("GET", "/api/collections/users/auth-methods");
    const p = r.ok ? (r.json?.oauth2?.providers || []).find((x: any) => x.name === provider) : null;
    if (!p) return { error: new Error(`${provider} sign-in is not configured`) };
    // Where to land afterwards (same-origin path only).
    let back = "/";
    try { const u = new URL(opts?.redirect_uri || window.location.href); if (u.origin === window.location.origin) back = u.pathname + u.search; } catch { /* default */ }
    const nonce = crypto.getRandomValues(new Uint32Array(4)).join("-");
    const state = btoa(JSON.stringify({ n: nonce, o: ORIGIN_OK(), p: back })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    localStorage.setItem(OAUTH_KEY, JSON.stringify({ provider, codeVerifier: p.codeVerifier, state }));
    const redirectURL = `${API}/api/gz/oauth2-callback`;
    const url = new URL(p.authURL + encodeURIComponent(redirectURL));
    url.searchParams.set("state", state);
    window.location.assign(url.toString());
    return { redirected: true };
  },
};

/** Completes an OAuth sign-in when the API redirects back with ?oauth_code=&oauth_state= */
async function completeOAuth() {
  const qs = new URLSearchParams(window.location.search);
  const code = qs.get("oauth_code"), state = qs.get("oauth_state"), oerr = qs.get("oauth_error");
  if (!code && !oerr) return;
  let saved: any = null;
  try { saved = JSON.parse(localStorage.getItem(OAUTH_KEY) || "null"); } catch { /* ignore */ }
  localStorage.removeItem(OAUTH_KEY);
  ["oauth_code", "oauth_state", "oauth_error"].forEach((k) => qs.delete(k));
  const clean = window.location.pathname + (qs.toString() ? `?${qs}` : "") + window.location.hash;
  window.history.replaceState(null, "", clean);
  if (!code || !saved || saved.state !== state) return;
  const r = await http("POST", "/api/collections/users/auth-with-oauth2", {
    provider: saved.provider, code, codeVerifier: saved.codeVerifier, redirectURL: `${API}/api/gz/oauth2-callback`,
  });
  if (r.ok) setSession(r.json.token, r.json.record);
}

// ------------------------------------------------------------------ storage (buckets -> storage_objects collection)
function storageFrom(bucket: string) {
  return {
    async upload(path: string, file: Blob, opts?: { upsert?: boolean; contentType?: string }) {
      const fd = new FormData();
      fd.append("bucket", bucket);
      fd.append("path", path);
      if (session) fd.append("owner", session.user.id);
      const name = path.split("/").pop() || "file";
      fd.append("file", file instanceof File ? file : new File([file], name, { type: opts?.contentType || file.type }));
      const f = `bucket = ${lit(bucket)} && path = ${lit(path)}`;
      const existing = await http("GET", `/api/collections/storage_objects/records?perPage=1&skipTotal=1&filter=${encodeURIComponent(f)}`);
      const id = existing.ok && existing.json.items.length ? existing.json.items[0].id : null;
      if (id && !opts?.upsert) return { data: null, error: { message: "The resource already exists", statusCode: "409" } };
      const r = id ? await http("PATCH", `/api/collections/storage_objects/records/${id}`, fd)
                   : await http("POST", "/api/collections/storage_objects/records", fd);
      return r.ok ? { data: { path, fullPath: `${bucket}/${path}` }, error: null } : { data: null, error: pbError(r) };
    },
    getPublicUrl(path: string) {
      return { data: { publicUrl: `${API}/api/gz/storage/${encodeURIComponent(bucket)}/${path.split("/").map(encodeURIComponent).join("/")}` } };
    },
  };
}

// ------------------------------------------------------------------ realtime (postgres_changes -> PocketBase SSE)
type Sub = { table: string; event: string; filter?: string; cb: (p: any) => void };
const realtime = (() => {
  let es: EventSource | null = null;
  let clientId = "";
  const subs = new Set<Sub>();
  const topics = () => Array.from(new Set(Array.from(subs).map((s) => `${s.table}/*`)));
  async function sync() {
    if (!clientId) return;
    await http("POST", "/api/realtime", { clientId, subscriptions: topics() }).catch(() => {});
  }
  function connect() {
    if (es || !subs.size || typeof EventSource === "undefined") return;
    es = new EventSource(`${API}/api/realtime`);
    es.addEventListener("PB_CONNECT", (ev: MessageEvent) => {
      clientId = JSON.parse(ev.data).clientId;
      for (const t of topics()) listen(t);
      sync();
    });
    es.onerror = () => { /* EventSource reconnects automatically; PB_CONNECT re-syncs */ };
  }
  const bound = new Set<string>();
  function listen(topic: string) {
    if (!es || bound.has(topic)) return;
    bound.add(topic);
    es.addEventListener(topic, (ev: MessageEvent) => {
      const msg = JSON.parse(ev.data);
      const table = topic.split("/")[0];
      const row = fromPb(table, msg.record);
      const type = msg.action === "create" ? "INSERT" : msg.action === "update" ? "UPDATE" : "DELETE";
      for (const s of subs) {
        if (s.table !== table) continue;
        if (s.event !== "*" && s.event !== type) continue;
        if (s.filter) {
          const m = /^([a-zA-Z0-9_]+)=eq\.(.*)$/.exec(s.filter);
          if (m && String(row[m[1]]) !== String(parseScalar(m[2]))) continue;
        }
        s.cb({ eventType: type, schema: "public", table, new: type === "DELETE" ? {} : row, old: type === "DELETE" ? row : {} });
      }
    });
  }
  return {
    add(s: Sub) { subs.add(s); if (!es) connect(); else { listen(`${s.table}/*`); sync(); } },
    remove(list: Sub[]) {
      for (const s of list) subs.delete(s);
      if (!subs.size && es) { es.close(); es = null; clientId = ""; bound.clear(); } else sync();
    },
    reauth() { sync(); },
  };
})();

function channel(_name: string) {
  const mine: Sub[] = [];
  const ch = {
    on(_type: string, opts: { event: string; table: string; filter?: string }, cb: (p: any) => void) {
      mine.push({ table: opts.table, event: opts.event || "*", filter: opts.filter, cb });
      return ch;
    },
    subscribe(statusCb?: (s: string) => void) { for (const s of mine) realtime.add(s); statusCb?.("SUBSCRIBED"); return ch; },
    unsubscribe() { realtime.remove(mine); return Promise.resolve("ok"); },
    _subs: mine,
  };
  return ch;
}

// ------------------------------------------------------------------ client
export const supabase: any = {
  from: (table: string) => new Query(table),
  rpc: (fn: string, args?: any) => new Rpc(fn, args),
  functions: { invoke },
  auth,
  storage: { from: storageFrom },
  channel,
  removeChannel: (ch: any) => { realtime.remove(ch?._subs || []); return Promise.resolve("ok"); },
  /** base URL of the PocketBase API (used for direct fetch calls) */
  apiUrl: API,
};

if (typeof window !== "undefined") { completeOAuth().catch(() => { /* ignore */ }); }
