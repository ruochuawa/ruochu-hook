// Ruochu Hook 前端界面渲染模块（零外部依赖、严格 CSP、高分屏 Canvas 示波台）

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderFaviconSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#0b1120"/>
  <rect x="4" y="4" width="56" height="56" rx="11" fill="none" stroke="#1e293b" stroke-width="2"/>
  <path d="M10 35 H20 L25 20 L33 46 L40 26 L45 35 H54" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="54" cy="35" r="3.5" fill="#34d399"/>
</svg>`;
}

export function renderCss() {
  return `[hidden] { display: none !important; }

:root {
  --bg: #090e1a;
  --bg-card: #111827;
  --bg-elev: #172033;
  --bg-input: #0b1220;
  --border: #1f2d44;
  --border-hi: #33486b;
  --text: #e5edf8;
  --text-dim: #94a3b8;
  --text-muted: #64748b;
  --accent: #38bdf8;
  --accent-hover: #0ea5e9;
  --ok: #34d399;
  --info: #38bdf8;
  --warn: #fbbf24;
  --err: #fb7185;
  --radius: 12px;
  --radius-sm: 8px;
  --font-sans: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
  --font-mono: ui-monospace, "Cascadia Mono", "SFMono-Regular", Consolas, monospace;
}

*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  max-width: 100%;
  overflow-x: hidden;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}

a {
  color: var(--accent);
  text-decoration: none;
}

button, input, select, textarea {
  font-family: inherit;
  font-size: 13px;
  color: var(--text);
}

.shell {
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  padding: 16px;
}

/* 顶部状态栏 */
.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  background: linear-gradient(180deg, #131c2f 0%, #0f1728 100%);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 16px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.brand-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #0b1120;
  border: 1px solid var(--border-hi);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.2px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.brand-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-dim);
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ok);
  box-shadow: 0 0 8px var(--ok);
  display: inline-block;
}

.top-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* 按钮与表单控件 */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hi);
  background: var(--bg-elev);
  color: var(--text);
  cursor: pointer;
  font-weight: 500;
  transition: border-color 0.15s, background 0.15s;
  white-space: nowrap;
  max-width: 100%;
}

.btn:hover:not(:disabled) {
  border-color: var(--accent);
  background: #1d2942;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-primary {
  background: #0369a1;
  border-color: #0284c7;
  color: #f8fafc;
}

.btn-primary:hover:not(:disabled) {
  background: #0284c7;
  border-color: var(--accent);
}

.btn-warn {
  background: rgba(251, 191, 36, 0.12);
  border-color: rgba(251, 191, 36, 0.45);
  color: #fde68a;
}

.btn-warn:hover:not(:disabled) {
  background: rgba(251, 191, 36, 0.22);
  border-color: var(--warn);
}

.btn-danger {
  background: rgba(251, 113, 133, 0.12);
  border-color: rgba(251, 113, 133, 0.4);
  color: #fecdd3;
}

.btn-danger:hover:not(:disabled) {
  background: rgba(251, 113, 133, 0.22);
  border-color: var(--err);
}

.btn-sm {
  padding: 4px 9px;
  font-size: 12px;
}

.toggle-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text-dim);
  cursor: pointer;
  user-select: none;
  font-size: 12px;
}

.toggle-chip.active {
  border-color: rgba(56, 189, 248, 0.55);
  background: rgba(56, 189, 248, 0.12);
  color: #e0f2fe;
}

.input, .select {
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text);
  outline: none;
  max-width: 100%;
  min-width: 0;
}

.input:focus, .select:focus {
  border-color: var(--accent);
}

/* 登录面板 */
.login-wrap {
  max-width: 440px;
  margin: 48px auto;
  padding: 24px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.login-title {
  margin: 0 0 6px;
  font-size: 19px;
}

.login-desc {
  margin: 0 0 16px;
  color: var(--text-dim);
  font-size: 13px;
}

.demo-banner {
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: rgba(52, 211, 153, 0.1);
  border: 1px solid rgba(52, 211, 153, 0.35);
  color: #a7f3d0;
  font-size: 12px;
  margin-bottom: 14px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.form-row label {
  font-size: 12px;
  color: var(--text-dim);
}

.err-msg {
  color: var(--err);
  font-size: 12px;
  margin-top: 6px;
}

/* 主面板卡片与网格 */
.card {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  margin-bottom: 16px;
  min-width: 0;
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-sub {
  font-size: 12px;
  color: var(--text-dim);
  margin: 2px 0 0;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* 遥测示波台 */
.metric-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.metric-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text-dim);
  cursor: pointer;
  font-size: 12px;
  font-family: var(--font-mono);
}

.metric-pill.active {
  color: var(--text);
  border-color: var(--border-hi);
  background: var(--bg-elev);
}

.swatch {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.stat-box {
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  border: 1px solid var(--border);
  min-width: 0;
}

.stat-label {
  font-size: 12px;
  color: var(--text-dim);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.stat-val {
  font-size: 21px;
  font-weight: 700;
  font-family: var(--font-mono);
  margin: 4px 0;
  font-variant-numeric: tabular-nums;
}

.stat-meta {
  font-size: 11px;
  color: var(--text-muted);
  font-family: var(--font-mono);
}

.canvas-stage {
  position: relative;
  width: 100%;
  height: 310px;
  background: #070b14;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

#telemetryCanvas {
  display: block;
  width: 100%;
  height: 100%;
}

.chart-tooltip {
  position: absolute;
  pointer-events: none;
  background: rgba(11, 18, 32, 0.94);
  border: 1px solid var(--border-hi);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
  font-family: var(--font-mono);
  z-index: 10;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  max-width: 250px;
}

.sim-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

/* 双栏布局：左通知流，右通道与代码生成 */
.split-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 16px;
  align-items: start;
}

@media (max-width: 980px) {
  .split-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* 通知列表 */
.notif-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 620px;
  overflow-y: auto;
}

.notif-item {
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-left: 4px solid var(--info);
  min-width: 0;
}

.notif-item.lvl-ok { border-left-color: var(--ok); }
.notif-item.lvl-info { border-left-color: var(--info); }
.notif-item.lvl-warn { border-left-color: var(--warn); }
.notif-item.lvl-err { border-left-color: var(--err); }
.notif-item.unread { background: #101a2e; border-color: #273957; }

.notif-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 5px;
}

.notif-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}

.badge-ok { background: rgba(52, 211, 153, 0.15); color: #6ee7b7; }
.badge-info { background: rgba(56, 189, 248, 0.15); color: #7dd3fc; }
.badge-warn { background: rgba(251, 191, 36, 0.16); color: #fcd34d; }
.badge-err { background: rgba(251, 113, 133, 0.18); color: #fda4af; }
.badge-neutral { background: #1b263b; color: var(--text-dim); font-weight: 500; }

.notif-title {
  font-weight: 600;
  font-size: 14px;
  margin: 0 0 4px;
  word-break: break-word;
}

.notif-msg {
  margin: 0;
  color: var(--text-dim);
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
}

.notif-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-muted);
}

.tag-chip {
  padding: 1px 6px;
  border-radius: 4px;
  background: #172236;
  border: 1px solid var(--border);
  color: var(--text-dim);
  font-size: 11px;
}

/* 通道管理 */
.token-reveal {
  padding: 12px;
  border-radius: var(--radius-sm);
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.45);
  margin-bottom: 12px;
}

.token-code {
  display: block;
  padding: 8px 10px;
  margin: 6px 0;
  background: #060a12;
  border: 1px solid var(--border);
  border-radius: 6px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: #7dd3fc;
  overflow-x: auto;
  word-break: break-all;
}

.channel-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.ch-card {
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  border: 1px solid var(--border);
  min-width: 0;
}

.ch-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ch-name {
  font-weight: 600;
  font-size: 14px;
}

.ch-slug {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--accent);
}

.ch-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 12px;
  color: var(--text-dim);
  margin: 8px 0;
}

.ch-rules {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.create-box {
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-elev);
  border: 1px solid var(--border);
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 560px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
  .shell {
    padding: 10px;
  }
  .card {
    padding: 12px;
  }
  .canvas-stage {
    height: 250px;
  }
}

.rule-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 6px;
}

/* 代码生成器 */
.tab-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 10px 0;
}

.tab-btn {
  padding: 6px 11px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text-dim);
  cursor: pointer;
  font-size: 12px;
}

.tab-btn.active {
  border-color: var(--accent);
  background: rgba(56, 189, 248, 0.14);
  color: var(--text);
}

.code-wrap {
  position: relative;
  min-width: 0;
}

.code-pre {
  margin: 0;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: #060a12;
  border: 1px solid var(--border);
  color: #dbeafe;
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.5;
  max-width: 100%;
  overflow-x: auto;
  white-space: pre;
}

.empty-hint {
  padding: 24px 12px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

.toast {
  position: fixed;
  right: 16px;
  bottom: 16px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  background: #132038;
  border: 1px solid var(--accent);
  color: var(--text);
  font-size: 13px;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
  z-index: 50;
  max-width: calc(100vw - 32px);
}

.w-full { width: 100%; }
.text-xs-dim { font-size: 12px; color: var(--text-dim); }
.mb-12 { margin-bottom: 12px; }
.mt-8 { margin-top: 8px; }
.m-0 { margin: 0; }
.token-reveal-title { font-weight: 600; font-size: 13px; }
`;
}

export function renderHtmlPage({ authed = false, siteDomain = 'hook.ruochu.wiki', isDemoMemory = false } = {}) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>若初遥测与长任务推送台 · ${esc(siteDomain)}</title>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/app.css">
</head>
<body data-authed="${authed ? '1' : '0'}" data-demo="${isDemoMemory ? '1' : '0'}">
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 64 64">
            <path d="M8 35 H18 L24 18 L33 47 L41 25 L46 35 H56" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <div>
          <h1 class="brand-title">
            <span>若初硬件遥测与长任务推送台</span>
            <span class="live-dot" title="服务在线"></span>
          </h1>
          <p class="brand-sub">${esc(siteDomain)} · FPGA 综合构建提醒 · Python 批处理回调 · 单片机传感器实时示波</p>
        </div>
      </div>

      <div id="topAuthedBar" class="top-actions" ${authed ? '' : 'hidden'}>
        <button type="button" id="toggleAutoRefresh" class="toggle-chip active" title="每 5 秒自动同步最新曲线与通知">
          <span>自动刷新</span>
        </button>
        <button type="button" id="toggleDesktopNotif" class="toggle-chip" title="收到新消息时弹出浏览器系统通知">
          <span>桌面通知</span>
        </button>
        <button type="button" id="toggleAudioChime" class="toggle-chip active" title="收到完成或告警事件时播放轻柔合成提示音">
          <span>声音提示</span>
        </button>
        <button type="button" id="btnRefreshNow" class="btn btn-sm">立即同步</button>
        <button type="button" id="btnLogout" class="btn btn-sm">退出</button>
      </div>
    </header>

    <!-- 登录视图 -->
    <section id="loginView" class="login-wrap" ${authed ? 'hidden' : ''}>
      <h2 class="login-title">验证控制台主密码</h2>
      <p class="login-desc">外部脚本与硬件仅凭各通道独立令牌（SHA-256 哈希校验）单向上报；查看曲线与管理令牌需验证主人密码。</p>
      <div id="demoLoginHint" class="demo-banner" ${isDemoMemory ? '' : 'hidden'}>
        本机内存演示模式已预置 ESP32 温湿度供电曲线与 Vivado 综合通知。默认测试主密码：<code>ruochu-local-preview</code>
      </div>
      <form id="loginForm">
        <div class="form-row">
          <label for="loginPassword">主密码（MASTER_PASSWORD）</label>
          <input id="loginPassword" name="password" type="password" class="input" autocomplete="current-password" placeholder="请输入控制台主密码" required>
        </div>
        <button type="submit" id="btnLoginSubmit" class="btn btn-primary w-full">进入示波与推送控制台</button>
        <div id="loginError" class="err-msg" hidden></div>
      </form>
    </section>

    <!-- 控制台主视图 -->
    <main id="dashboardView" ${authed ? '' : 'hidden'}>
      <!-- 1. 硬件遥测实时示波台 -->
      <section class="card" aria-labelledby="oscTitle">
        <div class="card-head">
          <div>
            <h2 id="oscTitle" class="card-title">硬件与传感器实时遥测示波台</h2>
            <p class="card-sub">高分屏多通道时序曲线 · 环形缓冲区自动淘汰旧点 · 越界自动转告警通知</p>
          </div>
          <div class="toolbar">
            <label for="telemetryChannelSelect" class="text-xs-dim">通道：</label>
            <select id="telemetryChannelSelect" class="select"></select>
            <select id="telemetryLimitSelect" class="select" title="采样窗口点数">
              <option value="60">最近 60 点</option>
              <option value="150" selected>最近 150 点</option>
              <option value="400">最近 400 点</option>
              <option value="1000">最近 1000 点</option>
            </select>
            <button type="button" id="toggleScaleMode" class="toggle-chip active" title="切换多指标各自独立自适应量程或共享统一坐标轴">
              量程：独立示波
            </button>
            <a id="btnExportCsv" class="btn btn-sm" href="/api/admin/telemetry/export.csv" download>导出 CSV</a>
          </div>
        </div>

        <div id="metricPills" class="metric-pills"></div>
        <div id="telemetryStats" class="stats-grid"></div>

        <div class="canvas-stage">
          <canvas id="telemetryCanvas"></canvas>
          <div id="chartTooltip" class="chart-tooltip" hidden></div>
        </div>

        <div class="sim-bar">
          <div class="text-xs-dim">
            交互测试：无需外部硬件，一键向当前选中通道注入模拟传感器波形或长任务通知
          </div>
          <div class="toolbar">
            <button type="button" id="btnSimTelemetry" class="btn btn-sm btn-primary">模拟发送一批 ESP32 遥测数据</button>
            <button type="button" id="btnSimSpike" class="btn btn-sm btn-warn">模拟高温越界脉冲 (&gt;75°C)</button>
            <button type="button" id="btnSimNotif" class="btn btn-sm">模拟发送测试通知</button>
          </div>
        </div>
      </section>

      <!-- 双栏：通知推送流 + 通道管理与代码生成器 -->
      <div class="split-grid">
        <!-- 2. 长任务消息推送流 -->
        <section class="card" aria-labelledby="notifSectionTitle">
          <div class="card-head">
            <div>
              <h2 id="notifSectionTitle" class="card-title">
                <span>长任务消息推送流</span>
                <span id="unreadBadge" class="badge badge-info" hidden>0 未读</span>
              </h2>
              <p class="card-sub">汇聚编译脚本回调、站点巡检 Webhook 与遥测阈值越界事件</p>
            </div>
            <div class="toolbar">
              <button type="button" id="btnMarkAllRead" class="btn btn-sm">全部已读</button>
              <button type="button" id="btnClearNotifs" class="btn btn-sm btn-danger">清空历史</button>
            </div>
          </div>

          <div class="toolbar mb-12">
            <select id="filterChannel" class="select">
              <option value="">全部通道</option>
            </select>
            <select id="filterLevel" class="select">
              <option value="">全部级别</option>
              <option value="ok">成功 (ok)</option>
              <option value="info">信息 (info)</option>
              <option value="warn">警告 (warn)</option>
              <option value="err">错误 (err)</option>
            </select>
            <label class="toggle-chip" id="filterUnreadChip">
              <input type="checkbox" id="filterUnreadOnly" class="m-0">
              <span>仅看未读</span>
            </label>
          </div>

          <div id="notifList" class="notif-list"></div>
        </section>

        <div>
          <!-- 3. 通道令牌管理 -->
          <section class="card" aria-labelledby="chTitle">
            <div class="card-head">
              <div>
                <h2 id="chTitle" class="card-title">通道令牌与阈值规则</h2>
                <p class="card-sub">数据库仅保存令牌 SHA-256 哈希与 6 位识别前缀，支持独立暂停与每分钟限流（RPM）</p>
              </div>
              <button type="button" id="btnToggleCreateCh" class="btn btn-sm btn-primary">+ 新建通道</button>
            </div>

            <div id="newTokenBanner" class="token-reveal" hidden>
              <div class="token-reveal-title">请立即复制并妥善保存新通道令牌（仅本次明文显示）：</div>
              <code id="newTokenValue" class="token-code"></code>
              <div class="toolbar">
                <button type="button" id="btnCopyNewToken" class="btn btn-sm btn-primary">复制完整令牌</button>
                <button type="button" id="btnDismissToken" class="btn btn-sm">我已保存</button>
              </div>
            </div>

            <form id="createChannelForm" class="create-box mb-12" hidden>
              <div class="grid-2">
                <div class="form-row">
                  <label for="chNameInput">通道名称</label>
                  <input id="chNameInput" class="input" placeholder="例如：STM32 电机台架" required maxlength="60">
                </div>
                <div class="form-row">
                  <label for="chSlugInput">通道标识（英文短名）</label>
                  <input id="chSlugInput" class="input" placeholder="例如：stm32-motor" pattern="[a-z0-9][a-z0-9-_]{1,38}">
                </div>
              </div>
              <div class="grid-2">
                <div class="form-row">
                  <label for="chDescInput">用途备注</label>
                  <input id="chDescInput" class="input" placeholder="可选说明" maxlength="200">
                </div>
                <div class="form-row">
                  <label for="chRpmInput">每分钟限流（RPM，防死循环刷库）</label>
                  <input id="chRpmInput" type="number" class="input" value="60" min="1" max="3600" required>
                </div>
              </div>
              <div class="form-row">
                <label>可选指标告警阈值规则（越界自动生成通知）</label>
                <div id="newRulesContainer"></div>
                <div>
                  <button type="button" id="btnAddRuleRow" class="btn btn-sm">+ 添加一条阈值规则</button>
                </div>
              </div>
              <div class="toolbar mt-8">
                <button type="submit" class="btn btn-sm btn-primary">创建并生成令牌</button>
                <button type="button" id="btnCancelCreateCh" class="btn btn-sm">取消</button>
              </div>
            </form>

            <div id="channelList" class="channel-list"></div>
          </section>

          <!-- 4. 一行命令接入生成器 -->
          <section class="card" aria-labelledby="snippetTitle">
            <div class="card-head">
              <div>
                <h2 id="snippetTitle" class="card-title">一行命令接入生成器</h2>
                <p class="card-sub">零第三方依赖接入本机脚本、服务器定时任务或单片机固件</p>
              </div>
              <button type="button" id="btnCopySnippet" class="btn btn-sm btn-primary">复制代码</button>
            </div>

            <div class="grid-2">
              <div class="form-row">
                <label for="snippetChannelSelect">目标通道</label>
                <select id="snippetChannelSelect" class="select"></select>
              </div>
              <div class="form-row">
                <label for="snippetTokenInput">通道令牌（创建或轮换后自动填入）</label>
                <input id="snippetTokenInput" class="input" placeholder="粘贴完整 rhk_... 令牌">
              </div>
            </div>

            <div class="tab-bar" role="tablist">
              <button type="button" class="tab-btn active" data-lang="powershell">Windows PowerShell</button>
              <button type="button" class="tab-btn" data-lang="curl">Linux / Shell curl</button>
              <button type="button" class="tab-btn" data-lang="python">Python（标准库）</button>
              <button type="button" class="tab-btn" data-lang="esp32">ESP32 / Arduino C++</button>
            </div>

            <div class="code-wrap">
              <pre id="snippetCode" class="code-pre"></pre>
            </div>
          </section>
        </div>
      </div>
    </main>
  </div>

  <div id="toastBox" class="toast" hidden></div>
  <script src="/app.js"></script>
</body>
</html>`;
}

export function renderClientJs() {
  return `(() => {
  'use strict';

  const PALETTE = ['#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#a3e635', '#22d3ee', '#f472b6'];
  const LEVEL_LABELS = { ok: '成功', info: '信息', warn: '警告', err: '错误' };

  const state = {
    authed: document.body.dataset.authed === '1',
    origin: window.location.origin,
    channels: [],
    notifications: [],
    unreadCount: 0,
    knownTokens: Object.create(null), // 仅在当前页面会话保存刚创建/轮换或本地演示的令牌
    selectedTelemetryChannel: '',
    activeMetrics: new Set(),
    availableMetrics: [],
    telemetrySeries: {},
    telemetryStats: {},
    telemetryRules: [],
    independentScale: true,
    snippetChannel: '',
    snippetLang: 'powershell',
    autoRefresh: true,
    desktopNotif: false,
    audioChime: true,
    highestNotifId: 0,
    initialLoaded: false,
    hoverPoint: null,
  };

  const $ = (id) => document.getElementById(id);

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toastBox');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function formatTime(ms) {
    if (!ms) return '-';
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, '0');
    return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' +
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function formatDuration(ms) {
    if (ms === null || ms === undefined) return '';
    if (ms < 1000) return ms + ' 毫秒';
    const sec = ms / 1000;
    if (sec < 60) return sec.toFixed(1) + ' 秒';
    const min = Math.floor(sec / 60);
    const remSec = Math.round(sec % 60);
    if (min < 60) return min + ' 分 ' + remSec + ' 秒';
    const hr = Math.floor(min / 60);
    return hr + ' 小时 ' + (min % 60) + ' 分';
  }

  // Web Audio 轻柔合成提示音（零外部音频文件）
  let audioCtx = null;
  function playChime(level) {
    if (!state.audioChime) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const notes = (level === 'err' || level === 'warn') ? [523.25, 415.3] : [587.33, 880];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = (level === 'err' || level === 'warn') ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.24);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.26);
      });
    } catch {
      // 忽略浏览器自动播放策略限制
    }
  }

  function notifyBrowser(item) {
    if (!state.desktopNotif || !('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      new Notification('[' + (LEVEL_LABELS[item.level] || item.level) + '] ' + item.title, {
        body: item.message || ('来自通道 ' + item.channelName),
      });
    } catch {
      // 忽略系统通知异常
    }
  }

  async function apiFetch(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (opts.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(path, Object.assign({}, opts, { headers }));
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : { text: await res.text() };
    if (res.status === 401 && path.startsWith('/api/admin/')) {
      setAuthedState(false);
    }
    return { ok: res.ok, status: res.status, data };
  }

  function setAuthedState(authed) {
    state.authed = authed;
    $('loginView').hidden = authed;
    $('dashboardView').hidden = !authed;
    $('topAuthedBar').hidden = !authed;
  }

  async function loadDashboard(silent = false) {
    if (!state.authed) return;
    const chFilter = $('filterChannel').value;
    const lvlFilter = $('filterLevel').value;
    const unreadOnly = $('filterUnreadOnly').checked ? '1' : '0';
    const qs = new URLSearchParams({
      channel: chFilter,
      level: lvlFilter,
      unreadOnly,
      limit: '80',
    });
    const res = await apiFetch('/api/admin/bootstrap?' + qs.toString());
    if (!res.ok) {
      if (!silent) showToast(res.data?.error || '同步控制台数据失败');
      return;
    }

    state.origin = res.data.origin || window.location.origin;
    state.channels = res.data.channels || [];
    state.unreadCount = res.data.unreadCount || 0;

    for (const ch of state.channels) {
      if (ch.demoToken && !state.knownTokens[ch.slug]) {
        state.knownTokens[ch.slug] = ch.demoToken;
      }
    }

    if (!state.selectedTelemetryChannel || !state.channels.some((c) => c.slug === state.selectedTelemetryChannel)) {
      state.selectedTelemetryChannel = state.channels[0]?.slug || '';
    }
    if (!state.snippetChannel || !state.channels.some((c) => c.slug === state.snippetChannel)) {
      state.snippetChannel = state.channels[0]?.slug || '';
      syncSnippetTokenInput();
    }

    const incoming = res.data.notifications || [];
    if (state.initialLoaded && incoming.length > 0) {
      const newest = incoming[0];
      if (newest.id > state.highestNotifId) {
        const freshItems = incoming.filter((n) => n.id > state.highestNotifId);
        const notable = freshItems.find((n) => n.level === 'err' || n.level === 'warn' || n.level === 'ok') || freshItems[0];
        if (notable) {
          if (notable.level === 'err' || notable.level === 'warn' || notable.level === 'ok') {
            playChime(notable.level);
          }
          notifyBrowser(notable);
        }
      }
    }
    for (const n of incoming) {
      if (n.id > state.highestNotifId) state.highestNotifId = n.id;
    }
    state.notifications = incoming;
    state.initialLoaded = true;

    renderChannelSelectors();
    renderNotifications();
    renderChannelList();
    renderSnippet();
    await loadTelemetry(true);
  }

  async function loadTelemetry(preserveSelection = true) {
    if (!state.authed) return;
    const slug = state.selectedTelemetryChannel;
    if (!slug) {
      state.availableMetrics = [];
      state.telemetrySeries = {};
      state.telemetryStats = {};
      state.telemetryRules = [];
      renderTelemetryMeta();
      drawOscilloscope();
      return;
    }
    const limit = $('telemetryLimitSelect').value || '150';
    const qs = new URLSearchParams({ channel: slug, limit });
    const res = await apiFetch('/api/admin/telemetry?' + qs.toString());
    if (!res.ok) return;

    const avail = res.data.availableMetrics || [];
    state.availableMetrics = avail;
    state.telemetrySeries = res.data.series || {};
    state.telemetryStats = res.data.stats || {};
    state.telemetryRules = res.data.rules || [];

    if (!preserveSelection || state.activeMetrics.size === 0) {
      state.activeMetrics = new Set(avail);
    } else {
      for (const m of Array.from(state.activeMetrics)) {
        if (!avail.includes(m)) state.activeMetrics.delete(m);
      }
      if (state.activeMetrics.size === 0 && avail.length > 0) {
        avail.forEach((m) => state.activeMetrics.add(m));
      }
    }

    $('btnExportCsv').href = '/api/admin/telemetry/export.csv?channel=' + encodeURIComponent(slug);
    renderTelemetryMeta();
    drawOscilloscope();
  }

  function renderChannelSelectors() {
    const telSel = $('telemetryChannelSelect');
    const fltSel = $('filterChannel');
    const snpSel = $('snippetChannelSelect');

    const prevFilter = fltSel.value;
    telSel.innerHTML = state.channels.length
      ? state.channels.map((c) => '<option value="' + escHtml(c.slug) + '">' + escHtml(c.name) + ' (' + escHtml(c.slug) + ')</option>').join('')
      : '<option value="">暂无通道</option>';
    telSel.value = state.selectedTelemetryChannel;

    fltSel.innerHTML = '<option value="">全部通道</option>' +
      state.channels.map((c) => '<option value="' + escHtml(c.slug) + '">' + escHtml(c.name) + '</option>').join('');
    fltSel.value = prevFilter;

    snpSel.innerHTML = state.channels.length
      ? state.channels.map((c) => '<option value="' + escHtml(c.slug) + '">' + escHtml(c.name) + ' (' + escHtml(c.slug) + ')</option>').join('')
      : '<option value="">请先创建通道</option>';
    snpSel.value = state.snippetChannel;
  }

  function renderTelemetryMeta() {
    const pillsEl = $('metricPills');
    const statsEl = $('telemetryStats');

    if (state.availableMetrics.length === 0) {
      pillsEl.innerHTML = '<span style="font-size:12px;color:var(--text-muted)">当前通道尚无遥测曲线点，可点击下方「模拟发送一批 ESP32 遥测数据」立即体验</span>';
      statsEl.innerHTML = '';
      return;
    }

    pillsEl.innerHTML = state.availableMetrics.map((m, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      const active = state.activeMetrics.has(m);
      return '<button type="button" class="metric-pill ' + (active ? 'active' : '') + '" data-metric="' + escHtml(m) + '">' +
        '<span class="swatch" style="background:' + color + '"></span>' +
        '<span>' + escHtml(m) + '</span>' +
      '</button>';
    }).join('');

    pillsEl.querySelectorAll('.metric-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-metric');
        if (state.activeMetrics.has(m) && state.activeMetrics.size > 1) {
          state.activeMetrics.delete(m);
        } else {
          state.activeMetrics.add(m);
        }
        renderTelemetryMeta();
        drawOscilloscope();
      });
    });

    const activeList = state.availableMetrics.filter((m) => state.activeMetrics.has(m));
    statsEl.innerHTML = activeList.map((m) => {
      const idx = state.availableMetrics.indexOf(m);
      const color = PALETTE[idx % PALETTE.length];
      const st = state.telemetryStats[m];
      if (!st) return '';
      const matchedRules = state.telemetryRules.filter((r) => r.metric === m);
      const ruleHint = matchedRules.length
        ? matchedRules.map((r) => escHtml(r.op + ' ' + r.threshold)).join(', ')
        : '无阈值规则';
      return '<div class="stat-box">' +
        '<div class="stat-label">' +
          '<span style="display:inline-flex;align-items:center;gap:6px"><span class="swatch" style="background:' + color + '"></span><strong>' + escHtml(m) + '</strong></span>' +
          '<span>阈值: ' + ruleHint + '</span>' +
        '</div>' +
        '<div class="stat-val" style="color:' + color + '">' + escHtml(st.latest) + '</div>' +
        '<div class="stat-meta">最小 ' + escHtml(st.min) + ' · 最大 ' + escHtml(st.max) + ' · 均值 ' + escHtml(st.avg) + ' (' + escHtml(st.count) + '点)</div>' +
      '</div>';
    }).join('');
  }

  // 高分屏 Canvas 多曲线示波器绘制
  let plottedLayout = null;
  function drawOscilloscope() {
    const canvas = $('telemetryCanvas');
    if (!canvas) return;
    const stage = canvas.parentElement;
    const cssW = Math.max(260, stage.clientWidth);
    const cssH = Math.max(200, stage.clientHeight);
    const dpr = Math.min(3, window.devicePixelRatio || 1);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const pad = { left: 50, right: 18, top: 20, bottom: 28 };
    const plotW = cssW - pad.left - pad.right;
    const plotH = cssH - pad.top - pad.bottom;

    // 示波器暗色网格线
    ctx.strokeStyle = '#132036';
    ctx.lineWidth = 1;
    const hRows = 4;
    const vCols = Math.max(4, Math.floor(plotW / 110));
    for (let i = 0; i <= hRows; i++) {
      const y = pad.top + (plotH * i) / hRows;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
    }
    for (let j = 0; j <= vCols; j++) {
      const x = pad.left + (plotW * j) / vCols;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
    }

    const activeMetrics = state.availableMetrics.filter(
      (m) => state.activeMetrics.has(m) && (state.telemetrySeries[m] || []).length > 0
    );

    if (activeMetrics.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无遥测波形数据 · 点击下方按钮可一键注入模拟 ESP32 曲线', cssW / 2, cssH / 2);
      plottedLayout = null;
      return;
    }

    // 计算全局时间范围
    let minT = Infinity;
    let maxT = -Infinity;
    for (const m of activeMetrics) {
      for (const p of state.telemetrySeries[m]) {
        if (p.t < minT) minT = p.t;
        if (p.t > maxT) maxT = p.t;
      }
    }
    if (minT === maxT) {
      minT -= 1000;
      maxT += 1000;
    }

    // 计算每个指标的 Y 轴映射区间（支持多通道独立归一化与共享统一坐标轴）
    const useIndependent = state.independentScale && activeMetrics.length > 1;
    const ranges = {};

    let globalMinV = Infinity;
    let globalMaxV = -Infinity;
    for (const m of activeMetrics) {
      let lo = Infinity;
      let hi = -Infinity;
      for (const p of state.telemetrySeries[m]) {
        if (p.v < lo) lo = p.v;
        if (p.v > hi) hi = p.v;
      }
      for (const r of state.telemetryRules) {
        if (r.metric === m && Number.isFinite(Number(r.threshold))) {
          const th = Number(r.threshold);
          if (th < lo) lo = th;
          if (th > hi) hi = th;
        }
      }
      if (lo === hi) {
        const delta = Math.abs(lo) * 0.05 || 1;
        lo -= delta;
        hi += delta;
      } else {
        const margin = (hi - lo) * 0.12;
        lo -= margin;
        hi += margin;
      }
      ranges[m] = { lo, hi };
      if (lo < globalMinV) globalMinV = lo;
      if (hi > globalMaxV) globalMaxV = hi;
    }

    if (!useIndependent) {
      for (const m of activeMetrics) {
        ranges[m] = { lo: globalMinV, hi: globalMaxV };
      }
    }

    const mapX = (t) => pad.left + ((t - minT) / (maxT - minT)) * plotW;
    const mapY = (m, v) => {
      const rg = ranges[m];
      return pad.top + plotH - ((v - rg.lo) / (rg.hi - rg.lo)) * plotH;
    };

    // Y 轴刻度文字
    ctx.fillStyle = '#64748b';
    ctx.font = '11px ui-monospace, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= hRows; i++) {
      const y = pad.top + (plotH * i) / hRows;
      if (useIndependent) {
        const pct = Math.round(100 - (i * 100) / hRows);
        ctx.fillText(pct + '%', pad.left - 7, y + 4);
      } else {
        const val = globalMaxV - ((globalMaxV - globalMinV) * i) / hRows;
        ctx.fillText(Number(val.toFixed(2)).toString(), pad.left - 7, y + 4);
      }
    }

    // X 轴首尾时间标签
    ctx.textAlign = 'left';
    ctx.fillText(formatTime(minT), pad.left, cssH - 8);
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(maxT), pad.left + plotW, cssH - 8);

    // 绘制阈值警戒参考线
    for (const r of state.telemetryRules) {
      if (!activeMetrics.includes(r.metric)) continue;
      const th = Number(r.threshold);
      const y = mapY(r.metric, th);
      if (y < pad.top - 2 || y > pad.top + plotH + 2) continue;
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = r.level === 'err' ? 'rgba(251, 113, 133, 0.78)' : 'rgba(251, 191, 36, 0.78)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillStyle = r.level === 'err' ? '#fda4af' : '#fde68a';
      ctx.textAlign = 'left';
      ctx.font = '11px sans-serif';
      ctx.fillText('阈值 ' + r.metric + ' ' + r.op + ' ' + th, pad.left + 6, Math.max(pad.top + 11, y - 4));
      ctx.restore();
    }

    // 绘制每条遥测曲线
    const screenSeries = {};
    for (const m of activeMetrics) {
      const idx = state.availableMetrics.indexOf(m);
      const color = PALETTE[idx % PALETTE.length];
      const pts = state.telemetrySeries[m];
      const coords = pts.map((p) => ({ x: mapX(p.t), y: mapY(m, p.v), t: p.t, v: p.v }));
      screenSeries[m] = { color, coords };

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      coords.forEach((c, i) => {
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();

      if (coords.length <= 45) {
        ctx.fillStyle = color;
        for (const c of coords) {
          ctx.beginPath();
          ctx.arc(c.x, c.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 悬停十字准星
    if (state.hoverPoint && state.hoverPoint.x >= pad.left && state.hoverPoint.x <= pad.left + plotW) {
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(state.hoverPoint.x, pad.top);
      ctx.lineTo(state.hoverPoint.x, pad.top + plotH);
      ctx.stroke();
      for (const hit of state.hoverPoint.hits || []) {
        ctx.fillStyle = hit.color;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    plottedLayout = { pad, plotW, plotH, minT, maxT, screenSeries };
  }

  function setupCanvasHover() {
    const canvas = $('telemetryCanvas');
    const tooltip = $('chartTooltip');
    if (!canvas || !tooltip) return;

    canvas.addEventListener('mousemove', (ev) => {
      if (!plottedLayout) return;
      const rect = canvas.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const { pad, plotW, screenSeries } = plottedLayout;
      if (mx < pad.left || mx > pad.left + plotW) {
        state.hoverPoint = null;
        tooltip.hidden = true;
        drawOscilloscope();
        return;
      }

      const hits = [];
      let refTime = 0;
      for (const [metric, info] of Object.entries(screenSeries)) {
        let best = null;
        let bestDist = Infinity;
        for (const c of info.coords) {
          const d = Math.abs(c.x - mx);
          if (d < bestDist) {
            bestDist = d;
            best = c;
          }
        }
        if (best) {
          hits.push({ metric, color: info.color, x: best.x, y: best.y, v: best.v, t: best.t });
          if (!refTime) refTime = best.t;
        }
      }

      if (hits.length === 0) {
        state.hoverPoint = null;
        tooltip.hidden = true;
        return;
      }

      state.hoverPoint = { x: hits[0].x, hits };
      tooltip.innerHTML =
        '<div style="color:#94a3b8;margin-bottom:4px">' + escHtml(formatTime(refTime)) + '</div>' +
        hits.map((h) =>
          '<div style="display:flex;justify-content:space-between;gap:12px">' +
            '<span style="color:' + h.color + '">' + escHtml(h.metric) + '</span>' +
            '<strong>' + escHtml(h.v) + '</strong>' +
          '</div>'
        ).join('');
      tooltip.hidden = false;

      const tipW = tooltip.offsetWidth || 180;
      const left = hits[0].x + 14 + tipW > rect.width ? Math.max(8, hits[0].x - tipW - 14) : hits[0].x + 14;
      tooltip.style.left = left + 'px';
      tooltip.style.top = '16px';
      drawOscilloscope();
    });

    canvas.addEventListener('mouseleave', () => {
      state.hoverPoint = null;
      tooltip.hidden = true;
      drawOscilloscope();
    });

    window.addEventListener('resize', () => drawOscilloscope());
  }

  function renderNotifications() {
    const badge = $('unreadBadge');
    if (state.unreadCount > 0) {
      badge.textContent = state.unreadCount + ' 未读';
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }

    const listEl = $('notifList');
    if (state.notifications.length === 0) {
      listEl.innerHTML = '<div class="empty-hint">当前筛选条件下暂无推送记录</div>';
      return;
    }

    listEl.innerHTML = state.notifications.map((n) => {
      const lvl = ['ok', 'info', 'warn', 'err'].includes(n.level) ? n.level : 'info';
      const sourceLabel = n.source === 'rule' ? '阈值自动告警' : (n.source === 'pub' ? '极简 GET' : 'API 推送');
      const dur = formatDuration(n.durationMs);
      const tagsHtml = (n.tags || []).map((t) => '<span class="tag-chip">' + escHtml(t) + '</span>').join(' ');

      return '<article class="notif-item lvl-' + lvl + (n.isRead ? '' : ' unread') + '">' +
        '<div class="notif-top">' +
          '<div class="notif-badges">' +
            '<span class="badge badge-' + lvl + '">' + escHtml(LEVEL_LABELS[lvl]) + '</span>' +
            '<span class="badge badge-neutral">' + escHtml(n.channelName) + '</span>' +
            '<span class="badge badge-neutral">' + escHtml(sourceLabel) + '</span>' +
            (dur ? '<span class="badge badge-neutral">耗时 ' + escHtml(dur) + '</span>' : '') +
          '</div>' +
          '<span style="font-size:11px;color:var(--text-muted);font-family:var(--font-mono)">' + escHtml(formatTime(n.createdAt)) + '</span>' +
        '</div>' +
        '<h3 class="notif-title">' + escHtml(n.title) + '</h3>' +
        (n.message ? '<p class="notif-msg">' + escHtml(n.message) + '</p>' : '') +
        '<div class="notif-foot">' +
          '<div class="notif-badges">' + tagsHtml + '</div>' +
          '<div class="toolbar">' +
            (!n.isRead ? '<button type="button" class="btn btn-sm" data-read-id="' + n.id + '">标为已读</button>' : '') +
            '<button type="button" class="btn btn-sm" data-del-notif="' + n.id + '">删除</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    listEl.querySelectorAll('[data-read-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-read-id'));
        await apiFetch('/api/admin/notifications/read', {
          method: 'POST',
          body: JSON.stringify({ id }),
        });
        await loadDashboard(true);
      });
    });

    listEl.querySelectorAll('[data-del-notif]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-del-notif'));
        await apiFetch('/api/admin/notifications?id=' + id, { method: 'DELETE' });
        await loadDashboard(true);
      });
    });
  }

  function renderChannelList() {
    const el = $('channelList');
    if (state.channels.length === 0) {
      el.innerHTML = '<div class="empty-hint">尚未创建通道，点击右上角「+ 新建通道」生成独立上报令牌</div>';
      return;
    }

    el.innerHTML = state.channels.map((c) => {
      const rulesHtml = (c.rules || []).length
        ? c.rules.map((r) =>
            '<span class="tag-chip">' + escHtml(r.metric + ' ' + r.op + ' ' + r.threshold + ' → ' + (LEVEL_LABELS[r.level] || r.level)) + '</span>'
          ).join('')
        : '<span style="font-size:11px;color:var(--text-muted)">未配置阈值告警规则</span>';

      const demoHint = c.demoToken
        ? '<div style="font-size:11px;color:#6ee7b7;margin-bottom:6px">本地演示令牌：<code>' + escHtml(c.demoToken) + '</code></div>'
        : '';

      return '<div class="ch-card">' +
        '<div class="ch-head">' +
          '<div>' +
            '<span class="ch-name">' + escHtml(c.name) + '</span> ' +
            '<span class="ch-slug">(' + escHtml(c.slug) + ')</span>' +
          '</div>' +
          '<span class="badge ' + (c.enabled ? 'badge-ok' : 'badge-warn') + '">' + (c.enabled ? '运行中' : '已暂停') + '</span>' +
        '</div>' +
        (c.description ? '<div style="font-size:12px;color:var(--text-dim);margin-top:4px">' + escHtml(c.description) + '</div>' : '') +
        '<div class="ch-meta">' +
          '<span>令牌前缀：<code>rhk_' + escHtml(c.tokenPrefix) + '••••••</code></span>' +
          '<span>限流：' + escHtml(c.rateLimitRpm) + ' 次/分</span>' +
          '<span>累计：推送 ' + escHtml(c.pushCount) + ' · 遥测 ' + escHtml(c.telemetryCount) + '</span>' +
        '</div>' +
        demoHint +
        '<div class="ch-rules">' + rulesHtml + '</div>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn btn-sm" data-use-ch="' + escHtml(c.slug) + '">生成接入命令</button>' +
          '<button type="button" class="btn btn-sm" data-toggle-ch="' + c.id + '" data-enabled="' + (c.enabled ? '1' : '0') + '">' + (c.enabled ? '暂停接收' : '恢复接收') + '</button>' +
          '<button type="button" class="btn btn-sm" data-rotate-ch="' + c.id + '">轮换令牌</button>' +
          '<button type="button" class="btn btn-sm btn-danger" data-del-ch="' + c.id + '">删除</button>' +
        '</div>' +
      '</div>';
    }).join('');

    el.querySelectorAll('[data-use-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slug = btn.getAttribute('data-use-ch');
        state.snippetChannel = slug;
        $('snippetChannelSelect').value = slug;
        syncSnippetTokenInput();
        renderSnippet();
        $('snippetTitle').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });

    el.querySelectorAll('[data-toggle-ch]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-toggle-ch'));
        const cur = btn.getAttribute('data-enabled') === '1';
        const res = await apiFetch('/api/admin/channels/' + id, {
          method: 'PATCH',
          body: JSON.stringify({ enabled: !cur }),
        });
        if (res.ok) {
          showToast(!cur ? '通道已恢复接收' : '通道已暂停（外部请求将返回 403）');
          await loadDashboard(true);
        }
      });
    });

    el.querySelectorAll('[data-rotate-ch]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-rotate-ch'));
        if (!window.confirm('确认轮换该通道令牌？旧令牌将立即失效。')) return;
        const res = await apiFetch('/api/admin/channels/' + id + '/rotate', { method: 'POST' });
        if (res.ok && res.data.rawToken) {
          const slug = res.data.channel.slug;
          state.knownTokens[slug] = res.data.rawToken;
          revealRawToken(res.data.rawToken, slug);
          await loadDashboard(true);
        }
      });
    });

    el.querySelectorAll('[data-del-ch]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.getAttribute('data-del-ch'));
        if (!window.confirm('确定删除该通道及其关联的所有历史曲线与通知？')) return;
        const res = await apiFetch('/api/admin/channels/' + id, { method: 'DELETE' });
        if (res.ok) {
          showToast('通道已删除');
          await loadDashboard(true);
        }
      });
    });
  }

  function revealRawToken(rawToken, slug) {
    $('newTokenValue').textContent = rawToken;
    $('newTokenBanner').hidden = false;
    state.snippetChannel = slug;
    $('snippetChannelSelect').value = slug;
    $('snippetTokenInput').value = rawToken;
    renderSnippet();
  }

  function syncSnippetTokenInput() {
    const known = state.knownTokens[state.snippetChannel] || '';
    $('snippetTokenInput').value = known;
  }

  function renderSnippet() {
    const slug = state.snippetChannel || 'my-channel';
    const rawToken = ($('snippetTokenInput').value || '').trim() || state.knownTokens[slug] || '<在此替换为通道完整令牌>';
    const pushUrl = state.origin + '/api/push/' + rawToken;
    const pubUrl = state.origin + '/pub/' + rawToken;
    const telUrl = state.origin + '/api/telemetry/' + rawToken;

    let code = '';
    if (state.snippetLang === 'powershell') {
      code = [
        '# 1) Vivado / 本机长任务脚本末尾追加一行通知推送：',
        '$body = @{ title = "Vivado 综合完成"; message = "时序收敛 WNS +0.15ns"; level = "ok"; tags = @("FPGA", "' + slug + '"); durationMs = 920000 } | ConvertTo-Json -Compress',
        'Invoke-RestMethod -Method Post -Uri "' + pushUrl + '" -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))',
        '',
        '# 2) 上报本机传感器或实验台遥测数值：',
        'Invoke-RestMethod -Method Post -Uri "' + telUrl + '" -ContentType "application/json" -Body \\'{"temp_c":46.8,"vcc_v":3.31,"rssi_dbm":-55}\\'',
      ].join('\\n');
    } else if (state.snippetLang === 'curl') {
      code = [
        '# 1) 标准 JSON 推送长任务完成或告警通知：',
        'curl -fsSL -X POST "' + pushUrl + '" \\\\',
        '  -H "Content-Type: application/json" \\\\',
        '  -d \\'{"title":"批处理任务完成","message":"全部测试通过","level":"ok","tags":["Linux"]}\\'',
        '',
        '# 2) 极简 GET 推送（适合无 JSON 工具的精简固件或路由器脚本）：',
        'curl -fsSL "' + pubUrl + '?title=Backup_OK&msg=Done&level=ok"',
        '',
        '# 3) 上报硬件遥测时序指标（单次最多 12 个数值键）：',
        'curl -fsSL -X POST "' + telUrl + '" \\\\',
        '  -H "Content-Type: application/json" \\\\',
        '  -d \\'{"temp_c":48.2,"vcc_v":3.30,"rssi_dbm":-57}\\'',
      ].join('\\n');
    } else if (state.snippetLang === 'python') {
      code = [
        '# 仅使用 Python 内置标准库 urllib.request（零第三方依赖）',
        'import json, urllib.request',
        '',
        'def post_json(url, payload):',
        '    req = urllib.request.Request(',
        '        url,',
        '        data=json.dumps(payload).encode("utf-8"),',
        '        headers={"Content-Type": "application/json"},',
        '        method="POST",',
        '    )',
        '    with urllib.request.urlopen(req, timeout=8) as resp:',
        '        return json.loads(resp.read().decode("utf-8"))',
        '',
        '# 推送训练/实验完成通知',
        'post_json("' + pushUrl + '", {',
        '    "title": "模型训练与评估结束",',
        '    "message": "验证集准确率 98.4%，权重已保存",',
        '    "level": "ok",',
        '    "tags": ["Python", "' + slug + '"],',
        '    "durationMs": 435000,',
        '})',
        '',
        '# 上报实时传感器曲线采样点',
        'post_json("' + telUrl + '", {"temp_c": 45.6, "vcc_v": 3.312})',
      ].join('\\n');
    } else {
      code = [
        '// ESP32 / Arduino C++ 定时上报温湿度与供电电压曲线',
        '#include <WiFi.h>',
        '#include <HTTPClient.h>',
        '',
        'const char* WIFI_SSID = "YOUR_WIFI_SSID";',
        'const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";',
        'const char* TELEMETRY_URL = "' + telUrl + '";',
        '',
        'void setup() {',
        '  Serial.begin(115200);',
        '  WiFi.begin(WIFI_SSID, WIFI_PASS);',
        '  while (WiFi.status() != WL_CONNECTED) { delay(500); }',
        '}',
        '',
        'void loop() {',
        '  if (WiFi.status() == WL_CONNECTED) {',
        '    HTTPClient http;',
        '    http.begin(TELEMETRY_URL);',
        '    http.addHeader("Content-Type", "application/json");',
        '    float tempC = 44.5; // 替换为实际传感器读数（如 SHT30 / DS18B20）',
        '    float vccV  = 3.31;',
        '    int rssi    = WiFi.RSSI();',
        '    String payload = String("{\\\\"temp_c\\\\":") + String(tempC, 2) +',
        '                     ",\\\\"vcc_v\\\\":" + String(vccV, 3) +',
        '                     ",\\\\"rssi_dbm\\\\":" + String(rssi) + "}";',
        '    int code = http.POST(payload);',
        '    http.end();',
        '  }',
        '  delay(5000); // 请务必保留延时，避免触发通道每分钟限流（429）',
        '}',
      ].join('\\n');
    }
    $('snippetCode').textContent = code;
  }

  function addRuleRow(defaultMetric = 'temp_c', defaultOp = '>', defaultTh = '75', defaultLvl = 'warn', defaultLabel = '温度超限') {
    const container = $('newRulesContainer');
    const row = document.createElement('div');
    row.className = 'rule-row';
    row.innerHTML =
      '<input class="input r-metric" placeholder="指标键(如 temp_c)" value="' + escHtml(defaultMetric) + '" style="width:120px">' +
      '<select class="select r-op">' +
        ['>', '>=', '<', '<=', '==', '!='].map((op) => '<option value="' + escHtml(op) + '"' + (op === defaultOp ? ' selected' : '') + '>' + escHtml(op) + '</option>').join('') +
      '</select>' +
      '<input type="number" step="any" class="input r-th" placeholder="阈值" value="' + escHtml(defaultTh) + '" style="width:90px">' +
      '<select class="select r-lvl">' +
        '<option value="warn"' + (defaultLvl === 'warn' ? ' selected' : '') + '>警告(warn)</option>' +
        '<option value="err"' + (defaultLvl === 'err' ? ' selected' : '') + '>错误(err)</option>' +
        '<option value="info"' + (defaultLvl === 'info' ? ' selected' : '') + '>信息(info)</option>' +
      '</select>' +
      '<input class="input r-label" placeholder="告警标题说明" value="' + escHtml(defaultLabel) + '" style="width:130px">' +
      '<button type="button" class="btn btn-sm r-del">移除</button>';
    row.querySelector('.r-del').addEventListener('click', () => row.remove());
    container.appendChild(row);
  }

  function bindEvents() {
    // 登录表单
    $('loginForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const errEl = $('loginError');
      errEl.hidden = true;
      const password = $('loginPassword').value;
      const btn = $('btnLoginSubmit');
      btn.disabled = true;
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      btn.disabled = false;
      if (!res.ok) {
        errEl.textContent = res.data?.error || '登录失败';
        errEl.hidden = false;
        return;
      }
      $('loginPassword').value = '';
      setAuthedState(true);
      await loadDashboard();
    });

    $('btnLogout').addEventListener('click', async () => {
      await apiFetch('/api/auth/logout', { method: 'POST' });
      setAuthedState(false);
    });

    $('btnRefreshNow').addEventListener('click', () => loadDashboard());

    $('toggleAutoRefresh').addEventListener('click', (ev) => {
      state.autoRefresh = !state.autoRefresh;
      ev.currentTarget.classList.toggle('active', state.autoRefresh);
      showToast(state.autoRefresh ? '已开启 5 秒自动刷新' : '已暂停自动刷新');
    });

    $('toggleAudioChime').addEventListener('click', (ev) => {
      state.audioChime = !state.audioChime;
      ev.currentTarget.classList.toggle('active', state.audioChime);
      if (state.audioChime) playChime('ok');
      showToast(state.audioChime ? '已开启声音提示' : '已静音');
    });

    $('toggleDesktopNotif').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (!('Notification' in window)) {
        showToast('当前浏览器不支持桌面系统通知');
        return;
      }
      if (!state.desktopNotif) {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          showToast('桌面通知权限未授予');
          return;
        }
        state.desktopNotif = true;
      } else {
        state.desktopNotif = false;
      }
      btn.classList.toggle('active', state.desktopNotif);
    });

    // 遥测示波器交互
    $('telemetryChannelSelect').addEventListener('change', async (ev) => {
      state.selectedTelemetryChannel = ev.target.value;
      state.activeMetrics.clear();
      await loadTelemetry(false);
    });

    $('telemetryLimitSelect').addEventListener('change', () => loadTelemetry(true));

    $('toggleScaleMode').addEventListener('click', (ev) => {
      state.independentScale = !state.independentScale;
      ev.currentTarget.classList.toggle('active', state.independentScale);
      ev.currentTarget.textContent = state.independentScale ? '量程：独立示波' : '量程：统一坐标';
      drawOscilloscope();
    });

    async function runSimulation(mode) {
      if (!state.selectedTelemetryChannel && state.channels.length === 0) {
        showToast('请先创建一个通道');
        return;
      }
      const res = await apiFetch('/api/admin/simulate', {
        method: 'POST',
        body: JSON.stringify({
          channelSlug: state.selectedTelemetryChannel,
          mode,
        }),
      });
      if (!res.ok) {
        showToast(res.data?.error || '模拟发送失败');
        return;
      }
      if (mode === 'notification') {
        playChime(res.data.level || 'ok');
        showToast('已模拟推送一条长任务通知');
      } else if (res.data.alertsTriggered && res.data.alertsTriggered.length > 0) {
        playChime('warn');
        showToast('已注入高温脉冲并触发 ' + res.data.alertsTriggered.length + ' 条阈值告警！');
      } else {
        showToast('已注入 ' + res.data.ingested + ' 个 ESP32 遥测数据点');
      }
      await loadDashboard(true);
    }

    $('btnSimTelemetry').addEventListener('click', () => runSimulation('telemetry_batch'));
    $('btnSimSpike').addEventListener('click', () => runSimulation('telemetry_spike'));
    $('btnSimNotif').addEventListener('click', () => runSimulation('notification'));

    // 通知过滤与操作
    $('filterChannel').addEventListener('change', () => loadDashboard(true));
    $('filterLevel').addEventListener('change', () => loadDashboard(true));
    $('filterUnreadOnly').addEventListener('change', (ev) => {
      $('filterUnreadChip').classList.toggle('active', ev.target.checked);
      loadDashboard(true);
    });

    $('btnMarkAllRead').addEventListener('click', async () => {
      const ch = $('filterChannel').value;
      await apiFetch('/api/admin/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ all: true, channel: ch || undefined }),
      });
      showToast('已全部标记为已读');
      await loadDashboard(true);
    });

    $('btnClearNotifs').addEventListener('click', async () => {
      const ch = $('filterChannel').value;
      const tip = ch ? '确定清空所选通道的历史通知？' : '确定清空全部历史通知？';
      if (!window.confirm(tip)) return;
      const qs = ch ? '?channel=' + encodeURIComponent(ch) : '';
      await apiFetch('/api/admin/notifications' + qs, { method: 'DELETE' });
      showToast('历史通知已清空');
      await loadDashboard(true);
    });

    // 通道创建
    $('btnToggleCreateCh').addEventListener('click', () => {
      const form = $('createChannelForm');
      form.hidden = !form.hidden;
    });
    $('btnCancelCreateCh').addEventListener('click', () => {
      $('createChannelForm').hidden = true;
    });
    $('btnAddRuleRow').addEventListener('click', () => addRuleRow());

    $('createChannelForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const rules = [];
      $('newRulesContainer').querySelectorAll('.rule-row').forEach((row) => {
        const metric = row.querySelector('.r-metric').value.trim();
        const op = row.querySelector('.r-op').value;
        const threshold = Number(row.querySelector('.r-th').value);
        const level = row.querySelector('.r-lvl').value;
        const label = row.querySelector('.r-label').value.trim();
        if (metric && Number.isFinite(threshold)) {
          rules.push({ metric, op, threshold, level, label });
        }
      });

      const payload = {
        name: $('chNameInput').value.trim(),
        slug: $('chSlugInput').value.trim(),
        description: $('chDescInput').value.trim(),
        rateLimitRpm: Number($('chRpmInput').value || 60),
        rules,
      };
      const res = await apiFetch('/api/admin/channels', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast(res.data?.error || '创建通道失败');
        return;
      }

      const ch = res.data.channel;
      const rawToken = res.data.rawToken;
      state.knownTokens[ch.slug] = rawToken;
      $('createChannelForm').reset();
      $('newRulesContainer').innerHTML = '';
      $('createChannelForm').hidden = true;
      state.selectedTelemetryChannel = ch.slug;
      revealRawToken(rawToken, ch.slug);
      showToast('通道「' + ch.name + '」已创建');
      await loadDashboard(true);
    });

    $('btnCopyNewToken').addEventListener('click', async () => {
      const txt = $('newTokenValue').textContent || '';
      if (!txt) return;
      await navigator.clipboard.writeText(txt);
      showToast('完整令牌已复制到剪贴板');
    });

    $('btnDismissToken').addEventListener('click', () => {
      $('newTokenBanner').hidden = true;
    });

    // 代码生成器
    $('snippetChannelSelect').addEventListener('change', (ev) => {
      state.snippetChannel = ev.target.value;
      syncSnippetTokenInput();
      renderSnippet();
    });

    $('snippetTokenInput').addEventListener('input', () => renderSnippet());

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.snippetLang = btn.getAttribute('data-lang');
        renderSnippet();
      });
    });

    $('btnCopySnippet').addEventListener('click', async () => {
      const txt = $('snippetCode').textContent || '';
      await navigator.clipboard.writeText(txt);
      showToast('接入代码已复制到剪贴板');
    });
  }

  setupCanvasHover();
  bindEvents();

  if (state.authed) {
    loadDashboard();
  }

  setInterval(() => {
    if (state.authed && state.autoRefresh && !document.hidden) {
      loadDashboard(true);
    }
  }, 5000);
})();
`;
}
