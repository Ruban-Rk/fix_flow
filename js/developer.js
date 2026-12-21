/**
 * FixFlow — Developer Ops & System Console (Dark Mode, Health Metrics, Feature Flags, Live Audit Log, API Explorer, JSON Inspector)
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  let activeTab = 'overview'; // 'overview' | 'flags' | 'audit' | 'bugs' | 'api' | 'state'
  let cmdOutput = 'Type a command (help, clear-logs, toggle-surge, reset-flags, export-state)';

  // --- Interactive HTML5 Canvas Snow Engine (mouse repel + swirl) ---
  let snowRafId = null;
  let snowParticles = [];
  let snowMouse = { x: -9999, y: -9999, active: false };
  let snowBound = false;
  let snowWidth = 0;
  let snowHeight = 0;

  function onSnowMouseMove(e) {
    snowMouse.x = e.clientX;
    snowMouse.y = e.clientY;
    snowMouse.active = true;
  }

  function onSnowMouseLeave() {
    snowMouse.active = false;
    snowMouse.x = -9999;
    snowMouse.y = -9999;
  }

  function resizeSnowCanvas() {
    const canvas = document.getElementById('dev-snow-canvas');
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    snowWidth = window.innerWidth;
    snowHeight = window.innerHeight;
    canvas.width = Math.round(snowWidth * dpr);
    canvas.height = Math.round(snowHeight * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createFlake(w, h, randomY = true) {
    const r = 1.5 + Math.random() * 3.0; // 1.5px – 4.5px
    return {
      x: Math.random() * w,
      y: randomY ? Math.random() * h : -r * 2 - Math.random() * 20,
      r,
      opacity: 0.25 + Math.random() * 0.50, // 0.25 – 0.75
      baseVy: 0.45 + (r / 4.5) * 1.1 + Math.random() * 0.25,
      swayAmp: 0.25 + Math.random() * 0.65,
      swaySpeed: 0.006 + Math.random() * 0.012,
      phase: Math.random() * Math.PI * 2,
      vx: 0,
      vy: 0,
    };
  }

  function stopSnow() {
    if (snowRafId !== null) {
      cancelAnimationFrame(snowRafId);
      snowRafId = null;
    }
    if (snowBound) {
      window.removeEventListener('mousemove', onSnowMouseMove);
      window.removeEventListener('mouseleave', onSnowMouseLeave);
      window.removeEventListener('resize', resizeSnowCanvas);
      snowBound = false;
    }
  }

  function startSnow() {
    const devSet = window.FixFlow.State.getSettings('developer');
    if (devSet.snowEnabled === false) {
      stopSnow();
      return;
    }
    const canvas = document.getElementById('dev-snow-canvas');
    if (!canvas) {
      stopSnow();
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    resizeSnowCanvas();
    const intensity = Math.max(15, Math.min(100, Number(devSet.snowIntensity ?? 100)));
    const targetCount = Math.max(16, Math.round((90 * intensity) / 100));

    // Preserve existing flake positions smoothly on re-renders
    if (snowParticles.length > targetCount) {
      snowParticles.length = targetCount;
    } else {
      while (snowParticles.length < targetCount) {
        snowParticles.push(createFlake(snowWidth || window.innerWidth, snowHeight || window.innerHeight, true));
      }
    }

    if (!snowBound) {
      window.addEventListener('mousemove', onSnowMouseMove, { passive: true });
      window.addEventListener('mouseleave', onSnowMouseLeave, { passive: true });
      window.addEventListener('resize', resizeSnowCanvas, { passive: true });
      snowBound = true;
    }

    if (snowRafId !== null) cancelAnimationFrame(snowRafId);

    const REPEL_RADIUS = 125;
    const REPEL_RADIUS_SQ = REPEL_RADIUS * REPEL_RADIUS;

    function tick() {
      const liveCanvas = document.getElementById('dev-snow-canvas');
      if (!liveCanvas) {
        stopSnow();
        return;
      }
      ctx.clearRect(0, 0, snowWidth, snowHeight);

      for (let i = 0; i < snowParticles.length; i++) {
        const p = snowParticles[i];
        p.phase += p.swaySpeed;

        // Gentle mouse repel + tangential swirl
        if (snowMouse.active) {
          const dx = p.x - snowMouse.x;
          const dy = p.y - snowMouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.01 && distSq < REPEL_RADIUS_SQ) {
            const dist = Math.sqrt(distSq);
            const strength = (1 - dist / REPEL_RADIUS) * 1.15;
            const nx = dx / dist;
            const ny = dy / dist;
            // Push away + slight perpendicular swirl
            p.vx += (nx - ny * 0.28) * strength;
            p.vy += (ny + nx * 0.28) * strength;
          }
        }

        // Smooth velocity damping
        p.vx *= 0.92;
        p.vy *= 0.92;

        p.x += Math.sin(p.phase) * p.swayAmp + p.vx;
        p.y += p.baseVy + p.vy;

        // Wrap edges cleanly
        if (p.y > snowHeight + p.r * 2) {
          p.y = -p.r * 2;
          p.x = Math.random() * snowWidth;
          p.vx = 0;
          p.vy = 0;
        }
        if (p.x < -p.r * 2) p.x = snowWidth + p.r * 2;
        else if (p.x > snowWidth + p.r * 2) p.x = -p.r * 2;

        // Soft white glow halo + crisp core (fast on 2D canvas)
        ctx.fillStyle = `rgba(224, 242, 254, ${(p.opacity * 0.28).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      snowRafId = requestAnimationFrame(tick);
    }

    snowRafId = requestAnimationFrame(tick);
  }

  function renderSnowLayer() {
    const devSet = window.FixFlow.State.getSettings('developer');
    if (devSet.snowEnabled === false) return '';
    return `<canvas id="dev-snow-canvas" class="dev-snow-canvas" aria-hidden="true"></canvas>`;
  }

  function renderEscalatedBugs() {
    const { State, Utils } = window.FixFlow;
    const escalated = (State.get().tickets || []).filter((t) => t.escalatedToDev);

    return `
      <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
          <div>
            <h3 class="text-sm font-bold font-mono-code text-white flex items-center gap-2">
              <i data-lucide="bug" class="w-4 h-4 text-rose-400"></i>
              ESCALATED_BUGS_&_SUPPORT_QUEUE
            </h3>
            <p class="text-xs text-zinc-400 mt-0.5">Tickets escalated from Support Team or Admin Ops appear live here.</p>
          </div>
          <span class="font-mono-code text-[10px] px-2.5 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300">
            ${escalated.filter((t) => !t.devFixed).length} OPEN
          </span>
        </div>

        ${
          !escalated.length
            ? `<div class="py-10 text-center font-mono-code text-xs text-zinc-500">Queue clean — zero escalated tickets right now.</div>`
            : `
          <div class="space-y-3">
            ${escalated
              .map(
                (t) => `
              <div class="p-4 rounded-xl bg-zinc-900/90 border ${t.devFixed ? 'border-emerald-500/30' : 'border-purple-500/40'} flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap font-mono-code text-[10px]">
                    <span class="text-zinc-400 font-bold">${t.id}</span>
                    <span class="px-1.5 py-0.5 rounded bg-zinc-800 text-purple-300 uppercase">SRC: ${t.sourceRole}</span>
                    <span class="px-1.5 py-0.5 rounded ${t.priority === 'High' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}">${t.priority}</span>
                    ${t.bookingId ? `<span class="text-cyan-400">${Utils.escapeHtml(t.bookingId)}</span>` : ''}
                    <span class="px-1.5 py-0.5 rounded ${t.devFixed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}">${t.devFixed ? 'FIXED / CLOSED' : 'PENDING FIX'}</span>
                  </div>
                  <div class="text-sm font-bold text-white">${Utils.escapeHtml(t.subject)}</div>
                  <p class="text-xs text-zinc-400 leading-relaxed">${Utils.escapeHtml(t.message)}</p>
                  <div class="text-[10px] font-mono-code text-zinc-500">Reported by ${Utils.escapeHtml(t.reporterName)} • ${Utils.formatDateTime(t.createdAt)}</div>
                </div>

                ${
                  t.devFixed
                    ? `<span class="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono-code text-xs font-bold shrink-0">✓ Fixed</span>`
                    : `
                  <button
                    onclick="FixFlow.Developer.markTicketFixed('${t.id}')"
                    class="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-mono-code text-xs font-extrabold shrink-0 transition"
                  >
                    Mark Fixed / Closed
                  </button>
                `
                }
              </div>
            `
              )
              .join('')}
          </div>
        `
        }
      </div>
    `;
  }

  function renderCommandBar() {
    const { Utils } = window.FixFlow;
    return `
      <div class="bg-[#18181B]/95 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <span class="font-mono-code text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
            <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
            QUICK_CONSOLE_CMD
          </span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${['clear-logs', 'toggle-surge', 'reset-flags', 'export-state']
              .map(
                (cmd) => `
              <button
                type="button"
                onclick="FixFlow.Developer.runCommand('${cmd}')"
                class="px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-mono-code text-purple-300 transition"
              >${cmd}</button>
            `
              )
              .join('')}
          </div>
        </div>
        <form onsubmit="FixFlow.Developer.handleCommandSubmit(event)" class="flex gap-2">
          <input
            id="dev-cmd-input"
            type="text"
            placeholder="$ enter command (e.g. toggle-surge, clear-logs, reset-flags, export-state)..."
            class="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 font-mono-code text-xs text-emerald-300 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
          />
          <button type="submit" class="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-mono-code text-xs font-bold shrink-0">
            Run
          </button>
        </form>
        <div class="font-mono-code text-[11px] text-zinc-400 px-1">&gt; ${Utils.escapeHtml(cmdOutput)}</div>
      </div>
    `;
  }
  let auditRoleFilter = 'ALL';
  let auditCatFilter = 'ALL';
  let auditSearch = '';
  let stateSection = 'full';

  let simulatedLatency = 28;
  let selectedEndpoint = 'GET /api/v1/health';
  let lastApiResponse = null;
  let devChart = null;

  const API_ENDPOINTS = [
    { key: 'GET /api/v1/health', method: 'GET', path: '/api/v1/health', desc: 'Cluster health, uptime, storage & flags snapshot' },
    { key: 'GET /api/v1/services', method: 'GET', path: '/api/v1/services', desc: 'Fetch full service catalog with effective prices' },
    { key: 'GET /api/v1/bookings', method: 'GET', path: '/api/v1/bookings', desc: 'List all live bookings across all clients' },
    { key: 'GET /api/v1/technicians', method: 'GET', path: '/api/v1/technicians', desc: 'Return technician roster & duty statuses' },
    { key: 'GET /api/v1/flags', method: 'GET', path: '/api/v1/flags', desc: 'Inspect runtime feature flag configuration' },
    { key: 'GET /api/v1/audit-logs', method: 'GET', path: '/api/v1/audit-logs', desc: 'Latest 25 timestamped audit log events' },
    { key: 'POST /api/v1/flags/toggle-surge', method: 'POST', path: '/api/v1/flags/toggle-surge', desc: 'LIVE: Flips Surge Pricing +15% flag' },
    { key: 'POST /api/v1/cache/ping', method: 'POST', path: '/api/v1/cache/ping', desc: 'Measure localStorage read/write latency' },
  ];

  function destroyChart() {
    if (devChart) {
      devChart.destroy();
      devChart = null;
    }
  }

  function pingLatency() {
    const start = performance.now();
    try {
      const data = localStorage.getItem(window.FixFlow.State.STATE_KEY);
      if (data) JSON.parse(data);
    } catch {
      // ignore
    }
    const elapsed = Math.round(performance.now() - start);
    simulatedLatency = Math.max(12, Math.min(64, elapsed + 14 + Math.floor(Math.random() * 18)));
    return simulatedLatency;
  }

  function renderHealthCards() {
    const { State } = window.FixFlow;
    const st = State.get();
    const kb = State.getStorageSizeKB();
    const activeFlags = Object.values(st.featureFlags).filter((f) => f.enabled).length;

    return `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-4">
          <div class="flex items-center justify-between text-[11px] font-mono-code text-zinc-400">
            <span>API_UPTIME</span>
            <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-dot"></span>
          </div>
          <div class="text-2xl font-extrabold font-mono-code text-emerald-400 mt-2">99.98%</div>
          <div class="text-[11px] text-zinc-500 mt-1">All 4 portals operational</div>
        </div>

        <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-4">
          <div class="flex items-center justify-between text-[11px] font-mono-code text-zinc-400">
            <span>AVG_LATENCY</span>
            <button onclick="FixFlow.Developer.refreshPing()" class="text-purple-400 hover:text-purple-300" title="Re-ping">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            </button>
          </div>
          <div class="text-2xl font-extrabold font-mono-code text-purple-400 mt-2">${simulatedLatency} ms</div>
          <div class="text-[11px] text-zinc-500 mt-1">localStorage sync speed</div>
        </div>

        <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-4">
          <div class="flex items-center justify-between text-[11px] font-mono-code text-zinc-400">
            <span>STATE_SIZE</span>
            <i data-lucide="hard-drive" class="w-3.5 h-3.5 text-cyan-400"></i>
          </div>
          <div class="text-2xl font-extrabold font-mono-code text-cyan-300 mt-2">${kb} KB</div>
          <div class="text-[11px] text-zinc-500 mt-1">${activeFlags}/${Object.keys(st.featureFlags).length} flags enabled</div>
        </div>

        <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-4">
          <div class="flex items-center justify-between text-[11px] font-mono-code text-zinc-400">
            <span>LOGGED_EVENTS</span>
            <i data-lucide="scroll-text" class="w-3.5 h-3.5 text-amber-400"></i>
          </div>
          <div class="text-2xl font-extrabold font-mono-code text-amber-300 mt-2">${st.auditLogs.length}</div>
          <div class="text-[11px] text-zinc-500 mt-1">Real-time multi-role stream</div>
        </div>
      </div>
    `;
  }

  function renderFeatureFlagsPanel() {
    const { State, Utils } = window.FixFlow;
    const flags = State.get().featureFlags;

    return `
      <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
          <div>
            <h3 class="text-sm font-bold font-mono-code text-white flex items-center gap-2">
              <i data-lucide="toggle-right" class="w-4 h-4 text-emerald-400"></i>
              RUNTIME_FEATURE_FLAGS
            </h3>
            <p class="text-xs text-zinc-400 mt-0.5">Flips take immediate effect in the Client Portal &amp; Login screen and write to the Audit Log.</p>
          </div>
          <span class="font-mono-code text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">HOT_RELOAD: ON</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${Object.entries(flags)
            .map(([key, flag]) => {
              const switchStyle =
                flag.style === 'danger' ? 'ff-switch-danger' : flag.style === 'amber' ? 'ff-switch-amber' : 'ff-switch-dev';
              return `
                <div class="p-4 rounded-xl bg-zinc-900/90 border ${flag.enabled ? 'border-emerald-500/40' : 'border-zinc-800'} flex flex-col gap-3 transition">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="text-sm font-bold text-white">${Utils.escapeHtml(flag.label)}</span>
                        <span class="font-mono-code text-[10px] px-1.5 py-0.5 rounded ${
                          flag.enabled
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-zinc-800 text-zinc-500'
                        }">${flag.enabled ? 'TRUE' : 'FALSE'}</span>
                      </div>
                      <div class="font-mono-code text-[10px] text-purple-400 mt-0.5">flag.${key}</div>
                      <p class="text-xs text-zinc-400 mt-1.5 leading-relaxed">${Utils.escapeHtml(flag.description)}</p>
                    </div>
                    <label class="ff-switch ${switchStyle}">
                      <input type="checkbox" ${flag.enabled ? 'checked' : ''} onchange="FixFlow.Developer.toggleFlag('${key}')" />
                      <span class="ff-slider"></span>
                    </label>
                  </div>

                  ${
                    key === 'promoBanner'
                      ? `
                    <div class="pt-2 border-t border-zinc-800 flex gap-2">
                      <input
                        id="dev-promo-msg"
                        value="${Utils.escapeHtml(flag.message || '')}"
                        class="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 font-mono-code focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        onclick="FixFlow.Developer.savePromoMessage()"
                        class="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold shrink-0"
                      >
                        Update
                      </button>
                    </div>
                  `
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderAuditLogStream() {
    const { State, Utils } = window.FixFlow;
    const logs = State.get().auditLogs;

    const roles = ['ALL', 'client', 'admin', 'technician', 'developer', 'system'];
    const categories = ['ALL', 'AUTH', 'BOOKING', 'DISPATCH', 'OTP', 'CATALOG', 'FLAG', 'SYSTEM'];

    const filtered = logs.filter((l) => {
      if (auditRoleFilter !== 'ALL' && l.role !== auditRoleFilter) return false;
      if (auditCatFilter !== 'ALL' && l.category !== auditCatFilter) return false;
      if (auditSearch.trim()) {
        const q = auditSearch.trim().toLowerCase();
        return (
          l.action.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q) ||
          l.actor.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const roleColor = (role) => {
      const m = {
        client: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
        admin: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
        technician: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        developer: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
        system: 'bg-zinc-700/40 text-zinc-300 border-zinc-600',
      };
      return m[role] || m.system;
    };

    const levelColor = (lvl) => {
      if (lvl === 'success') return 'text-emerald-400';
      if (lvl === 'warning') return 'text-amber-400';
      if (lvl === 'error') return 'text-rose-400';
      return 'text-cyan-400';
    };

    return `
      <div class="bg-[#18181B] border border-zinc-800 rounded-2xl overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-zinc-800 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold font-mono-code text-white flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
                LIVE_AUDIT_LOG_STREAM
              </h3>
              <p class="text-xs text-zinc-400 mt-0.5">Showing ${filtered.length} of ${logs.length} events across all roles.</p>
            </div>
            <input
              type="search"
              value="${Utils.escapeHtml(auditSearch)}"
              oninput="FixFlow.Developer.setAuditSearch(this.value)"
              placeholder="grep action, actor, booking ID..."
              class="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-xs font-mono-code text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 w-full sm:w-64"
            />
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center gap-2">
            <div class="flex items-center gap-1 overflow-x-auto no-scrollbar">
              ${roles
                .map(
                  (r) => `
                <button
                  onclick="FixFlow.Developer.setAuditRole('${r}')"
                  class="px-2.5 py-1 rounded-md text-[10px] font-mono-code font-bold uppercase whitespace-nowrap border transition ${
                    auditRoleFilter === r
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-600'
                  }"
                >${r}</button>
              `
                )
                .join('')}
            </div>
            <select
              onchange="FixFlow.Developer.setAuditCat(this.value)"
              class="px-2.5 py-1 rounded-md bg-zinc-950 border border-zinc-700 text-[10px] font-mono-code font-bold text-purple-300 sm:ml-auto"
            >
              ${categories
                .map((c) => `<option value="${c}" ${auditCatFilter === c ? 'selected' : ''}>TYPE: ${c}</option>`)
                .join('')}
            </select>
          </div>
        </div>

        <div class="max-h-[460px] overflow-y-auto dev-scroll divide-y divide-zinc-800/70 font-mono-code text-[11px]">
          ${
            !filtered.length
              ? `<div class="p-10 text-center text-zinc-500">No audit events match current filters.</div>`
              : filtered
                  .map(
                    (l) => `
                <div class="px-4 py-3 hover:bg-zinc-900/70 transition flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                  <span class="text-zinc-500 shrink-0 text-[10px]">${Utils.formatTime(l.timestamp)}</span>
                  <span class="px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase w-fit shrink-0 ${roleColor(l.role)}">${l.role}</span>
                  <span class="text-purple-400 font-semibold shrink-0">[${l.category}]</span>
                  <span class="font-bold shrink-0 ${levelColor(l.level)}">${Utils.escapeHtml(l.action)}</span>
                  <span class="text-zinc-300 flex-1 min-w-0 break-words">${Utils.escapeHtml(l.details)} <span class="text-zinc-500">(${Utils.escapeHtml(l.actor)})</span></span>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  function renderAPIExplorer() {
    const { Utils } = window.FixFlow;
    const ep = API_ENDPOINTS.find((e) => e.key === selectedEndpoint) || API_ENDPOINTS[0];

    return `
      <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 class="text-sm font-bold font-mono-code text-white flex items-center gap-2">
            <i data-lucide="braces" class="w-4 h-4 text-purple-400"></i>
            MOCK_API_EXPLORER
          </h3>
          <p class="text-xs text-zinc-400 mt-0.5">Query simulated REST endpoints backed directly by FixFlow's live state store.</p>
        </div>

        <div class="flex flex-col sm:flex-row gap-2.5">
          <select
            onchange="FixFlow.Developer.selectEndpoint(this.value)"
            class="flex-1 px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-mono-code text-emerald-300 focus:outline-none focus:border-emerald-500"
          >
            ${API_ENDPOINTS.map(
              (e) => `<option value="${e.key}" ${e.key === selectedEndpoint ? 'selected' : ''}>${e.key} — ${e.desc}</option>`
            ).join('')}
          </select>
          <button
            onclick="FixFlow.Developer.sendApiRequest()"
            class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-mono-code font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20"
          >
            <i data-lucide="play" class="w-3.5 h-3.5 fill-zinc-950"></i>
            Send Request
          </button>
        </div>

        <div class="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
          <div class="px-4 py-2 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between text-[11px] font-mono-code">
            <div class="flex items-center gap-2">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${
                ep.method === 'POST' ? 'bg-purple-500/20 text-purple-300' : 'bg-emerald-500/20 text-emerald-300'
              }">${ep.method}</span>
              <span class="text-zinc-300">${ep.path}</span>
            </div>
            ${
              lastApiResponse
                ? `
              <div class="flex items-center gap-3">
                <span class="text-emerald-400 font-bold">200 OK</span>
                <span class="text-zinc-500">${lastApiResponse.latency} ms</span>
                <button onclick="FixFlow.Developer.copyApiResponse()" class="text-purple-400 hover:text-purple-300 flex items-center gap-1">
                  <i data-lucide="copy" class="w-3 h-3"></i> Copy
                </button>
              </div>
            `
                : `<span class="text-zinc-500">Click Send Request</span>`
            }
          </div>
          <pre class="p-4 text-[11px] font-mono-code leading-relaxed overflow-auto max-h-[380px] dev-scroll text-zinc-300">${
            lastApiResponse
              ? Utils.syntaxHighlightJSON(lastApiResponse.body)
              : `<span class="text-zinc-500">// Response JSON will appear here...</span>`
          }</pre>
        </div>
      </div>
    `;
  }

  function renderStateInspector() {
    const { State, Utils } = window.FixFlow;
    const st = State.get();
    const sections = {
      full: st,
      services: st.services,
      bookings: st.bookings,
      technicians: st.technicians,
      featureFlags: st.featureFlags,
      auditLogs: st.auditLogs,
    };
    const activeData = sections[stateSection] || st;

    return `
      <div class="bg-[#18181B] border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 class="text-sm font-bold font-mono-code text-white flex items-center gap-2">
              <i data-lucide="database" class="w-4 h-4 text-emerald-400"></i>
              LOCALSTORAGE_STATE_INSPECTOR
            </h3>
            <p class="text-xs text-zinc-400 mt-0.5">Key: <span class="font-mono-code text-purple-400">${State.STATE_KEY}</span> • Size: <span class="font-mono-code text-emerald-400">${State.getStorageSizeKB()} KB</span></p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              onclick="FixFlow.Developer.downloadBackup()"
              class="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-mono-code font-bold flex items-center gap-1.5"
            >
              <i data-lucide="download" class="w-3.5 h-3.5"></i>
              Download Backup JSON
            </button>
            <button
              onclick="FixFlow.Developer.resetDemoData()"
              class="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-mono-code font-bold flex items-center gap-1.5"
            >
              <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
              Reset Demo Data
            </button>
          </div>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${Object.keys(sections)
            .map(
              (k) => `
            <button
              onclick="FixFlow.Developer.setStateSection('${k}')"
              class="px-3 py-1 rounded-lg font-mono-code text-[11px] font-bold border whitespace-nowrap transition ${
                stateSection === k
                  ? 'bg-purple-500/20 text-purple-300 border-purple-500/50'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-600'
              }"
            >${k}</button>
          `
            )
            .join('')}
        </div>

        <div class="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
          <pre class="p-4 text-[11px] font-mono-code leading-relaxed overflow-auto max-h-[440px] dev-scroll">${Utils.syntaxHighlightJSON(activeData)}</pre>
        </div>
      </div>
    `;
  }

  const Developer = {
    setTab(tab) {
      activeTab = tab;
      window.FixFlow.App.render();
    },

    refreshPing() {
      pingLatency();
      window.FixFlow.App.showToast(`Pinged localStorage store: ${simulatedLatency} ms`, 'info');
      window.FixFlow.App.render();
    },

    toggleFlag(key) {
      const { State, App } = window.FixFlow;
      const flag = State.toggleFeatureFlag(key, State.getSession());
      if (flag) {
        App.showToast(`Flag "${flag.label}" → ${flag.enabled ? 'ENABLED' : 'DISABLED'}`, flag.enabled ? 'success' : 'warning');
      }
    },

    savePromoMessage() {
      const { State, App } = window.FixFlow;
      const msg = document.getElementById('dev-promo-msg')?.value || '';
      State.updatePromoBannerMessage(msg, State.getSession());
      App.showToast('Promo Banner message updated live in Client Portal!', 'success');
    },

    setAuditRole(role) {
      auditRoleFilter = role;
      window.FixFlow.App.render();
    },

    setAuditCat(cat) {
      auditCatFilter = cat;
      window.FixFlow.App.render();
    },

    setAuditSearch(val) {
      auditSearch = val;
      const wrap = document.getElementById('dev-audit-wrap');
      if (wrap) {
        wrap.innerHTML = renderAuditLogStream();
        window.lucide?.createIcons();
      }
    },

    selectEndpoint(key) {
      selectedEndpoint = key;
    },

    sendApiRequest() {
      const { State, App } = window.FixFlow;
      const st = State.get();
      const lat = pingLatency();
      let body = {};

      switch (selectedEndpoint) {
        case 'GET /api/v1/health':
          body = {
            status: 'healthy',
            uptime: '99.98%',
            latency_ms: lat,
            storage_kb: Number(State.getStorageSizeKB()),
            counts: {
              services: st.services.length,
              active_services: st.services.filter((s) => s.active).length,
              bookings: st.bookings.length,
              technicians: st.technicians.length,
              audit_events: st.auditLogs.length,
            },
            timestamp: new Date().toISOString(),
          };
          break;
        case 'GET /api/v1/services':
          body = {
            surge_active: State.isSurgeActive(),
            count: st.services.length,
            services: st.services.map((s) => ({
              id: s.id,
              name: s.name,
              category: s.category,
              base_price: s.price,
              effective_price: State.getEffectivePrice(s.price),
              active: s.active,
            })),
          };
          break;
        case 'GET /api/v1/bookings':
          body = {
            count: st.bookings.length,
            bookings: st.bookings.map((b) => ({
              id: b.id,
              client: b.clientName,
              status: b.status,
              total: b.total,
              techId: b.techId,
              date: b.scheduledDate,
              slot: b.timeSlot,
            })),
          };
          break;
        case 'GET /api/v1/technicians':
          body = { count: st.technicians.length, technicians: st.technicians };
          break;
        case 'GET /api/v1/flags':
          body = st.featureFlags;
          break;
        case 'GET /api/v1/audit-logs':
          body = { total: st.auditLogs.length, latest_25: st.auditLogs.slice(0, 25) };
          break;
        case 'POST /api/v1/flags/toggle-surge': {
          const updated = State.toggleFeatureFlag('surgePricing', State.getSession());
          body = {
            ok: true,
            message: `Surge Pricing +15% is now ${updated.enabled ? 'ENABLED' : 'DISABLED'}`,
            flag: updated,
          };
          App.showToast(`API toggled Surge Pricing → ${updated.enabled ? 'ON' : 'OFF'}`, 'info');
          break;
        }
        case 'POST /api/v1/cache/ping':
          body = { ok: true, pong: true, storage_key: State.STATE_KEY, latency_ms: lat, size_kb: Number(State.getStorageSizeKB()) };
          break;
        default:
          body = { error: 'Unknown endpoint' };
      }

      lastApiResponse = { latency: lat, body };
      window.FixFlow.App.render();
    },

    copyApiResponse() {
      if (!lastApiResponse) return;
      navigator.clipboard?.writeText(JSON.stringify(lastApiResponse.body, null, 2));
      window.FixFlow.App.showToast('JSON response copied to clipboard!', 'success');
    },

    setStateSection(sec) {
      stateSection = sec;
      window.FixFlow.App.render();
    },

    downloadBackup() {
      const { State, Utils, App } = window.FixFlow;
      const json = JSON.stringify(State.get(), null, 2);
      Utils.downloadFile(`fixflow-backup-${Utils.todayISO(0)}.json`, json, 'application/json');
      State.recordEvent({
        role: 'developer',
        actor: State.getSession()?.name || 'Developer',
        category: 'SYSTEM',
        action: 'BACKUP_JSON',
        details: `Downloaded full state backup (${State.getStorageSizeKB()} KB).`,
        level: 'info',
      });
      App.showToast('Backup JSON downloaded!', 'success');
    },

    resetDemoData() {
      const { State, App } = window.FixFlow;
      App.confirm({
        title: 'Reset All Demo Data?',
        message: 'This restores services, bookings, technicians, feature flags, and audit logs back to the fresh FixFlow seed state.',
        confirmText: 'Reset Store',
        danger: true,
        onConfirm: () => {
          State.resetDemoData(State.getSession());
          lastApiResponse = null;
          App.showToast('Demo data reset to factory seed!', 'warning');
        },
      });
    },

    afterRender() {
      // Always sync interactive canvas snow layer with current settings
      startSnow();

      if (activeTab !== 'overview' || typeof window.Chart === 'undefined') {
        if (devChart) {
          devChart.destroy();
          devChart = null;
        }
        return;
      }
      if (devChart) {
        devChart.destroy();
        devChart = null;
      }
      const canvas = document.getElementById('dev-events-chart');
      if (!canvas) return;
      const logs = window.FixFlow.State.get().auditLogs;
      const roles = ['client', 'admin', 'technician', 'developer', 'system'];
      const counts = roles.map((r) => logs.filter((l) => l.role === r).length);

      devChart = new window.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: roles.map((r) => r.toUpperCase()),
          datasets: [
            {
              label: 'Events Logged',
              data: counts,
              backgroundColor: ['#6366F1', '#A855F7', '#10B981', '#22D3EE', '#71717A'],
              borderRadius: 8,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
          },
          scales: {
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(63,63,70,0.45)' },
              ticks: { color: '#a1a1aa', precision: 0, font: { family: 'JetBrains Mono', size: 11 } },
            },
            x: {
              grid: { display: false },
              ticks: { color: '#d4d4d8', font: { family: 'JetBrains Mono', size: 10 } },
            },
          },
        },
      });
    },

    destroyChart() {
      stopSnow();
      destroyChart();
    },

    markTicketFixed(ticketId) {
      const { State, App } = window.FixFlow;
      State.resolveDevTicket(ticketId, State.getSession());
      App.showToast(`Ticket ${ticketId} marked Fixed / Closed! Support updated live.`, 'success');
    },

    handleCommandSubmit(ev) {
      ev.preventDefault();
      const inp = document.getElementById('dev-cmd-input');
      const cmd = (inp?.value || '').trim().toLowerCase();
      if (!cmd) return;
      Developer.runCommand(cmd);
    },

    runCommand(cmd) {
      const { State, App } = window.FixFlow;
      const user = State.getSession();
      switch (cmd) {
        case 'clear-logs':
          State.clearAuditLogs(user);
          cmdOutput = 'Audit log stream cleared (1 LOGS_CLEARED record written).';
          App.showToast('Audit logs cleared.', 'warning');
          break;
        case 'toggle-surge': {
          const fl = State.toggleFeatureFlag('surgePricing', user);
          cmdOutput = `surgePricing flag flipped -> ${fl.enabled ? 'TRUE (+15%)' : 'FALSE'}`;
          App.showToast(`Surge Pricing → ${fl.enabled ? 'ON' : 'OFF'}`, 'info');
          break;
        }
        case 'reset-flags':
          State.resetFeatureFlags(user);
          cmdOutput = 'All feature flags reset to defaults (promoBanner=ON, others=OFF/default).';
          App.showToast('Feature flags reset to defaults.', 'success');
          break;
        case 'export-state':
          Developer.downloadBackup();
          cmdOutput = `Exported live JSON backup (${State.getStorageSizeKB()} KB).`;
          break;
        case 'help':
          cmdOutput = 'Commands: clear-logs | toggle-surge | reset-flags | export-state | help';
          App.render();
          break;
        default:
          cmdOutput = `Unknown command "${cmd}". Try "help".`;
          App.render();
      }
    },

    render() {
      const { Auth, State, Utils } = window.FixFlow;
      const user = State.getSession();
      const openDevBugs = (State.get().tickets || []).filter((t) => t.escalatedToDev && !t.devFixed).length;

      const tabs = [
        { id: 'overview', label: 'System Overview', icon: 'cpu' },
        { id: 'flags', label: 'Feature Flags', icon: 'toggle-right' },
        { id: 'bugs', label: `Escalated Bugs (${openDevBugs})`, icon: 'bug' },
        { id: 'audit', label: 'Live Audit Log', icon: 'scroll-text' },
        { id: 'api', label: 'API Explorer', icon: 'braces' },
        { id: 'state', label: 'State Inspector', icon: 'database' },
      ];

      return `
        <div class="relative min-h-screen dev-grid-bg text-zinc-100 flex flex-col">
          <!-- Very slow, subtle falling snow effect behind content -->
          ${renderSnowLayer()}

          <!-- Dark Dev Header -->
          <header class="sticky top-0 z-30 bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-800">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-zinc-900 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.2)] shrink-0">
                  ${window.FixFlow.logoSVG('w-5 h-5')}
                </div>
                <div class="min-w-0">
                  <div class="font-mono-code text-sm sm:text-base font-extrabold text-white truncate">
                    fixflow<span class="text-emerald-400">::</span><span class="text-purple-400">dev_ops</span>
                  </div>
                  <div class="font-mono-code text-[10px] text-zinc-500 truncate">${Utils.escapeHtml(user.email)} • v1.0.0</div>
                </div>
              </div>

              <div class="flex items-center gap-1.5 sm:gap-2">
                <button
                  onclick="FixFlow.App.openDirectChatModal('dev-admin', 'Message Admin Ops', 'Direct channel to Siddharth Rao • Ops & Flags')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/35 text-violet-300 text-xs font-mono-code font-bold transition"
                  title="Message Admin"
                >
                  <i data-lucide="shield" class="w-3.5 h-3.5"></i>
                  <span class="hidden md:inline">Admin</span>
                  ${State.getUnreadCount('developer', 'dev-admin') ? `<span class="w-2 h-2 rounded-full bg-violet-400"></span>` : ''}
                </button>
                <button
                  onclick="FixFlow.App.openDirectChatModal('support-dev', 'Message Support Team', 'Direct channel to Divya Menon • Escalations')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-orange-300 text-xs font-mono-code font-bold transition"
                  title="Message Support Team"
                >
                  <i data-lucide="headset" class="w-3.5 h-3.5"></i>
                  <span class="hidden md:inline">Support</span>
                  ${State.getUnreadCount('developer', 'support-dev') ? `<span class="w-2 h-2 rounded-full bg-orange-400"></span>` : ''}
                </button>
                ${Auth.renderRoleSwitcher('developer', true)}
                ${window.FixFlow.App.renderProfileSettingsButtons('developer', true)}
                <button
                  onclick="FixFlow.Auth.logout()"
                  class="p-2 rounded-full border border-zinc-700 bg-zinc-900 hover:bg-rose-500/20 hover:border-rose-500/50 text-zinc-300 hover:text-rose-300 transition"
                  title="Logout"
                >
                  <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
              </div>
            </div>

            <!-- Tab Bar -->
            <div class="max-w-7xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              ${tabs
                .map(
                  (t) => `
                <button
                  onclick="FixFlow.Developer.setTab('${t.id}')"
                  class="px-3.5 py-1.5 rounded-lg font-mono-code text-xs font-bold whitespace-nowrap flex items-center gap-1.5 border transition ${
                    activeTab === t.id
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700'
                  }"
                >
                  <i data-lucide="${t.icon}" class="w-3.5 h-3.5"></i>
                  ${t.label}
                </button>
              `
                )
                .join('')}
            </div>
          </header>

          <main class="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5 flex-1">
            ${renderHealthCards()}
            ${renderCommandBar()}

            ${
              activeTab === 'overview'
                ? `
              <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
                <div class="lg:col-span-2 bg-[#18181B] border border-zinc-800 rounded-2xl p-5 flex flex-col">
                  <div class="flex items-center justify-between mb-3">
                    <div>
                      <h3 class="text-sm font-bold font-mono-code text-white">EVENTS_BY_ROLE</h3>
                      <p class="text-[11px] text-zinc-400">Cross-portal telemetry distribution</p>
                    </div>
                    <span class="font-mono-code text-[10px] text-purple-400">LIVE</span>
                  </div>
                  <div class="h-56 relative flex-1">
                    <canvas id="dev-events-chart"></canvas>
                  </div>
                </div>
                <div class="lg:col-span-3">${renderFeatureFlagsPanel()}</div>
              </div>
              <div id="dev-audit-wrap">${renderAuditLogStream()}</div>
            `
                : ''
            }

            ${activeTab === 'flags' ? renderFeatureFlagsPanel() : ''}
            ${activeTab === 'bugs' ? renderEscalatedBugs() : ''}
            ${activeTab === 'audit' ? `<div id="dev-audit-wrap">${renderAuditLogStream()}</div>` : ''}
            ${activeTab === 'api' ? renderAPIExplorer() : ''}
            ${activeTab === 'state' ? renderStateInspector() : ''}
          </main>
        </div>
      `;
    },
  };

  window.FixFlow.Developer = Developer;
})();
