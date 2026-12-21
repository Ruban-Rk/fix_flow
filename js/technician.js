/**
 * FixFlow — Technician Field App (Shadowfax-Style Self-Accept Pool, Live Route Map, In-App Call/Chat, Incentives & Earnings Chart)
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  let activeTab = 'open'; // 'open' | 'queue' | 'earnings'
  const otpErrors = {}; // keyed by bookingId
  let earningsChart = null;

  function destroyChart() {
    if (earningsChart) {
      earningsChart.destroy();
      earningsChart = null;
    }
  }

  function getCurrentTech() {
    const { State } = window.FixFlow;
    const session = State.getSession();
    const techs = State.get().technicians;
    return techs.find((t) => t.id === session?.techId || t.email === session?.email) || techs[0];
  }

  function renderLiveRouteMap(b, tech) {
    const { Utils } = window.FixFlow;
    const dist = b.distanceKm || 1.8;
    const eta = b.etaMins || Math.max(6, Math.round(dist * 5));
    const mapQuery = encodeURIComponent(b.address || 'Bengaluru');

    return `
      <div class="rounded-2xl border border-cyan-200/80 overflow-hidden bg-slate-900 relative">
        <!-- Offline-safe interactive styled vector route canvas -->
        <svg viewBox="0 0 600 170" class="w-full h-36 sm:h-40 block" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="mapBg-${b.id}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="50%" stop-color="#0e2a3a"/>
              <stop offset="100%" stop-color="#064e3b"/>
            </linearGradient>
          </defs>
          <rect width="600" height="170" fill="url(#mapBg-${b.id})"/>
          <!-- City grid roads -->
          <g stroke="rgba(148,163,184,0.16)" stroke-width="1.5">
            <line x1="0" y1="42" x2="600" y2="42"/>
            <line x1="0" y1="95" x2="600" y2="95"/>
            <line x1="0" y1="140" x2="600" y2="140"/>
            <line x1="90" y1="0" x2="90" y2="170"/>
            <line x1="210" y1="0" x2="210" y2="170"/>
            <line x1="340" y1="0" x2="340" y2="170"/>
            <line x1="480" y1="0" x2="480" y2="170"/>
          </g>
          <!-- Major avenue -->
          <path d="M-10 130 Q 170 110, 290 78 T 610 40" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="10"/>
          <!-- Active dashed route -->
          <path d="M 105 112 C 190 112, 235 55, 325 68 C 390 78, 435 58, 492 58" fill="none" stroke="#10b981" stroke-width="3.5" class="route-dash"/>
          <!-- Pro / Hub Pin -->
          <g transform="translate(105, 112)">
            <circle r="14" fill="rgba(16,185,129,0.22)"/>
            <circle r="7" fill="#10b981" stroke="#ecfdf5" stroke-width="2"/>
            <text x="0" y="26" text-anchor="middle" fill="#a7f3d0" font-size="10" font-family="JetBrains Mono, monospace" font-weight="700">${Utils.escapeHtml(tech.city.split(' ')[0])}</text>
          </g>
          <!-- Midpoint rider badge -->
          <g transform="translate(302, 65)">
            <rect x="-34" y="-13" width="68" height="22" rx="11" fill="#0891b2" stroke="#cffafe" stroke-width="1"/>
            <text x="0" y="1" text-anchor="middle" fill="#ffffff" font-size="9.5" font-family="JetBrains Mono, monospace" font-weight="700">${dist} km</text>
          </g>
          <!-- Customer Pin -->
          <g transform="translate(492, 58)">
            <circle r="15" fill="rgba(244,63,94,0.22)"/>
            <circle r="7.5" fill="#f43f5e" stroke="#ffe4e6" stroke-width="2"/>
            <text x="0" y="27" text-anchor="middle" fill="#fecdd3" font-size="10" font-family="JetBrains Mono, monospace" font-weight="700">Client</text>
          </g>
        </svg>

        <!-- Overlay HUD -->
        <div class="px-3.5 py-2.5 bg-slate-950/90 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-3 text-xs font-mono-code">
            <span class="inline-flex items-center gap-1 text-emerald-400 font-bold">
              <span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
              ETA ${eta} mins
            </span>
            <span class="text-slate-400">•</span>
            <span class="text-cyan-300 font-bold">${dist} km away</span>
          </div>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              onclick="window.open('https://www.google.com/maps/search/?api=1&query=${mapQuery}', '_blank'); FixFlow.App.showToast('Opening route navigation to client address', 'info');"
              class="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-extrabold flex items-center gap-1 transition"
            >
              <i data-lucide="navigation" class="w-3 h-3"></i>
              Navigate
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function renderOpenJobCard(b, tech) {
    const { Utils } = window.FixFlow;
    const payout = Math.round(Number(b.total) * 0.75);
    const dist = b.distanceKm || 1.8;
    const eta = b.etaMins || 9;

    return `
      <article class="tech-glass-card hover:border-emerald-400/60 rounded-2xl p-5 transition space-y-3.5 relative overflow-hidden">
        <div class="absolute top-0 right-0 px-3 py-1 bg-gradient-to-l from-emerald-500 to-cyan-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider rounded-bl-xl">
          Open Order
        </div>

        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-1">
          <div class="space-y-1.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono-code text-xs font-bold px-2 py-0.5 rounded-md bg-white/10 text-slate-200 border border-white/15">${b.id}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 flex items-center gap-1">
                <i data-lucide="map-pin" class="w-3 h-3"></i> ${dist} km away
              </span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-400/30 flex items-center gap-1">
                <i data-lucide="clock" class="w-3 h-3"></i> ~${eta} min ride
              </span>
            </div>

            <div class="text-base font-extrabold text-[#F8FAFC]">
              ${Utils.escapeHtml(b.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(' + '))}
            </div>
            <div class="text-xs text-[#94A3B8] flex items-center gap-1.5">
              <i data-lucide="calendar" class="w-3.5 h-3.5 text-slate-400"></i>
              ${Utils.formatDate(b.scheduledDate)} • ${Utils.escapeHtml(b.timeSlot)} • Client: <strong class="text-slate-100">${Utils.escapeHtml(b.clientName)}</strong>
            </div>
            <div class="text-xs text-[#94A3B8] leading-snug">${Utils.escapeHtml(b.address)}</div>
          </div>

          <div class="sm:text-right shrink-0 px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35">
            <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Earn (75% Share)</div>
            <div class="text-2xl font-extrabold text-emerald-200">${Utils.formatINR(payout)}</div>
            <div class="text-[10px] text-[#94A3B8]">Order total ${Utils.formatINR(b.total)}</div>
          </div>
        </div>

        <div class="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="text-[11px] text-[#94A3B8] font-medium">
            Self-claim instantly — counts toward your <strong class="text-emerald-300">₹250 daily bonus</strong>
          </div>
          <button
            onclick="FixFlow.Technician.claimOpenJob('${b.id}')"
            class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-1.5 transition"
          >
            <i data-lucide="zap" class="w-4 h-4"></i>
            Accept Job Instantly
          </button>
        </div>
      </article>
    `;
  }

  function renderJobCard(b, tech) {
    const { State, Utils } = window.FixFlow;
    const payout = Math.round(Number(b.total) * 0.75);
    const otpErr = otpErrors[b.id] || '';
    const msgCount = State.getMessages(b.id).length;

    let workflowHtml = '';
    if (b.status === 'Assigned' && !b.accepted) {
      workflowHtml = `
        <div class="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-slate-100">
          <span class="text-xs text-slate-500 font-medium">Step 1 of 4 • Confirm job assignment</span>
          <button
            onclick="FixFlow.Technician.acceptJob('${b.id}')"
            class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white text-xs font-extrabold shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition"
          >
            <i data-lucide="check-circle" class="w-4 h-4"></i>
            Accept Job
          </button>
        </div>
      `;
    } else if (b.status === 'Assigned' && b.accepted) {
      workflowHtml = `
        <div class="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-slate-100">
          <span class="text-xs text-emerald-700 font-semibold flex items-center gap-1">
            <i data-lucide="check" class="w-3.5 h-3.5"></i> Step 2 of 4 • Ready to head to client
          </span>
          <button
            onclick="FixFlow.Technician.markOnTheWay('${b.id}')"
            class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white text-xs font-extrabold shadow-md flex items-center gap-1.5 transition"
          >
            <i data-lucide="navigation" class="w-4 h-4"></i>
            Mark On the Way
          </button>
        </div>
      `;
    } else if (b.status === 'On the Way') {
      workflowHtml = `
        <div class="pt-3 border-t border-slate-100">
          <div class="p-3.5 rounded-2xl bg-cyan-50/80 border border-cyan-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-xs font-extrabold text-cyan-900">Step 3 of 4 • Enter Client's 4-Digit OTP</div>
              <div class="text-[11px] text-cyan-700 mt-0.5">Ask the customer for the OTP visible in their My Bookings tab.</div>
              ${otpErr ? `<div class="text-[11px] text-rose-600 font-bold mt-1">${Utils.escapeHtml(otpErr)}</div>` : ''}
            </div>
            <div class="flex items-center gap-2">
              <input
                id="tech-otp-${b.id}"
                type="text"
                maxlength="4"
                inputmode="numeric"
                placeholder="0000"
                class="otp-input w-28 px-3 py-2 rounded-xl bg-white border ${otpErr ? 'border-rose-400' : 'border-cyan-300'} text-center text-base font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
              <button
                onclick="FixFlow.Technician.startJob('${b.id}')"
                class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white text-xs font-extrabold shadow-sm shrink-0 transition"
              >
                Start Job
              </button>
            </div>
          </div>
        </div>
      `;
    } else if (b.status === 'In Progress') {
      workflowHtml = `
        <div class="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-slate-100">
          <span class="text-xs text-violet-700 font-bold flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-violet-500 pulse-dot"></span>
            Step 4 of 4 • OTP Verified — Service in progress
          </span>
          <button
            onclick="FixFlow.Technician.completeJob('${b.id}')"
            class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition"
          >
            <i data-lucide="award" class="w-4 h-4"></i>
            Complete Job (+${Utils.formatINR(payout)})
          </button>
        </div>
      `;
    }

    return `
      <article class="tech-glass-card rounded-2xl p-5 transition space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="space-y-1.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono-code text-xs font-bold px-2 py-0.5 rounded-md bg-white/10 text-slate-200 border border-white/15">${b.id}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${Utils.statusBadgeClasses(b.status)}">
                ${b.status}${b.status === 'Assigned' && b.accepted ? ' • Accepted' : ''}
              </span>
              ${
                b.claimedBy === 'pro'
                  ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/35">Self-Claimed</span>`
                  : ''
              }
              <span class="text-xs font-semibold text-[#94A3B8] flex items-center gap-1">
                <i data-lucide="calendar-clock" class="w-3.5 h-3.5 text-cyan-400"></i>
                ${Utils.formatDate(b.scheduledDate)} • ${Utils.escapeHtml(b.timeSlot)}
              </span>
            </div>

            <div class="text-base font-extrabold text-[#F8FAFC]">
              ${Utils.escapeHtml(b.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(' + '))}
            </div>
            ${
              b.items.some((i) => i.addOns?.length)
                ? `<div class="text-xs text-teal-300 font-semibold">Add-ons: ${b.items.flatMap((i) => (i.addOns || []).map((a) => Utils.escapeHtml(a.name))).join(', ')}</div>`
                : ''
            }
          </div>

          <!-- Payout Share Highlight -->
          <div class="sm:text-right shrink-0 px-3.5 py-2 rounded-2xl bg-emerald-500/15 border border-emerald-400/35">
            <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Your Payout (75%)</div>
            <div class="text-xl font-extrabold text-emerald-200">${Utils.formatINR(payout)}</div>
            <div class="text-[10px] text-[#94A3B8]">Job total: ${Utils.formatINR(b.total)}</div>
          </div>
        </div>

        <!-- Embedded Live Route Map Panel -->
        ${renderLiveRouteMap(b, tech)}

        <!-- Client Contact & Action Buttons -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-black/25 border border-white/10">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-8 h-8 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 font-bold text-xs flex items-center justify-center shrink-0">
              <i data-lucide="user" class="w-4 h-4"></i>
            </span>
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-[#F8FAFC] truncate">${Utils.escapeHtml(b.clientName)}</div>
              <div class="text-[10px] text-[#94A3B8] truncate">${Utils.escapeHtml(b.address)}</div>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onclick="FixFlow.App.openCallModal({ name: '${Utils.escapeHtml(b.clientName).replace(/'/g, "\\'")}', roleLabel: 'FixFlow Client', phone: '+91 98765 43210', bookingId: '${b.id}' })"
              class="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <i data-lucide="phone-call" class="w-3.5 h-3.5"></i> Call Client
            </button>
            <button
              type="button"
              onclick="FixFlow.App.openChatDrawer('${b.id}')"
              class="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-indigo-200 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <i data-lucide="message-circle" class="w-3.5 h-3.5"></i> Message
              ${msgCount ? `<span class="px-1.5 rounded-full bg-indigo-500 text-white text-[10px]">${msgCount}</span>` : ''}
            </button>
            <button
              type="button"
              onclick="FixFlow.App.openReportModal({ bookingId: '${b.id}' })"
              class="px-2.5 py-1.5 rounded-xl bg-orange-500/20 hover:bg-orange-500/30 border border-orange-400/35 text-orange-200 text-xs font-bold flex items-center gap-1 transition"
              title="Report Issue to Support"
            >
              <i data-lucide="flag" class="w-3.5 h-3.5"></i> Issue
            </button>
          </div>
        </div>

        ${workflowHtml}
      </article>
    `;
  }

  function renderEarnings(tech) {
    const { State, Utils } = window.FixFlow;
    const completed = State.get().bookings.filter((b) => b.techId === tech.id && b.status === 'Completed');
    const todayStr = Utils.todayISO(0);
    const todayPayout = completed
      .filter((b) => (b.completedAt || b.updatedAt || '').startsWith(todayStr) || b.scheduledDate === todayStr)
      .reduce((sum, b) => sum + Math.round(b.total * 0.75), 0);
    const totalPayout = completed.reduce((sum, b) => sum + Math.round(b.total * 0.75), 0);

    return `
      <div class="space-y-5 animate-fade-up">
        <div class="rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white p-6 sm:p-8 shadow-xl shadow-emerald-600/20">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-emerald-100">Today's Payout (75% Share)</div>
              <div class="text-3xl sm:text-4xl font-extrabold mt-1">${Utils.formatINR(todayPayout)}</div>
              <div class="text-xs text-emerald-100/90 mt-1">Instant settlement after OTP completion</div>
            </div>
            <div class="md:border-l md:border-white/20 md:pl-6">
              <div class="text-xs font-bold uppercase tracking-wider text-emerald-100">Total Logged Payout</div>
              <div class="text-2xl sm:text-3xl font-extrabold mt-1">${Utils.formatINR(totalPayout)}</div>
              <div class="text-xs text-emerald-100/90 mt-1">From ${completed.length} job(s) in current store</div>
            </div>
            <div class="md:border-l md:border-white/20 md:pl-6">
              <div class="text-xs font-bold uppercase tracking-wider text-emerald-100">Lifetime Jobs Completed</div>
              <div class="text-2xl sm:text-3xl font-extrabold mt-1">${tech.jobsCompleted}</div>
              <div class="text-xs text-emerald-100/90 mt-1">Pro Rating: ★ ${tech.rating} / 5.0</div>
            </div>
          </div>
        </div>

        <!-- Payout Breakdown Chart -->
        <div class="tech-glass-card rounded-2xl p-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h3 class="text-sm font-extrabold text-[#F8FAFC]">Weekly Earnings Breakdown</h3>
              <p class="text-[11px] text-[#94A3B8]">Includes live 75% payouts from completed jobs</p>
            </div>
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[10px] font-bold">75% Split</span>
          </div>
          <div class="h-52 relative">
            <canvas id="tech-earnings-chart"></canvas>
          </div>
        </div>

        <!-- Job History List -->
        <div class="tech-glass-card rounded-2xl overflow-hidden">
          <div class="px-5 py-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h3 class="text-base font-extrabold text-[#F8FAFC]">Completed Job History</h3>
              <p class="text-xs text-[#94A3B8]">Every completed booking automatically credits 75% to your earnings.</p>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 text-[11px] font-bold">${completed.length} Jobs</span>
          </div>

          ${
            !completed.length
              ? `<div class="p-10 text-center text-sm text-[#94A3B8]">No completed jobs yet. Accept and complete a job to build earnings!</div>`
              : `
            <div class="divide-y divide-white/10">
              ${completed
                .map((b) => {
                  const share = Math.round(b.total * 0.75);
                  return `
                    <div class="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/5 transition">
                      <div>
                        <div class="flex items-center gap-2">
                          <span class="font-mono-code text-xs font-bold text-slate-300">${b.id}</span>
                          <span class="text-xs font-extrabold text-[#F8FAFC]">${Utils.escapeHtml(b.items.map((i) => i.name).join(', '))}</span>
                        </div>
                        <div class="text-[11px] text-[#94A3B8] mt-0.5">
                          ${Utils.escapeHtml(b.clientName)} • ${Utils.formatDate(b.completedAt || b.scheduledDate)}
                          ${b.review ? ` • <span class="text-amber-400 font-bold">★ ${b.review.rating}/5</span>` : ''}
                        </div>
                      </div>
                      <div class="sm:text-right">
                        <div class="text-sm font-extrabold text-emerald-300">+${Utils.formatINR(share)}</div>
                        <div class="text-[10px] text-[#94A3B8]">of ${Utils.formatINR(b.total)} gross</div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
          }
        </div>
      </div>
    `;
  }

  const Technician = {
    setTab(tab) {
      activeTab = tab;
      window.FixFlow.App.render();
    },

    toggleDuty(isOnline) {
      const { State, App } = window.FixFlow;
      const tech = getCurrentTech();
      const newStatus = isOnline ? 'Online' : 'Offline';
      State.setTechStatus(tech.id, newStatus, State.getSession());
      App.showToast(`You are now ${newStatus} for new dispatches.`, isOnline ? 'success' : 'warning');
    },

    claimOpenJob(bookingId) {
      const { State, Utils, App } = window.FixFlow;
      const tech = getCurrentTech();
      const res = State.techClaimOpenJob(bookingId, tech.id, State.getSession());
      if (res.ok) {
        activeTab = 'queue';
        App.showToast(`Claimed ${bookingId}! Earn ${Utils.formatINR(Math.round(res.booking.total * 0.75))}.`, 'success');
        App.render();
      } else {
        App.showToast(res.error, 'error');
      }
    },

    acceptJob(bookingId) {
      const { State, App } = window.FixFlow;
      const res = State.acceptJob(bookingId, State.getSession());
      if (res.ok) App.showToast(`Job ${bookingId} accepted! Ready to depart.`, 'success');
      else App.showToast(res.error, 'error');
    },

    markOnTheWay(bookingId) {
      const { State, App } = window.FixFlow;
      const res = State.markOnTheWay(bookingId, State.getSession());
      if (res.ok) App.showToast(`${bookingId} marked On the Way! Client notified.`, 'info');
      else App.showToast(res.error, 'error');
    },

    startJob(bookingId) {
      const { State, App } = window.FixFlow;
      const entered = document.getElementById(`tech-otp-${bookingId}`)?.value || '';
      const res = State.startJobWithOTP(bookingId, entered, State.getSession());
      if (!res.ok) {
        otpErrors[bookingId] = res.error;
        App.showToast(res.error, 'error');
        App.render();
        return;
      }
      delete otpErrors[bookingId];
      App.showToast(`OTP verified! Job ${bookingId} is now In Progress.`, 'success');
    },

    completeJob(bookingId) {
      const { State, Utils, App } = window.FixFlow;
      const res = State.completeJob(bookingId, State.getSession());
      if (res.ok) {
        App.showToast(`Job ${bookingId} completed! Payout credited: ${Utils.formatINR(res.payout)}`, 'success');
      } else {
        App.showToast(res.error, 'error');
      }
    },

    afterRender() {
      if (activeTab !== 'earnings' || typeof window.Chart === 'undefined') {
        destroyChart();
        return;
      }
      destroyChart();
      const canvas = document.getElementById('tech-earnings-chart');
      if (!canvas) return;
      const { State, Utils } = window.FixFlow;
      const tech = getCurrentTech();
      const completed = State.get().bookings.filter((b) => b.techId === tech.id && b.status === 'Completed');
      const liveToday = completed
        .filter((b) => (b.completedAt || b.updatedAt || '').startsWith(Utils.todayISO(0)) || b.scheduledDate === Utils.todayISO(0))
        .reduce((s, b) => s + Math.round(b.total * 0.75), 0);
      const totalShare = completed.reduce((s, b) => s + Math.round(b.total * 0.75), 0);

      earningsChart = new window.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'],
          datasets: [
            {
              label: 'Payout (₹)',
              data: [780, 1120, 640, 1450, 990, Math.max(520, totalShare - liveToday), liveToday + 524],
              backgroundColor: ['#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#0891b2', '#06b6d4'],
              borderRadius: 9,
              borderSkipped: false,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.10)' }, ticks: { color: '#cbd5e1', callback: (v) => '₹' + v, font: { size: 11 } } },
            x: { grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 11 } } },
          },
        },
      });
    },

    destroyChart,

    render() {
      const { State, Auth, Utils } = window.FixFlow;
      const st = State.get();
      const tech = getCurrentTech();
      const isOnline = tech.status === 'Online';

      const openOrders = st.bookings.filter((b) => b.status === 'Pending');
      const myActive = st.bookings.filter(
        (b) => b.techId === tech.id && ['Assigned', 'On the Way', 'In Progress'].includes(b.status)
      );
      const myCompleted = st.bookings.filter((b) => b.techId === tech.id && b.status === 'Completed');
      const todayStr = Utils.todayISO(0);
      const todayCompletedCount = Math.min(
        5,
        2 + myCompleted.filter((b) => (b.completedAt || b.updatedAt || '').startsWith(todayStr)).length
      );
      const targetGoal = 5;
      const targetPct = Math.min(100, Math.round((todayCompletedCount / targetGoal) * 100));
      const todayPayout = myCompleted
        .filter((b) => (b.completedAt || b.updatedAt || '').startsWith(todayStr) || b.scheduledDate === todayStr)
        .reduce((sum, b) => sum + Math.round(b.total * 0.75), 0);

      return `
        <div class="relative min-h-screen flex flex-col">
          <!-- Full-color modern field-service photo + dark neutral scrim -->
          <img src="${State.VERIFIED_IMAGES.techBg}" alt="" aria-hidden="true" class="portal-bg-photo" />
          <div class="portal-bg-overlay tech-bg-scrim"></div>
          <div class="portal-content-layer min-h-screen flex flex-col relative z-10">
          <!-- Dark Frosted-Glass Top Bar -->
          <header class="sticky top-0 z-30 tech-glass-header text-white">
            <div class="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 flex items-center justify-center shadow-md shrink-0">
                  ${window.FixFlow.logoSVG('w-5 h-5')}
                </div>
                <div class="min-w-0">
                  <div class="text-base font-extrabold text-[#F8FAFC] leading-tight truncate">FixFlow <span class="text-emerald-400">Pro</span></div>
                  <div class="text-[10px] font-semibold text-[#94A3B8] truncate">${Utils.escapeHtml(tech.name)} • ${Utils.escapeHtml(tech.city)}</div>
                </div>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  onclick="FixFlow.App.openDirectChatModal('tech-admin', 'Message Admin Ops', 'Direct line to Siddharth Rao • Dispatch')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full tech-glass-control text-xs font-bold transition"
                  title="Message Admin"
                >
                  <i data-lucide="shield" class="w-3.5 h-3.5 text-violet-300"></i>
                  <span class="hidden md:inline">Admin</span>
                  ${State.getUnreadCount('technician', 'tech-admin') ? `<span class="w-2 h-2 rounded-full bg-violet-400"></span>` : ''}
                </button>
                <button
                  onclick="FixFlow.App.openDirectChatModal('tech-dev', 'Message Developer Ops', 'Direct line to Meera Krishnan • App & GPS')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full tech-glass-control text-emerald-300 text-xs font-bold transition"
                  title="Message Developer"
                >
                  <i data-lucide="terminal" class="w-3.5 h-3.5"></i>
                  <span class="hidden md:inline">Dev</span>
                  ${State.getUnreadCount('technician', 'tech-dev') ? `<span class="w-2 h-2 rounded-full bg-emerald-400"></span>` : ''}
                </button>
                <button
                  onclick="FixFlow.App.openReportModal({})"
                  class="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full tech-glass-control text-orange-300 text-xs font-bold transition"
                >
                  <i data-lucide="life-buoy" class="w-3.5 h-3.5"></i> Issue
                </button>
                ${Auth.renderRoleSwitcher('technician', true)}
                ${window.FixFlow.App.renderProfileSettingsButtons('technician', true)}
                <button
                  onclick="FixFlow.Auth.logout()"
                  class="p-2 rounded-full tech-glass-control hover:bg-rose-500/25 hover:border-rose-400/50 text-slate-200 transition"
                  title="Logout"
                >
                  <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          </header>

          <main class="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-5">
            <!-- Duty Toggle + Incentive Hero -->
            <section class="rounded-3xl p-5 sm:p-6 text-white shadow-xl space-y-4 transition ${
              isOnline
                ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 shadow-emerald-600/20'
                : 'bg-gradient-to-r from-slate-700 to-slate-800 shadow-slate-500/20'
            }">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="flex items-center gap-4">
                  <div class="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-lg font-extrabold shrink-0">
                    ${tech.avatarInitials}
                  </div>
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="w-2.5 h-2.5 rounded-full ${isOnline ? 'bg-lime-300 pulse-dot' : 'bg-slate-400'}"></span>
                      <span class="text-xs font-extrabold uppercase tracking-wider text-white/90">Duty Status: ${tech.status}</span>
                    </div>
                    <h2 class="text-lg sm:text-xl font-extrabold mt-0.5">
                      ${isOnline ? "On Duty • Self-claim nearby jobs instantly" : "You're currently offline"}
                    </h2>
                  </div>
                </div>

                <label class="flex items-center gap-3 bg-white/15 border border-white/25 rounded-2xl px-4 py-2.5 cursor-pointer self-start sm:self-center">
                  <span class="text-xs font-bold">${isOnline ? 'ONLINE' : 'OFFLINE'}</span>
                  <span class="ff-switch">
                    <input type="checkbox" ${isOnline ? 'checked' : ''} onchange="FixFlow.Technician.toggleDuty(this.checked)" />
                    <span class="ff-slider"></span>
                  </span>
                </label>
              </div>

              <!-- Daily Target / Incentive Progress Bar -->
              <div class="bg-white/15 border border-white/20 rounded-2xl p-3.5">
                <div class="flex items-center justify-between text-xs font-bold mb-2">
                  <span class="flex items-center gap-1.5">
                    <i data-lucide="trophy" class="w-3.5 h-3.5 text-amber-300"></i>
                    Daily Incentive Target: ${todayCompletedCount}/${targetGoal} jobs today
                  </span>
                  <span class="text-amber-200">${todayCompletedCount >= targetGoal ? '₹250 Bonus Unlocked!' : '₹250 bonus at 5 jobs'}</span>
                </div>
                <div class="w-full h-2.5 rounded-full bg-black/20 overflow-hidden">
                  <div class="h-full rounded-full bg-gradient-to-r from-amber-300 to-lime-300 transition-all duration-500" style="width:${targetPct}%"></div>
                </div>
              </div>
            </section>

            <!-- Compact KPI Row -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div class="tech-glass-card rounded-2xl p-4">
                <div class="text-[10px] font-bold uppercase text-[#94A3B8]">Open Near You</div>
                <div class="text-2xl font-extrabold text-emerald-400 mt-0.5">${openOrders.length}</div>
              </div>
              <div class="tech-glass-card rounded-2xl p-4">
                <div class="text-[10px] font-bold uppercase text-[#94A3B8]">Active Queue</div>
                <div class="text-2xl font-extrabold text-cyan-400 mt-0.5">${myActive.length}</div>
              </div>
              <div class="tech-glass-card rounded-2xl p-4">
                <div class="text-[10px] font-bold uppercase text-[#94A3B8]">Today's Payout</div>
                <div class="text-2xl font-extrabold text-emerald-300 mt-0.5">${Utils.formatINR(todayPayout)}</div>
              </div>
              <div class="tech-glass-card rounded-2xl p-4">
                <div class="text-[10px] font-bold uppercase text-[#94A3B8]">Pro Rating</div>
                <div class="text-2xl font-extrabold text-amber-400 mt-0.5">★ ${tech.rating}</div>
              </div>
            </div>

            <!-- Tabs -->
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
              <button
                onclick="FixFlow.Technician.setTab('open')"
                class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 border ${
                  activeTab === 'open'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/25'
                    : 'tech-glass-control'
                }"
              >
                <i data-lucide="radar" class="w-3.5 h-3.5"></i>
                Open Jobs Near You (${openOrders.length})
              </button>
              <button
                onclick="FixFlow.Technician.setTab('queue')"
                class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 border ${
                  activeTab === 'queue'
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-lg shadow-cyan-500/25'
                    : 'tech-glass-control'
                }"
              >
                <i data-lucide="clipboard-list" class="w-3.5 h-3.5"></i>
                My Active Queue (${myActive.length})
              </button>
              <button
                onclick="FixFlow.Technician.setTab('earnings')"
                class="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 border ${
                  activeTab === 'earnings'
                    ? 'bg-white/20 text-white border-white/35 shadow-md'
                    : 'tech-glass-control'
                }"
              >
                <i data-lucide="wallet" class="w-3.5 h-3.5"></i>
                Earnings &amp; History
              </button>
            </div>

            ${
              activeTab === 'open'
                ? openOrders.length
                  ? `<div class="space-y-4 animate-fade-up">${openOrders.map((b) => renderOpenJobCard(b, tech)).join('')}</div>`
                  : `
                  <div class="tech-glass-card rounded-3xl border-dashed border-white/20 p-12 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center mx-auto mb-3">
                      <i data-lucide="radar" class="w-6 h-6"></i>
                    </div>
                    <h3 class="text-base font-bold text-[#F8FAFC]">No open orders waiting right now</h3>
                    <p class="text-xs text-[#94A3B8] mt-1">New Pending bookings placed by Clients will appear here automatically for instant claim!</p>
                  </div>
                `
                : activeTab === 'queue'
                  ? myActive.length
                    ? `<div class="space-y-4 animate-fade-up">${myActive.map((b) => renderJobCard(b, tech)).join('')}</div>`
                    : `
                    <div class="tech-glass-card rounded-3xl border-dashed border-white/20 p-12 text-center">
                      <div class="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center mx-auto mb-3">
                        <i data-lucide="check-check" class="w-6 h-6"></i>
                      </div>
                      <h3 class="text-base font-bold text-[#F8FAFC]">Active queue is empty</h3>
                      <p class="text-xs text-[#94A3B8] mt-1">Claim an open order from "Open Jobs Near You" or wait for Admin dispatch.</p>
                      <button onclick="FixFlow.Technician.setTab('open')" class="mt-4 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold">
                        Browse Open Jobs
                      </button>
                    </div>
                  `
                  : renderEarnings(tech)
            }
          </main>
          </div>
        </div>
      `;
    },
  };

  window.FixFlow.Technician = Technician;
})();
