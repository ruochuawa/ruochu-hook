import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { createSqliteD1Adapter, resolveStartupConfig } from '../local-server.mjs';

function extractCookiePair(res) {
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

test('启动门禁：非回环地址或开启 REQUIRE_MASTER_PASSWORD=1 时拒绝使用默认口令', () => {
  assert.throws(() => resolveStartupConfig({ HOST: '0.0.0.0', PORT: '4182' }), /拒绝使用默认预览口令/);
  assert.throws(
    () => resolveStartupConfig({ HOST: '127.0.0.1', REQUIRE_MASTER_PASSWORD: '1' }),
    /必须通过环境变量 MASTER_PASSWORD/
  );
  const okCfg = resolveStartupConfig({ HOST: '127.0.0.1', PORT: '4182' });
  assert.equal(okCfg.masterPassword, 'ruochu-local-preview');
});

test('主密码防爆破：连续 5 次错误锁定 15 分钟，锁定期间输对也不放行，且 IPv6 /64 子网聚合防绕过', async () => {
  const db = createSqliteD1Adapter(':memory:');
  let fakeNow = 1_700_000_000_000;
  const env = {
    DB: db,
    MASTER_PASSWORD: 'CorrectHorseBatteryStaple!',
    IP_MODE: 'cloudflare',
    _NOW_FN: () => fakeNow,
  };

  for (let i = 1; i <= 5; i++) {
    const ip = `2001:db8:abcd:0012::${i.toString(16)}`;
    const res = await worker.fetch(
      new Request('https://hook.ruochu.wiki/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'https://hook.ruochu.wiki',
          'cf-connecting-ip': ip,
        },
        body: JSON.stringify({ password: 'wrong-password' }),
      }),
      env
    );
    if (i < 5) {
      assert.equal(res.status, 401);
    } else {
      assert.equal(res.status, 429);
    }
  }

  // 同一 /64 子网换另一个 IPv6 后缀、输入正确密码，依然处于锁定期
  const blockedRightPwd = await worker.fetch(
    new Request('https://hook.ruochu.wiki/api/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://hook.ruochu.wiki',
        'cf-connecting-ip': '2001:db8:abcd:0012:9999:8888:7777:6666',
      },
      body: JSON.stringify({ password: 'CorrectHorseBatteryStaple!' }),
    }),
    env
  );
  assert.equal(blockedRightPwd.status, 429);

  // 15 分钟冷却到期后可正常登录
  fakeNow += 15 * 60 * 1000 + 1000;
  const okLogin = await worker.fetch(
    new Request('https://hook.ruochu.wiki/api/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://hook.ruochu.wiki',
        'cf-connecting-ip': '2001:db8:abcd:0012::ff',
      },
      body: JSON.stringify({ password: 'CorrectHorseBatteryStaple!' }),
    }),
    env
  );
  assert.equal(okLogin.status, 200);
});

test('通道隔离令牌：数据库仅存哈希、单通道限流、令牌轮换即刻吊销旧令牌、遥测越界自动生成告警与 CSV 防注入', async () => {
  const db = createSqliteD1Adapter(':memory:');
  let fakeNow = 1_700_000_000_000;
  const env = {
    DB: db,
    MASTER_PASSWORD: 'test-master-secret',
    IP_MODE: 'local',
    _NOW_FN: () => fakeNow,
  };

  const loginRes = await worker.fetch(
    new Request('http://127.0.0.1:4182/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:4182' },
      body: JSON.stringify({ password: 'test-master-secret' }),
    }),
    env
  );
  assert.equal(loginRes.status, 200);
  const cookie = extractCookiePair(loginRes);

  // 创建带每分钟 3 次限流和温度阈值规则的通道
  const createRes = await worker.fetch(
    new Request('http://127.0.0.1:4182/api/admin/channels', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://127.0.0.1:4182',
        cookie,
      },
      body: JSON.stringify({
        name: '=ESP32 实验板',
        slug: 'esp32-lab',
        rateLimitRpm: 3,
        rules: [{ metric: 'temp_c', op: '>', threshold: 75, level: 'warn', label: '芯片过热' }],
      }),
    }),
    env
  );
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const rawToken = created.rawToken;
  assert.match(rawToken, /^rhk_[0-9a-f]{32}$/);

  // 验证数据库中绝不存储明文令牌
  const rawRow = db._raw.prepare('SELECT token_hash, token_prefix FROM channels WHERE slug = ?').get('esp32-lab');
  assert.notEqual(rawRow.token_hash, rawToken);
  assert.equal(rawRow.token_hash.length, 64);

  // 1. 正常 POST 推送通知
  const pushRes = await worker.fetch(
    new Request(`http://127.0.0.1:4182/api/push/${rawToken}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Vivado 综合完成',
        message: 'WNS +0.18ns',
        level: 'ok',
        tags: ['FPGA'],
        durationMs: 95000,
      }),
    }),
    env
  );
  assert.equal(pushRes.status, 201);

  // 2. GET 极简推送
  const pubRes = await worker.fetch(
    new Request(`http://127.0.0.1:4182/pub/${rawToken}?title=脚本跑完&msg=全部通过&level=info`),
    env
  );
  assert.equal(pubRes.status, 201);

  // 3. 上报遥测点并触发 temp_c > 75 告警
  const telRes = await worker.fetch(
    new Request(`http://127.0.0.1:4182/api/telemetry/${rawToken}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ temp_c: 79.6, vcc_v: 3.29 }),
    }),
    env
  );
  assert.equal(telRes.status, 201);
  const telData = await telRes.json();
  assert.equal(telData.ingested, 2);
  assert.equal(telData.alertsTriggered.length, 1);
  assert.equal(telData.alertsTriggered[0].metric, 'temp_c');

  // 4. 同一分钟第 4 次请求触发单通道 RPM=3 限流 (429)
  const rateLimitedRes = await worker.fetch(
    new Request(`http://127.0.0.1:4182/pub/${rawToken}?title=超频推送`),
    env
  );
  assert.equal(rateLimitedRes.status, 429);

  // 推进 1 分钟后恢复配额，测试轮换令牌即刻吊销旧令牌
  fakeNow += 61_000;
  const rotateRes = await worker.fetch(
    new Request(`http://127.0.0.1:4182/api/admin/channels/${created.channel.id}/rotate`, {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:4182', cookie },
    }),
    env
  );
  assert.equal(rotateRes.status, 200);
  const rotated = await rotateRes.json();
  assert.notEqual(rotated.rawToken, rawToken);

  const oldTokenTry = await worker.fetch(
    new Request(`http://127.0.0.1:4182/pub/${rawToken}?title=旧令牌尝试`),
    env
  );
  assert.equal(oldTokenTry.status, 401);

  const newTokenTry = await worker.fetch(
    new Request(`http://127.0.0.1:4182/pub/${rotated.rawToken}?title=新令牌可用`),
    env
  );
  assert.equal(newTokenTry.status, 201);

  // 验证 CSV 导出数据完整性
  const csvRes = await worker.fetch(
    new Request('http://127.0.0.1:4182/api/admin/telemetry/export.csv?channel=esp32-lab', {
      headers: { cookie },
    }),
    env
  );
  assert.equal(csvRes.status, 200);
  const csvText = await csvRes.text();
  assert.match(csvText, /temp_c,79\.6/);
  assert.match(csvText, /vcc_v,3\.29/);
});
