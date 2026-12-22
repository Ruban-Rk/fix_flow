/**
 * FixFlow — Production Auth, Inline Email OTP Verification, Dynamic Technician KYC Wizard,
 * Separate Tech Sign-In (FF-TECH-XXXX), Company Staff Portal & Role Switcher Badge
 */
window.FixFlow = window.FixFlow || {};
window.FixFlow.TECH_ID_MAILER_URL = 'https://gfyftihbxuhrkrhhstxd.supabase.co/functions/v1/send-tech-id';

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
      techCode: 'FF-TECH-0001',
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

  const STAFF_ROLES = ['admin', 'support', 'developer'];
  const SPECIALTIES = ['AC & Appliances', 'Electrical', 'Plumbing', 'Cleaning', 'Tech Repair'];
  const AC_BRANDS = ['LG', 'Samsung', 'Voltas', 'Daikin', 'IFB', 'Whirlpool'];
  const AC_TOOLS = ['Manifold Gauge', 'Clamp Meter'];
  const VEHICLE_TYPES = ['Bike', 'E-Bike', 'Cycle', 'None'];
  const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  const EMAIL_REDIRECT_URL = 'https://ruban-rk.github.io/fix_flow/';

  // View state
  let authTab = 'login'; // 'login' | 'tech-login' | 'signup' | 'forgot' | 'tech-forgot' | 'tech-created' | 'staff'
  let signupRole = 'client'; // 'client' | 'technician'
  let clientContactMode = 'email'; // 'email' | 'phone'

  // Client OTP state
  let clientOtpSent = false;
  let clientOtpVerified = false;
  let clientOtpCode = ''; // Demo fallback code for Phone OTP only
  let clientPendingOtpEmail = '';

  // Technician Onboarding Step 1 Email & Phone OTP state
  let techStep = 1; // 1 | 2 | 3
  let techEmailOtpSent = false;
  let techEmailOtpVerified = false;
  let techPendingOtpEmail = '';
  let techOtpSent = false;
  let techOtpVerified = false;
  let techOtpCode = '';

  // Newly registered technician confirmation screen data
  let createdTechInfo = null; // { techCode, email, name, user }

  // Tech Sign-In state
  let techLoginForm = { techCode: '', email: '', password: '' };

  let demoExpanded = false;
  let lastError = '';
  let lastSuccess = '';
  let showPassword = false;
  let isSubmitting = false;

  function createEmptyClientForm() {
    return { name: '', email: '', phone: '', password: '', otpInput: '' };
  }

  function createEmptyTechForm() {
    return {
      // Step 1
      name: '',
      email: '',
      emailOtpInput: '',
      phone: '',
      otpInput: '',
      password: '',
      zone: 'Indiranagar Zone',
      emergencyContact: '',
      // Step 2 - Basic KYC
      aadhaarNumber: '',
      panNumber: '',
      drivingLicence: '',
      vehicleType: 'Bike',
      specialties: [],
      yearsExperience: '2',
      // Step 2 - Universal Proof
      resumeFileName: '',
      experienceSummary: '',
      toolKitPhotoName: '',
      bgCheckConsent: false,
      // Step 2 - Dynamic Specialty Proofs
      electrical: {
        licenseNumber: '',
        certFileName: '',
        safetyGearConfirmed: false,
        safetyAck: false,
      },
      ac: {
        certNumber: '',
        certFileName: '',
        brands: [],
        tools: [],
      },
      plumbing: {
        tradeCertFileName: '',
        refName: '',
        refPhone: '',
        repairPhotoName: '',
        toolKitConfirmed: false,
      },
      techRepair: {
        certFileName: '',
        portfolioPhotoName: '',
        esdConfirmed: false,
        privacyPledge: false,
      },
      cleaning: {
        expLetterFileName: '',
        refContact: '',
        beforeAfterPhotoName: '',
        chemicalSafetyAck: false,
      },
      // Step 3 - Payout
      bankHolderName: '',
      bankAccountNumber: '',
      bankIfsc: '',
      upiId: '',
    };
  }

  let clientForm = createEmptyClientForm();
  let techForm = createEmptyTechForm();

  function getSupabase() {
    return window.FixFlow && window.FixFlow.supabase ? window.FixFlow.supabase : null;
  }

  function generate6DigitOtp() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function cleanDigits(val) {
    return String(val || '').replace(/\D/g, '');
  }

  function normalizeEmail(val) {
    return String(val || '').trim().toLowerCase();
  }

  function normalizeTechCode(val) {
    return String(val || '').trim().toUpperCase();
  }

  function setStatusMessage({ error = '', success = '' }) {
    lastError = error;
    lastSuccess = success;
    const errBox = document.getElementById('auth-error');
    const okBox = document.getElementById('auth-success');
    if (errBox) {
      errBox.textContent = error;
      errBox.classList.toggle('hidden', !error);
    }
    if (okBox) {
      okBox.textContent = success;
      okBox.classList.toggle('hidden', !success);
    }
  }

  async function sendTechIdEmail({ email, techCode, name }) {
    // 1) Custom JS mailer hook (e.g. EmailJS / Resend wrapper)
    if (typeof window.FixFlow.sendTechIdEmail === 'function') {
      try {
        const res = await window.FixFlow.sendTechIdEmail({ email, techCode, name });
        if (res && res.ok !== false) return { sent: true, via: 'custom-hook' };
        return { sent: false, error: res?.error || 'Custom mailer rejected request.' };
      } catch (err) {
        return { sent: false, error: err?.message || 'Custom mailer failed.' };
      }
    }

    // 2) Configured Edge Function / webhook endpoint URL
    const mailerUrl = window.FixFlow.TECH_ID_MAILER_URL;
    if (mailerUrl && typeof fetch === 'function') {
      try {
        const resp = await fetch(mailerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, techCode, name }),
        });
        if (resp.ok) return { sent: true, via: 'webhook' };
        return { sent: false, error: `Mailer endpoint returned HTTP ${resp.status}.` };
      } catch (err) {
        return { sent: false, error: err?.message || 'Unable to reach mailer endpoint.' };
      }
    }

    // 3) No mailer configured yet — return hook info cleanly without breaking
    return { sent: false, unconfigured: true };
  }

  async function trySupabaseSignIn(email, password) {
    const sb = getSupabase();
    if (!sb?.auth || typeof sb.auth.signInWithPassword !== 'function') return null;
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data?.user) return null;
      return data.user;
    } catch {
      return null;
    }
  }

  async function trySupabaseSignUp(email, password, metadata) {
    const sb = getSupabase();
    if (!sb?.auth || typeof sb.auth.signUp !== 'function') return null;
    try {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
          data: metadata || {},
        },
      });
      if (error || !data?.user) return null;
      return data.user;
    } catch {
      return null;
    }
  }

  async function trySupabaseEmailOtp(email) {
    const sb = getSupabase();
    if (!sb?.auth || typeof sb.auth.signInWithOtp !== 'function') {
      return { sent: false, error: 'Email OTP service is unavailable right now.' };
    }
    try {
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: EMAIL_REDIRECT_URL },
      });
      if (error) return { sent: false, error: error.message };
      return { sent: true };
    } catch (err) {
      return { sent: false, error: err?.message || 'Unable to send OTP email' };
    }
  }

  async function trySupabaseVerifyEmailOtp(email, token) {
    const sb = getSupabase();
    if (!sb?.auth || typeof sb.auth.verifyOtp !== 'function') {
      return { ok: false, error: 'Invalid or expired OTP for this email.' };
    }
    try {
      const { data, error } = await sb.auth.verifyOtp({
        email,
        token,
        type: 'email',
      });
      if (error || !data) {
        return { ok: false, error: 'Invalid or expired OTP for this email.' };
      }
      return { ok: true, user: data.user || null };
    } catch {
      return { ok: false, error: 'Invalid or expired OTP for this email.' };
    }
  }

  function resolveLocalUser(cleanEmail, cleanPwd) {
    const { State } = window.FixFlow;
    return State.get().users.find(
      (u) =>
        normalizeEmail(u.email) === cleanEmail &&
        (u.password === cleanPwd ||
          (u.fromRemote && ['client', 'technician'].includes(u.role) && !u.password && cleanPwd.length >= 4))
    );
  }

  function resolveUserAfterSupabaseAuth(sbUser, cleanEmail, cleanPwd) {
    const { State } = window.FixFlow;
    const users = State.get().users;
    let user = users.find((u) => u.id === sbUser.id || normalizeEmail(u.email) === cleanEmail);
    if (!user) {
      const metaRole = sbUser.user_metadata?.role || 'client';
      const name = sbUser.user_metadata?.name || cleanEmail.split('@')[0] || 'User';
      user = {
        id: sbUser.id,
        name,
        email: cleanEmail,
        password: cleanPwd,
        role: metaRole,
        phone: sbUser.user_metadata?.phone || '',
        avatarInitials: name.trim().split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 2) || 'US',
        fromRemote: true,
      };
      users.push(user);
    }
    return user;
  }

  function getTechCodeForUser(user) {
    if (!user) return '';
    if (user.techCode) return normalizeTechCode(user.techCode);
    const { State } = window.FixFlow;
    const tech = (State.get().technicians || []).find(
      (t) => t.id === user.techId || normalizeEmail(t.email) === normalizeEmail(user.email)
    );
    if (tech?.techCode) return normalizeTechCode(tech.techCode);
    if (normalizeEmail(user.email) === 'tech@fixflow.in') return 'FF-TECH-0001';
    return '';
  }

  async function findRegisteredAccount(email, role) {
    const { State } = window.FixFlow;
    const cleanEmail = normalizeEmail(email);
    const localMatch = (State.get().users || []).find(
      (u) => normalizeEmail(u.email) === cleanEmail && (!role || u.role === role)
    );
    if (localMatch) return localMatch;

    const sb = getSupabase();
    if (!sb || typeof sb.from !== 'function') return null;
    try {
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .ilike('email', cleanEmail);
      if (error || !Array.isArray(data) || !data.length) return null;
      const row = data.find((r) => !role || r.role === role);
      if (!row) return null;
      return {
        id: row.id,
        name: row.name || cleanEmail.split('@')[0],
        email: normalizeEmail(row.email),
        role: row.role,
        techId: row.technician_id || row.id,
        techCode: row.technician_id ? normalizeTechCode(row.technician_id) : '',
        fromRemote: true,
      };
    } catch {
      return null;
    }
  }

  function validateTechStep(step) {
    const f = techForm;
    if (step === 1) {
      if (!f.name.trim()) return 'Please enter your full name.';
      const cleanEmail = normalizeEmail(f.email);
      if (!cleanEmail || !cleanEmail.includes('@')) return 'Please enter a valid email address.';
      if (!techEmailOtpVerified || techPendingOtpEmail !== cleanEmail) {
        return 'Please verify your email address via OTP to continue.';
      }
      const phoneDigits = cleanDigits(f.phone);
      if (phoneDigits.length !== 10) return 'Enter a valid 10-digit mobile number.';
      if (!techOtpVerified) return 'Please verify your mobile number via OTP to continue.';
      if (!f.password || f.password.length < 6) return 'Password must be at least 6 characters.';
      if (!f.zone.trim()) return 'Please enter your preferred service zone.';
      if (cleanDigits(f.emergencyContact).length !== 10) return 'Enter a valid 10-digit emergency contact number.';
      return '';
    }
    if (step === 2) {
      if (cleanDigits(f.aadhaarNumber).length !== 12) return 'Enter a valid 12-digit Aadhaar number.';
      const pan = (f.panNumber || '').trim().toUpperCase();
      if (!PAN_REGEX.test(pan)) return 'Enter a valid PAN number (format: ABCDE1234F).';
      if (['Bike', 'E-Bike'].includes(f.vehicleType) && !f.drivingLicence.trim()) {
        return 'Driving Licence number is required for Bike / E-Bike.';
      }
      if (!f.specialties.length) return 'Select at least one service specialty.';
      if (!f.resumeFileName && !f.experienceSummary.trim()) {
        return 'Upload your Resume or provide a brief experience summary.';
      }
      if (!f.toolKitPhotoName) return 'Please attach a Basic Tool Kit photo.';
      if (!f.bgCheckConsent) return 'Background Check / Police Verification consent is required.';

      if (f.specialties.includes('Electrical')) {
        if (!f.electrical.licenseNumber.trim() && !f.electrical.certFileName) {
          return 'Electrical: Provide Wireman/ITI License number or upload certificate.';
        }
        if (!f.electrical.safetyGearConfirmed) {
          return 'Electrical: Confirm insulated gloves & multimeter safety gear.';
        }
        if (!f.electrical.safetyAck) {
          return 'Electrical: Acknowledge the electrical safety pledge.';
        }
      }
      if (f.specialties.includes('AC & Appliances')) {
        if (!f.ac.certNumber.trim() && !f.ac.certFileName) {
          return 'AC & Appliances: Provide HVAC/Appliance certificate number or upload file.';
        }
        if (!f.ac.brands.length) {
          return 'AC & Appliances: Select at least one brand you have worked on.';
        }
        if (!f.ac.tools.length) {
          return 'AC & Appliances: Confirm at least one required diagnostic tool.';
        }
      }
      if (f.specialties.includes('Plumbing')) {
        const hasCert = Boolean(f.plumbing.tradeCertFileName);
        const hasRef = Boolean(f.plumbing.refName.trim()) && cleanDigits(f.plumbing.refPhone).length === 10;
        if (!hasCert && !hasRef) {
          return 'Plumbing: Upload a Trade Certificate OR provide a past work reference (Name + 10-digit Phone).';
        }
        if (!f.plumbing.repairPhotoName) {
          return 'Plumbing: Attach a Before/After repair photo.';
        }
        if (!f.plumbing.toolKitConfirmed) {
          return 'Plumbing: Confirm pipe/sealant tool kit availability.';
        }
      }
      if (f.specialties.includes('Tech Repair')) {
        if (!f.techRepair.certFileName && !f.techRepair.portfolioPhotoName) {
          return 'Tech Repair: Upload a Repair Auth Certificate OR Portfolio/Past Repair photo.';
        }
        if (!f.techRepair.esdConfirmed) {
          return 'Tech Repair: Confirm ESD-safe tool kit availability.';
        }
        if (!f.techRepair.privacyPledge) {
          return 'Tech Repair: Accept the customer data privacy pledge.';
        }
      }
      if (f.specialties.includes('Cleaning')) {
        if (!f.cleaning.expLetterFileName && !f.cleaning.refContact.trim()) {
          return 'Cleaning: Upload a previous agency/experience letter OR provide a reference contact.';
        }
        if (!f.cleaning.beforeAfterPhotoName) {
          return 'Cleaning: Attach a Before/After cleaning photo.';
        }
        if (!f.cleaning.chemicalSafetyAck) {
          return 'Cleaning: Acknowledge the chemical safety guidelines.';
        }
      }
      return '';
    }
    if (step === 3) {
      if (!f.bankHolderName.trim()) return 'Enter bank account holder name.';
      const acctDigits = cleanDigits(f.bankAccountNumber);
      if (acctDigits.length < 9 || acctDigits.length > 18) return 'Enter a valid bank account number (9–18 digits).';
      const ifsc = (f.bankIfsc || '').trim().toUpperCase();
      if (!IFSC_REGEX.test(ifsc)) return 'Enter a valid IFSC code (e.g. HDFC0001234).';
      return '';
    }
    return '';
  }

  function buildSpecialtyProofsJson() {
    const f = techForm;
    const out = {};
    if (f.specialties.includes('Electrical')) out.electrical = { ...f.electrical };
    if (f.specialties.includes('AC & Appliances')) out.ac_appliances = { ...f.ac };
    if (f.specialties.includes('Plumbing')) out.plumbing = { ...f.plumbing };
    if (f.specialties.includes('Tech Repair')) out.tech_repair = { ...f.techRepair };
    if (f.specialties.includes('Cleaning')) out.cleaning = { ...f.cleaning };
    return out;
  }

  const Auth = {
    DEMO_ROLES,

    // Synchronous local/demo login preserved for backward compatibility
    login(email, password) {
      const { State } = window.FixFlow;
      const cleanEmail = normalizeEmail(email);
      const cleanPwd = password || '';

      if (!cleanEmail || !cleanPwd) {
        return { ok: false, error: 'Please enter both email and password.' };
      }
      const user = resolveLocalUser(cleanEmail, cleanPwd);
      if (!user) {
        State.recordEvent({
          role: 'system',
          actor: cleanEmail,
          category: 'AUTH',
          action: 'LOGIN_FAILED',
          details: `Invalid login attempt for ${cleanEmail}.`,
          level: 'error',
        });
        return { ok: false, error: 'Invalid email or password. Try Demo Quick Access below!' };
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
      lastSuccess = '';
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
      const sb = getSupabase();
      if (sb?.auth && typeof sb.auth.signOut === 'function') {
        sb.auth.signOut().catch(() => {});
      }
      State.setSession(null);
      authTab = 'login';
      lastError = '';
      lastSuccess = '';
      App.closeDrawer();
      App.closeModal();
      App.showToast('Signed out successfully', 'info');
      App.render();
    },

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
      lastSuccess = '';
      if (tab === 'signup') {
        techStep = 1;
      }
      window.FixFlow.App.render();
    },

    setSignupRole(role) {
      signupRole = role === 'technician' ? 'technician' : 'client';
      lastError = '';
      lastSuccess = '';
      window.FixFlow.App.render();
    },

    setClientContactMode(mode) {
      clientContactMode = mode === 'phone' ? 'phone' : 'email';
      clientOtpSent = false;
      clientOtpVerified = false;
      clientOtpCode = '';
      clientPendingOtpEmail = '';
      clientForm.otpInput = '';
      lastError = '';
      lastSuccess = '';
      window.FixFlow.App.render();
    },

    toggleDemoAccess() {
      demoExpanded = !demoExpanded;
      window.FixFlow.App.render();
    },

    togglePassword(inputId = 'login-password', btnId = 'toggle-pwd-btn') {
      showPassword = !showPassword;
      const inp = document.getElementById(inputId);
      if (inp) inp.type = showPassword ? 'text' : 'password';
      const iconBtn = document.getElementById(btnId);
      if (iconBtn) {
        iconBtn.innerHTML = `<i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
        window.lucide?.createIcons();
      }
    },

    copyTechCode(code) {
      try {
        navigator.clipboard?.writeText(code);
      } catch {}
      window.FixFlow.App.showToast(`Copied ${code}!`, 'success');
    },

    enterCreatedTechPortal() {
      if (!createdTechInfo?.user) return;
      window.FixFlow.State.setSession(createdTechInfo.user);
      createdTechInfo = null;
      window.FixFlow.App.render();
    },

    // --- Client Form Helpers ---
    updateClientField(field, value) {
      if (field === 'email') {
        const hadOtpState = clientOtpSent || clientOtpVerified || Boolean(clientPendingOtpEmail);
        clientForm.email = value;
        if (hadOtpState && normalizeEmail(value) !== clientPendingOtpEmail) {
          clientPendingOtpEmail = '';
          clientOtpSent = false;
          clientOtpVerified = false;
          clientOtpCode = '';
          clientForm.otpInput = '';
          lastError = '';
          lastSuccess = '';
          window.FixFlow.App.render();
        }
        return;
      }
      if (field === 'phone') {
        const hadOtpState = clientOtpSent || clientOtpVerified;
        clientForm.phone = value;
        if (hadOtpState) {
          clientOtpSent = false;
          clientOtpVerified = false;
          clientOtpCode = '';
          clientForm.otpInput = '';
          lastError = '';
          lastSuccess = '';
          window.FixFlow.App.render();
        }
        return;
      }
      clientForm[field] = value;
    },

    async sendClientOtp() {
      const { App } = window.FixFlow;
      if (clientContactMode === 'email') {
        const email = normalizeEmail(clientForm.email);
        if (!email || !email.includes('@')) {
          setStatusMessage({ error: 'Enter a valid email address first.' });
          return;
        }
        const res = await trySupabaseEmailOtp(email);
        clientPendingOtpEmail = email;
        clientOtpSent = true;
        clientOtpVerified = false;
        clientOtpCode = '';
        clientForm.otpInput = '';
        if (res.sent) {
          setStatusMessage({ success: `OTP sent to ${email}. Enter the 6-digit code below.` });
          App.showToast(`OTP sent to ${email}`, 'success');
        } else {
          setStatusMessage({ error: res.error || `Unable to send OTP to ${email}.` });
          App.showToast('Failed to send OTP email', 'warning');
        }
        App.render();
      } else {
        const digits = cleanDigits(clientForm.phone);
        if (digits.length !== 10) {
          setStatusMessage({ error: 'Enter a valid 10-digit mobile number first.' });
          return;
        }
        clientOtpCode = generate6DigitOtp();
        clientOtpSent = true;
        clientOtpVerified = false;
        clientForm.otpInput = '';
        setStatusMessage({ success: `OTP sent to +91 ${digits}. Enter the 6-digit code below (SMS demo code: ${clientOtpCode}).` });
        App.showToast(`OTP sent! Demo code: ${clientOtpCode}`, 'info');
        App.render();
      }
    },

    async verifyClientOtp() {
      const { App } = window.FixFlow;
      if (!clientOtpSent) {
        setStatusMessage({ error: 'Click Send OTP first.' });
        return;
      }
      const entered = (clientForm.otpInput || '').trim();
      if (clientContactMode === 'email') {
        const currentEmail = normalizeEmail(clientForm.email);
        if (!clientPendingOtpEmail || currentEmail !== clientPendingOtpEmail) {
          clientPendingOtpEmail = '';
          clientOtpSent = false;
          clientOtpVerified = false;
          clientForm.otpInput = '';
          setStatusMessage({ error: 'Email changed. Please click Send OTP again.' });
          App.render();
          return;
        }
        if (entered.length !== 6) {
          setStatusMessage({ error: 'Enter the 6-digit OTP sent to your email.' });
          return;
        }
        const res = await trySupabaseVerifyEmailOtp(clientPendingOtpEmail, entered);
        if (!res.ok) {
          clientOtpVerified = false;
          setStatusMessage({ error: 'Invalid or expired OTP for this email.' });
          App.showToast('Invalid or expired OTP', 'error');
          App.render();
          return;
        }
        clientOtpVerified = true;
        setStatusMessage({ success: `✓ Email verified for ${clientPendingOtpEmail}!` });
        App.showToast('Email Verified!', 'success');
        App.render();
        return;
      }

      // Phone OTP mode
      if (entered !== clientOtpCode) {
        clientOtpVerified = false;
        setStatusMessage({ error: 'Invalid 6-digit OTP. Please check and try again.' });
        return;
      }
      clientOtpVerified = true;
      setStatusMessage({ success: 'Phone number verified successfully!' });
      App.showToast('Phone verified!', 'success');
      App.render();
    },

    // --- Technician Form Helpers ---
    updateTechField(field, value) {
      if (field === 'email') {
        const hadOtpState = techEmailOtpSent || techEmailOtpVerified || Boolean(techPendingOtpEmail);
        techForm.email = value;
        if (hadOtpState && normalizeEmail(value) !== techPendingOtpEmail) {
          techPendingOtpEmail = '';
          techEmailOtpSent = false;
          techEmailOtpVerified = false;
          techForm.emailOtpInput = '';
          lastError = '';
          lastSuccess = '';
          window.FixFlow.App.render();
        }
        return;
      }
      if (field === 'phone') {
        const hadOtpState = techOtpSent || techOtpVerified;
        techForm.phone = value;
        if (hadOtpState) {
          techOtpSent = false;
          techOtpVerified = false;
          techOtpCode = '';
          techForm.otpInput = '';
          lastError = '';
          lastSuccess = '';
          window.FixFlow.App.render();
        }
        return;
      }
      techForm[field] = value;
    },

    updateTechLoginField(field, value) {
      techLoginForm[field] = value;
    },

    updateTechNested(section, field, value) {
      if (techForm[section]) techForm[section][field] = value;
    },

    updateTechFile(section, field, inputEl) {
      const file = inputEl?.files?.[0];
      const name = file ? file.name : '';
      if (section) techForm[section][field] = name;
      else techForm[field] = name;
      const label = document.getElementById(`file-lbl-${section || 'root'}-${field}`);
      if (label) label.textContent = name || 'No file chosen';
    },

    toggleTechSpecialty(spec) {
      const list = techForm.specialties;
      const idx = list.indexOf(spec);
      if (idx === -1) list.push(spec);
      else list.splice(idx, 1);
      lastError = '';
      window.FixFlow.App.render();
    },

    toggleTechArrayItem(section, field, val) {
      const arr = techForm[section][field];
      const idx = arr.indexOf(val);
      if (idx === -1) arr.push(val);
      else arr.splice(idx, 1);
    },

    setTechVehicle(val) {
      techForm.vehicleType = val;
      window.FixFlow.App.render();
    },

    async sendTechEmailOtp() {
      const { App } = window.FixFlow;
      const email = normalizeEmail(techForm.email);
      if (!email || !email.includes('@')) {
        setStatusMessage({ error: 'Enter a valid email address first.' });
        return;
      }
      const res = await trySupabaseEmailOtp(email);
      techPendingOtpEmail = email;
      techEmailOtpSent = true;
      techEmailOtpVerified = false;
      techForm.emailOtpInput = '';
      if (res.sent) {
        setStatusMessage({ success: `OTP sent to ${email}. Enter the 6-digit code below.` });
        App.showToast(`OTP sent to ${email}`, 'success');
      } else {
        setStatusMessage({ error: res.error || `Unable to send OTP to ${email}.` });
        App.showToast('Failed to send OTP email', 'warning');
      }
      App.render();
    },

    async verifyTechEmailOtp() {
      const { App } = window.FixFlow;
      if (!techEmailOtpSent) {
        setStatusMessage({ error: 'Click Send OTP first.' });
        return;
      }
      const currentEmail = normalizeEmail(techForm.email);
      if (!techPendingOtpEmail || currentEmail !== techPendingOtpEmail) {
        techPendingOtpEmail = '';
        techEmailOtpSent = false;
        techEmailOtpVerified = false;
        techForm.emailOtpInput = '';
        setStatusMessage({ error: 'Email changed. Please click Send OTP again.' });
        App.render();
        return;
      }
      const entered = (techForm.emailOtpInput || '').trim();
      if (entered.length !== 6) {
        setStatusMessage({ error: 'Enter the 6-digit OTP sent to your email.' });
        return;
      }
      const res = await trySupabaseVerifyEmailOtp(techPendingOtpEmail, entered);
      if (!res.ok) {
        techEmailOtpVerified = false;
        setStatusMessage({ error: 'Invalid or expired OTP for this email.' });
        App.showToast('Invalid or expired OTP', 'error');
        App.render();
        return;
      }
      techEmailOtpVerified = true;
      setStatusMessage({ success: `✓ Email verified for ${techPendingOtpEmail}!` });
      App.showToast('Email Verified!', 'success');
      App.render();
    },

    sendTechOtp() {
      const { App } = window.FixFlow;
      const digits = cleanDigits(techForm.phone);
      if (digits.length !== 10) {
        setStatusMessage({ error: 'Enter a valid 10-digit mobile number to send OTP.' });
        return;
      }
      techOtpCode = generate6DigitOtp();
      techOtpSent = true;
      techOtpVerified = false;
      techForm.otpInput = '';
      setStatusMessage({ success: `OTP sent to +91 ${digits} (SMS demo code: ${techOtpCode}).` });
      App.showToast(`OTP sent! Demo code: ${techOtpCode}`, 'info');
      App.render();
    },

    verifyTechOtp() {
      const { App } = window.FixFlow;
      if (!techOtpSent) {
        setStatusMessage({ error: 'Send OTP to your phone first.' });
        return;
      }
      if (techForm.otpInput.trim() !== techOtpCode) {
        setStatusMessage({ error: 'Incorrect 6-digit OTP.' });
        return;
      }
      techOtpVerified = true;
      setStatusMessage({ success: 'Phone verified! Complete the remaining fields.' });
      App.showToast('Phone verified!', 'success');
      App.render();
    },

    nextTechStep() {
      const err = validateTechStep(techStep);
      if (err) {
        setStatusMessage({ error: err });
        window.FixFlow.App.showToast(err, 'warning');
        return;
      }
      lastError = '';
      lastSuccess = '';
      techStep = Math.min(3, techStep + 1);
      window.FixFlow.App.render();
    },

    prevTechStep() {
      lastError = '';
      lastSuccess = '';
      techStep = Math.max(1, techStep - 1);
      window.FixFlow.App.render();
    },

    // --- Submit Handlers ---
    async handleLoginSubmit(ev) {
      ev.preventDefault();
      if (isSubmitting) return;
      const { State, App } = window.FixFlow;
      const email = normalizeEmail(document.getElementById('login-email')?.value);
      const password = document.getElementById('login-password')?.value || '';
      if (!email || !password) {
        setStatusMessage({ error: 'Please enter both email and password.' });
        return;
      }
      isSubmitting = true;

      const sbUser = await trySupabaseSignIn(email, password);
      if (sbUser) {
        const user = resolveUserAfterSupabaseAuth(sbUser, email, password);
        State.setSession(user);
        State.recordEvent({
          role: user.role,
          actor: user.name,
          category: 'AUTH',
          action: 'LOGIN_SUCCESS',
          details: `${user.name} signed in via Supabase Auth.`,
          level: 'success',
        });
        isSubmitting = false;
        lastError = '';
        lastSuccess = '';
        App.showToast(`Welcome back, ${user.name}!`, 'success');
        App.render();
        return;
      }

      const res = Auth.login(email, password);
      isSubmitting = false;
      if (!res.ok) {
        setStatusMessage({ error: res.error });
        App.showToast(res.error, 'error');
        return;
      }
      App.showToast(`Welcome back, ${res.user.name}!`, 'success');
      App.render();
    },

    async handleTechLoginSubmit(ev) {
      ev.preventDefault();
      if (isSubmitting) return;
      const { State, App } = window.FixFlow;
      const techCode = normalizeTechCode(document.getElementById('tech-login-code')?.value || techLoginForm.techCode);
      const email = normalizeEmail(document.getElementById('tech-login-email')?.value || techLoginForm.email);
      const password = document.getElementById('tech-login-password')?.value || techLoginForm.password;

      if (!techCode || !email || !password) {
        setStatusMessage({ error: 'Please enter Technician ID, Email Address, and Password.' });
        return;
      }
      isSubmitting = true;

      let user = null;
      const sbUser = await trySupabaseSignIn(email, password);
      if (sbUser) {
        user = resolveUserAfterSupabaseAuth(sbUser, email, password);
      } else {
        user = resolveLocalUser(email, password);
      }
      isSubmitting = false;

      if (!user || user.role !== 'technician') {
        setStatusMessage({ error: 'No matching Technician account found for those credentials.' });
        App.showToast('Invalid technician credentials.', 'error');
        return;
      }

      const expectedCode = getTechCodeForUser(user);
      if (!expectedCode || expectedCode !== techCode) {
        setStatusMessage({ error: 'Technician ID does not match this email account.' });
        App.showToast('Technician ID mismatch.', 'error');
        return;
      }

      State.setSession(user);
      State.recordEvent({
        role: 'technician',
        actor: user.name,
        category: 'AUTH',
        action: 'TECH_LOGIN_SUCCESS',
        details: `${user.name} (${expectedCode}) signed into Technician Portal.`,
        level: 'success',
      });
      techLoginForm = { techCode: '', email: '', password: '' };
      lastError = '';
      lastSuccess = '';
      App.showToast(`Welcome, ${user.name} (${expectedCode})!`, 'success');
      App.render();
    },

    async handleStaffLoginSubmit(ev) {
      ev.preventDefault();
      if (isSubmitting) return;
      const { State, App } = window.FixFlow;
      const email = normalizeEmail(document.getElementById('staff-email')?.value);
      const password = document.getElementById('staff-password')?.value || '';
      if (!email || !password) {
        setStatusMessage({ error: 'Please enter your company email and password.' });
        return;
      }
      isSubmitting = true;

      let user = null;
      const sbUser = await trySupabaseSignIn(email, password);
      if (sbUser) {
        user = resolveUserAfterSupabaseAuth(sbUser, email, password);
      } else {
        user = resolveLocalUser(email, password);
      }
      isSubmitting = false;

      if (!user) {
        setStatusMessage({ error: 'Invalid staff credentials.' });
        App.showToast('Invalid staff credentials.', 'error');
        return;
      }
      if (!STAFF_ROLES.includes(user.role)) {
        const msg = 'Access denied: Only Admin, Support, and Developer accounts can sign in here.';
        setStatusMessage({ error: msg });
        App.showToast('Staff access only', 'error');
        return;
      }

      State.setSession(user);
      State.recordEvent({
        role: user.role,
        actor: user.name,
        category: 'AUTH',
        action: 'STAFF_LOGIN_SUCCESS',
        details: `${user.name} signed into Company Staff Portal (${user.role.toUpperCase()}).`,
        level: 'success',
      });
      lastError = '';
      lastSuccess = '';
      App.showToast(`Staff Portal: Welcome, ${user.name}!`, 'success');
      App.render();
    },

    async handleForgotSubmit(ev) {
      ev.preventDefault();
      const { App } = window.FixFlow;
      const email = normalizeEmail(document.getElementById('forgot-email')?.value);
      if (!email || !email.includes('@')) {
        setStatusMessage({ error: 'Enter a valid email address.' });
        return;
      }

      // Verify a registered client account exists before calling Supabase Auth
      const existing = await findRegisteredAccount(email, 'client');
      if (!existing) {
        setStatusMessage({ error: 'No client account found with that email address.' });
        App.showToast('No client account found.', 'warning');
        return;
      }

      const sb = getSupabase();
      if (sb?.auth && typeof sb.auth.resetPasswordForEmail === 'function') {
        try {
          const { error } = await sb.auth.resetPasswordForEmail(email, {
            redirectTo: EMAIL_REDIRECT_URL,
          });
          if (error) {
            setStatusMessage({ error: error.message });
            return;
          }
        } catch (err) {
          setStatusMessage({ error: err?.message || 'Unable to send reset email right now.' });
          return;
        }
      }
      setStatusMessage({ success: `Password reset link sent to ${email}. Please check your inbox.` });
      App.showToast('Password reset email sent!', 'success');
    },

    async handleTechForgotSubmit(ev) {
      ev.preventDefault();
      const { App } = window.FixFlow;
      const techCode = normalizeTechCode(document.getElementById('tech-forgot-code')?.value);
      const email = normalizeEmail(document.getElementById('tech-forgot-email')?.value);
      if (!techCode || !email || !email.includes('@')) {
        setStatusMessage({ error: 'Enter both your Technician ID and registered Email Address.' });
        return;
      }

      const existing = await findRegisteredAccount(email, 'technician');
      const expectedCode = existing ? getTechCodeForUser(existing) : '';
      if (!existing || !expectedCode || expectedCode !== techCode) {
        setStatusMessage({ error: 'No technician account matches that Technician ID and email.' });
        App.showToast('Technician record not found.', 'warning');
        return;
      }

      const sb = getSupabase();
      if (sb?.auth && typeof sb.auth.resetPasswordForEmail === 'function') {
        try {
          const { error } = await sb.auth.resetPasswordForEmail(email, {
            redirectTo: EMAIL_REDIRECT_URL,
          });
          if (error) {
            setStatusMessage({ error: error.message });
            return;
          }
        } catch (err) {
          setStatusMessage({ error: err?.message || 'Unable to send reset email right now.' });
          return;
        }
      }
      setStatusMessage({ success: `Password reset link sent to ${email} for ${techCode}.` });
      App.showToast('Password reset email sent!', 'success');
    },

    async handleTechForgotIdSubmit(ev) {
      ev.preventDefault();
      if (isSubmitting) return;
      const { State, App } = window.FixFlow;
      const email = normalizeEmail(document.getElementById('tech-forgot-id-email')?.value);
      const password = document.getElementById('tech-forgot-id-password')?.value || '';

      if (!email || !email.includes('@') || !password) {
        setStatusMessage({ error: 'Enter both your registered email address and password.' });
        return;
      }

      isSubmitting = true;

      // (a) Verify a technician account exists for this email
      const account = await findRegisteredAccount(email, 'technician');
      if (!account) {
        isSubmitting = false;
        setStatusMessage({ error: 'No technician account found with that email address.' });
        App.showToast('No technician account found.', 'warning');
        return;
      }

      // (b) Verify password matches this specific technician account
      let passwordValid = false;
      let sbUser = null;
      const sb = getSupabase();
      if (sb?.auth && typeof sb.auth.signInWithPassword === 'function') {
        sbUser = await trySupabaseSignIn(email, password);
        if (sbUser) {
          const sbRole = sbUser.user_metadata?.role;
          if (!sbRole || sbRole === 'technician' || account.id === sbUser.id) {
            passwordValid = true;
          }
        }
      }
      if (!passwordValid) {
        const localUser = (State.get().users || []).find(
          (u) => normalizeEmail(u.email) === email && u.role === 'technician'
        );
        if (localUser && localUser.password && localUser.password === password) {
          passwordValid = true;
        }
      }

      if (!passwordValid) {
        isSubmitting = false;
        setStatusMessage({ error: 'Incorrect password for this technician account.' });
        App.showToast('Incorrect password.', 'error');
        return;
      }

      // (c) Resolve technician_id and deliver via email helper
      const techCode = getTechCodeForUser(account) || getTechCodeForUser(sbUser);
      if (!techCode) {
        isSubmitting = false;
        setStatusMessage({ error: 'No Technician ID is linked to this account yet. Contact Support.' });
        return;
      }

      const mailRes = await sendTechIdEmail({
        email,
        techCode,
        name: account.name || 'Technician',
      });
      isSubmitting = false;

      State.recordEvent({
        role: 'technician',
        actor: account.name || email,
        category: 'AUTH',
        action: 'TECH_ID_RECOVERY',
        details: `Verified credentials & processed Technician ID recovery (${techCode}) for ${email}.`,
        level: 'info',
      });

      if (mailRes.sent) {
        setStatusMessage({
          success: `Your Technician ID has been sent to ${email}. Please check your inbox.`,
        });
        App.showToast('Technician ID sent to your email!', 'success');
      } else if (mailRes.unconfigured) {
        setStatusMessage({
          success: `Verified! Email delivery hook ready for ${email} (configure window.FixFlow.TECH_ID_MAILER_URL or window.FixFlow.sendTechIdEmail for live Edge Function / EmailJS dispatch).`,
        });
        App.showToast('Credentials verified — mailer hook ready.', 'info');
      } else {
        setStatusMessage({
          error: mailRes.error || 'Verified, but unable to send the email right now.',
        });
        App.showToast('Email delivery failed.', 'warning');
      }
    },

    async handleClientSignupSubmit(ev) {
      ev.preventDefault();
      const { State, App } = window.FixFlow;
      if (!State.isSignupAllowed()) {
        App.showToast('New signups are currently disabled by Developer Ops.', 'warning');
        return;
      }
      const name = clientForm.name.trim();
      const password = clientForm.password || '';
      const email = normalizeEmail(clientForm.email);
      const phoneDigits = cleanDigits(clientForm.phone);

      if (!clientOtpVerified) {
        setStatusMessage({
          error:
            clientContactMode === 'email'
              ? 'Please verify your email first before creating your account.'
              : 'Please verify your mobile OTP first before creating your account.',
        });
        App.showToast('Please verify first.', 'warning');
        return;
      }
      if (!name) {
        setStatusMessage({ error: 'Please enter your full name.' });
        return;
      }
      if (password.length < 6) {
        setStatusMessage({ error: 'Password must be at least 6 characters.' });
        return;
      }
      if (clientContactMode === 'email' && (!email || !email.includes('@') || email !== clientPendingOtpEmail)) {
        setStatusMessage({ error: 'Please verify your email first before creating your account.' });
        return;
      }
      if (clientContactMode === 'phone' && phoneDigits.length !== 10) {
        setStatusMessage({ error: 'Enter a valid 10-digit mobile number.' });
        return;
      }

      const finalEmail = email || `${phoneDigits}@phone.fixflow.in`;
      const finalPhone = phoneDigits ? `+91 ${phoneDigits}` : '';

      const sbUser = await trySupabaseSignUp(finalEmail, password, { name, role: 'client', phone: finalPhone });
      const res = State.registerClient({
        id: sbUser?.id,
        name,
        email: finalEmail,
        password,
        phone: finalPhone,
      });
      if (!res.ok) {
        setStatusMessage({ error: res.error });
        return;
      }
      clientForm = createEmptyClientForm();
      clientOtpSent = false;
      clientOtpVerified = false;
      clientOtpCode = '';
      clientPendingOtpEmail = '';
      State.setSession(res.user);
      App.showToast(`Account created! Welcome to FixFlow, ${res.user.name}.`, 'success');
      App.render();
    },

    async handleTechSignupSubmit(ev) {
      ev.preventDefault();
      const { State, App } = window.FixFlow;
      if (!State.isSignupAllowed()) {
        App.showToast('New signups are currently disabled by Developer Ops.', 'warning');
        return;
      }
      const step1Err = validateTechStep(1);
      if (step1Err) {
        techStep = 1;
        setStatusMessage({ error: step1Err });
        App.render();
        return;
      }
      const err = validateTechStep(3);
      if (err) {
        setStatusMessage({ error: err });
        App.showToast(err, 'warning');
        return;
      }

      const f = techForm;
      const email = normalizeEmail(f.email);
      const phone = `+91 ${cleanDigits(f.phone)}`;
      const sbUser = await trySupabaseSignUp(email, f.password, {
        name: f.name.trim(),
        role: 'technician',
        phone,
      });

      const res = State.registerTechnician({
        id: sbUser?.id,
        name: f.name.trim(),
        email,
        password: f.password,
        phone,
        zone: f.zone.trim(),
        kyc: {
          emergencyContact: f.emergencyContact.trim(),
          aadhaarNumber: cleanDigits(f.aadhaarNumber),
          panNumber: f.panNumber.trim().toUpperCase(),
          drivingLicence: f.drivingLicence.trim() || null,
          vehicleType: f.vehicleType,
          specialties: [...f.specialties],
          yearsExperience: Number(f.yearsExperience) || 0,
          resumeUrl: f.resumeFileName || null,
          experienceSummary: f.experienceSummary.trim(),
          toolKitPhotoUrl: f.toolKitPhotoName || null,
          bgCheckConsent: f.bgCheckConsent,
          specialtyProofs: buildSpecialtyProofsJson(),
          bankHolderName: f.bankHolderName.trim(),
          bankAccountNumber: cleanDigits(f.bankAccountNumber),
          bankIfsc: f.bankIfsc.trim().toUpperCase(),
          upiId: f.upiId.trim() || null,
        },
      });
      if (!res.ok) {
        setStatusMessage({ error: res.error });
        return;
      }

      const generatedCode = res.techCode || res.user.techCode || 'FF-TECH-XXXX';
      createdTechInfo = {
        techCode: generatedCode,
        email,
        name: res.user.name,
        user: res.user,
      };
      techForm = createEmptyTechForm();
      techStep = 1;
      techEmailOtpSent = false;
      techEmailOtpVerified = false;
      techPendingOtpEmail = '';
      techOtpSent = false;
      techOtpVerified = false;
      authTab = 'tech-created';
      lastError = '';
      lastSuccess = '';
      App.showToast(`Application submitted! Save your ID: ${generatedCode}`, 'success');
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
      const demo = DEMO_ROLES.find((d) => d.role === role);
      if (!demo) return;
      if (role === 'technician') {
        techLoginForm = { techCode: demo.techCode || 'FF-TECH-0001', email: demo.email, password: demo.password };
        authTab = 'tech-login';
        window.FixFlow.App.render();
        window.FixFlow.App.showToast(`Filled ${demo.title} credentials`, 'info');
        return;
      }
      authTab = 'login';
      const emailEl = document.getElementById('login-email');
      const pwdEl = document.getElementById('login-password');
      if (emailEl && pwdEl) {
        emailEl.value = demo.email;
        pwdEl.value = demo.password;
        window.FixFlow.App.showToast(`Filled ${demo.title} credentials`, 'info');
      }
    },

    // --- Render Helpers for Dynamic Specialty Proof Cards ---
    renderSpecialtyProofCards() {
      const { Utils } = window.FixFlow;
      const f = techForm;
      if (!f.specialties.length) return '';

      const cards = [];
      if (f.specialties.includes('Electrical')) {
        cards.push(`
          <div class="rounded-xl bg-amber-950/35 border border-amber-400/30 p-3 space-y-2.5">
            <div class="text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <i data-lucide="zap" class="w-3.5 h-3.5"></i> Electrical Proof
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Wireman / ITI License No."
                value="${Utils.escapeHtml(f.electrical.licenseNumber)}"
                oninput="FixFlow.Auth.updateTechNested('electrical', 'licenseNumber', this.value)"
                class="auth-input w-full px-3 py-2 rounded-lg text-xs"
              />
              <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
                <span id="file-lbl-electrical-certFileName" class="truncate text-white/80">${f.electrical.certFileName || 'Upload Cert (opt)'}</span>
                <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0 text-amber-300"></i>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" class="hidden" onchange="FixFlow.Auth.updateTechFile('electrical', 'certFileName', this)" />
              </label>
            </div>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.electrical.safetyGearConfirmed ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('electrical', 'safetyGearConfirmed', this.checked)" class="mt-0.5 accent-emerald-400" />
              <span>I carry insulated gloves &amp; a calibrated multimeter.</span>
            </label>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.electrical.safetyAck ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('electrical', 'safetyAck', this.checked)" class="mt-0.5 accent-emerald-400" />
              <span>I acknowledge FixFlow electrical safety standards.</span>
            </label>
          </div>
        `);
      }

      if (f.specialties.includes('AC & Appliances')) {
        cards.push(`
          <div class="rounded-xl bg-cyan-950/35 border border-cyan-400/30 p-3 space-y-2.5">
            <div class="text-xs font-bold text-cyan-200 flex items-center gap-1.5">
              <i data-lucide="wind" class="w-3.5 h-3.5"></i> AC &amp; Appliances Proof
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="HVAC / Appliance Cert No."
                value="${Utils.escapeHtml(f.ac.certNumber)}"
                oninput="FixFlow.Auth.updateTechNested('ac', 'certNumber', this.value)"
                class="auth-input w-full px-3 py-2 rounded-lg text-xs"
              />
              <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
                <span id="file-lbl-ac-certFileName" class="truncate text-white/80">${f.ac.certFileName || 'Upload Cert (opt)'}</span>
                <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0 text-cyan-300"></i>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" class="hidden" onchange="FixFlow.Auth.updateTechFile('ac', 'certFileName', this)" />
              </label>
            </div>
            <div>
              <div class="text-[10px] font-semibold text-white/75 mb-1">Brand Experience</div>
              <div class="flex flex-wrap gap-2">
                ${AC_BRANDS.map(
                  (b) => `
                  <label class="flex items-center gap-1 text-[11px] text-white/90 bg-white/10 px-2 py-1 rounded-md cursor-pointer">
                    <input type="checkbox" ${f.ac.brands.includes(b) ? 'checked' : ''} onchange="FixFlow.Auth.toggleTechArrayItem('ac', 'brands', '${b}')" class="accent-cyan-400" />
                    <span>${b}</span>
                  </label>
                `
                ).join('')}
              </div>
            </div>
            <div>
              <div class="text-[10px] font-semibold text-white/75 mb-1">Tool Kit Checklist</div>
              <div class="flex flex-wrap gap-2">
                ${AC_TOOLS.map(
                  (t) => `
                  <label class="flex items-center gap-1 text-[11px] text-white/90 bg-white/10 px-2 py-1 rounded-md cursor-pointer">
                    <input type="checkbox" ${f.ac.tools.includes(t) ? 'checked' : ''} onchange="FixFlow.Auth.toggleTechArrayItem('ac', 'tools', '${t}')" class="accent-cyan-400" />
                    <span>${t}</span>
                  </label>
                `
                ).join('')}
              </div>
            </div>
          </div>
        `);
      }

      if (f.specialties.includes('Plumbing')) {
        cards.push(`
          <div class="rounded-xl bg-blue-950/35 border border-blue-400/30 p-3 space-y-2.5">
            <div class="text-xs font-bold text-blue-200 flex items-center gap-1.5">
              <i data-lucide="droplets" class="w-3.5 h-3.5"></i> Plumbing Proof
            </div>
            <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
              <span id="file-lbl-plumbing-tradeCertFileName" class="truncate text-white/80">${f.plumbing.tradeCertFileName || 'Trade Certificate (or fill ref below)'}</span>
              <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0 text-blue-300"></i>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" class="hidden" onchange="FixFlow.Auth.updateTechFile('plumbing', 'tradeCertFileName', this)" />
            </label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Past Work Ref Name"
                value="${Utils.escapeHtml(f.plumbing.refName)}"
                oninput="FixFlow.Auth.updateTechNested('plumbing', 'refName', this.value)"
                class="auth-input w-full px-3 py-2 rounded-lg text-xs"
              />
              <input
                type="tel"
                placeholder="Ref 10-digit Phone"
                value="${Utils.escapeHtml(f.plumbing.refPhone)}"
                oninput="FixFlow.Auth.updateTechNested('plumbing', 'refPhone', this.value)"
                class="auth-input w-full px-3 py-2 rounded-lg text-xs"
              />
            </div>
            <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
              <span id="file-lbl-plumbing-repairPhotoName" class="truncate text-white/80">${f.plumbing.repairPhotoName || 'Before/After Repair Photo *'}</span>
              <i data-lucide="camera" class="w-3.5 h-3.5 shrink-0 text-blue-300"></i>
              <input type="file" accept="image/*" class="hidden" onchange="FixFlow.Auth.updateTechFile('plumbing', 'repairPhotoName', this)" />
            </label>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.plumbing.toolKitConfirmed ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('plumbing', 'toolKitConfirmed', this.checked)" class="mt-0.5 accent-blue-400" />
              <span>I confirm pipe wrench &amp; sealant tool kit availability.</span>
            </label>
          </div>
        `);
      }

      if (f.specialties.includes('Tech Repair')) {
        cards.push(`
          <div class="rounded-xl bg-purple-950/35 border border-purple-400/30 p-3 space-y-2.5">
            <div class="text-xs font-bold text-purple-200 flex items-center gap-1.5">
              <i data-lucide="cpu" class="w-3.5 h-3.5"></i> Tech Repair Proof
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
                <span id="file-lbl-techRepair-certFileName" class="truncate text-white/80">${f.techRepair.certFileName || 'Auth / Shop Certificate'}</span>
                <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0 text-purple-300"></i>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" class="hidden" onchange="FixFlow.Auth.updateTechFile('techRepair', 'certFileName', this)" />
              </label>
              <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
                <span id="file-lbl-techRepair-portfolioPhotoName" class="truncate text-white/80">${f.techRepair.portfolioPhotoName || 'OR Portfolio Photo'}</span>
                <i data-lucide="camera" class="w-3.5 h-3.5 shrink-0 text-purple-300"></i>
                <input type="file" accept="image/*" class="hidden" onchange="FixFlow.Auth.updateTechFile('techRepair', 'portfolioPhotoName', this)" />
              </label>
            </div>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.techRepair.esdConfirmed ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('techRepair', 'esdConfirmed', this.checked)" class="mt-0.5 accent-purple-400" />
              <span>I carry an ESD-safe precision repair tool kit.</span>
            </label>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.techRepair.privacyPledge ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('techRepair', 'privacyPledge', this.checked)" class="mt-0.5 accent-purple-400" />
              <span>I accept the Customer Data Privacy pledge.</span>
            </label>
          </div>
        `);
      }

      if (f.specialties.includes('Cleaning')) {
        cards.push(`
          <div class="rounded-xl bg-emerald-950/35 border border-emerald-400/30 p-3 space-y-2.5">
            <div class="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Cleaning Proof
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
                <span id="file-lbl-cleaning-expLetterFileName" class="truncate text-white/80">${f.cleaning.expLetterFileName || 'Agency / Exp Letter'}</span>
                <i data-lucide="upload" class="w-3.5 h-3.5 shrink-0 text-emerald-300"></i>
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" class="hidden" onchange="FixFlow.Auth.updateTechFile('cleaning', 'expLetterFileName', this)" />
              </label>
              <input
                type="text"
                placeholder="OR Reference Contact"
                value="${Utils.escapeHtml(f.cleaning.refContact)}"
                oninput="FixFlow.Auth.updateTechNested('cleaning', 'refContact', this.value)"
                class="auth-input w-full px-3 py-2 rounded-lg text-xs"
              />
            </div>
            <label class="auth-input w-full px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer">
              <span id="file-lbl-cleaning-beforeAfterPhotoName" class="truncate text-white/80">${f.cleaning.beforeAfterPhotoName || 'Before/After Cleaning Photo *'}</span>
              <i data-lucide="camera" class="w-3.5 h-3.5 shrink-0 text-emerald-300"></i>
              <input type="file" accept="image/*" class="hidden" onchange="FixFlow.Auth.updateTechFile('cleaning', 'beforeAfterPhotoName', this)" />
            </label>
            <label class="flex items-start gap-2 text-[11px] text-white/85 cursor-pointer">
              <input type="checkbox" ${f.cleaning.chemicalSafetyAck ? 'checked' : ''} onchange="FixFlow.Auth.updateTechNested('cleaning', 'chemicalSafetyAck', this.checked)" class="mt-0.5 accent-emerald-400" />
              <span>I acknowledge eco-safe chemical handling guidelines.</span>
            </label>
          </div>
        `);
      }

      return `<div class="space-y-2.5">${cards.join('')}</div>`;
    },

    renderClientSignupForm() {
      const { Utils } = window.FixFlow;
      const submitDisabled = !clientOtpVerified;
      return `
        <form onsubmit="FixFlow.Auth.handleClientSignupSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5">
          <div>
            <label class="block text-xs font-semibold text-white/90 mb-1">Full Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Kabir Deshmukh"
              value="${Utils.escapeHtml(clientForm.name)}"
              oninput="FixFlow.Auth.updateClientField('name', this.value)"
              class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div class="grid grid-cols-2 p-0.5 rounded-lg bg-white/10 border border-white/15 text-[11px] font-bold">
            <button type="button" onclick="FixFlow.Auth.setClientContactMode('email')" class="py-1.5 rounded-md transition ${clientContactMode === 'email' ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'}">
              Email OTP
            </button>
            <button type="button" onclick="FixFlow.Auth.setClientContactMode('phone')" class="py-1.5 rounded-md transition ${clientContactMode === 'phone' ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'}">
              Phone OTP
            </button>
          </div>

          ${
            clientContactMode === 'email'
              ? `
            <div class="space-y-2">
              <div class="flex gap-2">
                <input
                  id="client-signup-email"
                  type="email"
                  required
                  placeholder="you@email.com"
                  value="${Utils.escapeHtml(clientForm.email)}"
                  oninput="FixFlow.Auth.updateClientField('email', this.value)"
                  class="auth-input flex-1 px-3.5 py-2.5 rounded-xl text-sm"
                />
                <button type="button" onclick="FixFlow.Auth.sendClientOtp()" class="px-3 py-2 rounded-xl bg-teal-500/80 hover:bg-teal-500 text-white text-[11px] font-bold shrink-0 transition">
                  ${clientOtpSent ? 'Resend' : 'Send OTP'}
                </button>
              </div>
              <div class="flex gap-2 items-center">
                <input
                  id="client-email-otp"
                  type="text"
                  maxlength="6"
                  ${!clientOtpSent || clientOtpVerified ? 'disabled' : ''}
                  placeholder="${clientOtpSent ? 'Enter 6-digit OTP' : 'Click Send OTP first'}"
                  value="${Utils.escapeHtml(clientForm.otpInput)}"
                  oninput="FixFlow.Auth.updateClientField('otpInput', this.value)"
                  class="auth-input flex-1 px-3.5 py-2 rounded-xl text-xs font-mono-code ${!clientOtpSent || clientOtpVerified ? 'opacity-55 cursor-not-allowed' : ''}"
                />
                ${
                  clientOtpVerified
                    ? `<span class="px-3 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold shrink-0">✓ Email Verified</span>`
                    : `<button type="button" ${!clientOtpSent ? 'disabled' : ''} onclick="FixFlow.Auth.verifyClientOtp()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 transition ${!clientOtpSent ? 'opacity-45 cursor-not-allowed' : ''}">Verify OTP</button>`
                }
              </div>
            </div>
          `
              : `
            <div class="space-y-2">
              <div class="flex gap-2">
                <input
                  type="tel"
                  required
                  maxlength="10"
                  placeholder="10-digit mobile number"
                  value="${Utils.escapeHtml(clientForm.phone)}"
                  oninput="FixFlow.Auth.updateClientField('phone', this.value)"
                  class="auth-input flex-1 px-3.5 py-2.5 rounded-xl text-sm"
                />
                <button type="button" onclick="FixFlow.Auth.sendClientOtp()" class="px-3 py-2 rounded-xl bg-teal-500/80 hover:bg-teal-500 text-white text-[11px] font-bold shrink-0 transition">
                  ${clientOtpSent ? 'Resend' : 'Send OTP'}
                </button>
              </div>
              <div class="flex gap-2 items-center">
                <input
                  type="text"
                  maxlength="6"
                  ${!clientOtpSent || clientOtpVerified ? 'disabled' : ''}
                  placeholder="${clientOtpSent ? 'Enter 6-digit OTP' : 'Click Send OTP first'}"
                  value="${Utils.escapeHtml(clientForm.otpInput)}"
                  oninput="FixFlow.Auth.updateClientField('otpInput', this.value)"
                  class="auth-input flex-1 px-3.5 py-2 rounded-xl text-xs font-mono-code ${!clientOtpSent || clientOtpVerified ? 'opacity-55 cursor-not-allowed' : ''}"
                />
                ${
                  clientOtpVerified
                    ? `<span class="px-3 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold shrink-0">✓ Verified</span>`
                    : `<button type="button" ${!clientOtpSent ? 'disabled' : ''} onclick="FixFlow.Auth.verifyClientOtp()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 transition ${!clientOtpSent ? 'opacity-45 cursor-not-allowed' : ''}">Verify OTP</button>`
                }
              </div>
            </div>
          `
          }

          <div>
            <label class="block text-xs font-semibold text-white/90 mb-1">Password (min 6 chars)</label>
            <input
              type="password"
              required
              minlength="6"
              placeholder="Create a strong password"
              value="${Utils.escapeHtml(clientForm.password)}"
              oninput="FixFlow.Auth.updateClientField('password', this.value)"
              class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>
          <button
            type="submit"
            ${submitDisabled ? 'disabled' : ''}
            class="auth-submit-btn w-full py-2.5 rounded-xl font-bold text-sm transition ${submitDisabled ? 'opacity-50 cursor-not-allowed' : ''}"
          >
            Create Client Account
          </button>
        </form>
      `;
    },

    renderTechnicianWizard() {
      const { Utils } = window.FixFlow;
      const f = techForm;
      const stepLabels = ['Basic & Contact', 'KYC & Skills', 'Payout Details'];

      return `
        <form onsubmit="FixFlow.Auth.handleTechSignupSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5 max-h-[58vh] overflow-y-auto">
          <div class="grid grid-cols-3 gap-1.5 pb-2 border-b border-white/15">
            ${stepLabels
              .map(
                (lbl, i) => `
              <div class="text-center">
                <div class="h-1 rounded-full mb-1 ${techStep >= i + 1 ? 'bg-teal-400' : 'bg-white/20'}"></div>
                <div class="text-[10px] font-bold ${techStep === i + 1 ? 'text-teal-200' : 'text-white/60'}">${i + 1}. ${lbl}</div>
              </div>
            `
              )
              .join('')}
          </div>

          ${
            techStep === 1
              ? `
            <div class="space-y-3">
              <div>
                <label class="block text-[11px] font-semibold text-white/90 mb-1">Full Name *</label>
                <input type="text" placeholder="Rahul Sharma" value="${Utils.escapeHtml(f.name)}" oninput="FixFlow.Auth.updateTechField('name', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
              </div>

              <!-- Email + Inline 6-digit OTP Verification -->
              <div class="space-y-1.5">
                <label class="block text-[11px] font-semibold text-white/90">Email &amp; OTP Verification *</label>
                <div class="flex gap-2">
                  <input id="tech-signup-email" type="email" placeholder="pro@email.com" value="${Utils.escapeHtml(f.email)}" oninput="FixFlow.Auth.updateTechField('email', this.value)" class="auth-input flex-1 px-3 py-2 rounded-xl text-xs" />
                  <button type="button" onclick="FixFlow.Auth.sendTechEmailOtp()" class="px-3 py-2 rounded-xl bg-teal-500/80 hover:bg-teal-500 text-white text-[11px] font-bold shrink-0">
                    ${techEmailOtpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
                <div class="flex gap-2 items-center">
                  <input
                    id="tech-email-otp"
                    type="text"
                    maxlength="6"
                    ${!techEmailOtpSent || techEmailOtpVerified ? 'disabled' : ''}
                    placeholder="${techEmailOtpSent ? 'Enter 6-digit email OTP' : 'Click Send OTP first'}"
                    value="${Utils.escapeHtml(f.emailOtpInput)}"
                    oninput="FixFlow.Auth.updateTechField('emailOtpInput', this.value)"
                    class="auth-input flex-1 px-3 py-1.5 rounded-xl text-xs font-mono-code ${!techEmailOtpSent || techEmailOtpVerified ? 'opacity-55 cursor-not-allowed' : ''}"
                  />
                  ${
                    techEmailOtpVerified
                      ? `<span class="px-2.5 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold shrink-0">✓ Email Verified</span>`
                      : `<button type="button" ${!techEmailOtpSent ? 'disabled' : ''} onclick="FixFlow.Auth.verifyTechEmailOtp()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 ${!techEmailOtpSent ? 'opacity-45 cursor-not-allowed' : ''}">Verify OTP</button>`
                  }
                </div>
              </div>

              <div class="space-y-1.5">
                <label class="block text-[11px] font-semibold text-white/90">Phone &amp; OTP Verification *</label>
                <div class="flex gap-2">
                  <input type="tel" maxlength="10" placeholder="10-digit mobile" value="${Utils.escapeHtml(f.phone)}" oninput="FixFlow.Auth.updateTechField('phone', this.value)" class="auth-input flex-1 px-3 py-2 rounded-xl text-xs" />
                  <button type="button" onclick="FixFlow.Auth.sendTechOtp()" class="px-3 py-2 rounded-xl bg-teal-500/80 hover:bg-teal-500 text-white text-[11px] font-bold shrink-0">
                    ${techOtpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
                <div class="flex gap-2 items-center">
                  <input
                    type="text"
                    maxlength="6"
                    ${!techOtpSent || techOtpVerified ? 'disabled' : ''}
                    placeholder="${techOtpSent ? 'Enter 6-digit phone OTP' : 'Click Send OTP first'}"
                    value="${Utils.escapeHtml(f.otpInput)}"
                    oninput="FixFlow.Auth.updateTechField('otpInput', this.value)"
                    class="auth-input flex-1 px-3 py-1.5 rounded-xl text-xs font-mono-code ${!techOtpSent || techOtpVerified ? 'opacity-55 cursor-not-allowed' : ''}"
                  />
                  ${
                    techOtpVerified
                      ? `<span class="px-2.5 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold shrink-0">✓ Verified</span>`
                      : `<button type="button" ${!techOtpSent ? 'disabled' : ''} onclick="FixFlow.Auth.verifyTechOtp()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 ${!techOtpSent ? 'opacity-45 cursor-not-allowed' : ''}">Verify OTP</button>`
                  }
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Password (min 6) *</label>
                  <input type="password" minlength="6" placeholder="••••••" value="${Utils.escapeHtml(f.password)}" oninput="FixFlow.Auth.updateTechField('password', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Service Zone *</label>
                  <input type="text" placeholder="Indiranagar Zone" value="${Utils.escapeHtml(f.zone)}" oninput="FixFlow.Auth.updateTechField('zone', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-white/90 mb-1">Emergency Contact *</label>
                <input type="tel" maxlength="10" placeholder="10-digit mobile" value="${Utils.escapeHtml(f.emergencyContact)}" oninput="FixFlow.Auth.updateTechField('emergencyContact', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
              </div>
            </div>
          `
              : techStep === 2
                ? `
            <div class="space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Aadhaar / Voter ID (12 digits) *</label>
                  <input type="text" maxlength="12" placeholder="123456789012" value="${Utils.escapeHtml(f.aadhaarNumber)}" oninput="FixFlow.Auth.updateTechField('aadhaarNumber', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs font-mono-code" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">PAN Number *</label>
                  <input type="text" maxlength="10" placeholder="ABCDE1234F" value="${Utils.escapeHtml(f.panNumber)}" oninput="FixFlow.Auth.updateTechField('panNumber', this.value.toUpperCase())" class="auth-input w-full px-3 py-2 rounded-xl text-xs font-mono-code uppercase" />
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Vehicle Type</label>
                  <select onchange="FixFlow.Auth.setTechVehicle(this.value)" class="auth-input w-full px-2.5 py-2 rounded-xl text-xs">
                    ${VEHICLE_TYPES.map((v) => `<option value="${v}" class="text-slate-900" ${f.vehicleType === v ? 'selected' : ''}>${v}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Driving Licence ${['Bike', 'E-Bike'].includes(f.vehicleType) ? '*' : '(opt)'}</label>
                  <input type="text" placeholder="KA01 2020..." value="${Utils.escapeHtml(f.drivingLicence)}" oninput="FixFlow.Auth.updateTechField('drivingLicence', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">Experience (yrs)</label>
                  <input type="number" min="0" max="40" value="${Utils.escapeHtml(f.yearsExperience)}" oninput="FixFlow.Auth.updateTechField('yearsExperience', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label class="auth-input w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer">
                  <span id="file-lbl-root-resumeFileName" class="truncate text-white/85">${f.resumeFileName || 'Upload Resume (.pdf,.doc)'}</span>
                  <i data-lucide="file-text" class="w-3.5 h-3.5 shrink-0 text-teal-300"></i>
                  <input type="file" accept=".pdf,.doc,.docx" class="hidden" onchange="FixFlow.Auth.updateTechFile('', 'resumeFileName', this)" />
                </label>
                <label class="auth-input w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer">
                  <span id="file-lbl-root-toolKitPhotoName" class="truncate text-white/85">${f.toolKitPhotoName || 'Basic Tool Kit Photo *'}</span>
                  <i data-lucide="camera" class="w-3.5 h-3.5 shrink-0 text-teal-300"></i>
                  <input type="file" accept="image/*" class="hidden" onchange="FixFlow.Auth.updateTechFile('', 'toolKitPhotoName', this)" />
                </label>
              </div>
              <textarea
                rows="2"
                placeholder="Brief experience summary (optional if resume uploaded)"
                oninput="FixFlow.Auth.updateTechField('experienceSummary', this.value)"
                class="auth-input w-full px-3 py-2 rounded-xl text-xs"
              >${Utils.escapeHtml(f.experienceSummary)}</textarea>

              <div>
                <label class="block text-[11px] font-semibold text-white/90 mb-1.5">Select Specialties * (unlocks proof cards below)</label>
                <div class="flex flex-wrap gap-1.5">
                  ${SPECIALTIES.map((sp) => {
                    const checked = f.specialties.includes(sp);
                    return `
                      <button
                        type="button"
                        onclick="FixFlow.Auth.toggleTechSpecialty('${sp}')"
                        class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                          checked
                            ? 'bg-teal-500 text-white border-teal-300 shadow-sm'
                            : 'bg-white/10 text-white/80 border-white/20 hover:bg-white/20'
                        }"
                      >${checked ? '✓ ' : ''}${sp}</button>
                    `;
                  }).join('')}
                </div>
              </div>

              ${Auth.renderSpecialtyProofCards()}

              <label class="flex items-start gap-2 text-[11px] text-white/90 bg-white/10 border border-white/15 rounded-xl p-2.5 cursor-pointer">
                <input type="checkbox" ${f.bgCheckConsent ? 'checked' : ''} onchange="FixFlow.Auth.updateTechField('bgCheckConsent', this.checked)" class="mt-0.5 accent-emerald-400" />
                <span>I consent to FixFlow Background Check &amp; Police Verification. *</span>
              </label>
            </div>
          `
                : `
            <div class="space-y-3">
              <div>
                <label class="block text-[11px] font-semibold text-white/90 mb-1">Bank Account Holder Name *</label>
                <input type="text" placeholder="As per bank passbook" value="${Utils.escapeHtml(f.bankHolderName)}" oninput="FixFlow.Auth.updateTechField('bankHolderName', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
              </div>
              <div>
                <label class="block text-[11px] font-semibold text-white/90 mb-1">Bank Account Number *</label>
                <input type="text" placeholder="9–18 digits" value="${Utils.escapeHtml(f.bankAccountNumber)}" oninput="FixFlow.Auth.updateTechField('bankAccountNumber', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs font-mono-code" />
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">IFSC Code *</label>
                  <input type="text" maxlength="11" placeholder="HDFC0001234" value="${Utils.escapeHtml(f.bankIfsc)}" oninput="FixFlow.Auth.updateTechField('bankIfsc', this.value.toUpperCase())" class="auth-input w-full px-3 py-2 rounded-xl text-xs font-mono-code uppercase" />
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-white/90 mb-1">UPI ID (Optional)</label>
                  <input type="text" placeholder="name@upi" value="${Utils.escapeHtml(f.upiId)}" oninput="FixFlow.Auth.updateTechField('upiId', this.value)" class="auth-input w-full px-3 py-2 rounded-xl text-xs" />
                </div>
              </div>
            </div>
          `
          }

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
            ${
              techStep > 1
                ? `<button type="button" onclick="FixFlow.Auth.prevTechStep()" class="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold">← Back</button>`
                : `<span></span>`
            }
            ${
              techStep < 3
                ? `<button type="button" onclick="FixFlow.Auth.nextTechStep()" class="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-sm">Next Step →</button>`
                : `<button type="submit" class="auth-submit-btn px-5 py-2 rounded-xl text-xs font-bold">Submit KYC Application</button>`
            }
          </div>
        </form>
      `;
    },

    render() {
      const { State, Utils } = window.FixFlow;
      const st = State.get();
      const signupAllowed = State.isSignupAllowed();
      if (!signupAllowed && authTab === 'signup') authTab = 'login';

      const activeServices = st.services.filter((s) => s.active).length;
      const completedJobs = st.bookings.filter((b) => b.status === 'Completed').length;
      const onlinePros = st.technicians.filter((t) => t.status === 'Online').length;

      // Dedicated dark corporate Company Staff Portal view
      if (authTab === 'staff') {
        return `
          <div class="min-h-screen w-full bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
            <div class="w-full max-w-md animate-fade-up">
              <div class="flex items-center gap-3 mb-6">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-slate-800 text-white flex items-center justify-center shadow-lg">
                  <i data-lucide="shield-check" class="w-5 h-5"></i>
                </div>
                <div>
                  <h1 class="text-xl font-extrabold tracking-tight text-white">FixFlow Staff Portal</h1>
                  <p class="text-xs text-zinc-400">Authorized Admin, Support &amp; Developer access only</p>
                </div>
              </div>

              <div id="auth-error" class="${lastError ? '' : 'hidden'} mb-4 px-3.5 py-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs font-medium">
                ${Utils.escapeHtml(lastError)}
              </div>
              <div id="auth-success" class="${lastSuccess ? '' : 'hidden'} mb-4 px-3.5 py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-medium">
                ${Utils.escapeHtml(lastSuccess)}
              </div>

              <form onsubmit="FixFlow.Auth.handleStaffLoginSubmit(event)" class="bg-[#18181B] border border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl">
                <div>
                  <label class="block text-xs font-semibold text-zinc-300 mb-1.5">Company Email</label>
                  <input id="staff-email" type="email" required placeholder="admin@fixflow.in" class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <div>
                  <label class="block text-xs font-semibold text-zinc-300 mb-1.5">Password</label>
                  <input id="staff-password" type="password" required placeholder="Enter staff password" class="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-white text-sm focus:outline-none focus:border-violet-500" />
                </div>
                <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm transition flex items-center justify-center gap-2">
                  <span>Sign In to Operations</span>
                  <i data-lucide="arrow-right" class="w-4 h-4"></i>
                </button>
              </form>

              <div class="mt-5 flex items-center justify-between text-xs text-zinc-500">
                <button type="button" onclick="FixFlow.Auth.setTab('login')" class="hover:text-zinc-200 transition">
                  ← Back to Customer &amp; Pro Login
                </button>
                <span class="font-mono-code text-[10px] text-zinc-600">RBAC: ADMIN • SUPPORT • DEV</span>
              </div>
            </div>
          </div>
        `;
      }

      const showMainTabs = authTab === 'login' || authTab === 'tech-login' || authTab === 'signup';
      const titleMap = {
        login: 'Sign in to FixFlow',
        'tech-login': 'Technician Sign In',
        forgot: 'Reset your password',
        'tech-forgot': 'Technician Password Reset',
        'tech-forgot-id': 'Recover Technician ID',
        'tech-created': 'Application Submitted!',
        signup: signupRole === 'technician' ? 'Join as a FixFlow Pro' : 'Create Client Account',
      };
      const subMap = {
        login: 'Sign in with your client email and password.',
        'tech-login': 'Enter your Technician ID, email, and password.',
        forgot: 'We will verify your account and send a reset link.',
        'tech-forgot': 'Verify both Technician ID and email to reset.',
        'tech-forgot-id': 'Verify your email and password to receive your ID.',
        'tech-created': 'Save your unique Technician ID for future logins.',
        signup: signupRole === 'technician' ? '3-step KYC & skill verification onboarding.' : 'Book trusted home professionals in seconds.',
      };

      return `
        <div
          class="min-h-screen w-full flex flex-col lg:flex-row auth-full-bg"
          style="background-image: url('${State.VERIFIED_IMAGES.loginBg}');"
        >
          <!-- Left Split Hero -->
          <section class="relative lg:w-[48%] text-white p-7 sm:p-10 lg:p-14 flex flex-col justify-between overflow-hidden min-h-[340px] lg:min-h-screen hero-text-shadow">
            <div class="absolute inset-0 hero-neutral-scrim pointer-events-none"></div>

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
                Live Cloud Sync
              </span>
            </div>

            <div class="relative z-10 my-8 lg:my-0 max-w-lg">
              <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.1] tracking-tight">
                Welcome home to effortless care.
              </h1>
              <p class="mt-4 text-sm sm:text-base text-white/90 leading-relaxed">
                Trusted professionals for every corner of your home. Sit back, relax, and let us handle the repairs, cleaning, and upkeep.
              </p>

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

            <div class="relative z-10 hidden sm:flex items-center gap-4 glass-card rounded-2xl p-3.5 max-w-md">
              <img
                src="${State.VERIFIED_IMAGES.hero}"
                alt="Modern home cared by FixFlow"
                class="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/30"
              />
              <div class="text-xs leading-relaxed">
                <div class="font-bold text-white flex items-center gap-1.5">
                  Real-time Sync Active
                  <span class="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-200">Supabase</span>
                </div>
                <p class="text-indigo-100/90 mt-0.5">
                  ${st.bookings.length} bookings, ${(st.tickets || []).length} tickets &amp; ${st.auditLogs.length} audit events shared live.
                </p>
              </div>
            </div>
          </section>

          <!-- Right Auth Panel -->
          <section class="relative lg:w-[52%] flex items-center justify-center p-6 sm:p-10 lg:p-12 auth-right-frost overflow-hidden">
            <div class="relative z-10 w-full max-w-lg animate-fade-up">
              <div class="flex items-center justify-between mb-5">
                <div class="hero-text-shadow">
                  <h2 class="text-2xl font-extrabold text-white tracking-tight">${titleMap[authTab] || 'Sign in to FixFlow'}</h2>
                  <p class="text-sm text-white/90 font-medium mt-1">${subMap[authTab] || ''}</p>
                </div>
              </div>

              ${
                showMainTabs
                  ? `
                <div class="grid ${signupAllowed ? 'grid-cols-3' : 'grid-cols-2'} p-1 auth-tabs-wrap rounded-xl mb-4">
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setTab('login')"
                    class="py-2 text-xs font-bold rounded-lg transition ${authTab === 'login' ? 'auth-tab-active' : 'auth-tab-inactive'}"
                  >Sign In</button>
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setTab('tech-login')"
                    class="py-2 text-xs font-bold rounded-lg transition ${authTab === 'tech-login' ? 'auth-tab-active' : 'auth-tab-inactive'}"
                  >Tech Sign In</button>
                  ${
                    signupAllowed
                      ? `
                    <button
                      type="button"
                      onclick="FixFlow.Auth.setTab('signup')"
                      class="py-2 text-xs font-bold rounded-lg transition ${authTab === 'signup' ? 'auth-tab-active' : 'auth-tab-inactive'}"
                    >Create Account</button>
                  `
                      : ''
                  }
                </div>
              `
                  : ''
              }

              ${
                !signupAllowed && authTab === 'login'
                  ? `
                <div class="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-950/55 border border-amber-400/35 text-amber-100 text-xs flex items-center gap-2 backdrop-blur-md">
                  <i data-lucide="lock" class="w-4 h-4 shrink-0 text-amber-300"></i>
                  <span>New signups are temporarily disabled via Developer Feature Flag.</span>
                </div>
              `
                  : ''
              }

              <!-- Error / Success Boxes -->
              <div id="auth-error" class="${lastError ? '' : 'hidden'} mb-3 px-3.5 py-2.5 rounded-xl bg-rose-950/65 border border-rose-400/40 text-rose-100 text-xs font-medium backdrop-blur-md">
                ${Utils.escapeHtml(lastError)}
              </div>
              <div id="auth-success" class="${lastSuccess ? '' : 'hidden'} mb-3 px-3.5 py-2.5 rounded-xl bg-emerald-950/65 border border-emerald-400/40 text-emerald-100 text-xs font-medium backdrop-blur-md">
                ${Utils.escapeHtml(lastSuccess)}
              </div>

              ${
                authTab === 'login'
                  ? `
                <form onsubmit="FixFlow.Auth.handleLoginSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-4">
                  <div>
                    <label for="login-email" class="block text-xs font-semibold text-white/90 mb-1.5">Email Address</label>
                    <div class="relative">
                      <i data-lucide="mail" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input id="login-email" type="email" required placeholder="you@example.com" class="auth-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm" />
                    </div>
                  </div>
                  <div>
                    <div class="flex items-center justify-between mb-1.5">
                      <label for="login-password" class="block text-xs font-semibold text-white/90">Password</label>
                      <button type="button" onclick="FixFlow.Auth.setTab('forgot')" class="text-[11px] font-semibold text-teal-200 hover:text-white transition">Forgot password?</button>
                    </div>
                    <div class="relative">
                      <i data-lucide="key-round" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input id="login-password" type="${showPassword ? 'text' : 'password'}" required placeholder="Enter password" class="auth-input w-full pl-10 pr-10 py-2.5 rounded-xl text-sm" />
                      <button type="button" id="toggle-pwd-btn" onclick="FixFlow.Auth.togglePassword('login-password','toggle-pwd-btn')" class="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition">
                        <i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>
                      </button>
                    </div>
                  </div>
                  <button type="submit" class="auth-submit-btn w-full py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2">
                    <span>Sign In</span>
                    <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  </button>
                </form>
              `
                  : authTab === 'tech-login'
                    ? `
                <form onsubmit="FixFlow.Auth.handleTechLoginSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5">
                  <div>
                    <div class="flex items-center justify-between mb-1.5">
                      <label for="tech-login-code" class="block text-xs font-semibold text-white/90">Technician ID</label>
                      <button type="button" onclick="FixFlow.Auth.setTab('tech-forgot-id')" class="text-[11px] font-semibold text-emerald-200 hover:text-white transition">Forgot Technician ID?</button>
                    </div>
                    <div class="relative">
                      <i data-lucide="badge-check" class="w-4 h-4 text-emerald-300/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input
                        id="tech-login-code"
                        type="text"
                        required
                        placeholder="FF-TECH-0001"
                        value="${Utils.escapeHtml(techLoginForm.techCode)}"
                        oninput="FixFlow.Auth.updateTechLoginField('techCode', this.value.toUpperCase())"
                        class="auth-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm font-mono-code uppercase"
                      />
                    </div>
                  </div>
                  <div>
                    <label for="tech-login-email" class="block text-xs font-semibold text-white/90 mb-1.5">Email Address</label>
                    <div class="relative">
                      <i data-lucide="mail" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input
                        id="tech-login-email"
                        type="email"
                        required
                        placeholder="tech@fixflow.in"
                        value="${Utils.escapeHtml(techLoginForm.email)}"
                        oninput="FixFlow.Auth.updateTechLoginField('email', this.value)"
                        class="auth-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <div class="flex items-center justify-between mb-1.5">
                      <label for="tech-login-password" class="block text-xs font-semibold text-white/90">Password</label>
                      <button type="button" onclick="FixFlow.Auth.setTab('tech-forgot')" class="text-[11px] font-semibold text-emerald-200 hover:text-white transition">Forgot password?</button>
                    </div>
                    <div class="relative">
                      <i data-lucide="key-round" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input
                        id="tech-login-password"
                        type="${showPassword ? 'text' : 'password'}"
                        required
                        placeholder="Enter password"
                        value="${Utils.escapeHtml(techLoginForm.password)}"
                        oninput="FixFlow.Auth.updateTechLoginField('password', this.value)"
                        class="auth-input w-full pl-10 pr-10 py-2.5 rounded-xl text-sm"
                      />
                      <button type="button" id="toggle-tech-pwd-btn" onclick="FixFlow.Auth.togglePassword('tech-login-password','toggle-tech-pwd-btn')" class="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition">
                        <i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>
                      </button>
                    </div>
                  </div>
                  <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-md">
                    <span>Sign In as Technician</span>
                    <i data-lucide="arrow-right" class="w-4 h-4"></i>
                  </button>
                </form>
              `
                    : authTab === 'forgot'
                      ? `
                <form onsubmit="FixFlow.Auth.handleForgotSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-4">
                  <div>
                    <label for="forgot-email" class="block text-xs font-semibold text-white/90 mb-1.5">Registered Client Email</label>
                    <input id="forgot-email" type="email" required placeholder="you@example.com" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                  </div>
                  <button type="submit" class="auth-submit-btn w-full py-2.5 rounded-xl font-bold text-sm">Send Reset Link</button>
                  <button type="button" onclick="FixFlow.Auth.setTab('login')" class="w-full py-1.5 text-xs font-semibold text-white/80 hover:text-white transition">← Back to Sign In</button>
                </form>
              `
                      : authTab === 'tech-forgot'
                        ? `
                <form onsubmit="FixFlow.Auth.handleTechForgotSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5">
                  <div>
                    <label for="tech-forgot-code" class="block text-xs font-semibold text-white/90 mb-1.5">Technician ID</label>
                    <input id="tech-forgot-code" type="text" required placeholder="FF-TECH-0001" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm font-mono-code uppercase" />
                  </div>
                  <div>
                    <label for="tech-forgot-email" class="block text-xs font-semibold text-white/90 mb-1.5">Registered Technician Email</label>
                    <input id="tech-forgot-email" type="email" required placeholder="tech@fixflow.in" class="auth-input w-full px-3.5 py-2.5 rounded-xl text-sm" />
                  </div>
                  <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-bold text-sm">Send Reset Link</button>
                  <button type="button" onclick="FixFlow.Auth.setTab('tech-login')" class="w-full py-1.5 text-xs font-semibold text-white/80 hover:text-white transition">← Back to Tech Sign In</button>
                </form>
              `
                        : authTab === 'tech-forgot-id'
                          ? `
                <form onsubmit="FixFlow.Auth.handleTechForgotIdSubmit(event)" class="auth-glass-card rounded-2xl p-5 space-y-3.5">
                  <div>
                    <label for="tech-forgot-id-email" class="block text-xs font-semibold text-white/90 mb-1.5">Registered Technician Email</label>
                    <div class="relative">
                      <i data-lucide="mail" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input id="tech-forgot-id-email" type="email" required placeholder="tech@fixflow.in" class="auth-input w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm" />
                    </div>
                  </div>
                  <div>
                    <label for="tech-forgot-id-password" class="block text-xs font-semibold text-white/90 mb-1.5">Password</label>
                    <div class="relative">
                      <i data-lucide="key-round" class="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                      <input id="tech-forgot-id-password" type="${showPassword ? 'text' : 'password'}" required placeholder="Enter password" class="auth-input w-full pl-10 pr-10 py-2.5 rounded-xl text-sm" />
                      <button type="button" id="toggle-tech-id-pwd-btn" onclick="FixFlow.Auth.togglePassword('tech-forgot-id-password','toggle-tech-id-pwd-btn')" class="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition">
                        <i data-lucide="${showPassword ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>
                      </button>
                    </div>
                  </div>
                  <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-sm transition shadow-md">Send Technician ID</button>
                  <button type="button" onclick="FixFlow.Auth.setTab('tech-login')" class="w-full py-1.5 text-xs font-semibold text-white/80 hover:text-white transition">← Back to Tech Sign In</button>
                </form>
              `
                        : authTab === 'tech-created' && createdTechInfo
                          ? `
                <div class="auth-glass-card rounded-2xl p-6 space-y-4 text-center">
                  <div class="w-12 h-12 rounded-2xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 flex items-center justify-center mx-auto">
                    <i data-lucide="badge-check" class="w-6 h-6"></i>
                  </div>
                  <div>
                    <h3 class="text-base font-extrabold text-white">KYC Submitted for Review</h3>
                    <p class="text-xs text-white/80 mt-1">Welcome, ${Utils.escapeHtml(createdTechInfo.name)}! Save your unique Technician ID below — you will need it every time you sign in.</p>
                  </div>
                  <div class="p-4 rounded-xl bg-zinc-950/60 border border-emerald-400/40 flex items-center justify-between gap-2">
                    <div class="text-left">
                      <div class="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">Your Technician ID</div>
                      <div class="font-mono-code text-xl font-extrabold text-white tracking-wide mt-0.5">${Utils.escapeHtml(createdTechInfo.techCode)}</div>
                    </div>
                    <button type="button" onclick="FixFlow.Auth.copyTechCode('${Utils.escapeHtml(createdTechInfo.techCode)}')" class="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold transition shrink-0">
                      Copy ID
                    </button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button type="button" onclick="FixFlow.Auth.setTab('tech-login')" class="py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition">
                      Go to Tech Sign In →
                    </button>
                    <button type="button" onclick="FixFlow.Auth.enterCreatedTechPortal()" class="auth-submit-btn py-2.5 rounded-xl text-xs font-bold">
                      Enter Portal Now
                    </button>
                  </div>
                </div>
              `
                          : `
                <div class="grid grid-cols-2 gap-2 mb-3">
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setSignupRole('client')"
                    class="py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                      signupRole === 'client'
                        ? 'bg-indigo-600/90 border-indigo-300 text-white shadow-sm'
                        : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/20'
                    }"
                  >
                    <i data-lucide="home" class="w-3.5 h-3.5"></i> Client
                  </button>
                  <button
                    type="button"
                    onclick="FixFlow.Auth.setSignupRole('technician')"
                    class="py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                      signupRole === 'technician'
                        ? 'bg-emerald-600/90 border-emerald-300 text-white shadow-sm'
                        : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/20'
                    }"
                  >
                    <i data-lucide="wrench" class="w-3.5 h-3.5"></i> Technician (Pro)
                  </button>
                </div>
                ${signupRole === 'client' ? Auth.renderClientSignupForm() : Auth.renderTechnicianWizard()}
              `
              }

              <!-- Collapsible Demo Quick Access -->
              <div class="mt-5">
                <button
                  type="button"
                  onclick="FixFlow.Auth.toggleDemoAccess()"
                  class="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white/90 transition backdrop-blur-md"
                >
                  <span class="flex items-center gap-1.5">
                    <i data-lucide="sparkles" class="w-3.5 h-3.5 text-teal-300"></i>
                    Demo Quick Access
                  </span>
                  <i data-lucide="${demoExpanded ? 'chevron-up' : 'chevron-down'}" class="w-4 h-4 opacity-80"></i>
                </button>
                ${
                  demoExpanded
                    ? `
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                    ${DEMO_ROLES.map(
                      (d, i) => `
                      <button
                        type="button"
                        onclick="FixFlow.Auth.fillAndLogin('${d.role}')"
                        class="group text-left auth-demo-card rounded-2xl p-3 ${i === 4 ? 'sm:col-span-2' : ''}"
                      >
                        <div class="flex items-center gap-2.5">
                          <span class="w-9 h-9 rounded-xl bg-gradient-to-br ${d.accent} text-white flex items-center justify-center shrink-0 shadow-sm ring-1 ring-white/20 group-hover:scale-105 transition">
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
                        <div class="mt-2 pt-1.5 border-t border-white/15 font-mono-code text-[10px] text-white/80 leading-snug">
                          <div class="truncate">${d.email} / ${d.password}${d.techCode ? ` • ${d.techCode}` : ''}</div>
                        </div>
                      </button>
                    `
                    ).join('')}
                  </div>
                `
                    : ''
                }
              </div>

              <!-- Subtle Footer Link to Separate Company Staff Portal -->
              <div class="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/75 hero-text-shadow">
                <span>FixFlow Home Services</span>
                <button type="button" onclick="FixFlow.Auth.setTab('staff')" class="font-semibold text-white/90 hover:text-teal-200 transition">
                  Company Staff Login →
                </button>
              </div>
            </div>
          </section>
        </div>
      `;
    },
  };

  window.FixFlow.Auth = Auth;
})();
