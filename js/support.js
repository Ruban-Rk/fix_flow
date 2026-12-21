/**
 * FixFlow — Support Team Portal (Warm Coral / Amber & Slate Desk Aesthetic)
 * Unified Ticket Inbox, Reply Thread, Developer Escalation & All Reviews Hub
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  let activeTab = 'tickets'; // 'tickets' | 'reviews'
  let roleFilter = 'ALL';
  let statusFilter = 'ALL';
  let priorityFilter = 'ALL';
  let selectedTicketId = null;

  let reviewStarFilter = 'ALL';
  let reviewSearch = '';

  function priorityBadge(p) {
    if (p === 'High') return 'bg-rose-500/20 text-rose-300 border-rose-400/35';
    if (p === 'Medium') return 'bg-amber-500/20 text-amber-300 border-amber-400/35';
    return 'bg-white/10 text-slate-300 border-white/15';
  }

  function statusBadge(s) {
    if (s === 'Open') return 'bg-[#FF6B4A]/20 text-[#FF9B85] border-[#FF6B4A]/40';
    if (s === 'In Progress') return 'bg-amber-500/20 text-amber-300 border-amber-400/35';
    return 'bg-teal-500/20 text-teal-300 border-teal-400/35';
  }

  function roleBadge(r) {
    const map = {
      client: 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/25',
      technician: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25',
      admin: 'bg-violet-500/20 text-violet-300 border border-violet-400/25',
      developer: 'bg-purple-500/20 text-purple-300 border border-purple-400/25',
      support: 'bg-orange-500/20 text-orange-300 border border-orange-400/25',
    };
    return map[r] || 'bg-white/10 text-slate-300';
  }

  function renderKPIs(st) {
    const tickets = st.tickets || [];
    const openCount = tickets.filter((t) => t.status === 'Open').length;
    const inProgCount = tickets.filter((t) => t.status === 'In Progress').length;
    const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;
    const reviewed = st.bookings.filter((b) => b.review);
    const avgRating = reviewed.length
      ? (reviewed.reduce((sum, b) => sum + Number(b.review.rating), 0) / reviewed.length).toFixed(1)
      : '4.9';

    return `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div class="support-kpi-glass p-4">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Open Tickets</span>
            <span class="w-8 h-8 rounded-xl bg-[#FF6B4A]/20 text-[#FF6B4A] flex items-center justify-center">
              <i data-lucide="inbox" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-2xl font-extrabold text-[#FF6B4A]">${openCount}</div>
          <div class="text-[11px] text-slate-400 font-semibold mt-0.5">${inProgCount} in progress</div>
        </div>

        <div class="support-kpi-glass p-4">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg Response Time</span>
            <span class="w-8 h-8 rounded-xl bg-amber-400/20 text-[#FBBF24] flex items-center justify-center">
              <i data-lucide="timer" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-2xl font-extrabold text-[#FBBF24]">11 <span class="text-sm font-bold text-amber-200/80">min</span></div>
          <div class="text-[11px] text-slate-400 font-semibold mt-0.5">SLA target: &lt; 20 mins</div>
        </div>

        <div class="support-kpi-glass p-4">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Resolved Tickets</span>
            <span class="w-8 h-8 rounded-xl bg-teal-400/20 text-[#2DD4BF] flex items-center justify-center">
              <i data-lucide="check-circle-2" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-2xl font-extrabold text-[#2DD4BF]">${resolvedCount}</div>
          <div class="text-[11px] text-slate-400 font-medium mt-0.5">Of ${tickets.length} total tickets</div>
        </div>

        <div class="support-kpi-glass p-4 flex flex-col justify-between">
          <div class="flex items-center justify-between mb-1.5">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg Rating</span>
            <span class="w-8 h-8 rounded-xl bg-[#FF6B4A]/20 text-[#FF6B4A] flex items-center justify-center">
              <i data-lucide="star" class="w-4 h-4 fill-[#FF6B4A]"></i>
            </span>
          </div>
          <div class="flex items-center gap-2.5">
            <span class="support-coral-pill px-3 py-1 rounded-full text-lg font-extrabold leading-none">${avgRating} ★</span>
          </div>
          <div class="text-[11px] text-slate-400 mt-1.5">From ${reviewed.length} client review(s)</div>
        </div>
      </div>
    `;
  }

  function renderTicketsView(st) {
    const { Utils } = window.FixFlow;
    const allTickets = st.tickets || [];

    const filtered = allTickets.filter((t) => {
      if (roleFilter !== 'ALL' && t.sourceRole !== roleFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      return true;
    });

    if (!filtered.some((t) => t.id === selectedTicketId)) {
      selectedTicketId = filtered[0]?.id || null;
    }
    const activeTicket = filtered.find((t) => t.id === selectedTicketId) || null;

    return `
      <div class="space-y-4 animate-fade-up">
        <!-- Filter Bar -->
        <div class="support-glass rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span class="text-[10px] font-bold uppercase text-slate-400 mr-1">Source:</span>
            ${['ALL', 'client', 'technician', 'admin']
              .map(
                (r) => `
              <button
                onclick="FixFlow.Support.setRoleFilter('${r}')"
                class="px-3 py-1 rounded-full text-xs font-bold capitalize whitespace-nowrap transition ${
                  roleFilter === r
                    ? 'support-coral-btn border border-transparent'
                    : 'support-glass-control'
                }"
              >${r}</button>
            `
              )
              .join('')}
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <select
              onchange="FixFlow.Support.setStatusFilter(this.value)"
              class="px-3 py-1.5 rounded-xl text-xs font-semibold support-glass-control focus:outline-none"
            >
              <option value="ALL" class="bg-slate-900 text-slate-100" ${statusFilter === 'ALL' ? 'selected' : ''}>Status: All</option>
              <option value="Open" class="bg-slate-900 text-slate-100" ${statusFilter === 'Open' ? 'selected' : ''}>Open</option>
              <option value="In Progress" class="bg-slate-900 text-slate-100" ${statusFilter === 'In Progress' ? 'selected' : ''}>In Progress</option>
              <option value="Resolved" class="bg-slate-900 text-slate-100" ${statusFilter === 'Resolved' ? 'selected' : ''}>Resolved</option>
            </select>

            <select
              onchange="FixFlow.Support.setPriorityFilter(this.value)"
              class="px-3 py-1.5 rounded-xl text-xs font-semibold support-glass-control focus:outline-none"
            >
              <option value="ALL" class="bg-slate-900 text-slate-100" ${priorityFilter === 'ALL' ? 'selected' : ''}>Priority: All</option>
              <option value="High" class="bg-slate-900 text-slate-100" ${priorityFilter === 'High' ? 'selected' : ''}>High</option>
              <option value="Medium" class="bg-slate-900 text-slate-100" ${priorityFilter === 'Medium' ? 'selected' : ''}>Medium</option>
              <option value="Low" class="bg-slate-900 text-slate-100" ${priorityFilter === 'Low' ? 'selected' : ''}>Low</option>
            </select>
          </div>
        </div>

        <!-- Split Inbox + Detail Panel -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <!-- Ticket List -->
          <div class="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto dev-scroll pr-0.5">
            ${
              !filtered.length
                ? `
              <div class="support-glass rounded-2xl border-dashed border-white/20 p-10 text-center text-sm text-slate-400">
                No tickets match the selected filters.
              </div>
            `
                : filtered
                    .map((t) => {
                      const isSelected = t.id === activeTicket?.id;
                      return `
                        <button
                          type="button"
                          onclick="FixFlow.Support.selectTicket('${t.id}')"
                          class="w-full text-left p-4 rounded-2xl transition support-glass ${
                            isSelected
                              ? 'border-[#FF6B4A]/75 ring-1 ring-[#FF6B4A]/45'
                              : 'hover:border-white/25'
                          }"
                        >
                          <div class="flex items-center justify-between gap-2 mb-1.5">
                            <div class="flex items-center gap-1.5 flex-wrap">
                              <span class="font-mono-code text-[10px] font-bold text-slate-400">${t.id}</span>
                              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${roleBadge(t.sourceRole)}">${t.sourceRole}</span>
                              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityBadge(t.priority)}">${t.priority}</span>
                            </div>
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(t.status)}">${t.status}</span>
                          </div>
                          <h4 class="text-sm font-extrabold text-[#F8FAFC] leading-snug">${Utils.escapeHtml(t.subject)}</h4>
                          <p class="text-xs text-slate-300/85 mt-1 line-clamp-2">${Utils.escapeHtml(t.message)}</p>
                          <div class="mt-2.5 flex items-center justify-between text-[10px] text-[#94A3B8] font-semibold">
                            <span>${Utils.escapeHtml(t.reporterName)} • ${Utils.escapeHtml(t.category)}</span>
                            <div class="flex items-center gap-1.5">
                              ${t.escalatedToDev ? `<span class="text-[#A78BFA] font-bold">⚡ Dev</span>` : ''}
                              <span>${Utils.formatDate(t.createdAt)}</span>
                            </div>
                          </div>
                        </button>
                      `;
                    })
                    .join('')
            }
          </div>

          <!-- Ticket Detail & Reply Thread -->
          <div class="lg:col-span-7">
            ${
              !activeTicket
                ? `
              <div class="support-glass rounded-2xl p-12 text-center text-sm text-slate-400">
                Select a ticket from the inbox to inspect details and reply.
              </div>
            `
                : `
              <div class="support-glass rounded-2xl overflow-hidden">
                <div class="p-5 border-b border-white/10 bg-white/[0.03] space-y-3">
                  <div class="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap mb-1.5">
                        <span class="font-mono-code text-xs font-bold text-slate-300">${activeTicket.id}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${roleBadge(activeTicket.sourceRole)}">From ${activeTicket.sourceRole}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityBadge(activeTicket.priority)}">${activeTicket.priority} Priority</span>
                        ${
                          activeTicket.bookingId
                            ? `<span class="font-mono-code text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-200 font-bold border border-white/15">${Utils.escapeHtml(activeTicket.bookingId)}</span>`
                            : ''
                        }
                        ${
                          activeTicket.escalatedToDev
                            ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#8B5CF6]/25 text-violet-200 border border-[#8B5CF6]/45">${activeTicket.devFixed ? '✓ Dev Fixed' : '⚡ Escalated to Dev'}</span>`
                            : ''
                        }
                      </div>
                      <h3 class="text-base sm:text-lg font-extrabold text-[#F8FAFC]">${Utils.escapeHtml(activeTicket.subject)}</h3>
                      <div class="text-xs text-[#94A3B8] mt-0.5">
                        Reported by <strong class="text-slate-200">${Utils.escapeHtml(activeTicket.reporterName)}</strong> (${Utils.escapeHtml(activeTicket.reporterEmail || 'N/A')}) • ${Utils.formatDateTime(activeTicket.createdAt)}
                      </div>
                    </div>
                  </div>

                  <!-- Status Switcher + Action Buttons -->
                  <div class="flex items-center justify-between gap-2 flex-wrap pt-2.5 border-t border-white/10">
                    <div class="flex items-center gap-1.5">
                      <span class="text-[11px] font-bold text-[#94A3B8] mr-1">Status:</span>
                      ${['Open', 'In Progress', 'Resolved']
                        .map(
                          (s) => `
                        <button
                          onclick="FixFlow.Support.setTicketStatus('${activeTicket.id}', '${s}')"
                          class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            activeTicket.status === s
                              ? s === 'Resolved'
                                ? 'bg-teal-500 text-slate-950 border-teal-400'
                                : s === 'In Progress'
                                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                                  : 'bg-[#FF6B4A] text-white border-[#FF6B4A]'
                              : 'support-glass-control'
                          }"
                        >${s}</button>
                      `
                        )
                        .join('')}
                    </div>

                    <div class="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onclick="FixFlow.App.openDirectChatModal('support-client:${Utils.escapeHtml(activeTicket.reporterEmail || 'client@fixflow.in')}', 'Private Message • ${Utils.escapeHtml(activeTicket.reporterName).replace(/'/g, "\\'")}', 'Direct private thread synced with Client Portal')"
                        class="px-3 py-1.5 rounded-xl bg-[#14B8A6] hover:bg-[#2DD4BF] text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition"
                      >
                        <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                        Private Message Client
                      </button>
                      ${
                        !activeTicket.escalatedToDev
                          ? `
                        <button
                          onclick="FixFlow.Support.escalateToDev('${activeTicket.id}')"
                          class="px-3.5 py-1.5 rounded-xl bg-[#8B5CF6] hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                        >
                          <i data-lucide="zap" class="w-3.5 h-3.5"></i>
                          Escalate to Dev
                        </button>
                      `
                          : `<span class="text-xs font-bold text-white bg-[#8B5CF6]/30 border border-[#8B5CF6]/60 px-2.5 py-1.5 rounded-xl flex items-center gap-1"><i data-lucide="check-circle" class="w-3.5 h-3.5 text-violet-300"></i>${activeTicket.devFixed ? 'Fixed by Dev' : 'In Dev Queue'}</span>`
                      }
                    </div>
                  </div>
                </div>

                <!-- Thread -->
                <div class="p-5 space-y-3.5 max-h-[340px] overflow-y-auto dev-scroll bg-black/20">
                  <div class="p-3.5 rounded-2xl bg-white/[0.06] border border-white/10">
                    <div class="flex items-center justify-between text-[10px] mb-1">
                      <span class="font-bold text-[#F8FAFC]">${Utils.escapeHtml(activeTicket.reporterName)} <span class="capitalize text-[#94A3B8]">(${activeTicket.sourceRole})</span></span>
                      <span class="text-[#94A3B8]">${Utils.formatTime(activeTicket.createdAt)}</span>
                    </div>
                    <p class="text-xs sm:text-sm text-slate-200 leading-relaxed">${Utils.escapeHtml(activeTicket.message)}</p>
                  </div>

                  ${(activeTicket.replies || [])
                    .map(
                      (r) => `
                    <div class="p-3.5 rounded-2xl border ml-4 sm:ml-8 ${
                      r.senderRole === 'developer'
                        ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/35'
                        : 'bg-[#FF6B4A]/15 border-[#FF6B4A]/35'
                    }">
                      <div class="flex items-center justify-between text-[10px] mb-1">
                        <span class="font-bold ${r.senderRole === 'developer' ? 'text-violet-300' : 'text-[#FF9B85]'}">
                          ${Utils.escapeHtml(r.senderName)} • <span class="uppercase">${r.senderRole}</span>
                        </span>
                        <span class="text-[#94A3B8]">${Utils.formatTime(r.timestamp)}</span>
                      </div>
                      <p class="text-xs sm:text-sm text-slate-100 leading-relaxed">${Utils.escapeHtml(r.text)}</p>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <!-- Reply Form -->
                <form onsubmit="FixFlow.Support.sendReply(event, '${activeTicket.id}')" class="p-4 border-t border-white/10 bg-black/25 flex gap-2">
                  <input
                    id="support-reply-input"
                    type="text"
                    required
                    placeholder="Write a helpful reply to update this thread..."
                    class="support-glass-input flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm"
                  />
                  <button
                    type="submit"
                    class="support-coral-btn px-5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                  >
                    <i data-lucide="send" class="w-3.5 h-3.5"></i>
                    Reply
                  </button>
                </form>
              </div>
            `
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderReviewsHub(st) {
    const { Utils } = window.FixFlow;
    const reviewed = st.bookings
      .filter((b) => b.review)
      .filter((b) => {
        if (reviewStarFilter !== 'ALL' && Number(b.review.rating) !== Number(reviewStarFilter)) return false;
        if (reviewSearch.trim()) {
          const q = reviewSearch.trim().toLowerCase();
          return (
            b.review.comment.toLowerCase().includes(q) ||
            b.clientName.toLowerCase().includes(q) ||
            b.items.some((i) => i.name.toLowerCase().includes(q))
          );
        }
        return true;
      });

    return `
      <div class="space-y-4 animate-fade-up">
        <div class="support-glass rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${['ALL', '5', '4', '3', '2', '1']
              .map(
                (star) => `
              <button
                onclick="FixFlow.Support.setReviewStar('${star}')"
                class="px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  reviewStarFilter === star
                    ? 'support-coral-btn border border-transparent'
                    : 'support-glass-control'
                }"
              >${star === 'ALL' ? 'All Stars' : `${star} ★`}</button>
            `
              )
              .join('')}
          </div>
          <input
            type="search"
            value="${Utils.escapeHtml(reviewSearch)}"
            oninput="FixFlow.Support.setReviewSearch(this.value)"
            placeholder="Search reviews, client, service..."
            class="support-glass-input px-3 py-1.5 rounded-xl text-xs w-full sm:w-64"
          />
        </div>

        ${
          !reviewed.length
            ? `
          <div class="support-glass rounded-2xl border-dashed border-white/20 p-12 text-center text-sm text-slate-400">
            No customer reviews match your filter. Complete a booking and submit a review in Client Portal to see it live here!
          </div>
        `
            : `
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${reviewed
              .map((b) => {
                const tech = st.technicians.find((t) => t.id === b.techId);
                return `
                  <article class="support-glass rounded-2xl p-5 flex flex-col gap-3">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <div class="text-[#FBBF24] text-lg leading-none">
                          ${'★'.repeat(b.review.rating)}<span class="text-white/15">${'★'.repeat(5 - b.review.rating)}</span>
                        </div>
                        <h4 class="text-sm font-extrabold text-[#F8FAFC] mt-1.5">${Utils.escapeHtml(b.items.map((i) => i.name).join(', '))}</h4>
                      </div>
                      <span class="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded bg-white/10 text-slate-300 border border-white/15">${b.id}</span>
                    </div>
                    <p class="text-xs sm:text-sm text-slate-200 leading-relaxed italic bg-black/25 border border-white/10 p-3 rounded-xl">
                      "${Utils.escapeHtml(b.review.comment)}"
                    </p>
                    <div class="flex items-center justify-between text-[11px] text-[#94A3B8] pt-1">
                      <span>Client: <strong class="text-[#F8FAFC]">${Utils.escapeHtml(b.clientName)}</strong></span>
                      <span>Pro: <strong class="text-[#2DD4BF]">${tech ? Utils.escapeHtml(tech.name) : '—'}</strong></span>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>
    `;
  }

  const Support = {
    setTab(tab) {
      activeTab = tab;
      window.FixFlow.App.render();
    },
    setRoleFilter(r) {
      roleFilter = r;
      window.FixFlow.App.render();
    },
    setStatusFilter(s) {
      statusFilter = s;
      window.FixFlow.App.render();
    },
    setPriorityFilter(p) {
      priorityFilter = p;
      window.FixFlow.App.render();
    },
    selectTicket(id) {
      selectedTicketId = id;
      window.FixFlow.App.render();
    },
    setTicketStatus(ticketId, status) {
      const { State, App } = window.FixFlow;
      State.updateTicketStatus(ticketId, status, State.getSession());
      App.showToast(`Ticket ${ticketId} marked ${status}`, 'success');
    },
    escalateToDev(ticketId) {
      const { State, App } = window.FixFlow;
      State.escalateTicketToDev(ticketId, State.getSession());
      App.showToast(`Ticket ${ticketId} escalated to Developer Ops queue!`, 'warning');
    },
    sendReply(ev, ticketId) {
      ev.preventDefault();
      const { State, App } = window.FixFlow;
      const inp = document.getElementById('support-reply-input');
      if (!inp?.value.trim()) return;
      State.replyToTicket(ticketId, State.getSession(), inp.value);
      App.showToast('Reply sent and logged live!', 'success');
    },
    setReviewStar(star) {
      reviewStarFilter = star;
      window.FixFlow.App.render();
    },
    setReviewSearch(val) {
      reviewSearch = val;
      const wrap = document.getElementById('support-reviews-wrap');
      if (wrap) {
        wrap.innerHTML = renderReviewsHub(window.FixFlow.State.get());
        window.lucide?.createIcons();
      }
    },

    render() {
      const { State, Auth, Utils } = window.FixFlow;
      const st = State.get();
      const user = State.getSession();
      const openTickets = (st.tickets || []).filter((t) => t.status !== 'Resolved').length;
      const reviewCount = st.bookings.filter((b) => b.review).length;

      return `
        <div class="relative min-h-screen flex flex-col">
          <!-- Full-color modern workspace photo + subtle warm scrim (matching Admin) -->
          <img src="${State.VERIFIED_IMAGES.supportBg}" alt="" aria-hidden="true" class="portal-bg-photo" />
          <div class="portal-bg-overlay support-bg-scrim"></div>
          <div class="portal-content-layer min-h-screen flex flex-col relative z-10">
          <!-- Dark Frosted-Glass Support Top Bar -->
          <header class="sticky top-0 z-30 support-glass-header text-white">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-rose-500 text-white flex items-center justify-center shadow-lg shrink-0">
                  ${window.FixFlow.logoSVG('w-5 h-5')}
                </div>
                <div class="min-w-0">
                  <div class="text-base font-extrabold tracking-tight truncate">FixFlow <span class="text-amber-400">Support Desk</span></div>
                  <div class="text-[10px] text-slate-400 truncate">${Utils.escapeHtml(user.name)} • Unified Helpdesk</div>
                </div>
              </div>

              <div class="flex items-center gap-1.5 sm:gap-2">
                <button
                  onclick="FixFlow.App.openDirectChatModal('support-admin', 'Message Admin Ops', 'Direct line to Siddharth Rao • Dispatch & Ops')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full support-glass-control text-xs font-bold transition"
                  title="Message Admin"
                >
                  <i data-lucide="shield" class="w-3.5 h-3.5 text-violet-300"></i>
                  <span class="hidden md:inline">Msg Admin</span>
                  ${State.getUnreadCount('support', 'support-admin') ? `<span class="w-2 h-2 rounded-full bg-violet-400"></span>` : ''}
                </button>
                <button
                  onclick="FixFlow.App.openDirectChatModal('support-dev', 'Message Developer Ops', 'Direct line to Meera Krishnan • Bugs & Telemetry')"
                  class="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full support-glass-control text-xs font-bold transition"
                  title="Message Developer"
                >
                  <i data-lucide="terminal" class="w-3.5 h-3.5 text-teal-300"></i>
                  <span class="hidden md:inline">Msg Dev</span>
                  ${State.getUnreadCount('support', 'support-dev') ? `<span class="w-2 h-2 rounded-full bg-teal-400"></span>` : ''}
                </button>
                <button
                  onclick="FixFlow.App.openReportModal({ defaultEscalateDev: false })"
                  class="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full support-coral-btn text-xs font-bold"
                >
                  <i data-lucide="plus" class="w-3.5 h-3.5"></i> Ticket
                </button>
                ${Auth.renderRoleSwitcher('support', true)}
                ${window.FixFlow.App.renderProfileSettingsButtons('support', true)}
                <button
                  onclick="FixFlow.Auth.logout()"
                  class="p-2 rounded-full support-glass-control hover:bg-rose-500/25 hover:border-rose-400/50 text-slate-200 transition"
                  title="Logout"
                >
                  <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
              </div>
            </div>
          </header>

          <main class="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5 flex-1">
            ${renderKPIs(st)}

            <!-- Tabs -->
            <div class="flex items-center gap-2 flex-wrap">
              <button
                onclick="FixFlow.Support.setTab('tickets')"
                class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'tickets'
                    ? 'support-coral-btn border border-transparent'
                    : 'support-glass-control'
                }"
              >
                <i data-lucide="inbox" class="w-3.5 h-3.5"></i>
                Unified Ticket Inbox (${openTickets} open)
              </button>
              <button
                onclick="FixFlow.Support.setTab('reviews')"
                class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'reviews'
                    ? 'support-coral-btn border border-transparent'
                    : 'support-glass-control'
                }"
              >
                <i data-lucide="message-square-heart" class="w-3.5 h-3.5"></i>
                All Reviews &amp; Feedback (${reviewCount})
              </button>
            </div>

            ${
              activeTab === 'tickets'
                ? renderTicketsView(st)
                : `<div id="support-reviews-wrap">${renderReviewsHub(st)}</div>`
            }
          </main>
          </div>
        </div>
      `;
    },
  };

  window.FixFlow.Support = Support;
})();
