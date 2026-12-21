/**
 * FixFlow — Admin Operations Dashboard (KPIs, Chart.js Analytics, Dispatch Console, Catalog Manager, Tech Roster, CSV)
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  let activeView = 'overview'; // 'overview' | 'dispatch' | 'catalog' | 'roster'
  let statusFilter = 'All';
  let dispatchSearch = '';
  let mobileSidebarOpen = false;

  // Chart.js instances so we destroy cleanly before re-rendering
  let revChart = null;
  let statusChart = null;

  function destroyCharts() {
    if (revChart) {
      revChart.destroy();
      revChart = null;
    }
    if (statusChart) {
      statusChart.destroy();
      statusChart = null;
    }
  }

  function computeKPIs(st) {
    const nonCancelled = st.bookings.filter((b) => b.status !== 'Cancelled');
    const totalRevenue = nonCancelled.reduce((sum, b) => sum + Number(b.total), 0);
    const collectedRevenue = st.bookings
      .filter((b) => b.status === 'Completed')
      .reduce((sum, b) => sum + Number(b.total), 0);
    const activeJobs = st.bookings.filter((b) =>
      ['Pending', 'Assigned', 'On the Way', 'In Progress'].includes(b.status)
    ).length;
    const completedJobs = st.bookings.filter((b) => b.status === 'Completed').length;
    const pendingJobs = st.bookings.filter((b) => b.status === 'Pending').length;
    const onlinePros = st.technicians.filter((t) => t.status === 'Online').length;
    const avgRating = st.technicians.length
      ? (st.technicians.reduce((s, t) => s + Number(t.rating), 0) / st.technicians.length).toFixed(2)
      : '4.80';

    return { totalRevenue, collectedRevenue, activeJobs, completedJobs, pendingJobs, onlinePros, totalPros: st.technicians.length, avgRating };
  }

  function renderKPIRow(kpi) {
    const { Utils } = window.FixFlow;
    return `
      <div class="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div class="admin-glass-card rounded-2xl p-4 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Revenue</span>
            <span class="w-8 h-8 rounded-xl bg-violet-100/90 text-violet-700 flex items-center justify-center">
              <i data-lucide="indian-rupee" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-slate-900">${Utils.formatINR(kpi.totalRevenue)}</div>
          <div class="text-[11px] text-emerald-700 font-semibold mt-1">${Utils.formatINR(kpi.collectedRevenue)} completed</div>
        </div>

        <div class="admin-glass-card rounded-2xl p-4 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-600">Active Jobs</span>
            <span class="w-8 h-8 rounded-xl bg-amber-100/90 text-amber-700 flex items-center justify-center">
              <i data-lucide="activity" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-slate-900">${kpi.activeJobs}</div>
          <div class="text-[11px] text-amber-800 font-semibold mt-1">${kpi.pendingJobs} pending dispatch</div>
        </div>

        <div class="admin-glass-card rounded-2xl p-4 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-600">Completed</span>
            <span class="w-8 h-8 rounded-xl bg-emerald-100/90 text-emerald-700 flex items-center justify-center">
              <i data-lucide="check-circle-2" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-slate-900">${kpi.completedJobs}</div>
          <div class="text-[11px] text-slate-700 font-medium mt-1">OTP-verified finishes</div>
        </div>

        <div class="admin-glass-card rounded-2xl p-4 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-600">Registered Pros</span>
            <span class="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <i data-lucide="users" class="w-4 h-4"></i>
            </span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold text-slate-900">${kpi.totalPros}</div>
          <div class="text-[11px] text-emerald-700 font-semibold mt-1">${kpi.onlinePros} online right now</div>
        </div>

        <div class="col-span-2 lg:col-span-1 admin-glass-dark text-white rounded-2xl p-4">
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11px] font-bold uppercase tracking-wider text-violet-200">Avg Rating</span>
            <span class="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
              <i data-lucide="star" class="w-4 h-4 fill-amber-300"></i>
            </span>
          </div>
          <div class="text-xl sm:text-2xl font-extrabold">${kpi.avgRating} <span class="text-amber-300 text-base">★</span></div>
          <div class="text-[11px] text-violet-200/90 mt-1">Across fleet &amp; reviews</div>
        </div>
      </div>
    `;
  }

  function renderDispatchTable() {
    const { State, Utils } = window.FixFlow;
    const st = State.get();
    const statuses = ['All', ...State.BOOKING_STATUSES];

    const filtered = st.bookings.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (dispatchSearch.trim()) {
        const q = dispatchSearch.trim().toLowerCase();
        return (
          b.id.toLowerCase().includes(q) ||
          b.clientName.toLowerCase().includes(q) ||
          b.items.some((i) => i.name.toLowerCase().includes(q))
        );
      }
      return true;
    });

    return `
      <div class="admin-glass-card rounded-2xl overflow-hidden">
        <div class="p-4 sm:p-5 border-b border-white/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-extrabold text-slate-900">Hybrid Dispatch Console</h3>
            <p class="text-xs text-slate-700">Pros can self-claim Open orders (Shadowfax-style), or override/reassign any booking manually below.</p>
          </div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div class="relative">
              <i data-lucide="search" class="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2"></i>
              <input
                type="search"
                value="${Utils.escapeHtml(dispatchSearch)}"
                oninput="FixFlow.Admin.setDispatchSearch(this.value)"
                placeholder="Search ID, client, service..."
                class="ff-input pl-8 pr-3 py-1.5 rounded-xl bg-white/75 border border-white/60 text-xs w-full sm:w-52 focus:border-violet-500"
              />
            </div>
            <button
              onclick="FixFlow.Admin.exportCSV()"
              class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
            >
              <i data-lucide="download" class="w-3.5 h-3.5"></i>
              Export CSV
            </button>
          </div>
        </div>

        <div class="px-4 sm:px-5 py-2.5 bg-white/35 border-b border-white/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          ${statuses
            .map(
              (s) => `
            <button
              onclick="FixFlow.Admin.setStatusFilter('${s}')"
              class="px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border transition ${
                statusFilter === s
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
              }"
            >
              ${s}
              ${s === 'All' ? `(${st.bookings.length})` : `(${st.bookings.filter((b) => b.status === s).length})`}
            </button>
          `
            )
            .join('')}
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left min-w-[780px]">
            <thead class="bg-white/40 text-slate-700 uppercase text-[10px] tracking-wider border-b border-white/40">
              <tr>
                <th class="px-4 py-3 font-bold">Booking</th>
                <th class="px-4 py-3 font-bold">Client</th>
                <th class="px-4 py-3 font-bold">Service &amp; Slot</th>
                <th class="px-4 py-3 font-bold">Total</th>
                <th class="px-4 py-3 font-bold">Status</th>
                <th class="px-4 py-3 font-bold">Assigned Pro</th>
                <th class="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/40">
              ${
                !filtered.length
                  ? `<tr><td colspan="7" class="px-4 py-10 text-center text-slate-600">No bookings match this filter.</td></tr>`
                  : filtered
                      .map((b) => {
                        const locked = ['Completed', 'Cancelled'].includes(b.status);
                        return `
                          <tr class="hover:bg-white/45 transition">
                            <td class="px-4 py-3.5 align-top">
                              <div class="font-mono-code font-bold text-slate-900">${b.id}</div>
                              <div class="text-[10px] font-mono-code text-slate-400 mt-0.5">OTP: ${b.otp}</div>
                            </td>
                            <td class="px-4 py-3.5 align-top">
                              <div class="font-bold text-slate-900">${Utils.escapeHtml(b.clientName)}</div>
                              <div class="text-[11px] text-slate-500 max-w-[180px] truncate" title="${Utils.escapeHtml(b.address)}">${Utils.escapeHtml(b.address)}</div>
                            </td>
                            <td class="px-4 py-3.5 align-top">
                              <div class="font-semibold text-slate-800 max-w-[210px] truncate">${Utils.escapeHtml(b.items.map((i) => i.name).join(', '))}</div>
                              <div class="text-[11px] text-slate-500">${Utils.formatDate(b.scheduledDate)} • ${Utils.escapeHtml(b.timeSlot)}</div>
                            </td>
                            <td class="px-4 py-3.5 align-top">
                              <div class="font-extrabold text-slate-900">${Utils.formatINR(b.total)}</div>
                              ${b.promoCode ? `<div class="text-[10px] text-emerald-600 font-bold">${b.promoCode}</div>` : ''}
                            </td>
                            <td class="px-4 py-3.5 align-top">
                              <span class="px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap ${Utils.statusBadgeClasses(b.status)}">
                                ${b.status === 'Pending' ? 'Open for Pros' : b.status}
                              </span>
                              ${
                                b.status !== 'Pending' && b.status !== 'Cancelled' && b.claimedBy === 'pro'
                                  ? `<div class="mt-1 text-[9px] font-bold text-emerald-700">✓ Claimed by Pro</div>`
                                  : b.status !== 'Pending' && b.status !== 'Cancelled' && b.claimedBy === 'admin'
                                    ? `<div class="mt-1 text-[9px] font-bold text-violet-700">Admin Assigned</div>`
                                    : ''
                              }
                            </td>
                            <td class="px-4 py-3.5 align-top">
                              ${
                                locked
                                  ? `<span class="text-slate-600 font-semibold">${
                                      st.technicians.find((t) => t.id === b.techId)?.name || '—'
                                    }</span>`
                                  : `
                                <select
                                  onchange="FixFlow.Admin.handleAssignTech('${b.id}', this.value)"
                                  class="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                                    b.techId ? 'border-slate-200 bg-white text-slate-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  }"
                                >
                                  <option value="">-- Override / Assign --</option>
                                  ${st.technicians
                                    .map(
                                      (t) => `
                                    <option value="${t.id}" ${b.techId === t.id ? 'selected' : ''}>
                                      ${Utils.escapeHtml(t.name)} (${t.status})
                                    </option>
                                  `
                                    )
                                    .join('')}
                                </select>
                              `
                              }
                            </td>
                            <td class="px-4 py-3.5 align-top text-right whitespace-nowrap">
                              <button
                                onclick="FixFlow.Client.openInvoiceModal('${b.id}')"
                                class="p-1.5 rounded-lg border border-slate-200 hover:bg-violet-50 hover:text-violet-700 text-slate-500 transition"
                                title="View Invoice"
                              >
                                <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                              </button>
                              <button
                                onclick="FixFlow.App.openReportModal({ bookingId: '${b.id}' })"
                                class="p-1.5 rounded-lg border border-orange-200 hover:bg-orange-50 text-orange-600 ml-1 transition"
                                title="Escalate to Support"
                              >
                                <i data-lucide="life-buoy" class="w-3.5 h-3.5"></i>
                              </button>
                              ${
                                !locked
                                  ? `
                                <button
                                  onclick="FixFlow.Admin.handleCancelBooking('${b.id}')"
                                  class="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-500 ml-1 transition"
                                  title="Cancel Booking"
                                >
                                  <i data-lucide="x" class="w-3.5 h-3.5"></i>
                                </button>
                              `
                                  : ''
                              }
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderCatalogManager() {
    const { State, Utils } = window.FixFlow;
    const services = State.get().services;

    return `
      <div class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-extrabold text-slate-900">Service Catalog Manager</h3>
            <p class="text-xs text-slate-500">Add, edit prices, toggle visibility, or remove services — changes sync immediately to Client Portal.</p>
          </div>
          <button
            onclick="FixFlow.Admin.openServiceFormModal()"
            class="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5"
          >
            <i data-lucide="plus" class="w-4 h-4"></i>
            Add New Service
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          ${services
            .map(
              (s) => `
            <div class="bg-white rounded-2xl border ${s.active ? 'border-slate-200/90' : 'border-dashed border-slate-300 opacity-75'} overflow-hidden shadow-sm flex flex-col">
              <div class="relative h-32 bg-slate-100">
                <img src="${Utils.escapeHtml(s.image)}" alt="${Utils.escapeHtml(s.name)}" class="w-full h-full object-cover" />
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white">${Utils.escapeHtml(s.category)}</span>
                <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  s.active ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'
                }">${s.active ? 'Active' : 'Hidden'}</span>
              </div>
              <div class="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h4 class="text-sm font-extrabold text-slate-900 leading-snug">${Utils.escapeHtml(s.name)}</h4>
                  <div class="flex items-center gap-3 mt-1 text-xs text-slate-500">
                    <span class="font-extrabold text-violet-700 text-sm">${Utils.formatINR(s.price)}</span>
                    <span>• ${Utils.escapeHtml(s.duration)}</span>
                    <span class="text-amber-500 font-semibold">★ ${s.rating}</span>
                  </div>
                </div>
                <div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <label class="flex items-center gap-2 cursor-pointer text-[11px] font-bold text-slate-600">
                    <span class="ff-switch" style="width:40px;height:22px">
                      <input type="checkbox" ${s.active ? 'checked' : ''} onchange="FixFlow.Admin.toggleService('${s.id}')" />
                      <span class="ff-slider" style="border-radius:9999px"></span>
                    </span>
                    <span>${s.active ? 'Live' : 'Off'}</span>
                  </label>
                  <div class="flex items-center gap-1.5">
                    <button
                      onclick="FixFlow.Admin.openServiceFormModal('${s.id}')"
                      class="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-violet-50 hover:text-violet-700 text-[11px] font-bold flex items-center gap-1 transition"
                    >
                      <i data-lucide="pencil" class="w-3 h-3"></i> Edit
                    </button>
                    <button
                      onclick="FixFlow.Admin.deleteService('${s.id}')"
                      class="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 transition"
                      title="Delete service"
                    >
                      <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderTechRoster() {
    const { State, Utils } = window.FixFlow;
    const st = State.get();

    return `
      <div class="space-y-4">
        <div>
          <h3 class="text-base font-extrabold text-slate-900">Technician Roster</h3>
          <p class="text-xs text-slate-500">Monitor field professionals, ratings, active workload, and toggle duty availability live.</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${st.technicians
            .map((t) => {
              const activeCount = st.bookings.filter(
                (b) => b.techId === t.id && ['Assigned', 'On the Way', 'In Progress'].includes(b.status)
              ).length;
              const statusDot =
                t.status === 'Online' ? 'bg-emerald-500' : t.status === 'Busy' ? 'bg-amber-500' : 'bg-slate-400';

              return `
                <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm flex flex-col gap-4">
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3.5">
                      <div class="relative w-12 h-12 rounded-2xl bg-gradient-to-br ${t.avatarGradient} text-white font-extrabold flex items-center justify-center text-base shadow-md">
                        ${t.avatarInitials}
                        <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${statusDot}"></span>
                      </div>
                      <div>
                        <h4 class="text-sm font-extrabold text-slate-900">${Utils.escapeHtml(t.name)}</h4>
                        <div class="text-xs text-slate-500">${Utils.escapeHtml(t.city)} • ${Utils.escapeHtml(t.phone)}</div>
                        <div class="text-[11px] font-mono-code text-slate-400">${Utils.escapeHtml(t.email)}</div>
                      </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      t.status === 'Online'
                        ? 'bg-emerald-100 text-emerald-700'
                        : t.status === 'Busy'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                    }">${t.status}</span>
                  </div>

                  <div class="flex flex-wrap gap-1.5">
                    ${t.specialties
                      .map(
                        (sp) => `<span class="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">${Utils.escapeHtml(sp)}</span>`
                      )
                      .join('')}
                  </div>

                  <div class="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 text-center">
                    <div>
                      <div class="text-sm font-extrabold text-slate-900">★ ${t.rating}</div>
                      <div class="text-[10px] text-slate-500">Rating</div>
                    </div>
                    <div>
                      <div class="text-sm font-extrabold text-slate-900">${t.jobsCompleted}</div>
                      <div class="text-[10px] text-slate-500">Completed</div>
                    </div>
                    <div>
                      <div class="text-sm font-extrabold text-violet-700">${activeCount}</div>
                      <div class="text-[10px] text-slate-500">Active Queue</div>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <span class="text-[11px] font-bold text-slate-500">Set Availability:</span>
                    <div class="flex items-center gap-1.5">
                      ${['Online', 'Busy', 'Offline']
                        .map(
                          (status) => `
                        <button
                          onclick="FixFlow.Admin.setTechStatus('${t.id}', '${status}')"
                          class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            t.status === status
                              ? status === 'Online'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : status === 'Busy'
                                  ? 'bg-amber-500 text-white border-amber-500'
                                  : 'bg-slate-700 text-white border-slate-700'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }"
                        >${status}</button>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  const Admin = {
    setView(view) {
      activeView = view;
      mobileSidebarOpen = false;
      window.FixFlow.App.render();
    },

    toggleMobileSidebar() {
      mobileSidebarOpen = !mobileSidebarOpen;
      window.FixFlow.App.render();
    },

    setStatusFilter(status) {
      statusFilter = status;
      window.FixFlow.App.render();
    },

    setDispatchSearch(val) {
      dispatchSearch = val;
      const container = document.getElementById('admin-dispatch-wrap');
      if (container) {
        container.innerHTML = renderDispatchTable();
        window.lucide?.createIcons();
      }
    },

    handleAssignTech(bookingId, techId) {
      if (!techId) return;
      const { State, App } = window.FixFlow;
      const res = State.assignTechnician(bookingId, techId, State.getSession());
      if (res.ok) {
        App.showToast(`Assigned ${res.tech.name} to ${bookingId}`, 'success');
      } else {
        App.showToast(res.error, 'error');
      }
    },

    handleCancelBooking(bookingId) {
      const { State, App } = window.FixFlow;
      App.confirm({
        title: `Cancel ${bookingId}?`,
        message: 'Cancel this customer booking from Admin Operations?',
        confirmText: 'Cancel Booking',
        danger: true,
        onConfirm: () => {
          const res = State.cancelBooking(bookingId, State.getSession());
          if (res.ok) App.showToast(`${bookingId} cancelled by Admin.`, 'warning');
        },
      });
    },

    exportCSV() {
      const { State, Utils, App } = window.FixFlow;
      const csv = State.getBookingsCSV();
      Utils.downloadFile(`fixflow-bookings-${Utils.todayISO(0)}.csv`, csv, 'text/csv;charset=utf-8;');
      State.recordEvent({
        role: 'admin',
        actor: State.getSession()?.name || 'Admin',
        category: 'SYSTEM',
        action: 'EXPORT_CSV',
        details: `Exported ${State.get().bookings.length} bookings to CSV.`,
        level: 'info',
      });
      App.showToast('Bookings exported to CSV!', 'success');
    },

    toggleService(serviceId) {
      const { State, App } = window.FixFlow;
      State.toggleServiceActive(serviceId, State.getSession());
      App.showToast('Service visibility updated in Client Catalog.', 'info');
    },

    deleteService(serviceId) {
      const { State, App } = window.FixFlow;
      const srv = State.get().services.find((s) => s.id === serviceId);
      if (!srv) return;
      App.confirm({
        title: `Delete "${srv.name}"?`,
        message: 'This service will be removed from the Client Catalog immediately.',
        confirmText: 'Delete Service',
        danger: true,
        onConfirm: () => {
          State.deleteService(serviceId, State.getSession());
          App.showToast(`Deleted "${srv.name}".`, 'warning');
        },
      });
    },

    setTechStatus(techId, status) {
      const { State, App } = window.FixFlow;
      State.setTechStatus(techId, status, State.getSession());
      App.showToast(`Technician status set to ${status}.`, 'info');
    },

    openServiceFormModal(editServiceId = null) {
      const { State, Utils, App } = window.FixFlow;
      const srv = editServiceId ? State.get().services.find((s) => s.id === editServiceId) : null;
      const presetImages = [
        { label: 'AC Tech', url: State.VERIFIED_IMAGES.ac },
        { label: 'Cleaning', url: State.VERIFIED_IMAGES.homeClean },
        { label: 'Laptop', url: State.VERIFIED_IMAGES.laptop },
        { label: 'Plumbing', url: State.VERIFIED_IMAGES.plumbing },
        { label: 'Electrical', url: State.VERIFIED_IMAGES.electrical },
      ];

      App.openModal(`
        <form onsubmit="FixFlow.Admin.saveServiceForm(event, '${editServiceId || ''}')" class="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden animate-modal-pop">
          <div class="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
            <h3 class="text-base font-extrabold">${srv ? 'Edit Service' : 'Add New Service'}</h3>
            <button type="button" onclick="FixFlow.App.closeModal()" class="text-slate-300 hover:text-white">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <div class="p-6 space-y-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Service Title</label>
              <input id="srv-form-name" required value="${Utils.escapeHtml(srv?.name || '')}" placeholder="e.g. Geyser Repair & Descaling" class="ff-input w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-violet-500" />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select id="srv-form-cat" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                  ${State.CATEGORIES.map(
                    (c) => `<option value="${c}" ${srv?.category === c ? 'selected' : ''}>${c}</option>`
                  ).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Price (₹)</label>
                <input id="srv-form-price" type="number" min="49" required value="${srv?.price || 499}" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:border-violet-500" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Duration</label>
                <input id="srv-form-duration" required value="${Utils.escapeHtml(srv?.duration || '60 mins')}" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Description</label>
              <textarea id="srv-form-desc" rows="2" class="ff-input w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:border-violet-500" placeholder="Short value proposition shown on Client cards...">${Utils.escapeHtml(srv?.description || '')}</textarea>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Image URL (Unsplash verified presets or custom)</label>
              <input id="srv-form-image" value="${Utils.escapeHtml(srv?.image || State.VERIFIED_IMAGES.ac)}" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-[11px] font-mono-code focus:border-violet-500" />
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${presetImages
                  .map(
                    (p) => `
                  <button type="button" onclick="document.getElementById('srv-form-image').value='${p.url}'" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-violet-100 text-[10px] font-bold text-slate-700">
                    ${p.label}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onclick="FixFlow.App.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm">
              ${srv ? 'Save Changes' : 'Create Service'}
            </button>
          </div>
        </form>
      `);
    },

    saveServiceForm(ev, editId) {
      ev.preventDefault();
      const { State, App } = window.FixFlow;
      const payload = {
        name: document.getElementById('srv-form-name').value,
        category: document.getElementById('srv-form-cat').value,
        price: Number(document.getElementById('srv-form-price').value),
        duration: document.getElementById('srv-form-duration').value,
        description: document.getElementById('srv-form-desc').value,
        image: document.getElementById('srv-form-image').value,
      };
      if (editId) {
        State.updateService(editId, payload, State.getSession());
        App.showToast(`Updated "${payload.name}" successfully.`, 'success');
      } else {
        State.addService(payload, State.getSession());
        App.showToast(`Added "${payload.name}" to Client Catalog!`, 'success');
      }
      App.closeModal();
    },

    afterRender() {
      if (activeView !== 'overview' || typeof window.Chart === 'undefined') {
        destroyCharts();
        return;
      }
      destroyCharts();
      const { State } = window.FixFlow;
      const st = State.get();

      // 1. Revenue by Category (Bar Chart)
      const revCanvas = document.getElementById('admin-revenue-chart');
      if (revCanvas) {
        const catTotals = {};
        State.CATEGORIES.forEach((c) => { catTotals[c] = 0; });
        st.bookings
          .filter((b) => b.status !== 'Cancelled')
          .forEach((b) => {
            const itemsCount = b.items.length || 1;
            b.items.forEach((it) => {
              const cat = it.category || 'AC & Appliances';
              catTotals[cat] = (catTotals[cat] || 0) + Math.round(b.total / itemsCount);
            });
          });

        revChart = new window.Chart(revCanvas.getContext('2d'), {
          type: 'bar',
          data: {
            labels: Object.keys(catTotals),
            datasets: [
              {
                label: 'Revenue (₹)',
                data: Object.values(catTotals),
                backgroundColor: ['#7C3AED', '#0D9488', '#4F46E5', '#F59E0B', '#0891B2'],
                borderRadius: 10,
                borderSkipped: false,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => '₹' + Number(ctx.raw).toLocaleString('en-IN'),
                },
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                grid: { color: 'rgba(15, 23, 42, 0.10)' },
                ticks: {
                  color: '#1e293b',
                  callback: (val) => '₹' + val,
                  font: { size: 11, weight: '600' },
                },
              },
              x: {
                grid: { display: false },
                ticks: { color: '#1e293b', font: { size: 11, weight: '600' } },
              },
            },
          },
        });
      }

      // 2. Booking Status Distribution (Doughnut Chart)
      const statusCanvas = document.getElementById('admin-status-chart');
      if (statusCanvas) {
        const counts = State.BOOKING_STATUSES.map(
          (status) => st.bookings.filter((b) => b.status === status).length
        );
        statusChart = new window.Chart(statusCanvas.getContext('2d'), {
          type: 'doughnut',
          data: {
            labels: State.BOOKING_STATUSES,
            datasets: [
              {
                data: counts,
                backgroundColor: ['#F59E0B', '#4F46E5', '#0891B2', '#7C3AED', '#059669', '#F43F5E'],
                borderWidth: 2,
                borderColor: '#ffffff',
                hoverOffset: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '64%',
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  usePointStyle: true,
                  boxWidth: 8,
                  padding: 12,
                  font: { size: 11, weight: '600' },
                },
              },
            },
          },
        });
      }
    },

    destroyCharts,

    render() {
      const { State, Auth, Utils } = window.FixFlow;
      const st = State.get();
      const user = State.getSession();
      const kpi = computeKPIs(st);

      const navItems = [
        { id: 'overview', label: 'Overview & KPIs', icon: 'layout-dashboard' },
        { id: 'dispatch', label: 'Dispatch Console', icon: 'send', badge: kpi.pendingJobs || null },
        { id: 'catalog', label: 'Service Catalog', icon: 'layers', badge: st.services.length },
        { id: 'roster', label: 'Technician Roster', icon: 'users' },
      ];

      const viewTitles = {
        overview: 'Executive Operations Overview',
        dispatch: 'Live Dispatch Console',
        catalog: 'Service Catalog Manager',
        roster: 'Field Technician Roster',
      };

      const sidebarContent = `
        <div class="p-5 flex items-center justify-between border-b border-slate-800">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
              ${window.FixFlow.logoSVG('w-5 h-5')}
            </div>
            <div>
              <div class="text-base font-extrabold text-white tracking-tight">FixFlow <span class="text-violet-400">Ops</span></div>
              <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Admin Console</div>
            </div>
          </div>
          <button onclick="FixFlow.Admin.toggleMobileSidebar()" class="lg:hidden text-slate-400 hover:text-white">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <nav class="p-3 space-y-1 flex-1">
          ${navItems
            .map(
              (item) => `
            <button
              onclick="FixFlow.Admin.setView('${item.id}')"
              class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                activeView === item.id
                  ? 'bg-violet-600 text-white shadow-lg shadow-violet-600/25'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }"
            >
              <span class="flex items-center gap-2.5">
                <i data-lucide="${item.icon}" class="w-4 h-4"></i>
                ${item.label}
              </span>
              ${
                item.badge
                  ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      activeView === item.id
                        ? 'bg-white/20 text-white'
                        : item.id === 'dispatch'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                    }">${item.badge}</span>`
                  : ''
              }
            </button>
          `
            )
            .join('')}
        </nav>

        <div class="p-4 border-t border-slate-800">
          <div class="flex items-center gap-2.5 mb-3">
            <div class="w-8 h-8 rounded-full bg-violet-600 text-white font-bold text-xs flex items-center justify-center">${user.avatarInitials}</div>
            <div class="min-w-0">
              <div class="text-xs font-bold text-white truncate">${Utils.escapeHtml(user.name)}</div>
              <div class="text-[10px] text-slate-400 truncate">${Utils.escapeHtml(user.email)}</div>
            </div>
          </div>
          <button
            onclick="FixFlow.Auth.logout()"
            class="w-full py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
          >
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i> Sign Out
          </button>
        </div>
      `;

      return `
        <div class="min-h-screen bg-slate-100 flex">
          <!-- Desktop Sidebar -->
          <aside class="hidden lg:flex w-64 shrink-0 flex-col sticky top-0 h-screen z-20 admin-sidebar-layer">
            ${sidebarContent}
          </aside>

          <!-- Mobile Sidebar Drawer -->
          ${
            mobileSidebarOpen
              ? `
            <div class="fixed inset-0 z-50 lg:hidden flex">
              <div class="fixed inset-0 bg-slate-950/60" onclick="FixFlow.Admin.toggleMobileSidebar()"></div>
              <aside class="relative w-64 max-w-[85vw] flex flex-col z-20 h-full admin-sidebar-layer">
                ${sidebarContent}
              </aside>
            </div>
          `
              : ''
          }

          <!-- Main Area (full-color modern glass-office photo + subtle slate scrim) -->
          <div class="relative flex-1 min-w-0 flex flex-col">
            <img src="${State.VERIFIED_IMAGES.adminBg}" alt="" aria-hidden="true" class="portal-bg-photo" />
            <div class="portal-bg-overlay admin-bg-scrim"></div>
            <div class="portal-content-layer flex-1 min-w-0 flex flex-col">
            <header class="sticky top-0 z-30 admin-glass-header h-16 px-4 sm:px-6 flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <button onclick="FixFlow.Admin.toggleMobileSidebar()" class="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700">
                  <i data-lucide="menu" class="w-4 h-4"></i>
                </button>
                <div class="min-w-0">
                  <h1 class="text-base sm:text-lg font-extrabold text-slate-900 truncate">${viewTitles[activeView]}</h1>
                </div>
              </div>

              <div class="flex items-center gap-1.5 sm:gap-2">
                <button
                  onclick="FixFlow.App.openAdminTeamInboxModal()"
                  class="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border border-violet-200 bg-violet-50 hover:bg-violet-100 text-xs font-bold text-violet-700 transition"
                  title="Team Messages (Support, Developer, Technician)"
                >
                  <i data-lucide="messages-square" class="w-3.5 h-3.5"></i>
                  <span class="hidden sm:inline">Team Inbox</span>
                  ${
                    State.getTotalUnreadForRole('admin') > 0
                      ? `<span class="min-w-[17px] h-[17px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-extrabold flex items-center justify-center">${State.getTotalUnreadForRole('admin')}</span>`
                      : ''
                  }
                </button>
                <button
                  onclick="FixFlow.App.openReportModal({ defaultEscalateDev: true })"
                  class="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-purple-200 bg-purple-50 hover:bg-purple-100 text-xs font-bold text-purple-700 transition"
                  title="Send Bug / Ops Report to Developer"
                >
                  <i data-lucide="bug" class="w-3.5 h-3.5"></i>
                  Report to Dev
                </button>
                <button
                  onclick="FixFlow.Admin.exportCSV()"
                  class="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-white/90 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
                >
                  <i data-lucide="download" class="w-3.5 h-3.5 text-violet-600"></i>
                  CSV
                </button>
                ${Auth.renderRoleSwitcher('admin')}
                ${window.FixFlow.App.renderProfileSettingsButtons('admin')}
              </div>
            </header>

            <!-- Compact Mobile Tab Strip (<= 1023px) so Dispatch & Charts get full width -->
            <div class="lg:hidden sticky top-16 z-20 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar admin-glass-header">
              ${navItems
                .map(
                  (item) => `
                <button
                  type="button"
                  onclick="FixFlow.Admin.setView('${item.id}')"
                  class="px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 transition shrink-0 ${
                    activeView === item.id
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'bg-white/70 text-slate-700 border border-white/60'
                  }"
                >
                  <i data-lucide="${item.icon}" class="w-3.5 h-3.5"></i>
                  <span>${item.label.split(' ')[0]}</span>
                  ${item.badge ? `<span class="px-1.5 rounded-full text-[10px] ${activeView === item.id ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'}">${item.badge}</span>` : ''}
                </button>
              `
                )
                .join('')}
            </div>

            <main class="p-4 sm:p-6 space-y-6 flex-1 max-w-[1400px] w-full mx-auto">
              ${renderKPIRow(kpi)}

              ${
                activeView === 'overview'
                  ? `
                <!-- Charts Row -->
                <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">
                  <div class="lg:col-span-3 admin-glass-card rounded-2xl p-5">
                    <div class="flex items-center justify-between mb-4">
                      <div>
                        <h3 class="text-sm font-extrabold text-slate-900">Revenue by Category</h3>
                        <p class="text-[11px] text-slate-700">Live non-cancelled booking value in ₹</p>
                      </div>
                      <span class="px-2.5 py-0.5 rounded-full bg-violet-100/90 text-violet-700 text-[10px] font-bold">Live</span>
                    </div>
                    <div class="h-64 relative">
                      <canvas id="admin-revenue-chart"></canvas>
                    </div>
                  </div>

                  <div class="lg:col-span-2 admin-glass-card rounded-2xl p-5">
                    <div class="flex items-center justify-between mb-4">
                      <div>
                        <h3 class="text-sm font-extrabold text-slate-900">Booking Status Distribution</h3>
                        <p class="text-[11px] text-slate-700">${st.bookings.length} total tracked bookings</p>
                      </div>
                      <span class="px-2.5 py-0.5 rounded-full bg-amber-100/90 text-amber-800 text-[10px] font-bold">Synced</span>
                    </div>
                    <div class="h-64 relative">
                      <canvas id="admin-status-chart"></canvas>
                    </div>
                  </div>
                </div>

                <!-- Inline Dispatch Preview -->
                <div id="admin-dispatch-wrap">${renderDispatchTable()}</div>
              `
                  : ''
              }

              ${activeView === 'dispatch' ? `<div id="admin-dispatch-wrap">${renderDispatchTable()}</div>` : ''}
              ${activeView === 'catalog' ? renderCatalogManager() : ''}
              ${activeView === 'roster' ? renderTechRoster() : ''}
            </main>
            </div>
          </div>
        </div>
      `;
    },
  };

  window.FixFlow.Admin = Admin;
})();
