// 使用 Node.js 26 内置的 node:sqlite 模拟 Cloudflare D1，支持本机零依赖预览与自有服务器独立部署
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import worker, { ensureSchema, sha256Hex, generateRawToken } from './src/index.js';

export const MAX_BODY_BYTES = 256 * 1024;

export function createSqliteD1Adapter(dbPath = ':memory:') {
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL;');

  return {
    _raw: sqlite,
    prepare(sql) {
      let bound = [];
      const api = {
        bind(...args) {
          bound = args.map((v) => (v === undefined ? null : v));
          return api;
        },
        async first(colName) {
          const stmt = sqlite.prepare(sql);
          const row = stmt.get(...bound) || null;
          if (!row) return null;
          return colName ? row[colName] : row;
        },
        async all() {
          const stmt = sqlite.prepare(sql);
          const results = stmt.all(...bound);
          return { results, success: true };
        },
        async run() {
          const stmt = sqlite.prepare(sql);
          const info = stmt.run(...bound);
          return {
            success: true,
            meta: {
              changes: Number(info.changes || 0),
              last_row_id: Number(info.lastInsertRowid || 0),
            },
          };
        },
      };
      return api;
    },
  };
}

export async function readBodyLimited(req, maxBytes = MAX_BODY_BYTES) {
  const declaredLen = Number(req.headers?.['content-length']);
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    const err = new Error('请求体超出 256 KB 限制');
    err.statusCode = 413;
    throw err;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      const err = new Error('请求体超出 256 KB 限制');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(buf);
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

export function resolveStartupConfig(envVars = process.env) {
  const port = Number(envVars.PORT || 4182);
  const host = String(envVars.HOST || '127.0.0.1').trim();
  const rawMaster = String(envVars.MASTER_PASSWORD || '').trim();
  const requireMaster = envVars.REQUIRE_MASTER_PASSWORD === '1';
  const isLoopback = host === '127.0.0.1' || host === 'localhost';

  if (requireMaster && !rawMaster) {
    throw new Error('已启用 REQUIRE_MASTER_PASSWORD=1，必须通过环境变量 MASTER_PASSWORD 设置强主密码');
  }
  if (!isLoopback && !rawMaster) {
    throw new Error(`当前监听地址为 ${host}（非本机回环），拒绝使用默认预览口令，请先设置环境变量 MASTER_PASSWORD`);
  }

  return {
    port,
    host,
    masterPassword: rawMaster || 'ruochu-local-preview',
    usingDefaultPassword: !rawMaster,
    dbFile: envVars.DB_FILE || ':memory:',
    siteDomain: envVars.SITE_DOMAIN || `${host}:${port}`,
    ipMode: envVars.IP_MODE || 'local',
    trustForwardedProto: envVars.TRUST_FORWARDED_PROTO || '0',
    seedDemo: envVars.SEED_DEMO !== '0' && (!envVars.DB_FILE || envVars.DB_FILE === ':memory:'),
  };
}

export async function seedDemoPreviewData(db) {
  await ensureSchema(db);
  const now = Date.now();
  const demoHints = {};

  const espToken = generateRawToken();
  const espHash = await sha256Hex(espToken);
  const espPrefix = espToken.slice(4, 10);
  demoHints['esp32-bench'] = espToken;

  const espRules = JSON.stringify([
    { metric: 'temp_c', op: '>', threshold: 75, level: 'warn', label: '芯片结温过高告警' },
    { metric: 'vcc_v', op: '<', threshold: 3.15, level: 'err', label: '3.3V 供电轨欠压告警' },
  ]);

  const espIns = await db
    .prepare(
      `INSERT INTO channels (slug, name, description, token_hash, token_prefix, enabled, rate_limit_rpm, rules_json, created_at, last_used_at, push_count, telemetry_count)
       VALUES (?1, ?2, ?3, ?4, ?5, 1, 120, ?6, ?7, ?7, 1, 54)`
    )
    .bind(
      'esp32-bench',
      'ESP32 实验台遥测',
      '采集开发板温度、3.3V 供电轨电压与无线信号强度',
      espHash,
      espPrefix,
      espRules,
      now - 600000
    )
    .run();
  const espId = Number(espIns.meta.last_row_id);

  const fpgaToken = generateRawToken();
  const fpgaHash = await sha256Hex(fpgaToken);
  const fpgaPrefix = fpgaToken.slice(4, 10);
  demoHints['fpga-build'] = fpgaToken;

  const fpgaIns = await db
    .prepare(
      `INSERT INTO channels (slug, name, description, token_hash, token_prefix, enabled, rate_limit_rpm, rules_json, created_at, last_used_at, push_count, telemetry_count)
       VALUES (?1, ?2, ?3, ?4, ?5, 1, 60, '[]', ?6, ?6, 2, 0)`
    )
    .bind(
      'fpga-build',
      'FPGA 综合与长脚本通知',
      'Vivado 比特流生成、仿真批处理与耗时脚本完成推送',
      fpgaHash,
      fpgaPrefix,
      now - 900000
    )
    .run();
  const fpgaId = Number(fpgaIns.meta.last_row_id);

  for (let i = 0; i < 18; i++) {
    const t = now - (17 - i) * 15000;
    const phase = i * 0.38;
    const temp = Number((46.8 + Math.sin(phase) * 5.4 + Math.cos(phase * 1.7) * 1.1).toFixed(2));
    const vcc = Number((3.304 + Math.cos(phase * 0.6) * 0.016).toFixed(3));
    const rssi = Math.round(-55 + Math.sin(phase * 0.5) * 4);
    for (const [metric, val] of [
      ['temp_c', temp],
      ['vcc_v', vcc],
      ['rssi_dbm', rssi],
    ]) {
      await db
        .prepare(
          `INSERT INTO telemetry_points (channel_id, channel_slug, metric, val, created_at)
           VALUES (?1, 'esp32-bench', ?2, ?3, ?4)`
        )
        .bind(espId, metric, val, t)
        .run();
    }
  }

  await db
    .prepare(
      `INSERT INTO notifications (channel_id, channel_slug, channel_name, title, message, level, tags_json, duration_ms, is_read, source, created_at)
       VALUES (?1, 'fpga-build', 'FPGA 综合与长脚本通知', ?2, ?3, 'ok', ?4, 1342000, 0, 'push', ?5)`
    )
    .bind(
      fpgaId,
      'Vivado 比特流综合与时序收敛通过',
      '工程 uart_spi_bridge 已完成综合与布局布线，最差建立时间裕量（WNS）+0.218 ns，零时序违例。',
      JSON.stringify(['FPGA', 'Vivado', '时序收敛']),
      now - 180000
    )
    .run();

  await db
    .prepare(
      `INSERT INTO notifications (channel_id, channel_slug, channel_name, title, message, level, tags_json, duration_ms, is_read, source, created_at)
       VALUES (?1, 'esp32-bench', 'ESP32 实验台遥测', ?2, ?3, 'info', ?4, null, 0, 'push', ?5)`
    )
    .bind(
      espId,
      'ESP32 实验台传感器通道已就绪',
      '当前以 15 秒周期上报 temp_c、vcc_v 与 rssi_dbm 三个遥测指标，支持控制台实时示波与 CSV 导出。',
      JSON.stringify(['ESP32', '传感器']),
      now - 420000
    )
    .run();

  return demoHints;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let cfg;
  try {
    cfg = resolveStartupConfig(process.env);
  } catch (err) {
    console.error(`[Ruochu Hook 启动拒绝] ${err.message}`);
    process.exit(1);
  }

  const db = createSqliteD1Adapter(cfg.dbFile);
  let demoHints = null;
  if (cfg.seedDemo) {
    demoHints = await seedDemoPreviewData(db);
  } else {
    await ensureSchema(db);
  }

  const env = {
    DB: db,
    SITE_DOMAIN: cfg.siteDomain,
    MASTER_PASSWORD: cfg.masterPassword,
    SESSION_SECRET: process.env.SESSION_SECRET || '',
    IP_MODE: cfg.ipMode,
    TRUST_FORWARDED_PROTO: cfg.trustForwardedProto,
    DEMO_HINT_TOKENS: demoHints,
  };

  const server = http.createServer(async (req, res) => {
    try {
      const bodyBuf =
        req.method === 'GET' || req.method === 'HEAD'
          ? undefined
          : await readBodyLimited(req, MAX_BODY_BYTES);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
        else if (v !== undefined) headers.set(k, v);
      }
      const url = `http://${req.headers.host || `${cfg.host}:${cfg.port}`}${req.url}`;
      const webReq = new Request(url, {
        method: req.method,
        headers,
        body: bodyBuf,
      });

      const webRes = await worker.fetch(webReq, env, {
        remoteAddress: req.socket?.remoteAddress || '127.0.0.1',
      });
      res.statusCode = webRes.status;
      webRes.headers.forEach((val, key) => res.setHeader(key, val));
      const arr = Buffer.from(await webRes.arrayBuffer());
      res.end(arr);
    } catch (err) {
      if (err && err.statusCode === 413) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Connection', 'close');
        res.end(JSON.stringify({ error: '请求体超出 256 KB 限制' }));
        return;
      }
      console.error('[Ruochu Hook 内部异常]', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify({ error: '服务器内部错误' }));
    }
  });

  server.requestTimeout = 15000;
  server.headersTimeout = 10000;

  server.listen(cfg.port, cfg.host, () => {
    const pwdHint = cfg.usingDefaultPassword
      ? ` (本机测试默认主密码: ${cfg.masterPassword})`
      : ' (已加载自定义主密码)';
    console.log(`Ruochu Hook 服务已启动: http://${cfg.host}:${cfg.port}/${pwdHint}`);
  });
}
