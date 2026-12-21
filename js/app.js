/**
 * FixFlow — App Router, Bootstrapping, Modal/Drawer Manager & Toast Notifications
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  let pendingConfirmAction = null;
  let callTimerInterval = null;
  let activeChatBookingId = null;
  let activeDirectThreadId = null;
  let activePSTab = 'profile';
  let activePSRole = null;
  let callMuted = false;
  let callSpeaker = false;
  let mobilePreviewOpen = false;
  let mobilePreviewWidth = 390; // 390 | 430

  function isInsideMobilePreview() {
    try {
      return new URLSearchParams(window.location.search).get('preview') === 'mobile';
    } catch {
      return window.location.search.includes('preview=mobile');
    }
  }

  function buildPreviewUrl() {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('preview', 'mobile');
      return u.toString();
    } catch {
      const sep = window.location.href.includes('?') ? '&' : '?';
      return `${window.location.href}${sep}preview=mobile`;
    }
  }

  function clearCallTimer() {
    if (callTimerInterval) {
      clearInterval(callTimerInterval);
      callTimerInterval = null;
    }
  }

  function maskPhone(phone) {
    const p = String(phone || '+91 98XXX XXXXX');
    if (p.length < 8) return p;
    return p.slice(0, 7) + '••••' + p.slice(-2);
  }

  const App = {
    render() {
      const { State, Auth, Client, Admin, Technician, Support, Developer } = window.FixFlow;
      const root = document.getElementById('app');
      if (!root) return;

      // Destroy any Chart.js instances from inactive views cleanly
      const session = State.getSession();
      if (!session || session.role !== 'admin') Admin.destroyCharts();
      if (!session || session.role !== 'developer') Developer.destroyChart();
      if (!session || session.role !== 'technician') Technician.destroyChart?.();

      let html = '';
      if (!session) {
        html = Auth.render();
      } else {
        switch (session.role) {
          case 'client':
            html = Client.render();
            break;
          case 'admin':
            html = Admin.render();
            break;
          case 'technician':
            html = Technician.render();
            break;
          case 'support':
            html = Support ? Support.render() : Auth.render();
            break;
          case 'developer':
            html = Developer.render();
            break;
          default:
            State.setSession(null);
            html = Auth.render();
        }
      }

      root.innerHTML = html;

      // Hydrate Lucide icons
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }

      // Initialize Chart.js charts for Admin / Technician / Developer
      if (session?.role === 'admin') {
        Admin.afterRender();
      } else if (session?.role === 'technician') {
        Technician.afterRender?.();
      } else if (session?.role === 'developer') {
        Developer.afterRender();
      }

      // Keep live chat drawer / direct chat modal refreshed on any state update
      if (activeChatBookingId && document.getElementById('chat-messages-scroll')) {
        App.refreshChatMessages();
      }
      if (activeDirectThreadId && document.getElementById('direct-chat-scroll')) {
        App.refreshDirectChatMessages();
      }
    },

    openModal(innerHtml) {
      const root = document.getElementById('modal-root');
      if (!root) return;
      root.innerHTML = `
        <div class="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" onclick="if(event.target===this) FixFlow.App.closeModal()">
          ${innerHtml}
        </div>
      `;
      document.body.style.overflow = 'hidden';
      window.lucide?.createIcons();
    },

    closeModal() {
      clearCallTimer();
      activeDirectThreadId = null;
      const root = document.getElementById('modal-root');
      if (root) root.innerHTML = '';
      pendingConfirmAction = null;
      if (!document.getElementById('drawer-root')?.innerHTML.trim()) {
        document.body.style.overflow = '';
      }
    },

    openDrawer(innerHtml) {
      const root = document.getElementById('drawer-root');
      if (!root) return;
      root.innerHTML = `
        <div class="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-[2px] animate-fade-in" onclick="if(event.target===this) FixFlow.App.closeDrawer()">
          ${innerHtml}
        </div>
      `;
      document.body.style.overflow = 'hidden';
      window.lucide?.createIcons();
    },

    closeDrawer() {
      activeChatBookingId = null;
      const root = document.getElementById('drawer-root');
      if (root) root.innerHTML = '';
      if (!document.getElementById('modal-root')?.innerHTML.trim()) {
        document.body.style.overflow = '';
      }
    },

    // --- Shared Call Simulation Modal (Client <-> Technician) ---
    openCallModal({ name, roleLabel, phone, bookingId }) {
      const { Utils, State } = window.FixFlow;
      clearCallTimer();
      callMuted = false;
      callSpeaker = false;
      const initials = (name || 'FF')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

      State.recordEvent({
        role: State.getSession()?.role || 'client',
        actor: State.getSession()?.name || 'User',
        category: 'BOOKING',
        action: 'CALL_INITIATED',
        details: `Placed masked call to ${name} (${roleLabel}) for ${bookingId || 'order'}.`,
        level: 'info',
      });

      App.openModal(`
        <div class="bg-slate-950 text-white rounded-3xl max-w-xs w-full p-7 shadow-2xl border border-slate-800 text-center animate-modal-pop">
          <div class="text-[10px] font-mono-code uppercase tracking-widest text-emerald-400 mb-4 flex items-center justify-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
            FixFlow Masked Line • ${Utils.escapeHtml(bookingId || 'LIVE')}
          </div>

          <div class="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-2xl font-extrabold mx-auto call-pulse shadow-lg">
            ${initials}
          </div>

          <h3 class="text-lg font-extrabold mt-5">${Utils.escapeHtml(name)}</h3>
          <div class="text-xs text-slate-400 mt-0.5">${Utils.escapeHtml(roleLabel)}</div>
          <div class="font-mono-code text-xs text-cyan-300 mt-2">${Utils.escapeHtml(maskPhone(phone))}</div>
          <div id="ff-call-timer" class="font-mono-code text-2xl font-bold text-white mt-4">00:00</div>
          <div class="text-[10px] text-slate-500 mt-0.5">Connected via privacy-protected bridge</div>

          <div class="flex items-center justify-center gap-4 mt-7">
            <button
              type="button"
              id="ff-call-mute-btn"
              onclick="FixFlow.App.toggleCallMute()"
              class="w-12 h-12 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition"
              title="Mute"
            >
              <i data-lucide="mic" class="w-5 h-5"></i>
            </button>
            <button
              type="button"
              onclick="FixFlow.App.closeModal(); FixFlow.App.showToast('Call ended', 'info');"
              class="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/30 transition"
              title="End Call"
            >
              <i data-lucide="phone-off" class="w-6 h-6"></i>
            </button>
            <button
              type="button"
              id="ff-call-spk-btn"
              onclick="FixFlow.App.toggleCallSpeaker()"
              class="w-12 h-12 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition"
              title="Speaker"
            >
              <i data-lucide="volume-2" class="w-5 h-5"></i>
            </button>
          </div>
        </div>
      `);

      let seconds = 0;
      callTimerInterval = setInterval(() => {
        seconds += 1;
        const timerEl = document.getElementById('ff-call-timer');
        if (!timerEl) {
          clearCallTimer();
          return;
        }
        const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
        const ss = String(seconds % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
      }, 1000);
    },

    toggleCallMute() {
      callMuted = !callMuted;
      const btn = document.getElementById('ff-call-mute-btn');
      if (btn) {
        btn.className = `w-12 h-12 rounded-full flex items-center justify-center transition ${
          callMuted ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
        }`;
      }
    },

    toggleCallSpeaker() {
      callSpeaker = !callSpeaker;
      const btn = document.getElementById('ff-call-spk-btn');
      if (btn) {
        btn.className = `w-12 h-12 rounded-full flex items-center justify-center transition ${
          callSpeaker ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
        }`;
      }
    },

    // --- Shared Live In-App Chat Drawer (Client <-> Technician) ---
    openChatDrawer(bookingId) {
      const { State, Utils } = window.FixFlow;
      const st = State.get();
      const b = st.bookings.find((x) => x.id === bookingId);
      if (!b) return;
      const session = State.getSession();
      const tech = st.technicians.find((t) => t.id === b.techId);
      const counterpartName = session?.role === 'technician' ? b.clientName : tech ? tech.name : 'Assigned Pro';
      activeChatBookingId = bookingId;

      App.openDrawer(`
        <div class="fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl flex flex-col animate-slide-right z-50">
          <div class="px-5 py-4 bg-gradient-to-r from-indigo-600 to-teal-500 text-white flex items-center justify-between">
            <div class="min-w-0">
              <div class="text-sm font-extrabold truncate">Chat with ${Utils.escapeHtml(counterpartName)}</div>
              <div class="text-[11px] text-indigo-100 font-mono-code">${b.id} • ${b.status} • Synced Live</div>
            </div>
            <button onclick="FixFlow.App.closeDrawer()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <div id="chat-messages-scroll" class="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50"></div>

          <form onsubmit="FixFlow.App.sendChatMessage(event, '${b.id}')" class="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2">
            <input
              id="ff-chat-input"
              type="text"
              required
              placeholder="Type a message..."
              class="ff-input flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-indigo-500"
            />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-500 text-white font-bold text-xs shadow-sm flex items-center gap-1 shrink-0">
              <i data-lucide="send" class="w-3.5 h-3.5"></i> Send
            </button>
          </form>
        </div>
      `);
      App.refreshChatMessages();
    },

    refreshChatMessages() {
      const { State, Utils } = window.FixFlow;
      const box = document.getElementById('chat-messages-scroll');
      if (!box || !activeChatBookingId) return;
      const msgs = State.getMessages(activeChatBookingId);
      const myRole = State.getSession()?.role;

      if (!msgs.length) {
        box.innerHTML = `<div class="py-12 text-center text-xs text-slate-400">No messages yet. Say hello to coordinate arrival!</div>`;
        return;
      }

      box.innerHTML = msgs
        .map((m) => {
          const isMe = m.senderRole === myRole;
          return `
            <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
              <div class="text-[10px] font-semibold text-slate-400 mb-1 px-1">
                ${Utils.escapeHtml(m.senderName)} • <span class="capitalize">${m.senderRole}</span>
              </div>
              <div class="max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${
                isMe
                  ? 'bg-gradient-to-r from-indigo-600 to-teal-500 text-white rounded-br-sm'
                  : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
              }">
                ${Utils.escapeHtml(m.text)}
              </div>
              <div class="text-[9px] text-slate-400 mt-1 px-1">${Utils.formatTime(m.timestamp)}</div>
            </div>
          `;
        })
        .join('');
      box.scrollTop = box.scrollHeight;
    },

    sendChatMessage(ev, bookingId) {
      ev.preventDefault();
      const { State } = window.FixFlow;
      const inp = document.getElementById('ff-chat-input');
      if (!inp?.value.trim()) return;
      const text = inp.value;
      inp.value = '';
      State.sendMessage({ bookingId, user: State.getSession(), text });
      App.refreshChatMessages();
    },

    // --- Shared Report / Support Ticket Modal (Client / Tech / Admin / Support) ---
    openReportModal({ bookingId = '', defaultEscalateDev = false } = {}) {
      const { State, Utils } = window.FixFlow;
      const user = State.getSession();
      const bookings = State.get().bookings;

      App.openModal(`
        <form onsubmit="FixFlow.App.submitReportModal(event)" class="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-modal-pop">
          <div class="px-6 py-4 bg-gradient-to-r from-orange-500 to-rose-500 text-white flex items-center justify-between">
            <div class="flex items-center gap-2">
              <i data-lucide="life-buoy" class="w-5 h-5"></i>
              <div>
                <h3 class="text-base font-extrabold leading-tight">
                  ${defaultEscalateDev ? 'Report Issue to Developer Ops' : 'Report Issue / Contact Support'}
                </h3>
                <p class="text-[11px] text-orange-100">Goes live to FixFlow Support Team inbox</p>
              </div>
            </div>
            <button type="button" onclick="FixFlow.App.closeModal()" class="text-white/80 hover:text-white">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <div class="p-5 space-y-3.5">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Category</label>
                <select id="rpt-cat" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                  <option value="Delay" ${!defaultEscalateDev ? 'selected' : ''}>Delay</option>
                  <option value="Quality">Quality</option>
                  <option value="Pricing">Pricing</option>
                  <option value="App Bug" ${defaultEscalateDev ? 'selected' : ''}>App Bug</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                <select id="rpt-priority" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                  <option value="Low">Low</option>
                  <option value="Medium" ${!defaultEscalateDev ? 'selected' : ''}>Medium</option>
                  <option value="High" ${defaultEscalateDev ? 'selected' : ''}>High</option>
                </select>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Related Booking (Optional)</label>
              <select id="rpt-booking" class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono-code">
                <option value="">-- General / No specific booking --</option>
                ${bookings
                  .slice(0, 12)
                  .map(
                    (b) => `<option value="${b.id}" ${b.id === bookingId ? 'selected' : ''}>${b.id} — ${Utils.escapeHtml(b.items[0]?.name || 'Service')}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Subject</label>
              <input id="rpt-subject" required placeholder="Brief summary of the issue" class="ff-input w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500" />
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Message</label>
              <textarea id="rpt-message" rows="3" required placeholder="Tell our team what happened so we can resolve it quickly..." class="ff-input w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:border-orange-500"></textarea>
            </div>

            ${
              user?.role === 'admin' || user?.role === 'support'
                ? `
              <label class="flex items-center gap-2 text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-3 py-2 rounded-xl cursor-pointer">
                <input id="rpt-escalate-dev" type="checkbox" ${defaultEscalateDev ? 'checked' : ''} class="accent-purple-600" />
                <span>Also escalate directly to Developer Ops Bugs Queue</span>
              </label>
            `
                : ''
            }
          </div>

          <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" onclick="FixFlow.App.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-extrabold shadow-sm">
              Submit Ticket
            </button>
          </div>
        </form>
      `);
    },

    submitReportModal(ev) {
      ev.preventDefault();
      const { State } = window.FixFlow;
      const ticket = State.createTicket({
        user: State.getSession(),
        bookingId: document.getElementById('rpt-booking')?.value || '',
        category: document.getElementById('rpt-cat')?.value || 'Other',
        priority: document.getElementById('rpt-priority')?.value || 'Medium',
        subject: document.getElementById('rpt-subject')?.value || '',
        message: document.getElementById('rpt-message')?.value || '',
        escalateToDev: Boolean(document.getElementById('rpt-escalate-dev')?.checked),
      });
      App.closeModal();
      App.showToast(`Ticket ${ticket.id} sent to Support${ticket.escalatedToDev ? ' & Developer Ops' : ''}!`, 'success');
    },

    // --- Universal Header Buttons for Profile & Settings ---
    renderProfileSettingsButtons(role, darkMode = false) {
      const btnCls = darkMode
        ? 'bg-zinc-900/90 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
        : 'bg-white/90 hover:bg-slate-50 border-slate-200 text-slate-700 shadow-sm';
      return `
        <button
          type="button"
          onclick="FixFlow.App.openProfileSettingsModal('${role}', 'profile')"
          class="p-2 rounded-full border transition ${btnCls}"
          title="Profile"
          aria-label="Profile"
        >
          <i data-lucide="user-circle" class="w-4 h-4"></i>
        </button>
        <button
          type="button"
          onclick="FixFlow.App.openProfileSettingsModal('${role}', 'settings')"
          class="p-2 rounded-full border transition ${btnCls}"
          title="Settings"
          aria-label="Settings"
        >
          <i data-lucide="settings" class="w-4 h-4"></i>
        </button>
      `;
    },

    // --- Universal Role-Matched Profile & Settings Modal ---
    openProfileSettingsModal(role, initialTab = 'profile') {
      activePSRole = role || window.FixFlow.State.getSession()?.role || 'client';
      activePSTab = initialTab || 'profile';
      App.renderProfileSettingsModal();
    },

    switchPSTab(tab) {
      activePSTab = tab;
      App.renderProfileSettingsModal();
    },

    copyApiKey(key) {
      navigator.clipboard?.writeText(key);
      App.showToast('API key copied to clipboard!', 'success');
    },

    renderProfileSettingsModal() {
      const { State, Utils } = window.FixFlow;
      const role = activePSRole || State.getSession()?.role || 'client';
      const st = State.get();
      const prof = State.getProfile(role);
      const set = State.getSettings(role);
      const isDev = role === 'developer';

      const themes = {
        client: { header: 'from-indigo-600 to-teal-500', btn: 'from-indigo-600 to-teal-500', label: 'Client Portal' },
        technician: { header: 'from-emerald-600 to-cyan-600', btn: 'from-emerald-600 to-cyan-600', label: 'Technician App' },
        admin: { header: 'from-slate-900 to-violet-700', btn: 'from-violet-600 to-indigo-600', label: 'Admin Operations' },
        support: { header: 'from-orange-500 to-rose-500', btn: 'from-orange-500 to-rose-500', label: 'Support Desk' },
        developer: { header: 'from-zinc-900 to-purple-800', btn: 'from-emerald-500 to-teal-500', label: 'Developer Console' },
      };
      const t = themes[role] || themes.client;
      const panelCls = isDev ? 'bg-[#18181B] text-zinc-100 border border-zinc-700' : 'bg-white text-slate-900';
      const inpCls = isDev
        ? 'w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-zinc-100 text-xs font-mono-code focus:outline-none focus:border-emerald-500'
        : 'ff-input w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs sm:text-sm focus:border-indigo-500';
      const lblCls = isDev ? 'block text-[11px] font-mono-code font-bold text-zinc-400 mb-1' : 'block text-xs font-bold text-slate-700 mb-1';
      const rowCls = isDev
        ? 'flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900 border border-zinc-800'
        : 'flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80';

      let bodyHtml = '';
      if (activePSTab === 'profile') {
        if (role === 'client') {
          const colors = [
            { label: 'Indigo → Teal', val: 'from-indigo-600 to-teal-500' },
            { label: 'Violet → Rose', val: 'from-violet-600 to-rose-500' },
            { label: 'Cyan → Blue', val: 'from-cyan-600 to-blue-600' },
            { label: 'Amber → Orange', val: 'from-amber-500 to-orange-600' },
          ];
          bodyHtml = `
            <div class="flex items-center gap-3.5 pb-3 border-b border-slate-100">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${prof.avatarColor || 'from-indigo-600 to-teal-500'} text-white font-extrabold text-base flex items-center justify-center shadow-md">
                ${(prof.name || 'AV').split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2)}
              </div>
              <div>
                <div class="text-sm font-extrabold text-slate-900">${Utils.escapeHtml(prof.name)}</div>
                <div class="text-xs text-slate-500">FixFlow Member • Bengaluru</div>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Full Name</label><input id="ps-name" class="${inpCls}" value="${Utils.escapeHtml(prof.name)}" /></div>
              <div><label class="${lblCls}">Phone</label><input id="ps-phone" class="${inpCls}" value="${Utils.escapeHtml(prof.phone)}" /></div>
            </div>
            <div><label class="${lblCls}">Email Address</label><input id="ps-email" type="email" class="${inpCls}" value="${Utils.escapeHtml(prof.email)}" /></div>
            <div><label class="${lblCls}">Default Home Address</label><textarea id="ps-address" rows="2" class="${inpCls}">${Utils.escapeHtml(prof.defaultAddress)}</textarea></div>
            <div>
              <label class="${lblCls}">Avatar Color Accent</label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                ${colors
                  .map(
                    (c) => `
                  <label class="flex items-center gap-1.5 p-2 rounded-xl border cursor-pointer text-[11px] font-bold ${
                    prof.avatarColor === c.val ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'
                  }">
                    <input type="radio" name="ps-avatar" value="${c.val}" ${prof.avatarColor === c.val ? 'checked' : ''} class="hidden" />
                    <span class="w-4 h-4 rounded-full bg-gradient-to-br ${c.val} shrink-0"></span>
                    <span class="truncate">${c.label.split(' ')[0]}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            </div>
          `;
        } else if (role === 'technician') {
          const tech = st.technicians.find((x) => x.id === 'tech-1') || st.technicians[0];
          bodyHtml = `
            <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div>
                <div class="text-xs font-extrabold text-emerald-900">${Utils.escapeHtml(prof.name)} • ★ ${tech?.rating || 4.9}</div>
                <div class="text-[11px] text-emerald-700">${tech?.jobsCompleted || 148} verified jobs completed</div>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold font-mono-code">VERIFIED PRO</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Full Name</label><input id="ps-name" class="${inpCls}" value="${Utils.escapeHtml(prof.name)}" /></div>
              <div><label class="${lblCls}">Service Zone</label><input id="ps-zone" class="${inpCls}" value="${Utils.escapeHtml(prof.zone)}" /></div>
            </div>
            <div><label class="${lblCls}">Phone Number</label><input id="ps-phone" class="${inpCls}" value="${Utils.escapeHtml(prof.phone)}" /></div>
            <div><label class="${lblCls}">Specialization Skills (comma-separated)</label><input id="ps-skills" class="${inpCls}" value="${Utils.escapeHtml(prof.skills)}" /></div>
            <div><label class="${lblCls}">Vehicle / ID Badge</label><input id="ps-badge" class="${inpCls}" value="${Utils.escapeHtml(prof.vehicleBadge)}" /></div>
          `;
        } else if (role === 'admin') {
          bodyHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Full Name</label><input id="ps-name" class="${inpCls}" value="${Utils.escapeHtml(prof.name)}" /></div>
              <div><label class="${lblCls}">Role Title</label><input id="ps-title" class="${inpCls}" value="${Utils.escapeHtml(prof.roleTitle)}" /></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Department</label><input id="ps-dept" class="${inpCls}" value="${Utils.escapeHtml(prof.department)}" /></div>
              <div><label class="${lblCls}">Access Level</label><input id="ps-access" class="${inpCls}" value="${Utils.escapeHtml(prof.accessLevel)}" /></div>
            </div>
          `;
        } else if (role === 'support') {
          const resolvedCount = (st.tickets || []).filter((tk) => tk.status === 'Resolved').length;
          bodyHtml = `
            <div class="p-3.5 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-between">
              <div>
                <div class="text-xs font-extrabold text-orange-900">Tickets Resolved Counter</div>
                <div class="text-[11px] text-orange-700">Live from Support Desk queue</div>
              </div>
              <span class="text-2xl font-extrabold text-orange-600">${resolvedCount}</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Agent Name</label><input id="ps-name" class="${inpCls}" value="${Utils.escapeHtml(prof.name)}" /></div>
              <div><label class="${lblCls}">Desk Code</label><input id="ps-desk" class="${inpCls}" value="${Utils.escapeHtml(prof.deskCode)}" /></div>
            </div>
            <div><label class="${lblCls}">Queue Specialization</label><input id="ps-queue" class="${inpCls}" value="${Utils.escapeHtml(prof.queueSpecialization)}" /></div>
            <div><label class="${lblCls}">Active Shift Hours</label><input id="ps-shift" class="${inpCls}" value="${Utils.escapeHtml(prof.shift)}" /></div>
          `;
        } else {
          bodyHtml = `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="${lblCls}">Developer Name</label><input id="ps-name" class="${inpCls}" value="${Utils.escapeHtml(prof.name)}" /></div>
              <div><label class="${lblCls}">Handle</label><input id="ps-handle" class="${inpCls}" value="${Utils.escapeHtml(prof.handle)}" /></div>
            </div>
            <div>
              <label class="${lblCls}">Mock API Key Preview</label>
              <div class="flex gap-2">
                <input id="ps-apikey" readonly class="${inpCls} text-emerald-400" value="${Utils.escapeHtml(prof.apiKey)}" />
                <button type="button" onclick="FixFlow.App.copyApiKey('${Utils.escapeHtml(prof.apiKey)}')" class="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-mono-code font-bold shrink-0">Copy</button>
              </div>
            </div>
            <div>
              <label class="${lblCls}">Environment Badge</label>
              <input id="ps-env" class="${inpCls} text-purple-300" value="${Utils.escapeHtml(prof.environment)}" />
            </div>
          `;
        }
      } else {
        // SETTINGS TAB
        if (role === 'client') {
          bodyHtml = `
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">SMS &amp; Email Alerts</div><div class="text-[11px] text-slate-500">Live booking &amp; arrival OTP notifications</div></div>
              <label class="ff-switch"><input id="ps-sms" type="checkbox" ${set.smsEmailAlerts ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Auto-Apply Promo Codes</div><div class="text-[11px] text-slate-500">Automatically apply FIRST100 when eligible</div></div>
              <label class="ff-switch"><input id="ps-promo" type="checkbox" ${set.autoApplyPromo ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="${lblCls}">Preferred Time Slot</label>
                <select id="ps-slot" class="${inpCls}">
                  ${['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '07:00 PM'].map((s) => `<option ${set.preferredSlot === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="${lblCls}">Accent Preference</label>
                <select id="ps-accent" class="${inpCls}">
                  ${['Vibrant Indigo', 'Ocean Teal', 'Soft Dark Glass'].map((s) => `<option ${set.accentMode === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
            </div>
          `;
        } else if (role === 'technician') {
          bodyHtml = `
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Sound Alerts for Open Jobs</div><div class="text-[11px] text-slate-500">Play chime when a nearby order arrives</div></div>
              <label class="ff-switch"><input id="ps-sound" type="checkbox" ${set.soundAlerts ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div>
              <label class="${lblCls}">Auto-Accept Radius: <span id="ps-rad-val" class="text-emerald-700">${set.autoAcceptRadiusKm} km</span></label>
              <input id="ps-radius" type="range" min="1" max="10" value="${set.autoAcceptRadiusKm}" oninput="document.getElementById('ps-rad-val').textContent=this.value+' km'" class="w-full accent-emerald-600" />
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="${lblCls}">Preferred Payout Cycle</label>
                <select id="ps-payout" class="${inpCls}">
                  ${['Instant (Per Job)', 'Daily EOD', 'Weekly Monday'].map((s) => `<option ${set.payoutCycle === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="${lblCls}">Duty Hours</label>
                <input id="ps-hours" class="${inpCls}" value="${Utils.escapeHtml(set.dutyHours)}" />
              </div>
            </div>
          `;
        } else if (role === 'admin') {
          bodyHtml = `
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Daily Ops Digest Email</div><div class="text-[11px] text-slate-500">Summary of revenue, ratings &amp; SLAs at 8 PM</div></div>
              <label class="ff-switch"><input id="ps-digest" type="checkbox" ${set.dailyDigest ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="${lblCls}">Dispatch Mode</label>
                <select id="ps-dispatch" class="${inpCls}">
                  ${['Hybrid', 'Auto-assign', 'Manual'].map((s) => `<option ${set.dispatchMode === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="${lblCls}">SLA Threshold (min)</label>
                <input id="ps-sla" type="number" min="5" max="120" class="${inpCls}" value="${set.slaThresholdMins}" />
              </div>
              <div>
                <label class="${lblCls}">Commission (%)</label>
                <input id="ps-comm" type="number" min="5" max="50" class="${inpCls}" value="${set.defaultCommissionPct}" />
              </div>
            </div>
          `;
        } else if (role === 'support') {
          bodyHtml = `
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Auto-Assign Incoming Tickets</div><div class="text-[11px] text-slate-500">Route open tickets to available desk agents</div></div>
              <label class="ff-switch"><input id="ps-autoassign" type="checkbox" ${set.autoAssignTickets ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Canned Reply Templates</div><div class="text-[11px] text-slate-500">Enable one-click responses inside inbox</div></div>
              <label class="ff-switch"><input id="ps-canned" type="checkbox" ${set.cannedReplies ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="${rowCls}">
              <div><div class="text-xs font-bold">Escalation Email Alerts</div><div class="text-[11px] text-slate-500">Notify Lead on High-priority escalations</div></div>
              <label class="ff-switch"><input id="ps-escalert" type="checkbox" ${set.escalationEmailAlerts ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div>
              <label class="${lblCls}">SLA Warning Threshold (minutes)</label>
              <input id="ps-slawarn" type="number" min="5" max="120" class="${inpCls}" value="${set.slaWarningMins}" />
            </div>
          `;
        } else {
          bodyHtml = `
            <div class="${rowCls}">
              <div><div class="text-xs font-bold text-white">Ambient Snow Effect</div><div class="text-[11px] text-zinc-400">Toggle falling snow layer behind Dev Console</div></div>
              <label class="ff-switch ff-switch-dev"><input id="ps-snow" type="checkbox" ${set.snowEnabled ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div>
              <label class="${lblCls}">Snow Intensity: <span id="ps-snow-val" class="text-emerald-400">${set.snowIntensity}%</span></label>
              <input id="ps-snow-int" type="range" min="15" max="100" value="${set.snowIntensity}" oninput="document.getElementById('ps-snow-val').textContent=this.value+'%'" class="w-full accent-emerald-400" />
            </div>
            <div class="${rowCls}">
              <div><div class="text-xs font-bold text-white">Auto-Backup Reminder</div><div class="text-[11px] text-zinc-400">Prompt JSON backup export before resets</div></div>
              <label class="ff-switch ff-switch-dev"><input id="ps-backup" type="checkbox" ${set.autoBackupReminder ? 'checked' : ''} /><span class="ff-slider"></span></label>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="${lblCls}">Console Log Verbosity</label>
                <select id="ps-verb" class="${inpCls}">
                  ${['DEBUG', 'INFO', 'WARN', 'ERROR'].map((s) => `<option ${set.logVerbosity === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="${lblCls}">Telemetry Refresh (sec)</label>
                <input id="ps-refresh" type="number" min="5" max="120" class="${inpCls}" value="${set.telemetryRefreshSec}" />
              </div>
            </div>
          `;
        }
      }

      App.openModal(`
        <form onsubmit="FixFlow.App.saveProfileSettingsForm(event, '${role}')" class="${panelCls} rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden animate-modal-pop max-h-[92vh] flex flex-col">
          <div class="px-6 py-4 bg-gradient-to-r ${t.header} text-white flex items-center justify-between shrink-0">
            <div>
              <h3 class="text-base font-extrabold leading-tight">${t.label} • ${activePSTab === 'profile' ? 'Profile' : 'Settings'}</h3>
              <p class="text-[11px] text-white/80">Changes persist live in localStorage</p>
            </div>
            <button type="button" onclick="FixFlow.App.closeModal()" class="text-white/80 hover:text-white">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <div class="px-6 pt-4 shrink-0">
            <div class="grid grid-cols-2 p-1 rounded-xl ${isDev ? 'bg-zinc-900 border border-zinc-800' : 'bg-slate-100'}">
              <button type="button" onclick="FixFlow.App.switchPSTab('profile')" class="py-1.5 rounded-lg text-xs font-bold transition ${activePSTab === 'profile' ? (isDev ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white text-slate-900 shadow-sm') : isDev ? 'text-zinc-400' : 'text-slate-500'}">
                Profile
              </button>
              <button type="button" onclick="FixFlow.App.switchPSTab('settings')" class="py-1.5 rounded-lg text-xs font-bold transition ${activePSTab === 'settings' ? (isDev ? 'bg-purple-500/20 text-purple-300' : 'bg-white text-slate-900 shadow-sm') : isDev ? 'text-zinc-400' : 'text-slate-500'}">
                Settings
              </button>
            </div>
          </div>

          <div class="p-6 space-y-4 overflow-y-auto flex-1">${bodyHtml}</div>

          <div class="px-6 py-3.5 ${isDev ? 'bg-zinc-900 border-t border-zinc-800' : 'bg-slate-50 border-t border-slate-100'} flex justify-end gap-2 shrink-0">
            <button type="button" onclick="FixFlow.App.closeModal()" class="px-4 py-2 rounded-xl border ${isDev ? 'border-zinc-700 text-zinc-300' : 'border-slate-200 bg-white text-slate-700'} text-xs font-bold">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-gradient-to-r ${t.btn} ${isDev ? 'text-zinc-950' : 'text-white'} text-xs font-extrabold shadow-sm">
              Save ${activePSTab === 'profile' ? 'Profile' : 'Settings'}
            </button>
          </div>
        </form>
      `);
    },

    saveProfileSettingsForm(ev, role) {
      ev.preventDefault();
      const { State } = window.FixFlow;
      const user = State.getSession();

      if (activePSTab === 'profile') {
        const patch = {};
        if (document.getElementById('ps-name')) patch.name = document.getElementById('ps-name').value.trim();
        if (role === 'client') {
          patch.phone = document.getElementById('ps-phone').value.trim();
          patch.email = document.getElementById('ps-email').value.trim();
          patch.defaultAddress = document.getElementById('ps-address').value.trim();
          const av = document.querySelector('input[name="ps-avatar"]:checked');
          if (av) patch.avatarColor = av.value;
        } else if (role === 'technician') {
          patch.zone = document.getElementById('ps-zone').value.trim();
          patch.phone = document.getElementById('ps-phone').value.trim();
          patch.skills = document.getElementById('ps-skills').value.trim();
          patch.vehicleBadge = document.getElementById('ps-badge').value.trim();
        } else if (role === 'admin') {
          patch.roleTitle = document.getElementById('ps-title').value.trim();
          patch.department = document.getElementById('ps-dept').value.trim();
          patch.accessLevel = document.getElementById('ps-access').value.trim();
        } else if (role === 'support') {
          patch.deskCode = document.getElementById('ps-desk').value.trim();
          patch.queueSpecialization = document.getElementById('ps-queue').value.trim();
          patch.shift = document.getElementById('ps-shift').value.trim();
        } else if (role === 'developer') {
          patch.handle = document.getElementById('ps-handle').value.trim();
          patch.environment = document.getElementById('ps-env').value.trim();
        }
        State.updateProfile(role, patch, user);
        App.showToast(`${role.toUpperCase()} profile saved!`, 'success');
      } else {
        const patch = {};
        if (role === 'client') {
          patch.smsEmailAlerts = document.getElementById('ps-sms').checked;
          patch.autoApplyPromo = document.getElementById('ps-promo').checked;
          patch.preferredSlot = document.getElementById('ps-slot').value;
          patch.accentMode = document.getElementById('ps-accent').value;
        } else if (role === 'technician') {
          patch.soundAlerts = document.getElementById('ps-sound').checked;
          patch.autoAcceptRadiusKm = Number(document.getElementById('ps-radius').value);
          patch.payoutCycle = document.getElementById('ps-payout').value;
          patch.dutyHours = document.getElementById('ps-hours').value.trim();
        } else if (role === 'admin') {
          patch.dailyDigest = document.getElementById('ps-digest').checked;
          patch.dispatchMode = document.getElementById('ps-dispatch').value;
          patch.slaThresholdMins = Number(document.getElementById('ps-sla').value);
          patch.defaultCommissionPct = Number(document.getElementById('ps-comm').value);
        } else if (role === 'support') {
          patch.autoAssignTickets = document.getElementById('ps-autoassign').checked;
          patch.cannedReplies = document.getElementById('ps-canned').checked;
          patch.escalationEmailAlerts = document.getElementById('ps-escalert').checked;
          patch.slaWarningMins = Number(document.getElementById('ps-slawarn').value);
        } else if (role === 'developer') {
          patch.snowEnabled = document.getElementById('ps-snow').checked;
          patch.snowIntensity = Number(document.getElementById('ps-snow-int').value);
          patch.autoBackupReminder = document.getElementById('ps-backup').checked;
          patch.logVerbosity = document.getElementById('ps-verb').value;
          patch.telemetryRefreshSec = Number(document.getElementById('ps-refresh').value);
        }
        State.updateSettings(role, patch, user);
        App.showToast(`${role.toUpperCase()} settings saved!`, 'success');
      }
      App.closeModal();
    },

    // --- Shared Role-to-Role Internal Direct Chat Modal ---
    openDirectChatModal(threadId, title, subtitle = 'Live synced via localStorage') {
      const { State, Utils } = window.FixFlow;
      const myRole = State.getSession()?.role;
      activeDirectThreadId = threadId;
      if (myRole) State.markThreadRead(myRole, threadId, true);

      const isDev = myRole === 'developer';
      const headerGrad = isDev
        ? 'from-zinc-900 to-purple-800'
        : myRole === 'support'
          ? 'from-orange-500 to-rose-500'
          : myRole === 'technician'
            ? 'from-emerald-600 to-cyan-600'
            : myRole === 'admin'
              ? 'from-slate-900 to-violet-700'
              : 'from-indigo-600 to-teal-500';

      App.openModal(`
        <div class="${isDev ? 'bg-[#18181B] border border-zinc-700 text-zinc-100' : 'bg-white text-slate-900'} rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-modal-pop flex flex-col max-h-[82vh]">
          <div class="px-5 py-4 bg-gradient-to-r ${headerGrad} text-white flex items-center justify-between shrink-0">
            <div class="min-w-0">
              <div class="text-sm font-extrabold truncate flex items-center gap-2">
                <i data-lucide="messages-square" class="w-4 h-4 shrink-0"></i>
                <span>${Utils.escapeHtml(title)}</span>
              </div>
              <div class="text-[11px] text-white/80 font-mono-code truncate">${Utils.escapeHtml(subtitle)}</div>
            </div>
            <button type="button" onclick="FixFlow.App.closeModal()" class="text-white/80 hover:text-white">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <div id="direct-chat-scroll" class="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] ${isDev ? 'bg-zinc-950 dev-scroll' : 'bg-slate-50'}"></div>

          <form onsubmit="FixFlow.App.sendDirectChatMessage(event, '${Utils.escapeHtml(threadId)}')" class="p-3.5 border-t ${isDev ? 'border-zinc-800 bg-[#18181B]' : 'border-slate-200 bg-white'} flex items-center gap-2 shrink-0">
            <input
              id="direct-chat-input"
              type="text"
              required
              placeholder="Write a message..."
              class="flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm ${isDev ? 'bg-zinc-900 border border-zinc-700 text-white placeholder:text-zinc-500 focus:border-emerald-500' : 'border border-slate-200 bg-white focus:border-indigo-500'} focus:outline-none"
            />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-gradient-to-r ${headerGrad} text-white font-bold text-xs shadow-sm flex items-center gap-1 shrink-0">
              <i data-lucide="send" class="w-3.5 h-3.5"></i> Send
            </button>
          </form>
        </div>
      `);
      App.refreshDirectChatMessages();
    },

    refreshDirectChatMessages() {
      const { State, Utils } = window.FixFlow;
      const box = document.getElementById('direct-chat-scroll');
      if (!box || !activeDirectThreadId) return;
      const msgs = State.getInternalMessages(activeDirectThreadId);
      const myRole = State.getSession()?.role;
      const isDev = myRole === 'developer';

      const badgeColor = (r) => {
        const m = {
          client: 'bg-indigo-100 text-indigo-700',
          admin: 'bg-violet-100 text-violet-700',
          technician: 'bg-emerald-100 text-emerald-700',
          support: 'bg-orange-100 text-orange-700',
          developer: 'bg-purple-100 text-purple-700',
        };
        return m[r] || 'bg-slate-100 text-slate-700';
      };

      if (!msgs.length) {
        box.innerHTML = `<div class="py-12 text-center text-xs ${isDev ? 'text-zinc-500' : 'text-slate-400'}">No messages yet. Start the conversation!</div>`;
        return;
      }

      box.innerHTML = msgs
        .map((m) => {
          const isMe = m.senderRole === myRole;
          return `
            <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
              <div class="flex items-center gap-1.5 mb-1 px-1">
                <span class="text-[10px] font-bold ${isDev ? 'text-zinc-400' : 'text-slate-500'}">${Utils.escapeHtml(m.senderName)}</span>
                <span class="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full ${badgeColor(m.senderRole)}">${m.senderRole}</span>
              </div>
              <div class="max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-sm ${
                isMe
                  ? 'bg-gradient-to-r from-indigo-600 to-teal-500 text-white rounded-br-sm'
                  : isDev
                    ? 'bg-zinc-900 border border-zinc-700 text-zinc-100 rounded-bl-sm'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
              }">
                ${Utils.escapeHtml(m.text)}
              </div>
              <div class="text-[9px] ${isDev ? 'text-zinc-500' : 'text-slate-400'} mt-1 px-1">${Utils.formatTime(m.timestamp)}</div>
            </div>
          `;
        })
        .join('');
      box.scrollTop = box.scrollHeight;
    },

    sendDirectChatMessage(ev, threadId) {
      ev.preventDefault();
      const { State } = window.FixFlow;
      const inp = document.getElementById('direct-chat-input');
      if (!inp?.value.trim()) return;
      const text = inp.value;
      inp.value = '';
      State.sendInternalMessage({ threadId, user: State.getSession(), text });
      App.refreshDirectChatMessages();
    },

    // --- Admin Unified Team Messages Inbox Modal ---
    openAdminTeamInboxModal() {
      const { State, Utils } = window.FixFlow;
      const channels = [
        { id: 'support-admin', title: 'Support Team', subtitle: 'Divya Menon • Escalations & ticket checks', icon: 'headset', grad: 'from-orange-500 to-rose-500' },
        { id: 'dev-admin', title: 'Developer Ops', subtitle: 'Meera Krishnan • Flags, latency & bug fixes', icon: 'terminal', grad: 'from-zinc-900 to-purple-700' },
        { id: 'tech-admin', title: 'Technician Lead', subtitle: 'Rahul Sharma • Field ops & route updates', icon: 'wrench', grad: 'from-emerald-600 to-cyan-600' },
      ];

      App.openModal(`
        <div class="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden animate-modal-pop">
          <div class="px-6 py-4 bg-gradient-to-r from-slate-900 to-violet-700 text-white flex items-center justify-between">
            <div>
              <h3 class="text-base font-extrabold">Admin Team Messages</h3>
              <p class="text-[11px] text-violet-200">Live internal threads across FixFlow teams</p>
            </div>
            <button type="button" onclick="FixFlow.App.closeModal()" class="text-white/80 hover:text-white">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>
          <div class="p-4 space-y-2.5 bg-slate-50">
            ${channels
              .map((c) => {
                const msgs = State.getInternalMessages(c.id);
                const last = msgs[msgs.length - 1];
                const unread = State.getUnreadCount('admin', c.id);
                return `
                  <button
                    type="button"
                    onclick="FixFlow.App.openDirectChatModal('${c.id}', '${c.title}', '${c.subtitle}')"
                    class="w-full text-left p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-violet-400 shadow-sm hover:shadow-md transition flex items-center gap-3"
                  >
                    <span class="w-10 h-10 rounded-xl bg-gradient-to-br ${c.grad} text-white flex items-center justify-center shrink-0">
                      <i data-lucide="${c.icon}" class="w-4 h-4"></i>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-extrabold text-slate-900">${c.title}</span>
                        ${unread ? `<span class="px-1.5 py-0.5 rounded-full bg-violet-600 text-white text-[10px] font-bold">${unread} new</span>` : ''}
                      </div>
                      <div class="text-[11px] text-slate-500 truncate mt-0.5">${last ? Utils.escapeHtml(last.text) : 'No messages yet'}</div>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      `);
    },

    confirm({ title, message, confirmText = 'Confirm', danger = false, onConfirm }) {
      const { Utils } = window.FixFlow;
      pendingConfirmAction = onConfirm;
      App.openModal(`
        <div class="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl animate-modal-pop text-center">
          <div class="w-12 h-12 rounded-2xl mx-auto mb-3 flex items-center justify-center ${
            danger ? 'bg-rose-100 text-rose-600' : 'bg-indigo-100 text-indigo-600'
          }">
            <i data-lucide="${danger ? 'alert-triangle' : 'help-circle'}" class="w-6 h-6"></i>
          </div>
          <h3 class="text-base font-extrabold text-slate-900">${Utils.escapeHtml(title)}</h3>
          <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${Utils.escapeHtml(message)}</p>
          <div class="grid grid-cols-2 gap-2.5 mt-5">
            <button
              type="button"
              onclick="FixFlow.App.closeModal()"
              class="py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
            >Cancel</button>
            <button
              type="button"
              onclick="FixFlow.App.executeConfirm()"
              class="py-2.5 rounded-xl text-white text-xs font-bold shadow-sm ${
                danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
              }"
            >${Utils.escapeHtml(confirmText)}</button>
          </div>
        </div>
      `);
    },

    executeConfirm() {
      const fn = pendingConfirmAction;
      App.closeModal();
      if (typeof fn === 'function') fn();
    },

    showToast(message, type = 'info') {
      const { Utils } = window.FixFlow;
      const container = document.getElementById('toast-container');
      if (!container) return;

      const styles = {
        success: { bg: 'bg-slate-900 border-emerald-500/50 text-white', icon: 'check-circle-2', iconCls: 'text-emerald-400' },
        error: { bg: 'bg-rose-950 border-rose-500/50 text-rose-50', icon: 'alert-octagon', iconCls: 'text-rose-400' },
        warning: { bg: 'bg-amber-950 border-amber-500/50 text-amber-50', icon: 'alert-triangle', iconCls: 'text-amber-400' },
        info: { bg: 'bg-slate-900 border-indigo-400/50 text-white', icon: 'info', iconCls: 'text-cyan-300' },
      };
      const st = styles[type] || styles.info;

      const toast = document.createElement('div');
      toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-xs font-semibold animate-toast-in ${st.bg}`;
      toast.innerHTML = `
        <i data-lucide="${st.icon}" class="w-4 h-4 shrink-0 ${st.iconCls}"></i>
        <span class="flex-1 leading-snug">${Utils.escapeHtml(message)}</span>
        <button type="button" class="opacity-60 hover:opacity-100 shrink-0" aria-label="Dismiss">
          <i data-lucide="x" class="w-3.5 h-3.5"></i>
        </button>
      `;

      const removeToast = () => {
        if (!toast.parentNode) return;
        toast.classList.remove('animate-toast-in');
        toast.classList.add('animate-toast-out');
        setTimeout(() => toast.remove(), 240);
      };

      toast.querySelector('button').addEventListener('click', removeToast);
      container.appendChild(toast);
      window.lucide?.createIcons();

      setTimeout(removeToast, 3400);
    },

    init() {
      const { State } = window.FixFlow;

      // Close role switcher dropdown when clicking outside
      document.addEventListener('click', () => {
        const menu = document.getElementById('role-switcher-menu');
        if (menu && !menu.classList.contains('hidden')) {
          menu.classList.add('hidden');
        }
      });

      // ESC key closes modals/drawers or mobile preview
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (mobilePreviewOpen) App.closeMobilePreview();
          else if (document.getElementById('modal-root')?.innerHTML.trim()) App.closeModal();
          else if (document.getElementById('drawer-root')?.innerHTML.trim()) App.closeDrawer();
        }
      });

      // Re-render reactively on any localStorage state mutation (same tab OR cross-tab!)
      State.subscribe(() => {
        App.render();
      });

      App.render();
      App.renderMobilePreviewToggle();
    },

    // --- Desktop-Only Mobile View Live Preview Mode ---
    renderMobilePreviewToggle() {
      const root = document.getElementById('mobile-preview-root');
      if (!root || isInsideMobilePreview()) return;

      const toggleBtn = `
        <button
          type="button"
          onclick="FixFlow.App.toggleMobilePreview()"
          class="desktop-mobile-toggle ${mobilePreviewOpen ? 'is-active' : ''}"
          title="${mobilePreviewOpen ? 'Exit Mobile View Preview' : 'Preview FixFlow on Mobile Screen'}"
        >
          <span>${mobilePreviewOpen ? '🖥️ Exit Mobile View' : '📱 Mobile View'}</span>
        </button>
      `;

      if (!mobilePreviewOpen) {
        root.innerHTML = toggleBtn;
        document.body.style.overflow = '';
        return;
      }

      document.body.style.overflow = 'hidden';
      root.innerHTML = `
        <div class="mobile-preview-overlay animate-fade-in" onclick="if(event.target===this) FixFlow.App.closeMobilePreview()">
          <div class="mobile-preview-bar">
            <span class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
              Live Mobile Preview • Synced
            </span>
            <span class="opacity-30">|</span>
            <button
              type="button"
              onclick="FixFlow.App.setMobilePreviewWidth(390)"
              class="mobile-size-btn ${mobilePreviewWidth === 390 ? 'active' : ''}"
            >390px</button>
            <button
              type="button"
              onclick="FixFlow.App.setMobilePreviewWidth(430)"
              class="mobile-size-btn ${mobilePreviewWidth === 430 ? 'active' : ''}"
            >430px</button>
            <button
              type="button"
              onclick="FixFlow.App.closeMobilePreview()"
              class="px-2.5 py-1 rounded-full bg-white/15 hover:bg-rose-500 text-white text-[11px] font-bold transition"
            >Exit</button>
          </div>

          <div id="mobile-phone-frame" class="mobile-phone-frame" style="width: ${mobilePreviewWidth + 24}px;">
            <div class="mobile-phone-screen">
              <div class="mobile-phone-notch" aria-hidden="true"></div>
              <iframe
                id="mobile-preview-iframe"
                class="mobile-phone-iframe"
                src="${buildPreviewUrl()}"
                title="FixFlow Mobile Live Preview"
              ></iframe>
              <div class="mobile-phone-home" aria-hidden="true"></div>
            </div>
          </div>
        </div>
        ${toggleBtn}
      `;
    },

    toggleMobilePreview() {
      mobilePreviewOpen = !mobilePreviewOpen;
      App.renderMobilePreviewToggle();
    },

    closeMobilePreview() {
      if (!mobilePreviewOpen) return;
      mobilePreviewOpen = false;
      App.renderMobilePreviewToggle();
    },

    setMobilePreviewWidth(width) {
      mobilePreviewWidth = width === 430 ? 430 : 390;
      const frame = document.getElementById('mobile-phone-frame');
      if (frame) {
        frame.style.width = `${mobilePreviewWidth + 24}px`;
      }
      document.querySelectorAll('.mobile-size-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.textContent.trim() === `${mobilePreviewWidth}px`);
      });
    },
  };

  window.FixFlow.App = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => App.init());
  } else {
    App.init();
  }
})();
