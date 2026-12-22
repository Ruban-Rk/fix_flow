/**
 * FixFlow — Auth, Split-Screen Login, Demo Role Cards & Role Switcher Badge
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  const DEMO_ROLES = [
    {
      role: 'client',
      title: 'Client Portal',
      subtitle: 'Book services & track OTP',
      email: 'client@fixflow.in',
      password: 'client123',
      icon: 'home',
      accent: 'from-indigo-600 to-teal-500',
      ring: 'hover:border-indigo-400 hover:bg-indigo-50/60',
      badge: 'bg-indigo-100 text-indigo-700',
    },
    {
      role: 'admin',
      title: 'Admin Ops',
      subtitle: 'Dispatch, KPIs & catalog',
      email: 'admin@fixflow.in',
      password: 'admin123',
      icon: 'shield-check',
      accent: 'from-slate-800 to-violet-600',
      ring: 'hover:border-violet-400 hover:bg-violet-50/60',
      badge: 'bg-violet-100 text-violet-700',
    },
    {
      role: 'technician',
      title: 'Technician App',
      subtitle: 'Field queue, OTP & payouts',
      email: 'tech@fixflow.in',
      password: 'tech123',
      icon: 'wrench',
      accent: 'from-emerald-600 to-cyan-600',
      ring: 'hover:border-emerald-400 hover:bg-emerald-50/60',
      badge: 'bg-emerald-100 text-emerald-700',
    },
    {
      role: 'developer',
      title: 'Developer Ops',
      subtitle: 'Flags, audit log & API',
      email: 'dev@fixflow.in',
      password: 'dev123',
      icon: 'terminal',
      accent: 'from-zinc-900 to-purple-700',
      ring: 'hover:border-purple-400 hover:bg-purple-50/80',
      badge: 'bg-zinc-900 text-emerald-400',
    },
    {
      role: 'support',
      title: 'Support Team',
      subtitle: 'Tickets, escalations & reviews',
      email: 'support@fixflow.in',
      password: 'support123',
      icon: 'headset',
      accent: 'from-orange-500 to-rose-500',
      ring: 'hover:border-orange-400 hover:bg-orange-50/80',
      badge: 'bg-orange-100 text-orange-700',
    },
  ];

  let authTab = 'login'; // 'login' | 'signup'
  let lastError = '';
  let showPassword = false;

  const Auth = {
    DEMO_ROLES,

    login(email, password) {
      const { State } = window.FixFlow;
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanPwd = password || '';

      if (!cleanEmail || !cleanPwd) {
        return { ok: false, error: 'Please enter both email and password.' };
      }
      const user = State.get().users.find(
        (u) =>
          u.email.toLowerCase() === cleanEmail &&
          (u.password === cleanPwd || (u.fromRemote && u.role === 'client' && !u.password && cleanPwd.length >= 4))
      );
      if (!user) {
        State.recordEvent({
          role: 'system',
          actor: cleanEmail,
          category: 'AUTH',
          action: 'LOGIN_FAILED',
          details: `Invalid login attempt for ${cleanEmail}.`,
          level: 'error',
        });
        return { ok: false, error: 'Invalid email or password. Try a Quick Demo card below!' };
      }
      State.setSession(user);
      State.recordEvent({
        role: user.role,
        actor: user.name,
        category: 'AUTH',
        action: 'LOGIN_SUCCESS',
        details: `${user.name} (${user.email}) signed into ${user.role.toUpperCase()} portal.`,
        level: 'success',
      });
      lastError = '';
      return { ok: true, user };
    },

    quickLogin(role) {
      const demo = DEMO_ROLES.find((d) => d.role === role);
      if (!demo) return { ok: false, error: 'Unknown role.' };
      return Auth.login(demo.email, demo.password);
    },

    switchRole(targetRole) {
      const { State, App } = window.FixFlow;
      const current = State.getSession();
      const user = State.get().users.find((u) => u.role === targetRole);
      if (!user) return;
      State.setSession(user);
      State.recordEvent({
        role: targetRole,
        actor: user.name,
        category: 'AUTH',
        action: 'ROLE_SWITCH',
        details: `Switched demo session: ${current?.role || 'guest'} → ${targetRole}.`,
        level: 'info',
      });
      App.showToast(`Switched to ${DEMO_ROLES.find((d) => d.role === targetRole)?.title || targetRole}`, 'info');
      App.render();
    },

    logout() {
      const { State, App } = window.FixFlow;
      const current = State.getSession();
      if (current) {
        State.recordEvent({
          role: current.role,
          actor: current.name,
          category: 'AUTH',
          action: 'LOGOUT',
          details: `${current.name} signed out cleanly.`,
          level: 'info',
        });
      }
      State.setSession(null);
      authTab = 'login';
      lastError = '';
      App.closeDrawer();
      App.closeModal();
      App.showToast('Signed out successfully', 'info');
      App.render();
    },

    /**
     * Reusable compact "Switch Role" badge for top bars across all 4 portals
     */
    renderRoleSwitcher(currentRole, darkMode = false) {
      const meta = DEMO_ROLES.find((d) => d.role === currentRole) || DEMO_ROLES[0];
      const btnCls = darkMode
        ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-sm';
      const menuCls = darkMode
        ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
        : 'bg-white border-slate-200 text-slate-700';

      return `
        <div class="relative" id="role-switcher-wrap">
          <button
            type="button"
            onclick="FixFlow.Auth.toggleRoleMenu(event)"
            class="inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-full border text-[11px] sm:text-xs font-semibold transition ${btnCls}"
            title="Switch Role for Instant Demo"
          >
            <span class="w-2 h-2 rounded-full bg-gradient-to-r ${meta.accent} shrink-0"></span>
            <span class="hidden sm:inline">Switch Role:</span>
            <span class="capitalize font-bold hidden min-[420px]:inline max-w-[78px] sm:max-w-none truncate">${currentRole}</span>
            <i data-lucide="chevron-down" class="w-3.5 h-3.5 opacity-70 shrink-0"></i>
          </button>
          <div
            id="role-switcher-menu"
            class="hidden absolute right-0 mt-2 w-60 rounded-2xl border shadow-xl p-1.5 z-50 animate-fade-up ${menuCls}"
          >
            <div class="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-zinc-500' : 'text-slate-400'}">
              Live Demo Switcher
            </div>
            ${DEMO_ROLES.map(
              (d) => `
              <button
                type="button"
                onclick="FixFlow.Auth.switchRole('${d.role}')"
                class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs transition ${
                  d.role === currentRole
                    ? darkMode
                      ? 'bg-emerald-500/15 text-emerald-300 font-semibold'
                      : 'bg-indigo-50 text-indigo-700 font-semibold'
                    : darkMode
                      ? 'hover:bg-zinc-800 text-zinc-300'
                      : 'hover:bg-slate-50 text-slate-700'
                }"
              >
                <span class="w-7 h-7 rounded-lg bg-gradient-to-br ${d.accent} text-white flex items-center justify-center shrink-0">
                  <i data-lucide="${d.icon}" class="w-3.5 h-3.5"></i>
                </span>
                <div class="min-w-0 flex-1">
                  <div class="font-semibold leading-tight truncate">${d.title}</div>
                  <div class="text-[10px] ${darkMode ? 'text-zinc-500' : 'text-slate-400'} truncate">${d.email}</div>
                </div>
                ${d.role === currentRole ? `<i data-lucide="check" class="w-3.5 h-3.5 shrink-0"></i>` : ''}
              </button>
            `
            ).join('')}
          </div>
        </div>
      `;
    },

    toggleRoleMenu(ev) {
      ev.stopPropagation();
      const menu = document.getElementById('role-switcher-menu');
      if (menu) menu.classList.toggle('hidden');
    },

    setTab(tab) {
      authTab = tab;
      lastError = '';
      window.FixFlow.App.render();
    },

    togglePassword() {
      showPassword = !showPassword;
      const inp = document.getElementById('login-password');
      if (inp) inp.type = showPassword ? 'text' : 'password';
      const iconBtn = document.getElementById('toggle-pwd-btn');
      if (iconBtn) {
        iconBtn.innerHTML = `<i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
        window.lucide?.createIcons();
      }
    },

    handleLoginSubmit(ev) {
      ev.preventDefault();
      const email = document.getElementById('login-email')?.value || '';
      const password = document.getElementById('login-password')?.value || '';
      const res = Auth.login(email, password);
      if (!res.ok) {
        lastError = res.error;
        const errBox = document.getElementById('auth-error');
        if (errBox) {
          errBox.textContent = res.error;
          errBox.classList.remove('hidden');
        }
        window.FixFlow.App.showToast(res.error, 'error');
        return;
      }
      window.FixFlow.App.showToast(`Welcome back, ${res.user.name}!`, 'success');
      window.FixFlow.App.render();
    },

    handleSignupSubmit(ev) {
      ev.preventDefault();
      const { State, App } = window.FixFlow;
      if (!State.isSignupAllowed()) {
        App.showToast('New signups are currently disabled by Developer Ops.', 'warning');
        return;
      }
      const name = document.getElementById('signup-name')?.value || '';
      const email = document.getElementById('signup-email')?.value || '';
      const phone = document.getElementById('signup-phone')?.value || '';
      const password = document.getElementById('signup-password')?.value || '';

      if (!name.trim() || !email.trim() || password.length < 4) {
        const msg = 'Enter your name, valid email, and password (min 4 chars).';
        const errBox = document.getElementById('auth-error');
        if (errBox) {
          errBox.textContent = msg;
          errBox.classList.remove('hidden');
        }
        return;
      }
      const res = State.registerClient({ name, email, password, phone });
      if (!res.ok) {
        const errBox = document.getElementById('auth-error');
        if (errBox) {
          errBox.textContent = res.error;
          errBox.classList.remove('hidden');
        }
        return;
      }
      State.setSession(res.user);
      App.showToast(`Account created! Welcome to FixFlow, ${res.user.name}.`, 'success');
      App.render();
    },

    fillAndLogin(role) {
      const demo = DEMO_ROLES.find((d) => d.role === role);
      if (!demo) return;
      const emailEl = document.getElementById('login-email');
      const pwdEl = document.getElementById('login-password');
      if (emailEl && pwdEl) {
        emailEl.value = demo.email;
        pwdEl.value = demo.password;
      }
      const res = Auth.quickLogin(role);
      if (res.ok) {
        window.FixFlow.App.showToast(`Signed in as ${demo.title} (${res.user.name})`, 'success');
        window.FixFlow.App.render();
      }
    },

    fillOnly(ev, role) {
      ev.stopPropagation();
      authTab = 'login';
      const demo = DEMO_ROLES.find((d) => d.role === role);
      if (!demo) return;
      const emailEl = document.getElementById('login-email');
      const pwdEl = document.getElementById('login-password');
      if (emailEl && pwdEl) {
        emailEl.value = demo.email;
        pwdEl.value = demo.password;
        window.FixFlow.App.showToast(`Filled ${demo.title} credentials`, 'info');
      }
    },

    render() {
      const { State, Utils } = window.FixFlow;
      const st = State.get();
      const signupAllowed = State.isSignupAllowed();
      if (!signupAllowed && authTab === 'signup') authTab = 'login';

      const activeServices = st.services.filter((s) => s.active).length;
      const completedJobs = st.bookings.filter((b) => b.status === 'Completed').length;
      const onlinePros = st.technicians.filter((t) => t.status === 'Online').length;

      return `
        <div
          class="min-h-screen w-full flex flex-col lg:flex-row auth-full-bg"
          style="background-image: url('${State.VERIFIED_IMAGES.loginBg}');"
        >
          <!-- Left Split Hero (transparent over crisp, unblurred full-color photo + subtle dark neutral scrim) -->
          <section class="relative lg:w-[48%] text-white p-7 sm:p-10 lg:p-14 flex flex-col justify-between overflow-hidden min-h-[340px] lg:min-h-screen hero-text-shadow">
            <div class="absolute inset-0 hero-neutral-scrim pointer-events-none"></div>

            <!-- Brand Logo -->
            <div class="relative z-10 flex items-center justify-between">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-2xl bg-white text-teal-600 shadow-lg flex items-center justify-center">
                  ${window.FixFlow.logoSVG('w-6 h-6')}
                </div>
                <div>
                  <span class="text-2xl font-extrabold tracking-tight">Fix<span class="text-teal-200">Flow</span></span>
                  <div class="text-[11px] font-medium text-indigo-100/90 -mt-0.5 tracking-wide">HOME SERVICES OS</div>
                </div>
              </div>
              <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full glass-card">
                <span class="w-2 h-2 rounded-full bg-emerald-400 pulse-dot"></span>
                Live Shared State
              </span>
            </div>

            <!-- Headline & Feature Visual -->
            <div class="relative z-10 my-8 lg:my-0 max-w-lg">
              <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.1] tracking-tight">
                Welcome home to effortless care.
              </h1>
              <p class="mt-4 text-sm sm:text-base text-white/90 leading-relaxed">
                Trusted professionals for every corner of your home. Sit back, relax, and let us handle the repairs, cleaning, and upkeep.
              </p>

              <!-- Floating glass stat grid -->
              <div class="grid grid-cols-3 gap-3 mt-8">
                <div class="glass-card rounded-2xl p-3.5">
                  <div class="text-xl sm:text-2xl font-extrabold">${activeServices}</div>
                  <div class="text-[11px] text-indigo-100 font-medium mt-0.5">Live Services</div>
                </div>
                <div class="glass-card rounded-2xl p-3.5">
                  <div class="text-xl sm:text-2xl font-extrabold">${onlinePros}/${st.technicians.length}</div>
                  <div class="text-[11px] text-indigo-100 font-medium mt-0.5">Pros Online</div>
                </div>
                <div class="glass-card rounded-2xl p-3.5">
                  <div class="text-xl sm:text-2xl font-extrabold">${completedJobs + 1240}+</div>
                  <div class="text-[11px] text-indigo-100 font-medium mt-0.5">Jobs Done</div>
                </div>
              </div>
            </div>

            <!-- Hero Preview Card -->
            <div class="relative z-10 hidden sm:flex items-center gap-4 glass-card rounded-2xl p-3.5 max-w-md">
              <img
                src="${State.VERIFIED_IMAGES.hero}"
                alt="Modern home cared by FixFlow"
                class="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/30"
              />
              <div class="text-xs leading-relaxed">
                <div class="font-bold text-white flex items-center gap-1.5">
                  Real-time Sync Active
                  <span class="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-200">localStorage</span>
                </div>
                <p class="text-indigo-100/90 mt-0.5">
                  ${st.bookings.length} bookings, ${(st.tickets || []).length} tickets &amp; ${st.auditLogs.length} audit events shared across 5 logins.
                </p>
              </div>
            </div>
          </section>

          <!-- Right Auth Panel (frosted-glass blur over the same full-bleed background photo) -->
          <section class="relative lg:w-[52%] flex items-center justify-center p-6 sm:p-10 lg:p-12 auth-right-frost overflow-hidden">
            <div class="relative z-10 w-full max-w-lg animate-fade-up">
              <!-- Mode Toggle -->
              <div class="flex items-center justify-between mb-6">
                <div class="hero-text-shadow">
                  <h2 class="text-2xl font-extrabold text-white tracking-tight">
                    ${authTab === 'login' ? 'Sign in to FixFlow' : 'Create Client Account'}
                  </h2>
                  <p class="text-sm text-white/90 font-medium mt-1">
                    ${authTab === 'login' ? 'Enter credentials or click a Quick Demo role below.' : 'Join FixFlow to book trusted home pros.'}
                  </p>
                </div>
              </div>

              ${
                signupAllowed
                  ? `
                <div class="grid grid-cols-2 p-1 auth-tabs-wrap rounded-xl mb-5">
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setTab('login')"
                    class="py-2 text-xs font-bold rounded-lg transition ${authTab === 'login' ? 'auth-tab-active' : 'auth-tab-inactive'}"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setTab('signup')"
                    class="py-2 text-xs font-bold rounded-lg transition ${authTab === 'signup' ? 'auth-tab-active' : 'auth-tab-inactive'}"
                  >
                    Create Account
                  </button>
                </div>
              `
                  : `
                <div class="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-950/55 border border-amber-400/35 text-amber-100 text-xs flex items-center gap-2 backdrop-blur-md">
                  <i data-lucide="lock" class="w-4 h-4 shrink-0 text-amber-300"></i>
                  <span>New client signups are temporarily disabled via Developer Feature Flag.</span>
                </div>
              `
              }

              <!-- Error Box -->
              <div id="auth-error" class="${lastError ? '' : 'hidden'} mb-4 px-3.5 py-2.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-100 text-xs font-medium backdrop-blur-md">
                ${Utils.escapeHtml(lastError)}
              </div>

              ${
                authTab === 'login'
                  ? `
                <form onsubmit="FixFlow.Auth.handleLoginSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-4">
                  <div>
                    <label for="login-email" class="block text-xs font-semibold text-white/90 mb-1.5">Email Address</label>
                    <div class="relative">
                      <i data-lucide="mail" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input
                        id="login-email"
                        type="email"
                        required
                        placeholder="client@fixflow.in"
                        value="client@fixflow.in"
                        class="auth-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label for="login-password" class="block text-xs font-semibold text-white/90 mb-1.5">Password</label>
                    <div class="relative">
                      <i data-lucide="key-round" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input
                        id="login-password"
                        type="${showPassword ? 'text' : 'password'}"
                        required
                        placeholder="Enter password"
                        value="client123"
                        class="auth-input w-full pl-10 pr-10 py-2.5 rounded-xl text-sm"
                      />
                      <button
                        type="button"
                        id="toggle-pwd-btn"
                        onclick="FixFlow.Auth.togglePassword()"
                        class="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition"
                      >
                        <i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    class="auth-submit-btn w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <span>Sign In</span>
                    <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  </button>
                </form>
              `
                  : `
                <form onsubmit="FixFlow.Auth.handleSignupSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5">
                  <div>
                    <label class="block text-xs font-semibold text-white/90 mb-1">Full Name</label>
                    <input id="signup-name" type="text" required placeholder="e.g. Kabir Deshmukh" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label class="block text-xs font-semibold text-white/90 mb-1">Email</label>
                      <input id="signup-email" type="email" required placeholder="you@email.com" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                    </div>
                    <div>
                      <label class="block text-xs font-semibold text-white/90 mb-1">Phone</label>
                      <input id="signup-phone" type="tel" placeholder="+91 98XXX XXXXX" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                    </div>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-white/90 mb-1">Password</label>
                    <input id="signup-password" type="password" required minlength="4" placeholder="At least 4 characters" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                  </div>
                  <button
                    type="submit"
                    class="auth-submit-btn w-full py-2.5 rounded-xl font-bold text-sm"
                  >
                    Create Account &amp; Enter Portal
                  </button>
                </form>
              `
              }

              <!-- 5 Clickable Quick Demo Login Cards -->
              <div class="mt-6">
                <div class="flex items-center justify-between mb-3 hero-text-shadow">
                  <span class="text-xs font-extrabold uppercase tracking-wider text-white/95">Quick Demo Login</span>
                  <span class="text-[11px] font-medium text-white/75">Click card to enter instantly</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-2.5">
                  ${DEMO_ROLES.map(
                    (d, i) => `
                    <button
                      type="button"
                      onclick="FixFlow.Auth.fillAndLogin('${d.role}')"
                      class="group text-left auth-demo-card rounded-2xl p-3 ${i === 4 ? 'sm:col-span-2' : ''}"
                    >
                      <div class="flex items-center gap-2.5">
                        <span class="w-9 h-9 rounded-xl bg-gradient-to-br ${d.accent} bg-opacity-85 opacity-90 text-white flex items-center justify-center shrink-0 shadow-sm ring-1 ring-white/20 group-hover:scale-105 transition">
                          <i data-lucide="${d.icon}" class="w-4 h-4"></i>
                        </span>
                        <div class="min-w-0 flex-1">
                          <div class="text-xs font-extrabold text-white flex items-center justify-between gap-1">
                            <span class="truncate">${d.title}</span>
                            <span
                              onclick="FixFlow.Auth.fillOnly(event, '${d.role}')"
                              title="Fill form only"
                              class="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-white/90 hover:bg-white/25 transition"
                            >Fill</span>
                          </div>
                          <div class="text-[10px] text-white/75 truncate">${d.subtitle}</div>
                        </div>
                      </div>
                      <div class="mt-2.5 pt-2 border-t border-white/15 font-mono-code text-[10px] text-white/80 leading-snug">
                        <div class="truncate">${d.email}</div>
                        <div class="text-white/65">pw: <span class="text-white/95 font-semibold">${d.password}</span></div>
                      </div>
                    </button>
                  `
                  ).join('')}
                </div>
              </div>
            </div>
          </section>
        </div>
      `;
    },
  };

  window.FixFlow.Auth = Auth;
})();
