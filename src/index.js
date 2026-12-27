// Ruochu Hook 核心后端（兼容 Cloudflare Workers + D1 与 Node.js 26 node:sqlite）
import { renderHtmlPage, renderCss, renderClientJs, renderFaviconSvg, esc } from './ui.js';

const SESSION_COOKIE = 'ruochu_hook_sess';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_LOCK_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 5;
const MAX_BODY_BYTES = 256 * 1024;
const VALID_LEVELS = new Set(['ok', 'info', 'warn', 'err']);
const VALID_RULE_OPS = new Set(['>', '>=', '<', '<=', '==', '!=']);
const METRIC_KEY_RE = /^[a-zA-Z0-9_.-]{1,40}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-_]{1,38}$/;

const schemaReadyMap = new WeakMap();

export async function ensureSchema(db) {
  if (schemaReadyMap.get(db)) return;
  const statements = [
    `CREATE TABLE IF NOT EXISTS auth_failures (
      ip_key TEXT PRIMARY KEY,
      fail_count INTEGER NOT NULL DEFAULT 0,
      first_fail_at INTEGER NOT NULL,
      locked_until INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      rate_limit_rpm INTEGER NOT NULL DEFAULT 60,
      rules_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      last_used_at INTEGER,
      push_count INTEGER NOT NULL DEFAULT 0,
      telemetry_count INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS channel_rate_limits (
      channel_id INTEGER NOT NULL,
      window_min INTEGER NOT NULL,
      req_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (channel_id, window_min)
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER NOT NULL,
      channel_slug TEXT NOT NULL,
      channel_name TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT 'info',
      tags_json TEXT NOT NULL DEFAULT '[]',
      duration_ms INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'push',
      created_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC, id DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_notifications_channel ON notifications(channel_slug, created_at DESC, id DESC)`,
    `CREATE TABLE IF NOT EXISTS telemetry_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel_id INTEGER NOT NULL,
      channel_slug TEXT NOT NULL,
      metric TEXT NOT NULL,
      val REAL NOT NULL,
      created_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_telemetry_lookup ON telemetry_points(channel_id, metric, id DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_telemetry_time ON telemetry_points(channel_id, metric, created_at ASC, id ASC)`,
  ];
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  schemaReadyMap.set(db, true);
}

export function buildSecurityHeaders(extra = {}) {
  const headers = new Headers({
    'Content-Security-Policy':
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null) headers.set(k, v);
  }
  return headers;
}

function jsonRes(data, status = 200, extraHeaders = {}) {
  const headers = buildSecurityHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

function textRes(body, status = 200, contentType = 'text/plain; charset=utf-8', extraHeaders = {}) {
  const headers = buildSecurityHeaders({
    'Content-Type': contentType,
    ...extraHeaders,
  });
  return new Response(body, { status, headers });
}

export async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(message)));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPasswordConstantTime(inputPassword, masterPassword) {
  if (!masterPassword || typeof inputPassword !== 'string') return false;
  const fixedKey = 'ruochu-hook-password-compare-v1';
  const [h1, h2] = await Promise.all([
    hmacSha256Hex(fixedKey, inputPassword),
    hmacSha256Hex(fixedKey, masterPassword),
  ]);
  return timingSafeEqualHex(h1, h2);
}

function getSessionSecret(env) {
  return `${env.SESSION_SECRET || 'ruochu-hook-sess-v1'}::${env.MASTER_PASSWORD || ''}`;
}

export async function createSessionToken(env, now = Date.now()) {
  const exp = now + SESSION_TTL_MS;
  const payload = `owner.${exp}`;
  const sig = await hmacSha256Hex(getSessionSecret(env), payload);
  return `${exp}.${sig}`;
}

async function verifySessionRequest(req, env, now = Date.now()) {
  if (!env.MASTER_PASSWORD) return false;
  const cookieHeader = req.headers.get('cookie') || '';
  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE];
  if (!token) return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const expStr = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^\d{10,16}$/.test(expStr) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= now) return false;
  const expected = await hmacSha256Hex(getSessionSecret(env), `owner.${exp}`);
  return timingSafeEqualHex(sig, expected);
}

function parseCookies(header) {
  const out = Object.create(null);
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function isSecureRequest(req, url, env) {
  if (url.protocol === 'https:') return true;
  if (String(env.TRUST_FORWARDED_PROTO || '') === '1') {
    const proto = (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
    if (proto === 'https') return true;
  }
  return false;
}

function buildSessionCookie(token, req, url, env, maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)) {
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecureRequest(req, url, env)) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function parseIpv4(str) {
  const parts = str.split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums.join('.');
}

// 规范化 IPv4 或 IPv6（按 /64 子网聚合），防止攻击者轮换同一 /64 内的 IPv6 地址绕过锁定
export function normalizeIpKey(raw) {
  if (!raw || typeof raw !== 'string') return 'unknown';
  let s = raw.trim();
  if (!s) return 'unknown';

  // 去除 zone index（例如 fe80::1%eth0）
  const pct = s.indexOf('%');
  if (pct !== -1) s = s.slice(0, pct);

  // 处理 [IPv6]:port
  if (s.startsWith('[')) {
    const close = s.indexOf(']');
    if (close !== -1) s = s.slice(1, close);
  } else if (s.includes('.') && (s.match(/:/g) || []).length === 1) {
    // 处理 IPv4:port
    s = s.slice(0, s.indexOf(':'));
  }

  const v4 = parseIpv4(s);
  if (v4) return `v4:${v4}`;

  const lower = s.toLowerCase();
  if (!lower.includes(':')) return 'unknown';

  // 处理内嵌 IPv4 尾部的 IPv6（例如 ::ffff:192.0.2.1）
  let working = lower;
  const lastColon = working.lastIndexOf(':');
  if (lastColon !== -1 && working.slice(lastColon + 1).includes('.')) {
    const tailV4 = parseIpv4(working.slice(lastColon + 1));
    if (!tailV4) return 'unknown';
    const octs = tailV4.split('.').map(Number);
    const hi = ((octs[0] << 8) | octs[1]).toString(16);
    const lo = ((octs[2] << 8) | octs[3]).toString(16);
    working = `${working.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const dblParts = working.split('::');
  if (dblParts.length > 2) return 'unknown';

  let groups = [];
  if (dblParts.length === 2) {
    const left = dblParts[0] ? dblParts[0].split(':') : [];
    const right = dblParts[1] ? dblParts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return 'unknown';
    groups = [...left, ...Array(missing).fill('0000'), ...right];
  } else {
    groups = working.split(':');
    if (groups.length !== 8) return 'unknown';
  }

  if (groups.length !== 8) return 'unknown';
  const padded = [];
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return 'unknown';
    padded.push(g.padStart(4, '0'));
  }

  // 检查 IPv4-mapped IPv6 (0000:0000:0000:0000:0000:ffff:xxxx:xxxx)
  if (
    padded[0] === '0000' &&
    padded[1] === '0000' &&
    padded[2] === '0000' &&
    padded[3] === '0000' &&
    padded[4] === '0000' &&
    padded[5] === 'ffff'
  ) {
    const hi = parseInt(padded[6], 16);
    const lo = parseInt(padded[7], 16);
    return `v4:${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
  }

  return `v6:${padded.slice(0, 4).join(':')}::/64`;
}

export function extractClientIpKey(req, env, ctx = {}) {
  const mode = String(env.IP_MODE || 'local').toLowerCase();
  if (mode === 'cloudflare') {
    const cfIp = req.headers.get('cf-connecting-ip') || '';
    return normalizeIpKey(cfIp);
  }
  if (mode === 'caddy') {
    // Caddy 反向代理默认将真实对端地址追加在 X-Forwarded-For 最右侧；取最右侧可防止客户端伪造头部绕过限流
    const xff = req.headers.get('x-forwarded-for') || '';
    if (xff) {
      const items = xff
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      if (items.length > 0) {
        return normalizeIpKey(items[items.length - 1]);
      }
    }
    return normalizeIpKey(ctx?.remoteAddress || '');
  }
  // local 模式：完全忽略所有代理请求头，仅信任套接字真实地址
  return normalizeIpKey(ctx?.remoteAddress || '127.0.0.1');
}

async function readJsonBody(req) {
  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return { errorStatus: 413, errorMsg: '请求体超出 256 KB 限制' };
  }
  const buf = await req.arrayBuffer();
  if (buf.byteLength > MAX_BODY_BYTES) {
    return { errorStatus: 413, errorMsg: '请求体超出 256 KB 限制' };
  }
  if (buf.byteLength === 0) {
    return { data: {} };
  }
  const text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  try {
    const parsed = JSON.parse(text);
    return { data: parsed };
  } catch {
    return { errorStatus: 400, errorMsg: 'JSON 格式无效' };
  }
}

function checkSameOrigin(req, url) {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    const o = new URL(origin);
    return o.host === url.host;
  } catch {
    return false;
  }
}

export function generateRawToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `rhk_${hex}`;
}

function extractTokenPrefix(rawToken) {
  // 存储非机密的 6 字符前缀供控制台辨识，完整令牌仅存 SHA-256 哈希
  const clean = String(rawToken).startsWith('rhk_') ? String(rawToken).slice(4) : String(rawToken);
  return clean.slice(0, 6).padEnd(6, '0');
}

function parseRulesJson(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function parseTagsInput(tags) {
  let list = [];
  if (Array.isArray(tags)) {
    list = tags.map((t) => String(t ?? '').trim());
  } else if (typeof tags === 'string' && tags.trim()) {
    list = tags.split(',').map((t) => t.trim());
  }
  const out = [];
  for (const item of list) {
    if (!item) continue;
    out.push(item.slice(0, 32));
    if (out.length >= 8) break;
  }
  return out;
}

function validateAndCleanRules(rulesInput) {
  if (rulesInput === undefined || rulesInput === null) return { ok: true, rules: [] };
  if (!Array.isArray(rulesInput)) return { ok: false, error: '阈值规则必须为数组' };
  if (rulesInput.length > 12) return { ok: false, error: '单通道最多配置 12 条阈值规则' };
  const cleaned = [];
  for (const r of rulesInput) {
    if (!r || typeof r !== 'object') return { ok: false, error: '阈值规则项格式无效' };
    const metric = String(r.metric || '').trim();
    if (!METRIC_KEY_RE.test(metric)) {
      return { ok: false, error: `指标名称无效: ${metric || '(空)'}` };
    }
    const op = String(r.op || '>').trim();
    if (!VALID_RULE_OPS.has(op)) {
      return { ok: false, error: `不支持的比较运算符: ${op}` };
    }
    const threshold = Number(r.threshold);
    if (!Number.isFinite(threshold)) {
      return { ok: false, error: `指标 ${metric} 的阈值必须为有效数字` };
    }
    const level = r.level ? String(r.level).trim() : 'warn';
    if (!VALID_LEVELS.has(level)) {
      return { ok: false, error: `告警级别无效: ${level}` };
    }
    const label = String(r.label || '').trim().slice(0, 60);
    cleaned.push({ metric, op, threshold, level, label });
  }
  return { ok: true, rules: cleaned };
}

function evaluateRule(val, op, threshold) {
  switch (op) {
    case '>':
      return val > threshold;
    case '>=':
      return val >= threshold;
    case '<':
      return val < threshold;
    case '<=':
      return val <= threshold;
    case '==':
      return val === threshold;
    case '!=':
      return val !== threshold;
    default:
      return false;
  }
}

function formatChannelPublic(row, demoHints) {
  const item = {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    tokenPrefix: row.token_prefix,
    enabled: Boolean(row.enabled),
    rateLimitRpm: Number(row.rate_limit_rpm),
    rules: parseRulesJson(row.rules_json),
    createdAt: Number(row.created_at),
    lastUsedAt: row.last_used_at ? Number(row.last_used_at) : null,
    pushCount: Number(row.push_count || 0),
    telemetryCount: Number(row.telemetry_count || 0),
  };
  if (demoHints && typeof demoHints === 'object' && demoHints[row.slug]) {
    item.demoToken = demoHints[row.slug];
  }
  return item;
}

function formatNotificationPublic(row) {
  let tags = [];
  try {
    const parsed = JSON.parse(row.tags_json || '[]');
    if (Array.isArray(parsed)) tags = parsed;
  } catch {
    tags = [];
  }
  return {
    id: Number(row.id),
    channelId: Number(row.channel_id),
    channelSlug: row.channel_slug,
    channelName: row.channel_name,
    title: row.title,
    message: row.message || '',
    level: row.level,
    tags,
    durationMs: row.duration_ms !== null && row.duration_ms !== undefined ? Number(row.duration_ms) : null,
    isRead: Boolean(row.is_read),
    source: row.source || 'push',
    createdAt: Number(row.created_at),
  };
}

async function authenticateIngestToken(db, rawToken, now) {
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 8 || rawToken.length > 128) {
    return { ok: false, status: 401, error: '无效的通道令牌' };
  }
  const tokenHash = await sha256Hex(rawToken);
  const channel = await db
    .prepare(
      `SELECT id, slug, name, description, token_prefix, enabled, rate_limit_rpm, rules_json
       FROM channels WHERE token_hash = ?1`
    )
    .bind(tokenHash)
    .first();

  if (!channel) {
    return { ok: false, status: 401, error: '通道令牌不存在或已失效' };
  }
  if (!Number(channel.enabled)) {
    return { ok: false, status: 403, error: '该通道已暂停接收推送' };
  }

  const windowMin = Math.floor(now / 60000);
  const rateRow = await db
    .prepare(
      `INSERT INTO channel_rate_limits (channel_id, window_min, req_count)
       VALUES (?1, ?2, 1)
       ON CONFLICT(channel_id, window_min) DO UPDATE SET
         req_count = channel_rate_limits.req_count + 1
       RETURNING req_count`
    )
    .bind(channel.id, windowMin)
    .first();

  const count = Number(rateRow?.req_count || 1);
  const limit = Math.max(1, Number(channel.rate_limit_rpm || 60));
  if (count > limit) {
    const retryAfterSec = Math.max(1, 60 - Math.floor((now % 60000) / 1000));
    return {
      ok: false,
      status: 429,
      error: `请求过于频繁，已触发通道每分钟限流（${limit} 次/分）`,
      retryAfterSec,
    };
  }

  if (count === 1) {
    await db
      .prepare(`DELETE FROM channel_rate_limits WHERE window_min < ?1`)
      .bind(windowMin - 2)
      .run();
  }

  return { ok: true, channel };
}

async function insertNotificationAndPrune(db, env, payload) {
  const cap = Math.max(50, Number(env.NOTIFICATION_RING_CAP || 1000));
  const res = await db
    .prepare(
      `INSERT INTO notifications (
        channel_id, channel_slug, channel_name, title, message, level, tags_json, duration_ms, is_read, source, created_at
      ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, ?9, ?10)`
    )
    .bind(
      payload.channelId,
      payload.channelSlug,
      payload.channelName,
      payload.title,
      payload.message,
      payload.level,
      JSON.stringify(payload.tags || []),
      payload.durationMs ?? null,
      payload.source || 'push',
      payload.createdAt
    )
    .run();

  await db
    .prepare(
      `DELETE FROM notifications
       WHERE id <= COALESCE(
         (SELECT id FROM notifications ORDER BY id DESC LIMIT 1 OFFSET ?1),
         0
       )`
    )
    .bind(cap)
    .run();

  return Number(res?.meta?.last_row_id || 0);
}

async function ingestTelemetryPoints(db, env, channel, metricsObj, now) {
  const entries = Object.entries(metricsObj);
  if (entries.length === 0) {
    return { ok: false, status: 400, error: '遥测指标对象不能为空' };
  }
  if (entries.length > 12) {
    return { ok: false, status: 400, error: '单次最多上报 12 个遥测指标' };
  }

  for (const [k, v] of entries) {
    if (!METRIC_KEY_RE.test(k)) {
      return { ok: false, status: 400, error: `指标键名不合法: ${k}` };
    }
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      return { ok: false, status: 400, error: `指标 ${k} 的值必须为有限数字` };
    }
  }

  const ringCap = Math.max(10, Number(env.TELEMETRY_RING_CAP || 1000));
  for (const [metric, val] of entries) {
    await db
      .prepare(
        `INSERT INTO telemetry_points (channel_id, channel_slug, metric, val, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`
      )
      .bind(channel.id, channel.slug, metric, val, now)
      .run();

    await db
      .prepare(
        `DELETE FROM telemetry_points
         WHERE channel_id = ?1 AND metric = ?2
           AND id <= COALESCE(
             (SELECT id FROM telemetry_points WHERE channel_id = ?1 AND metric = ?2 ORDER BY id DESC LIMIT 1 OFFSET ?3),
             0
           )`
      )
      .bind(channel.id, metric, ringCap)
      .run();
  }

  const rules = parseRulesJson(channel.rules_json);
  const alertsTriggered = [];
  for (const rule of rules) {
    if (!Object.prototype.hasOwnProperty.call(metricsObj, rule.metric)) continue;
    const val = metricsObj[rule.metric];
    if (evaluateRule(val, rule.op, Number(rule.threshold))) {
      const level = VALID_LEVELS.has(rule.level) ? rule.level : 'warn';
      const titlePrefix = rule.label ? rule.label : `指标阈值告警：${rule.metric}`;
      const title = `${titlePrefix} (${val} ${rule.op} ${rule.threshold})`.slice(0, 200);
      const message = `通道「${channel.name}」上报指标 ${rule.metric} = ${val}，已触发规则 ${rule.metric} ${rule.op} ${rule.threshold}。`;
      const notifId = await insertNotificationAndPrune(db, env, {
        channelId: channel.id,
        channelSlug: channel.slug,
        channelName: channel.name,
        title,
        message,
        level,
        tags: ['阈值告警', rule.metric],
        durationMs: null,
        source: 'rule',
        createdAt: now,
      });
      alertsTriggered.push({
        notificationId: notifId,
        metric: rule.metric,
        value: val,
        op: rule.op,
        threshold: Number(rule.threshold),
        level,
      });
    }
  }

  await db
    .prepare(
      `UPDATE channels
       SET last_used_at = ?1, telemetry_count = telemetry_count + ?2
       WHERE id = ?3`
    )
    .bind(now, entries.length, channel.id)
    .run();

  return { ok: true, ingested: entries.length, alertsTriggered };
}

function parsePushPayload(raw, defaultSource = 'push') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '推送内容必须为 JSON 对象' };
  }
  const rawLevel = raw.level !== undefined && raw.level !== null && String(raw.level).trim() !== ''
    ? String(raw.level).trim().toLowerCase()
    : 'info';
  if (!VALID_LEVELS.has(rawLevel)) {
    return { ok: false, error: '通知级别无效，仅支持 ok、info、warn、err' };
  }

  let title = String(raw.title ?? '').trim();
  let message = String(raw.message ?? raw.msg ?? '').trim();
  if (!title && !message) {
    return { ok: false, error: '标题（title）与正文（message）不能同时为空' };
  }
  if (!title) {
    title = message.slice(0, 48);
  }
  title = title.slice(0, 200);
  message = message.slice(0, 4000);

  let durationMs = null;
  if (raw.durationMs !== undefined && raw.durationMs !== null && String(raw.durationMs).trim() !== '') {
    const d = Number(raw.durationMs);
    if (!Number.isFinite(d) || d < 0) {
      return { ok: false, error: '耗时（durationMs）必须为非负数字' };
    }
    durationMs = Math.round(d);
  }

  const tags = parseTagsInput(raw.tags);
  return {
    ok: true,
    data: {
      title,
      message,
      level: rawLevel,
      tags,
      durationMs,
      source: defaultSource,
    },
  };
}

function slugifyName(name) {
  const clean = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  if (clean && SLUG_RE.test(clean)) return clean;
  const rnd = Math.random().toString(36).slice(2, 8);
  return `ch-${rnd}`;
}

function csvCell(val) {
  const s = String(val ?? '');
  const safe = /^[=+\-@]/.test(s) && !/^-\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export default {
  async fetch(req, env, ctx = {}) {
    try {
      const db = env.DB;
      if (!db) {
        return jsonRes({ error: '未绑定数据库实例（DB）' }, 500);
      }
      await ensureSchema(db);

      const url = new URL(req.url);
      const path = url.pathname;
      const method = req.method.toUpperCase();
      const now = typeof env._NOW_FN === 'function' ? env._NOW_FN() : Date.now();

      // 1. 静态界面与前端资源（零内联脚本，满足严格 CSP）
      if (method === 'GET' && path === '/') {
        const authed = await verifySessionRequest(req, env, now);
        const siteDomain = env.SITE_DOMAIN || url.host;
        const html = renderHtmlPage({
          authed,
          siteDomain,
          isDemoMemory: Boolean(env.DEMO_HINT_TOKENS),
        });
        return textRes(html, 200, 'text/html; charset=utf-8');
      }

      if (method === 'GET' && path === '/app.css') {
        return textRes(renderCss(), 200, 'text/css; charset=utf-8');
      }

      if (method === 'GET' && path === '/app.js') {
        return textRes(renderClientJs(), 200, 'application/javascript; charset=utf-8');
      }

      if (method === 'GET' && path === '/favicon.svg') {
        return textRes(renderFaviconSvg(), 200, 'image/svg+xml; charset=utf-8');
      }

      if (method === 'GET' && path === '/api/health') {
        return jsonRes({ ok: true, service: 'ruochu-hook' });
      }

      // 2. 公开推送接口：POST /api/push/:token
      if (method === 'POST' && path.startsWith('/api/push/')) {
        const rawToken = decodeURIComponent(path.slice('/api/push/'.length));
        const auth = await authenticateIngestToken(db, rawToken, now);
        if (!auth.ok) {
          const extra = auth.retryAfterSec ? { 'Retry-After': String(auth.retryAfterSec) } : {};
          return jsonRes({ error: auth.error, retryAfterSec: auth.retryAfterSec }, auth.status, extra);
        }

        const bodyRes = await readJsonBody(req);
        if (bodyRes.errorStatus) {
          return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
        }

        const parsed = parsePushPayload(bodyRes.data, 'push');
        if (!parsed.ok) {
          return jsonRes({ error: parsed.error }, 400);
        }

        const notifId = await insertNotificationAndPrune(db, env, {
          channelId: auth.channel.id,
          channelSlug: auth.channel.slug,
          channelName: auth.channel.name,
          ...parsed.data,
          createdAt: now,
        });

        await db
          .prepare(`UPDATE channels SET last_used_at = ?1, push_count = push_count + 1 WHERE id = ?2`)
          .bind(now, auth.channel.id)
          .run();

        return jsonRes(
          {
            ok: true,
            id: notifId,
            channel: auth.channel.slug,
            level: parsed.data.level,
            createdAt: now,
          },
          201
        );
      }

      // 3. 极简 GET 推送接口：GET /pub/:token?title=...&msg=...&level=ok
      if (method === 'GET' && path.startsWith('/pub/')) {
        const rawToken = decodeURIComponent(path.slice('/pub/'.length));
        const auth = await authenticateIngestToken(db, rawToken, now);
        if (!auth.ok) {
          const extra = auth.retryAfterSec ? { 'Retry-After': String(auth.retryAfterSec) } : {};
          return jsonRes({ error: auth.error, retryAfterSec: auth.retryAfterSec }, auth.status, extra);
        }

        const parsed = parsePushPayload(
          {
            title: url.searchParams.get('title') ?? '',
            message: url.searchParams.get('msg') ?? url.searchParams.get('message') ?? '',
            level: url.searchParams.get('level') ?? undefined,
            tags: url.searchParams.get('tags') ?? undefined,
            durationMs: url.searchParams.get('durationMs') ?? undefined,
          },
          'pub'
        );
        if (!parsed.ok) {
          return jsonRes({ error: parsed.error }, 400);
        }

        const notifId = await insertNotificationAndPrune(db, env, {
          channelId: auth.channel.id,
          channelSlug: auth.channel.slug,
          channelName: auth.channel.name,
          ...parsed.data,
          createdAt: now,
        });

        await db
          .prepare(`UPDATE channels SET last_used_at = ?1, push_count = push_count + 1 WHERE id = ?2`)
          .bind(now, auth.channel.id)
          .run();

        if (url.searchParams.get('format') === 'text') {
          return textRes(`OK ${notifId}\n`, 201);
        }
        return jsonRes(
          {
            ok: true,
            id: notifId,
            channel: auth.channel.slug,
            level: parsed.data.level,
            createdAt: now,
          },
          201
        );
      }

      // 4. 硬件遥测曲线上报接口：POST /api/telemetry/:token
      if (method === 'POST' && path.startsWith('/api/telemetry/')) {
        const rawToken = decodeURIComponent(path.slice('/api/telemetry/'.length));
        const auth = await authenticateIngestToken(db, rawToken, now);
        if (!auth.ok) {
          const extra = auth.retryAfterSec ? { 'Retry-After': String(auth.retryAfterSec) } : {};
          return jsonRes({ error: auth.error, retryAfterSec: auth.retryAfterSec }, auth.status, extra);
        }

        const bodyRes = await readJsonBody(req);
        if (bodyRes.errorStatus) {
          return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
        }
        if (!bodyRes.data || typeof bodyRes.data !== 'object' || Array.isArray(bodyRes.data)) {
          return jsonRes({ error: '遥测数据必须为扁平键值 JSON 对象' }, 400);
        }

        const result = await ingestTelemetryPoints(db, env, auth.channel, bodyRes.data, now);
        if (!result.ok) {
          return jsonRes({ error: result.error }, result.status);
        }

        return jsonRes(
          {
            ok: true,
            channel: auth.channel.slug,
            ingested: result.ingested,
            alertsTriggered: result.alertsTriggered,
            createdAt: now,
          },
          201
        );
      }

      // 5. 控制台主人认证接口
      if (method === 'GET' && path === '/api/auth/session') {
        const authenticated = await verifySessionRequest(req, env, now);
        return jsonRes({ authenticated });
      }

      if (method === 'POST' && path === '/api/auth/login') {
        if (!checkSameOrigin(req, url)) {
          return jsonRes({ error: '跨站请求被拒绝' }, 403);
        }
        if (!env.MASTER_PASSWORD) {
          return jsonRes({ error: '服务端未配置主密码（MASTER_PASSWORD）' }, 503);
        }

        const ipKey = extractClientIpKey(req, env, ctx);
        const failRow = await db
          .prepare(`SELECT fail_count, first_fail_at, locked_until FROM auth_failures WHERE ip_key = ?1`)
          .bind(ipKey)
          .first();

        if (failRow && Number(failRow.locked_until) > now) {
          const retryAfterSec = Math.max(1, Math.ceil((Number(failRow.locked_until) - now) / 1000));
          return jsonRes(
            {
              error: '登录失败次数过多，当前地址段已锁定 15 分钟',
              locked: true,
              retryAfterSec,
            },
            429,
            { 'Retry-After': String(retryAfterSec) }
          );
        }

        const bodyRes = await readJsonBody(req);
        if (bodyRes.errorStatus) {
          return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
        }

        const password = String(bodyRes.data?.password ?? '');
        const valid = await verifyPasswordConstantTime(password, String(env.MASTER_PASSWORD));

        if (!valid) {
          // 原子 UPSERT 计数：15 分钟窗口内累计 5 次失败即锁定 15 分钟
          const updated = await db
            .prepare(
              `INSERT INTO auth_failures (ip_key, fail_count, first_fail_at, locked_until)
               VALUES (?1, 1, ?2, 0)
               ON CONFLICT(ip_key) DO UPDATE SET
                 fail_count = CASE
                   WHEN auth_failures.locked_until > ?2 THEN auth_failures.fail_count + 1
                   WHEN (?2 - auth_failures.first_fail_at) > ?3 THEN 1
                   ELSE auth_failures.fail_count + 1
                 END,
                 first_fail_at = CASE
                   WHEN auth_failures.locked_until <= ?2 AND (?2 - auth_failures.first_fail_at) > ?3 THEN ?2
                   ELSE auth_failures.first_fail_at
                 END,
                 locked_until = CASE
                   WHEN auth_failures.locked_until > ?2 THEN auth_failures.locked_until
                   WHEN ((?2 - auth_failures.first_fail_at) <= ?3 AND (auth_failures.fail_count + 1) >= ?4) THEN (?2 + ?5)
                   ELSE 0
                 END
               RETURNING fail_count, locked_until`
            )
            .bind(ipKey, now, AUTH_WINDOW_MS, AUTH_MAX_ATTEMPTS, AUTH_LOCK_MS)
            .first();

          const lockedUntil = Number(updated?.locked_until || 0);
          const failCount = Number(updated?.fail_count || 1);
          if (lockedUntil > now) {
            const retryAfterSec = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
            return jsonRes(
              {
                error: '连续 5 次密码错误，当前地址段已锁定 15 分钟',
                locked: true,
                retryAfterSec,
              },
              429,
              { 'Retry-After': String(retryAfterSec) }
            );
          }

          const remainingAttempts = Math.max(0, AUTH_MAX_ATTEMPTS - failCount);
          return jsonRes(
            {
              error: `主密码不正确（剩余尝试次数：${remainingAttempts}）`,
              remainingAttempts,
            },
            401
          );
        }

        await db.prepare(`DELETE FROM auth_failures WHERE ip_key = ?1`).bind(ipKey).run();
        const sessToken = await createSessionToken(env, now);
        const cookie = buildSessionCookie(sessToken, req, url, env);
        return jsonRes({ ok: true, authenticated: true }, 200, { 'Set-Cookie': cookie });
      }

      if (method === 'POST' && path === '/api/auth/logout') {
        if (!checkSameOrigin(req, url)) {
          return jsonRes({ error: '跨站请求被拒绝' }, 403);
        }
        const cookie = buildSessionCookie('', req, url, env, 0);
        return jsonRes({ ok: true }, 200, { 'Set-Cookie': cookie });
      }

      // 6. 受保护的控制台管理接口 /api/admin/*
      if (path.startsWith('/api/admin/')) {
        const authed = await verifySessionRequest(req, env, now);
        if (!authed) {
          return jsonRes({ error: '未登录或会话已过期，请重新验证主密码' }, 401);
        }
        if (method !== 'GET' && method !== 'HEAD' && !checkSameOrigin(req, url)) {
          return jsonRes({ error: '跨站请求被拒绝' }, 403);
        }

        // 6.1 控制台聚合初始化数据
        if (method === 'GET' && path === '/api/admin/bootstrap') {
          const channelFilter = (url.searchParams.get('channel') || '').trim();
          const levelFilter = (url.searchParams.get('level') || '').trim();
          const unreadOnly = url.searchParams.get('unreadOnly') === '1';
          const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') || 80)));

          const chRes = await db
            .prepare(`SELECT * FROM channels ORDER BY created_at ASC, id ASC`)
            .all();
          const channels = (chRes.results || []).map((r) => formatChannelPublic(r, env.DEMO_HINT_TOKENS));

          const where = [];
          const binds = [];
          if (channelFilter) {
            where.push(`channel_slug = ?${binds.length + 1}`);
            binds.push(channelFilter);
          }
          if (levelFilter && VALID_LEVELS.has(levelFilter)) {
            where.push(`level = ?${binds.length + 1}`);
            binds.push(levelFilter);
          }
          if (unreadOnly) {
            where.push(`is_read = 0`);
          }
          const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
          const nRes = await db
            .prepare(
              `SELECT * FROM notifications ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ?${binds.length + 1}`
            )
            .bind(...binds, limit)
            .all();

          const unreadRow = await db
            .prepare(`SELECT COUNT(*) AS cnt FROM notifications WHERE is_read = 0`)
            .first();

          return jsonRes({
            ok: true,
            origin: `${url.protocol}//${url.host}`,
            channels,
            notifications: (nRes.results || []).map(formatNotificationPublic),
            unreadCount: Number(unreadRow?.cnt || 0),
          });
        }

        // 6.2 创建通道令牌
        if (method === 'POST' && path === '/api/admin/channels') {
          const bodyRes = await readJsonBody(req);
          if (bodyRes.errorStatus) return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
          const body = bodyRes.data || {};

          const name = String(body.name || '').trim().slice(0, 60);
          if (!name) return jsonRes({ error: '请填写通道名称' }, 400);

          const slug = body.slug ? String(body.slug).trim().toLowerCase() : slugifyName(name);
          if (!SLUG_RE.test(slug)) {
            return jsonRes({ error: '通道标识（slug）须由 2~39 位小写字母、数字、连字符或下划线组成' }, 400);
          }

          const description = String(body.description || '').trim().slice(0, 200);
          const rateLimitRpm = Math.min(3600, Math.max(1, Math.round(Number(body.rateLimitRpm || 60))));
          if (!Number.isFinite(rateLimitRpm)) {
            return jsonRes({ error: '每分钟请求限额（rateLimitRpm）必须为正整数' }, 400);
          }

          const ruleCheck = validateAndCleanRules(body.rules);
          if (!ruleCheck.ok) return jsonRes({ error: ruleCheck.error }, 400);

          const exists = await db.prepare(`SELECT id FROM channels WHERE slug = ?1`).bind(slug).first();
          if (exists) {
            return jsonRes({ error: `通道标识 "${slug}" 已存在` }, 409);
          }

          const rawToken = generateRawToken();
          const tokenHash = await sha256Hex(rawToken);
          const tokenPrefix = extractTokenPrefix(rawToken);

          const ins = await db
            .prepare(
              `INSERT INTO channels (
                slug, name, description, token_hash, token_prefix, enabled, rate_limit_rpm, rules_json, created_at
              ) VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?7, ?8)`
            )
            .bind(slug, name, description, tokenHash, tokenPrefix, rateLimitRpm, JSON.stringify(ruleCheck.rules), now)
            .run();

          const createdRow = await db
            .prepare(`SELECT * FROM channels WHERE id = ?1`)
            .bind(Number(ins.meta.last_row_id))
            .first();

          return jsonRes(
            {
              ok: true,
              channel: formatChannelPublic(createdRow, null),
              rawToken,
            },
            201
          );
        }

        // 6.3 通道更新 / 轮换令牌 / 删除
        const chRotateMatch = path.match(/^\/api\/admin\/channels\/(\d+)\/rotate$/);
        if (method === 'POST' && chRotateMatch) {
          const id = Number(chRotateMatch[1]);
          const row = await db.prepare(`SELECT * FROM channels WHERE id = ?1`).bind(id).first();
          if (!row) return jsonRes({ error: '通道不存在' }, 404);

          const rawToken = generateRawToken();
          const tokenHash = await sha256Hex(rawToken);
          const tokenPrefix = extractTokenPrefix(rawToken);

          await db
            .prepare(`UPDATE channels SET token_hash = ?1, token_prefix = ?2 WHERE id = ?3`)
            .bind(tokenHash, tokenPrefix, id)
            .run();

          if (env.DEMO_HINT_TOKENS && env.DEMO_HINT_TOKENS[row.slug]) {
            delete env.DEMO_HINT_TOKENS[row.slug];
          }

          const updated = await db.prepare(`SELECT * FROM channels WHERE id = ?1`).bind(id).first();
          return jsonRes({
            ok: true,
            channel: formatChannelPublic(updated, env.DEMO_HINT_TOKENS),
            rawToken,
          });
        }

        const chItemMatch = path.match(/^\/api\/admin\/channels\/(\d+)$/);
        if (chItemMatch && method === 'PATCH') {
          const id = Number(chItemMatch[1]);
          const row = await db.prepare(`SELECT * FROM channels WHERE id = ?1`).bind(id).first();
          if (!row) return jsonRes({ error: '通道不存在' }, 404);

          const bodyRes = await readJsonBody(req);
          if (bodyRes.errorStatus) return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
          const body = bodyRes.data || {};

          const name = body.name !== undefined ? String(body.name).trim().slice(0, 60) : row.name;
          if (!name) return jsonRes({ error: '通道名称不能为空' }, 400);

          const description =
            body.description !== undefined ? String(body.description).trim().slice(0, 200) : row.description;
          const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : Number(row.enabled);
          const rateLimitRpm =
            body.rateLimitRpm !== undefined
              ? Math.min(3600, Math.max(1, Math.round(Number(body.rateLimitRpm))))
              : Number(row.rate_limit_rpm);
          if (!Number.isFinite(rateLimitRpm)) {
            return jsonRes({ error: '每分钟请求限额无效' }, 400);
          }

          let rulesJson = row.rules_json;
          if (body.rules !== undefined) {
            const ruleCheck = validateAndCleanRules(body.rules);
            if (!ruleCheck.ok) return jsonRes({ error: ruleCheck.error }, 400);
            rulesJson = JSON.stringify(ruleCheck.rules);
          }

          await db
            .prepare(
              `UPDATE channels
               SET name = ?1, description = ?2, enabled = ?3, rate_limit_rpm = ?4, rules_json = ?5
               WHERE id = ?6`
            )
            .bind(name, description, enabled, rateLimitRpm, rulesJson, id)
            .run();

          const updated = await db.prepare(`SELECT * FROM channels WHERE id = ?1`).bind(id).first();
          return jsonRes({ ok: true, channel: formatChannelPublic(updated, env.DEMO_HINT_TOKENS) });
        }

        if (chItemMatch && method === 'DELETE') {
          const id = Number(chItemMatch[1]);
          const row = await db.prepare(`SELECT id, slug FROM channels WHERE id = ?1`).bind(id).first();
          if (!row) return jsonRes({ error: '通道不存在' }, 404);

          await db.prepare(`DELETE FROM channel_rate_limits WHERE channel_id = ?1`).bind(id).run();
          await db.prepare(`DELETE FROM telemetry_points WHERE channel_id = ?1`).bind(id).run();
          await db.prepare(`DELETE FROM notifications WHERE channel_id = ?1`).bind(id).run();
          await db.prepare(`DELETE FROM channels WHERE id = ?1`).bind(id).run();

          return jsonRes({ ok: true });
        }

        // 6.4 通知查询、已读与清理
        if (method === 'GET' && path === '/api/admin/notifications') {
          const channelFilter = (url.searchParams.get('channel') || '').trim();
          const levelFilter = (url.searchParams.get('level') || '').trim();
          const unreadOnly = url.searchParams.get('unreadOnly') === '1';
          const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') || 80)));

          const where = [];
          const binds = [];
          if (channelFilter) {
            where.push(`channel_slug = ?${binds.length + 1}`);
            binds.push(channelFilter);
          }
          if (levelFilter && VALID_LEVELS.has(levelFilter)) {
            where.push(`level = ?${binds.length + 1}`);
            binds.push(levelFilter);
          }
          if (unreadOnly) {
            where.push(`is_read = 0`);
          }
          const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
          const rows = await db
            .prepare(
              `SELECT * FROM notifications ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ?${binds.length + 1}`
            )
            .bind(...binds, limit)
            .all();

          return jsonRes({
            ok: true,
            notifications: (rows.results || []).map(formatNotificationPublic),
          });
        }

        if (method === 'POST' && path === '/api/admin/notifications/read') {
          const bodyRes = await readJsonBody(req);
          if (bodyRes.errorStatus) return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
          const body = bodyRes.data || {};

          if (body.all) {
            if (body.channel) {
              await db
                .prepare(`UPDATE notifications SET is_read = 1 WHERE channel_slug = ?1`)
                .bind(String(body.channel))
                .run();
            } else {
              await db.prepare(`UPDATE notifications SET is_read = 1`).run();
            }
          } else if (body.id) {
            await db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ?1`).bind(Number(body.id)).run();
          }
          return jsonRes({ ok: true });
        }

        if (method === 'DELETE' && path === '/api/admin/notifications') {
          const id = url.searchParams.get('id');
          const channel = url.searchParams.get('channel');
          if (id) {
            await db.prepare(`DELETE FROM notifications WHERE id = ?1`).bind(Number(id)).run();
          } else if (channel) {
            await db.prepare(`DELETE FROM notifications WHERE channel_slug = ?1`).bind(channel).run();
          } else {
            await db.prepare(`DELETE FROM notifications`).run();
          }
          return jsonRes({ ok: true });
        }

        // 6.5 遥测时序查询与 CSV 导出
        if (method === 'GET' && path === '/api/admin/telemetry') {
          let slug = (url.searchParams.get('channel') || '').trim();
          let channelRow = slug
            ? await db.prepare(`SELECT * FROM channels WHERE slug = ?1`).bind(slug).first()
            : await db.prepare(`SELECT * FROM channels ORDER BY id ASC LIMIT 1`).first();

          if (!channelRow) {
            return jsonRes({
              ok: true,
              channel: null,
              availableMetrics: [],
              rules: [],
              series: {},
              stats: {},
            });
          }

          const limit = Math.min(1000, Math.max(10, Number(url.searchParams.get('limit') || 240)));
          const metricRows = await db
            .prepare(`SELECT DISTINCT metric FROM telemetry_points WHERE channel_id = ?1 ORDER BY metric ASC`)
            .bind(channelRow.id)
            .all();
          const availableMetrics = (metricRows.results || []).map((r) => r.metric);

          const requestedParam = (url.searchParams.get('metrics') || '').trim();
          const selectedMetrics = requestedParam
            ? requestedParam
                .split(',')
                .map((m) => m.trim())
                .filter((m) => availableMetrics.includes(m))
            : availableMetrics.slice(0, 6);

          const series = {};
          const stats = {};
          for (const m of selectedMetrics) {
            const ptsRes = await db
              .prepare(
                `SELECT id, val, created_at FROM telemetry_points
                 WHERE channel_id = ?1 AND metric = ?2
                 ORDER BY id DESC LIMIT ?3`
              )
              .bind(channelRow.id, m, limit)
              .all();
            const pts = (ptsRes.results || [])
              .reverse()
              .map((p) => ({ id: Number(p.id), v: Number(p.val), t: Number(p.created_at) }));
            series[m] = pts;
            if (pts.length > 0) {
              let min = pts[0].v;
              let max = pts[0].v;
              let sum = 0;
              for (const p of pts) {
                if (p.v < min) min = p.v;
                if (p.v > max) max = p.v;
                sum += p.v;
              }
              stats[m] = {
                latest: pts[pts.length - 1].v,
                latestAt: pts[pts.length - 1].t,
                min,
                max,
                avg: Number((sum / pts.length).toFixed(3)),
                count: pts.length,
              };
            }
          }

          return jsonRes({
            ok: true,
            channel: formatChannelPublic(channelRow, env.DEMO_HINT_TOKENS),
            availableMetrics,
            selectedMetrics,
            rules: parseRulesJson(channelRow.rules_json),
            series,
            stats,
          });
        }

        if (method === 'GET' && path === '/api/admin/telemetry/export.csv') {
          const slug = (url.searchParams.get('channel') || '').trim();
          const metric = (url.searchParams.get('metric') || '').trim();
          const channelRow = slug
            ? await db.prepare(`SELECT * FROM channels WHERE slug = ?1`).bind(slug).first()
            : await db.prepare(`SELECT * FROM channels ORDER BY id ASC LIMIT 1`).first();

          if (!channelRow) {
            return textRes('id,channel,metric,value,timestamp_ms,iso_time\n', 200, 'text/csv; charset=utf-8', {
              'Content-Disposition': 'attachment; filename="telemetry-empty.csv"',
            });
          }

          let rowsRes;
          if (metric) {
            rowsRes = await db
              .prepare(
                `SELECT id, channel_slug, metric, val, created_at
                 FROM telemetry_points
                 WHERE channel_id = ?1 AND metric = ?2
                 ORDER BY id ASC`
              )
              .bind(channelRow.id, metric)
              .all();
          } else {
            rowsRes = await db
              .prepare(
                `SELECT id, channel_slug, metric, val, created_at
                 FROM telemetry_points
                 WHERE channel_id = ?1
                 ORDER BY id ASC`
              )
              .bind(channelRow.id)
              .all();
          }

          const lines = ['id,channel,metric,value,timestamp_ms,iso_time'];
          for (const r of rowsRes.results || []) {
            const ts = Number(r.created_at);
            const iso = new Date(ts).toISOString();
            lines.push(
              [
                csvCell(r.id),
                csvCell(r.channel_slug),
                csvCell(r.metric),
                csvCell(r.val),
                csvCell(ts),
                csvCell(iso),
              ].join(',')
            );
          }

          const safeFileSlug = channelRow.slug.replace(/[^a-z0-9-_]/gi, '_');
          return textRes(`${lines.join('\n')}\n`, 200, 'text/csv; charset=utf-8', {
            'Content-Disposition': `attachment; filename="telemetry-${safeFileSlug}.csv"`,
          });
        }

        // 6.6 控制台一键交互模拟：发送一批 ESP32 遥测曲线点或测试长任务通知
        if (method === 'POST' && path === '/api/admin/simulate') {
          const bodyRes = await readJsonBody(req);
          if (bodyRes.errorStatus) return jsonRes({ error: bodyRes.errorMsg }, bodyRes.errorStatus);
          const body = bodyRes.data || {};
          const slug = String(body.channelSlug || '').trim();
          const mode = String(body.mode || 'telemetry_batch').trim();

          const channelRow = slug
            ? await db.prepare(`SELECT * FROM channels WHERE slug = ?1`).bind(slug).first()
            : await db.prepare(`SELECT * FROM channels ORDER BY id ASC LIMIT 1`).first();

          if (!channelRow) {
            return jsonRes({ error: '请先创建至少一个通道' }, 400);
          }

          if (mode === 'notification') {
            const samples = [
              {
                title: 'Vivado 比特流综合与时序收敛完成',
                message: '工程 top_fpga_daq 已生成 bitstream，最差负建立时序裕量（WNS）+0.164 ns，零违例。',
                level: 'ok',
                tags: ['FPGA', 'Vivado', '时序收敛'],
                durationMs: 1428000,
              },
              {
                title: 'Python 批量波形拟合任务跑完',
                message: '共处理 128 组示波器采样文件，均方根误差（RMSE）0.0042，结果已归档。',
                level: 'info',
                tags: ['Python', '批处理'],
                durationMs: 284500,
              },
              {
                title: '实验台稳压源纹波偏高提醒',
                message: '3.3V 供电轨瞬态跌落至 3.19V，建议检查退耦电容与负载峰值电流。',
                level: 'warn',
                tags: ['电源', 'ESP32'],
                durationMs: null,
              },
            ];
            const pick = samples[Math.floor(Math.random() * samples.length)];
            const notifId = await insertNotificationAndPrune(db, env, {
              channelId: channelRow.id,
              channelSlug: channelRow.slug,
              channelName: channelRow.name,
              ...pick,
              source: 'push',
              createdAt: now,
            });
            await db
              .prepare(`UPDATE channels SET last_used_at = ?1, push_count = push_count + 1 WHERE id = ?2`)
              .bind(now, channelRow.id)
              .run();
            return jsonRes({ ok: true, mode, notificationId: notifId, level: pick.level });
          }

          // 生成一批平滑的模拟 ESP32 遥测采样点（支持常规批次或高温越界触发告警）
          const count = mode === 'telemetry_spike' ? 6 : 12;
          let totalIngested = 0;
          const allAlerts = [];
          const basePhase = (now / 15000) % (Math.PI * 2);
          for (let i = 0; i < count; i++) {
            const ptTime = now - (count - 1 - i) * 2000;
            const phase = basePhase + i * 0.42;
            const isSpikePeak = mode === 'telemetry_spike' && i === count - 1;
            const temp = isSpikePeak
              ? Number((77.4 + Math.random() * 3.2).toFixed(2))
              : Number((47.5 + Math.sin(phase) * 5.8 + (Math.random() - 0.5) * 1.4).toFixed(2));
            const vcc = Number((3.305 + Math.cos(phase * 0.7) * 0.018 + (Math.random() - 0.5) * 0.006).toFixed(3));
            const rssi = Math.round(-56 + Math.sin(phase * 0.5) * 4 + (Math.random() - 0.5) * 2);

            const res = await ingestTelemetryPoints(
              db,
              env,
              channelRow,
              { temp_c: temp, vcc_v: vcc, rssi_dbm: rssi },
              ptTime
            );
            if (res.ok) {
              totalIngested += res.ingested;
              allAlerts.push(...res.alertsTriggered);
            }
          }
          return jsonRes({
            ok: true,
            mode,
            ingested: totalIngested,
            alertsTriggered: allAlerts,
          });
        }
      }

      return jsonRes({ error: '未找到请求的接口或页面', path: esc(path) }, 404);
    } catch {
      return jsonRes({ error: '服务器内部处理异常，请稍后重试' }, 500);
    }
  },
};
