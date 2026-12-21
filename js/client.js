/**
 * FixFlow — Client Portal (Explore Services, Add-ons Modal, Cart Drawer, Bookings, OTP, Reviews, Invoice)
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  const TIME_SLOTS = ['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '07:00 PM'];

  let activeTab = 'explore'; // 'explore' | 'bookings'
  let activeCategory = 'All';
  let searchQuery = '';
  let bookingFilter = 'All';

  // In-memory cart state
  let cart = [];
  let appliedPromo = '';
  let promoError = '';
  let selectedDate = '';
  let selectedSlot = '11:30 AM';
  let selectedAddressId = 'addr-1';
  let addingAddress = false;

  // Service Modal state
  let modalServiceId = null;
  let modalSelectedAddOns = new Set();
  let modalQty = 1;

  // Review form drafts keyed by bookingId
  const reviewDrafts = {};

  function getCartCount() {
    return cart.reduce((sum, it) => sum + it.qty, 0);
  }

  function getCartTotals() {
    const { State } = window.FixFlow;
    const subtotal = cart.reduce((sum, item) => {
      const aoSum = (item.addOns || []).reduce((a, x) => a + Number(x.price), 0);
      return sum + (Number(item.unitPrice) + aoSum) * item.qty;
    }, 0);
    const surgeOn = State.isSurgeActive();
    const surgeAmount = surgeOn ? Math.round(subtotal * 0.15) : 0;
    const discount = appliedPromo === 'FIRST100' && subtotal >= 200 ? 100 : 0;
    const total = Math.max(0, subtotal + surgeAmount - discount);
    return { subtotal, surgeOn, surgeAmount, discount, total };
  }

  function renderBookingStepper(status) {
    if (status === 'Cancelled') {
      return `
        <div class="mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 text-xs font-medium flex items-center gap-2">
          <i data-lucide="x-circle" class="w-4 h-4 shrink-0"></i>
          This booking was cancelled. No charges were applied.
        </div>
      `;
    }
    const steps = ['Pending', 'Assigned', 'On the Way', 'In Progress', 'Completed'];
    const idx = Math.max(0, steps.indexOf(status));
    return `
      <div class="mt-4">
        <div class="flex items-center justify-between gap-1">
          ${steps
            .map((step, i) => {
              const done = i < idx;
              const current = i === idx;
              return `
                <div class="flex-1 flex flex-col items-center">
                  <div class="w-full flex items-center">
                    <div class="h-1 flex-1 ${i === 0 ? 'opacity-0' : done || current ? 'bg-indigo-500' : 'bg-slate-200'}"></div>
                    <div class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      done
                        ? 'bg-emerald-500 text-white'
                        : current
                          ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                          : 'bg-slate-200 text-slate-500'
                    }">
                      ${done ? '✓' : i + 1}
                    </div>
                    <div class="h-1 flex-1 ${i === steps.length - 1 ? 'opacity-0' : done ? 'bg-indigo-500' : 'bg-slate-200'}"></div>
                  </div>
                  <span class="mt-1.5 text-[9px] sm:text-[10px] font-semibold text-center leading-tight ${
                    current ? 'text-indigo-700' : done ? 'text-emerald-700' : 'text-slate-400'
                  }">${step}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  const CATEGORY_ACCENTS = {
    'AC & Appliances': 'bg-sky-50 text-sky-700 border-sky-200',
    Cleaning: 'bg-teal-50 text-teal-700 border-teal-200',
    'Tech Repair': 'bg-violet-50 text-violet-700 border-violet-200',
    Plumbing: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    Electrical: 'bg-amber-50 text-amber-800 border-amber-200',
  };

  function renderServiceCards() {
    const { State, Utils } = window.FixFlow;
    const surgeOn = State.isSurgeActive();
    const maintenanceOn = State.isMaintenanceActive();

    const services = State.get().services.filter((s) => {
      if (!s.active) return false;
      if (activeCategory !== 'All' && s.category !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (!services.length) {
      return `
        <div class="col-span-full bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center">
          <div class="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
            <i data-lucide="search-x" class="w-6 h-6"></i>
          </div>
          <h3 class="text-base font-bold text-slate-800">No services found</h3>
          <p class="text-sm text-slate-500 mt-1">Try clearing your search or choosing another category.</p>
          <button onclick="FixFlow.Client.resetFilters()" class="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700">
            Show All Services
          </button>
        </div>
      `;
    }

    return services
      .map((s) => {
        const displayPrice = State.getEffectivePrice(s.price);
        return `
        <article class="service-card service-card-glow client-glass-card rounded-2xl overflow-hidden flex flex-col shadow-sm">
          <div class="relative h-44 bg-slate-100 overflow-hidden cursor-pointer" onclick="FixFlow.Client.openServiceModal('${s.id}')">
            <img
              src="${Utils.escapeHtml(s.image)}"
              alt="${Utils.escapeHtml(s.name)}"
              loading="lazy"
              class="w-full h-full object-cover transition duration-500 hover:scale-105"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent"></div>
            ${
              s.badge
                ? `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-white/95 text-indigo-700 shadow-sm">${Utils.escapeHtml(s.badge)}</span>`
                : ''
            }
            <span class="absolute top-3 right-3 px-2 py-1 rounded-full text-[11px] font-bold bg-slate-900/75 text-white backdrop-blur-sm flex items-center gap-1">
              <i data-lucide="star" class="w-3 h-3 text-amber-400 fill-amber-400"></i>
              ${s.rating}
            </span>
            <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[11px] font-semibold">
              <span class="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-md">${Utils.escapeHtml(s.category)}</span>
              <span class="flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3"></i>${Utils.escapeHtml(s.duration)}</span>
            </div>
          </div>

          <div class="p-4 flex-1 flex flex-col">
            <h3 class="text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug cursor-pointer hover:text-indigo-700 transition" onclick="FixFlow.Client.openServiceModal('${s.id}')">
              ${Utils.escapeHtml(s.name)}
            </h3>
            <p class="text-xs text-slate-500 mt-1.5 line-clamp-2 flex-1">${Utils.escapeHtml(s.description)}</p>

            <div class="mt-2 flex items-center justify-between gap-2">
              <span class="px-2 py-0.5 rounded-md border text-[10px] font-bold ${CATEGORY_ACCENTS[s.category] || 'bg-slate-50 text-slate-600 border-slate-200'}">${Utils.escapeHtml(s.category)}</span>
              <span class="text-[10px] font-semibold text-teal-600 flex items-center gap-0.5"><i data-lucide="shield-check" class="w-3 h-3"></i>30-day warranty</span>
            </div>
            <div class="mt-2.5 pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
              <div>
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-lg font-extrabold text-slate-900">${Utils.formatINR(displayPrice)}</span>
                  ${
                    surgeOn
                      ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">+15%</span>`
                      : s.originalPrice > s.price
                        ? `<span class="text-xs text-slate-400 line-through">${Utils.formatINR(s.originalPrice)}</span>`
                        : ''
                  }
                </div>
                <div class="text-[10px] text-slate-400">${s.reviewsCount.toLocaleString('en-IN')} reviews • ${s.addOns?.length || 0} add-ons</div>
              </div>

              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  onclick="FixFlow.Client.openServiceModal('${s.id}')"
                  class="px-2.5 py-2 rounded-xl border border-teal-200 text-teal-700 hover:bg-teal-50 text-xs font-bold transition"
                >
                  Details
                </button>
                <button
                  type="button"
                  onclick="FixFlow.Client.quickAdd('${s.id}')"
                  ${maintenanceOn ? 'disabled' : ''}
                  class="px-3 py-2 rounded-xl text-xs font-bold text-white transition shadow-sm ${
                    maintenanceOn
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-gradient-to-r from-teal-600 to-sky-600 hover:from-teal-500 hover:to-sky-500 shadow-teal-600/25'
                  }"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  function renderMyBookings(user) {
    const { State, Utils } = window.FixFlow;
    const st = State.get();
    const allMine = st.bookings.filter((b) => b.clientEmail === user.email || b.clientId === user.id);

    const filtered = allMine.filter((b) => {
      if (bookingFilter === 'All') return true;
      if (bookingFilter === 'Active') return ['Pending', 'Assigned', 'On the Way', 'In Progress'].includes(b.status);
      return b.status === bookingFilter;
    });

    const filterPills = ['All', 'Active', 'Completed', 'Cancelled'];

    return `
      <div class="animate-fade-up">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 class="text-xl font-extrabold text-slate-900">My Bookings</h2>
            <p class="text-xs text-slate-500 mt-0.5">Track live progress, share your 4-digit OTP with the technician, download invoices &amp; leave reviews.</p>
          </div>
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            ${filterPills
              .map(
                (p) => `
                <button
                  onclick="FixFlow.Client.setBookingFilter('${p}')"
                  class="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition border ${
                    bookingFilter === p
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                  }"
                >
                  ${p}
                </button>
              `
              )
              .join('')}
          </div>
        </div>

        ${
          !filtered.length
            ? `
          <div class="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center">
            <div class="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-3">
              <i data-lucide="calendar-check" class="w-6 h-6"></i>
            </div>
            <h3 class="text-base font-bold text-slate-800">No bookings in "${bookingFilter}"</h3>
            <p class="text-sm text-slate-500 mt-1">Explore services to schedule a trusted home pro in under a minute.</p>
            <button onclick="FixFlow.Client.setTab('explore')" class="mt-4 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-500 text-white text-xs font-bold">
              Browse Services
            </button>
          </div>
        `
            : `
          <div class="space-y-4">
            ${filtered
              .map((b) => {
                const tech = st.technicians.find((t) => t.id === b.techId);
                const showOtp = ['Assigned', 'On the Way', 'In Progress'].includes(b.status);
                const canCancel = ['Pending', 'Assigned'].includes(b.status);
                const draft = reviewDrafts[b.id] || { rating: 5, comment: '' };

                return `
                  <div class="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition">
                    <div class="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div class="space-y-2 flex-1 min-w-0">
                        <div class="flex items-center gap-2 flex-wrap">
                          <span class="font-mono-code text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">${b.id}</span>
                          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${Utils.statusBadgeClasses(b.status)}">
                            ${b.status}${b.status === 'Assigned' && b.accepted ? ' • Accepted' : ''}
                          </span>
                          <span class="text-xs text-slate-500 flex items-center gap-1">
                            <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
                            ${Utils.formatDate(b.scheduledDate)} • ${Utils.escapeHtml(b.timeSlot)}
                          </span>
                        </div>

                        <div class="space-y-1">
                          ${b.items
                            .map(
                              (it) => `
                            <div class="text-sm font-bold text-slate-900">
                              ${Utils.escapeHtml(it.name)} <span class="text-slate-400 font-medium">×${it.qty}</span>
                              ${
                                it.addOns?.length
                                  ? `<div class="text-[11px] text-teal-700 font-medium mt-0.5">+ ${it.addOns.map((a) => Utils.escapeHtml(a.name)).join(', ')}</div>`
                                  : ''
                              }
                            </div>
                          `
                            )
                            .join('')}
                        </div>

                        <div class="text-xs text-slate-500 flex items-start gap-1.5">
                          <i data-lucide="map-pin" class="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400"></i>
                          <span>${Utils.escapeHtml(b.address)}</span>
                        </div>

                        ${
                          tech
                            ? `
                          <div class="inline-flex items-center gap-2.5 mt-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                            <span class="w-7 h-7 rounded-full bg-gradient-to-br ${tech.avatarGradient} text-white font-bold flex items-center justify-center text-[10px]">${tech.avatarInitials}</span>
                            <div>
                              <div class="font-bold text-slate-800">${Utils.escapeHtml(tech.name)} <span class="text-amber-500 font-semibold">★ ${tech.rating}</span></div>
                              <div class="text-[10px] text-slate-500">${Utils.escapeHtml(tech.phone)} • ${tech.status}</div>
                            </div>
                          </div>
                        `
                            : b.status === 'Pending'
                              ? `<div class="text-xs text-amber-700 font-medium flex items-center gap-1.5 mt-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i> Waiting for Admin Dispatch to assign a technician...</div>`
                              : ''
                        }
                      </div>

                      <!-- Right: Total + OTP + Actions -->
                      <div class="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-3 shrink-0">
                        <div class="md:text-right">
                          <div class="text-[10px] uppercase font-bold tracking-wider text-slate-400">Total Amount</div>
                          <div class="text-xl font-extrabold text-slate-900">${Utils.formatINR(b.total)}</div>
                          ${b.promoCode ? `<div class="text-[10px] font-bold text-emerald-600">${b.promoCode} (-₹${b.discount})</div>` : ''}
                          ${b.surgeAmount > 0 ? `<div class="text-[10px] font-semibold text-amber-600">Includes +₹${b.surgeAmount} surge</div>` : ''}
                        </div>

                        ${
                          showOtp
                            ? `
                          <div class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-50 to-teal-50 border border-indigo-200 text-center">
                            <div class="text-[9px] font-extrabold uppercase tracking-wider text-indigo-600">
                              ${b.otpVerified ? 'OTP Verified ✓' : 'Start-Job OTP'}
                            </div>
                            <div class="font-mono-code text-lg font-extrabold tracking-[0.25em] text-indigo-900">${b.otp}</div>
                          </div>
                        `
                            : ''
                        }

                        ${
                          tech && showOtp
                            ? `
                          <div class="flex items-center gap-2 flex-wrap pt-1">
                            <button
                              type="button"
                              onclick="FixFlow.App.openCallModal({ name: '${Utils.escapeHtml(tech.name).replace(/'/g, "\\'")}', roleLabel: 'Assigned Technician', phone: '${Utils.escapeHtml(tech.phone)}', bookingId: '${b.id}' })"
                              class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5 transition"
                            >
                              <i data-lucide="phone-call" class="w-3.5 h-3.5"></i>
                              Call Pro
                            </button>
                            <button
                              type="button"
                              onclick="FixFlow.App.openChatDrawer('${b.id}')"
                              class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold flex items-center gap-1.5 transition"
                            >
                              <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                              Message Pro
                              ${
                                State.getMessages(b.id).length
                                  ? `<span class="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">${State.getMessages(b.id).length}</span>`
                                  : ''
                              }
                            </button>
                          </div>
                        `
                            : ''
                        }

                        <div class="flex items-center gap-2 flex-wrap md:justify-end">
                          <button
                            onclick="FixFlow.Client.openInvoiceModal('${b.id}')"
                            class="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-bold transition flex items-center gap-1.5"
                          >
                            <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                            Invoice
                          </button>
                          <button
                            onclick="FixFlow.App.openReportModal({ bookingId: '${b.id}' })"
                            class="px-3 py-1.5 rounded-xl border border-orange-200 bg-orange-50/70 hover:bg-orange-100 text-orange-700 text-xs font-bold transition flex items-center gap-1.5"
                          >
                            <i data-lucide="life-buoy" class="w-3.5 h-3.5"></i>
                            Report
                          </button>
                          ${
                            canCancel
                              ? `
                            <button
                              onclick="FixFlow.Client.handleCancelBooking('${b.id}')"
                              class="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition"
                            >
                              Cancel
                            </button>
                          `
                              : ''
                          }
                        </div>
                      </div>
                    </div>

                    ${renderBookingStepper(b.status)}

                    ${
                      b.status === 'Completed'
                        ? b.review
                          ? `
                        <div class="mt-4 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div class="flex items-center gap-1 text-amber-500 text-sm">
                              ${'★'.repeat(b.review.rating)}${'<span class="text-slate-300">★</span>'.repeat(5 - b.review.rating)}
                              <span class="ml-1.5 text-xs font-bold text-emerald-800">Your Review Submitted</span>
                            </div>
                            <p class="text-xs text-slate-700 mt-1">"${Utils.escapeHtml(b.review.comment)}"</p>
                          </div>
                          <span class="text-[10px] text-slate-500 font-medium">${Utils.formatDate(b.review.createdAt)}</span>
                        </div>
                      `
                          : `
                        <div class="mt-4 p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/70">
                          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                            <div class="text-xs font-extrabold text-indigo-900">Rate your FixFlow experience</div>
                            <div class="flex items-center gap-1">
                              ${[1, 2, 3, 4, 5]
                                .map(
                                  (star) => `
                                <button
                                  type="button"
                                  onclick="FixFlow.Client.setReviewStar('${b.id}', ${star})"
                                  class="p-0.5 text-xl leading-none transition transform hover:scale-110 ${
                                    star <= draft.rating ? 'text-amber-400' : 'text-slate-300'
                                  }"
                                  title="${star} star${star > 1 ? 's' : ''}"
                                >★</button>
                              `
                                )
                                .join('')}
                            </div>
                          </div>
                          <div class="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              id="review-comment-${b.id}"
                              value="${Utils.escapeHtml(draft.comment)}"
                              oninput="FixFlow.Client.setReviewComment('${b.id}', this.value)"
                              placeholder="Share quick feedback about the technician..."
                              class="ff-input flex-1 px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs focus:border-indigo-500"
                            />
                            <button
                              type="button"
                              onclick="FixFlow.Client.submitReview('${b.id}')"
                              class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition shrink-0"
                            >
                              Submit Review
                            </button>
                          </div>
                        </div>
                      `
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>
    `;
  }

  const Client = {
    setTab(tab) {
      activeTab = tab;
      window.FixFlow.App.render();
    },

    setCategory(cat) {
      activeCategory = cat;
      const grid = document.getElementById('client-service-grid');
      const pills = document.getElementById('client-category-pills');
      if (grid) {
        grid.innerHTML = renderServiceCards();
        window.lucide?.createIcons();
      }
      if (pills) {
        Array.from(pills.querySelectorAll('button')).forEach((btn) => {
          const isActive = btn.dataset.cat === cat;
          btn.className = `px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 ${
            isActive ? 'client-pill-active' : 'client-pill-idle'
          }`;
        });
      }
    },

    handleSearch(val) {
      searchQuery = val;
      const grid = document.getElementById('client-service-grid');
      if (grid) {
        grid.innerHTML = renderServiceCards();
        window.lucide?.createIcons();
      }
    },

    resetFilters() {
      activeCategory = 'All';
      searchQuery = '';
      window.FixFlow.App.render();
    },

    setBookingFilter(f) {
      bookingFilter = f;
      window.FixFlow.App.render();
    },

    // --- Service Details Modal ---
    openServiceModal(serviceId) {
      const { State } = window.FixFlow;
      const srv = State.get().services.find((s) => s.id === serviceId);
      if (!srv) return;
      modalServiceId = serviceId;
      modalSelectedAddOns = new Set();
      modalQty = 1;
      Client.renderServiceModal();
    },

    toggleModalAddOn(addOnId) {
      if (modalSelectedAddOns.has(addOnId)) modalSelectedAddOns.delete(addOnId);
      else modalSelectedAddOns.add(addOnId);
      Client.renderServiceModal();
    },

    changeModalQty(delta) {
      modalQty = Math.max(1, Math.min(5, modalQty + delta));
      Client.renderServiceModal();
    },

    renderServiceModal() {
      const { State, Utils, App } = window.FixFlow;
      const srv = State.get().services.find((s) => s.id === modalServiceId);
      if (!srv) return;
      const surgeOn = State.isSurgeActive();
      const maintenanceOn = State.isMaintenanceActive();

      const addOnTotal = (srv.addOns || [])
        .filter((a) => modalSelectedAddOns.has(a.id))
        .reduce((sum, a) => sum + Number(a.price), 0);
      const baseUnit = State.getEffectivePrice(srv.price);
      const addOnDisplayTotal = surgeOn ? Math.round(addOnTotal * 1.15) : addOnTotal;
      const grandUnit = baseUnit + addOnDisplayTotal;
      const total = grandUnit * modalQty;

      App.openModal(`
        <div class="bg-white rounded-3xl max-w-xl w-full overflow-hidden shadow-2xl animate-modal-pop max-h-[90vh] flex flex-col">
          <div class="relative h-52 shrink-0 bg-slate-200">
            <img src="${Utils.escapeHtml(srv.image)}" alt="${Utils.escapeHtml(srv.name)}" class="w-full h-full object-cover" />
            <div class="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent"></div>
            <button
              onclick="FixFlow.App.closeModal()"
              class="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-md"
            >
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
            <div class="absolute bottom-4 left-5 right-5 text-white">
              <div class="flex items-center gap-2 text-xs font-semibold mb-1">
                <span class="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md">${Utils.escapeHtml(srv.category)}</span>
                <span class="flex items-center gap-1"><i data-lucide="star" class="w-3.5 h-3.5 text-amber-400 fill-amber-400"></i> ${srv.rating} (${srv.reviewsCount})</span>
                <span class="flex items-center gap-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i> ${Utils.escapeHtml(srv.duration)}</span>
              </div>
              <h3 class="text-xl font-extrabold leading-tight">${Utils.escapeHtml(srv.name)}</h3>
            </div>
          </div>

          <div class="p-5 overflow-y-auto space-y-5 flex-1">
            <p class="text-sm text-slate-600 leading-relaxed">${Utils.escapeHtml(srv.description)}</p>

            ${
              srv.highlights?.length
                ? `
              <div class="grid grid-cols-1 gap-2 p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">Included Highlights</div>
                ${srv.highlights
                  .map(
                    (h) => `
                  <div class="flex items-center gap-2 text-xs text-slate-700 font-medium">
                    <i data-lucide="check-circle-2" class="w-4 h-4 text-teal-600 shrink-0"></i>
                    <span>${Utils.escapeHtml(h)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
                : ''
            }

            ${
              srv.addOns?.length
                ? `
              <div>
                <div class="flex items-center justify-between mb-2.5">
                  <span class="text-xs font-extrabold uppercase tracking-wider text-slate-700">Optional Add-Ons</span>
                  <span class="text-[11px] text-slate-400">Select to recalculate live</span>
                </div>
                <div class="space-y-2">
                  ${srv.addOns
                    .map((ao) => {
                      const checked = modalSelectedAddOns.has(ao.id);
                      const aoPrice = State.getEffectivePrice(ao.price);
                      return `
                        <label class="flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition ${
                          checked ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300'
                        }">
                          <div class="flex items-center gap-3">
                            <input
                              type="checkbox"
                              ${checked ? 'checked' : ''}
                              onchange="FixFlow.Client.toggleModalAddOn('${ao.id}')"
                              class="w-4 h-4 accent-indigo-600 rounded"
                            />
                            <span class="text-xs sm:text-sm font-semibold text-slate-800">${Utils.escapeHtml(ao.name)}</span>
                          </div>
                          <span class="text-xs font-extrabold text-teal-700">+${Utils.formatINR(aoPrice)}</span>
                        </label>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
                : ''
            }
          </div>

          <div class="p-4 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div class="flex items-center justify-between sm:justify-start gap-4">
              <div class="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1">
                <button onclick="FixFlow.Client.changeModalQty(-1)" class="w-7 h-7 rounded-lg hover:bg-slate-100 font-bold text-slate-700">−</button>
                <span class="w-6 text-center text-sm font-extrabold">${modalQty}</span>
                <button onclick="FixFlow.Client.changeModalQty(1)" class="w-7 h-7 rounded-lg hover:bg-slate-100 font-bold text-slate-700">+</button>
              </div>
              <div>
                <div class="text-[10px] font-bold uppercase text-slate-400">Live Total ${surgeOn ? '(+15% surge)' : ''}</div>
                <div class="text-xl font-extrabold text-slate-900">${Utils.formatINR(total)}</div>
              </div>
            </div>
            <button
              onclick="FixFlow.Client.addFromModal()"
              ${maintenanceOn ? 'disabled' : ''}
              class="px-5 py-3 rounded-xl text-sm font-bold text-white shadow-md transition ${
                maintenanceOn
                  ? 'bg-slate-300 cursor-not-allowed'
                  : 'bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600'
              }"
            >
              ${maintenanceOn ? 'Paused (Maintenance)' : 'Add to Booking Cart'}
            </button>
          </div>
        </div>
      `);
    },

    addFromModal() {
      const { State, App } = window.FixFlow;
      const srv = State.get().services.find((s) => s.id === modalServiceId);
      if (!srv) return;
      const chosenAddOns = (srv.addOns || []).filter((a) => modalSelectedAddOns.has(a.id));
      cart.push({
        cartId: `ci-${Date.now()}-${Math.floor(Math.random() * 99)}`,
        serviceId: srv.id,
        name: srv.name,
        category: srv.category,
        image: srv.image,
        unitPrice: srv.price,
        qty: modalQty,
        addOns: chosenAddOns.map((a) => ({ id: a.id, name: a.name, price: a.price })),
      });
      App.closeModal();
      App.showToast(`Added "${srv.name}" to Booking Cart`, 'success');
      Client.updateCartBadge();
      Client.openCartDrawer();
    },

    quickAdd(serviceId) {
      const { State, App } = window.FixFlow;
      if (State.isMaintenanceActive()) {
        App.showToast('New bookings are paused for maintenance.', 'warning');
        return;
      }
      const srv = State.get().services.find((s) => s.id === serviceId);
      if (!srv) return;
      const existing = cart.find((it) => it.serviceId === srv.id && (!it.addOns || !it.addOns.length));
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({
          cartId: `ci-${Date.now()}-${Math.floor(Math.random() * 99)}`,
          serviceId: srv.id,
          name: srv.name,
          category: srv.category,
          image: srv.image,
          unitPrice: srv.price,
          qty: 1,
          addOns: [],
        });
      }
      App.showToast(`Added "${srv.name}" to cart`, 'success');
      Client.updateCartBadge();
    },

    updateCartBadge() {
      const badge = document.getElementById('client-cart-count');
      if (badge) {
        const count = getCartCount();
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);
      }
    },

    // --- Slide-over Booking Cart Drawer ---
    openCartDrawer() {
      const { State, Utils, App } = window.FixFlow;
      if (!selectedDate) selectedDate = Utils.todayISO(1);
      const addresses = State.get().addresses;
      if (!addresses.some((a) => a.id === selectedAddressId) && addresses.length) {
        selectedAddressId = addresses[0].id;
      }
      const totals = getCartTotals();
      const maintenanceOn = State.isMaintenanceActive();

      App.openDrawer(`
        <div class="fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl flex flex-col animate-slide-right z-50">
          <!-- Drawer Header -->
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-600 to-teal-500 text-white">
            <div class="flex items-center gap-2.5">
              <i data-lucide="shopping-bag" class="w-5 h-5"></i>
              <div>
                <h3 class="text-base font-extrabold leading-tight">Booking Cart</h3>
                <p class="text-[11px] text-indigo-100">${getCartCount()} item(s) ready to schedule</p>
              </div>
            </div>
            <button onclick="FixFlow.App.closeDrawer()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center">
              <i data-lucide="x" class="w-4 h-4"></i>
            </button>
          </div>

          <!-- Drawer Body -->
          <div class="flex-1 overflow-y-auto p-5 space-y-5">
            ${
              maintenanceOn
                ? `
              <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <i data-lucide="alert-triangle" class="w-4 h-4 shrink-0"></i>
                Maintenance Mode is active — checkout is temporarily disabled.
              </div>
            `
                : ''
            }

            ${
              !cart.length
                ? `
              <div class="py-16 text-center">
                <div class="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
                  <i data-lucide="shopping-cart" class="w-7 h-7"></i>
                </div>
                <h4 class="font-bold text-slate-800">Your cart is empty</h4>
                <p class="text-xs text-slate-500 mt-1">Add a home service to book a verified FixFlow pro.</p>
                <button onclick="FixFlow.App.closeDrawer()" class="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                  Explore Services
                </button>
              </div>
            `
                : `
              <!-- Items -->
              <div class="space-y-3">
                ${cart
                  .map((it) => {
                    const aoSum = (it.addOns || []).reduce((a, x) => a + Number(x.price), 0);
                    const lineBase = (Number(it.unitPrice) + aoSum) * it.qty;
                    return `
                      <div class="p-3 rounded-2xl border border-slate-200 bg-slate-50/60 flex gap-3">
                        <img src="${Utils.escapeHtml(it.image)}" alt="" class="w-14 h-14 rounded-xl object-cover shrink-0" />
                        <div class="flex-1 min-w-0">
                          <div class="flex items-start justify-between gap-2">
                            <h4 class="text-xs font-extrabold text-slate-900 leading-snug">${Utils.escapeHtml(it.name)}</h4>
                            <button onclick="FixFlow.Client.removeCartItem('${it.cartId}')" class="text-slate-400 hover:text-rose-500">
                              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                          </div>
                          ${
                            it.addOns?.length
                              ? `<div class="text-[10px] text-teal-700 font-medium mt-0.5">+ ${it.addOns.map((a) => Utils.escapeHtml(a.name)).join(', ')}</div>`
                              : ''
                          }
                          <div class="mt-2 flex items-center justify-between">
                            <div class="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-0.5">
                              <button onclick="FixFlow.Client.updateCartQty('${it.cartId}', -1)" class="w-6 h-6 rounded text-xs font-bold hover:bg-slate-100">−</button>
                              <span class="w-5 text-center text-xs font-bold">${it.qty}</span>
                              <button onclick="FixFlow.Client.updateCartQty('${it.cartId}', 1)" class="w-6 h-6 rounded text-xs font-bold hover:bg-slate-100">+</button>
                            </div>
                            <span class="text-sm font-extrabold text-slate-900">${Utils.formatINR(lineBase)}</span>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>

              <!-- Promo Code -->
              <div class="p-3.5 rounded-2xl border border-indigo-100 bg-indigo-50/40">
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <i data-lucide="tag" class="w-3.5 h-3.5 text-indigo-600"></i> Promo Code
                  </span>
                  <span class="text-[10px] font-mono-code font-bold text-indigo-600">Try FIRST100</span>
                </div>
                ${
                  appliedPromo
                    ? `
                  <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                    <span>✓ ${appliedPromo} applied (−₹100)</span>
                    <button onclick="FixFlow.Client.removePromo()" class="underline text-[11px]">Remove</button>
                  </div>
                `
                    : `
                  <div class="flex gap-2">
                    <input
                      id="cart-promo-input"
                      type="text"
                      placeholder="Enter promo code"
                      class="ff-input flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs uppercase font-mono-code focus:border-indigo-500"
                    />
                    <button onclick="FixFlow.Client.applyPromo()" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                      Apply
                    </button>
                  </div>
                  ${promoError ? `<div class="text-[11px] text-rose-600 font-semibold mt-1.5">${Utils.escapeHtml(promoError)}</div>` : ''}
                `
                }
              </div>

              <!-- Schedule -->
              <div class="space-y-3">
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1.5">Preferred Date</label>
                  <input
                    id="cart-date"
                    type="date"
                    min="${Utils.todayISO(0)}"
                    value="${selectedDate}"
                    onchange="FixFlow.Client.setDate(this.value)"
                    class="ff-input w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label class="block text-xs font-bold text-slate-700 mb-1.5">Time Slot</label>
                  <div class="flex flex-wrap gap-1.5">
                    ${TIME_SLOTS.map(
                      (slot) => `
                      <button
                        type="button"
                        onclick="FixFlow.Client.setSlot('${slot}')"
                        class="px-3 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                          selectedSlot === slot
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-teal-400'
                        }"
                      >${slot}</button>
                    `
                    ).join('')}
                  </div>
                </div>
              </div>

              <!-- Address Selector -->
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-xs font-bold text-slate-700">Service Address</label>
                  <button onclick="FixFlow.Client.toggleAddAddress()" class="text-[11px] font-bold text-indigo-600 hover:underline">
                    ${addingAddress ? 'Cancel' : '+ Add New'}
                  </button>
                </div>
                ${
                  addingAddress
                    ? `
                  <div class="p-3 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-2 mb-2">
                    <input id="new-addr-label" placeholder="Label (e.g. Apt, Villa)" class="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs" />
                    <input id="new-addr-line" placeholder="Full street address & PIN" class="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs" />
                    <button onclick="FixFlow.Client.saveNewAddress()" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold">Save Address</button>
                  </div>
                `
                    : ''
                }
                <div class="space-y-2">
                  ${addresses
                    .map(
                      (a) => `
                    <label class="flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                      selectedAddressId === a.id ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300'
                    }">
                      <input
                        type="radio"
                        name="cart-address"
                        value="${a.id}"
                        ${selectedAddressId === a.id ? 'checked' : ''}
                        onchange="FixFlow.Client.setAddress('${a.id}')"
                        class="mt-0.5 accent-indigo-600"
                      />
                      <div class="text-xs leading-snug">
                        <div class="font-bold text-slate-800">${Utils.escapeHtml(a.label)}</div>
                        <div class="text-slate-500">${Utils.escapeHtml(a.line)}</div>
                      </div>
                    </label>
                  `
                    )
                    .join('')}
                </div>
              </div>

              <!-- Price Breakdown -->
              <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div class="flex justify-between text-slate-600">
                  <span>Item Subtotal</span>
                  <span class="font-semibold">${Utils.formatINR(totals.subtotal)}</span>
                </div>
                ${
                  totals.surgeOn
                    ? `
                  <div class="flex justify-between text-amber-700 font-semibold">
                    <span>Peak Surge Pricing (+15%)</span>
                    <span>+${Utils.formatINR(totals.surgeAmount)}</span>
                  </div>
                `
                    : ''
                }
                ${
                  totals.discount > 0
                    ? `
                  <div class="flex justify-between text-emerald-700 font-semibold">
                    <span>Promo (${appliedPromo})</span>
                    <span>−${Utils.formatINR(totals.discount)}</span>
                  </div>
                `
                    : ''
                }
                <div class="flex justify-between text-slate-600">
                  <span>Safety &amp; Warranty Fee</span>
                  <span class="text-emerald-600 font-bold">FREE</span>
                </div>
                <div class="pt-2 border-t border-slate-200 flex justify-between text-sm font-extrabold text-slate-900">
                  <span>Grand Total</span>
                  <span>${Utils.formatINR(totals.total)}</span>
                </div>
              </div>
            `
            }
          </div>

          ${
            cart.length
              ? `
            <div class="p-4 border-t border-slate-100 bg-white">
              <button
                onclick="FixFlow.Client.checkout()"
                ${maintenanceOn ? 'disabled' : ''}
                class="w-full py-3 rounded-xl font-extrabold text-sm text-white shadow-lg transition flex items-center justify-center gap-2 ${
                  maintenanceOn
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-gradient-to-r from-indigo-600 to-teal-500 hover:from-indigo-700 hover:to-teal-600 shadow-indigo-500/25'
                }"
              >
                <span>Confirm Booking • ${Utils.formatINR(totals.total)}</span>
                <i data-lucide="arrow-right" class="w-4 h-4"></i>
              </button>
            </div>
          `
              : ''
          }
        </div>
      `);
    },

    updateCartQty(cartId, delta) {
      const idx = cart.findIndex((x) => x.cartId === cartId);
      if (idx === -1) return;
      cart[idx].qty += delta;
      if (cart[idx].qty <= 0) cart.splice(idx, 1);
      Client.updateCartBadge();
      Client.openCartDrawer();
    },

    removeCartItem(cartId) {
      cart = cart.filter((x) => x.cartId !== cartId);
      Client.updateCartBadge();
      Client.openCartDrawer();
    },

    applyPromo() {
      const code = (document.getElementById('cart-promo-input')?.value || '').trim().toUpperCase();
      const { subtotal } = getCartTotals();
      if (code === 'FIRST100') {
        if (subtotal < 200) {
          promoError = 'Add items worth ₹200+ to unlock FIRST100.';
        } else {
          appliedPromo = 'FIRST100';
          promoError = '';
          window.FixFlow.App.showToast('Promo FIRST100 applied! ₹100 saved.', 'success');
        }
      } else {
        promoError = 'Invalid code. Try FIRST100 for ₹100 off.';
      }
      Client.openCartDrawer();
    },

    removePromo() {
      appliedPromo = '';
      promoError = '';
      Client.openCartDrawer();
    },

    setDate(val) {
      selectedDate = val;
    },

    setSlot(slot) {
      selectedSlot = slot;
      Client.openCartDrawer();
    },

    setAddress(addrId) {
      selectedAddressId = addrId;
    },

    toggleAddAddress() {
      addingAddress = !addingAddress;
      Client.openCartDrawer();
    },

    saveNewAddress() {
      const label = document.getElementById('new-addr-label')?.value || '';
      const line = document.getElementById('new-addr-line')?.value || '';
      if (!line.trim()) {
        window.FixFlow.App.showToast('Please enter a street address.', 'error');
        return;
      }
      const addr = window.FixFlow.State.addAddress(label, line);
      selectedAddressId = addr.id;
      addingAddress = false;
      Client.openCartDrawer();
    },

    checkout() {
      const { State, App } = window.FixFlow;
      const user = State.getSession();
      const addr = State.get().addresses.find((a) => a.id === selectedAddressId) || State.get().addresses[0];
      const res = State.createBooking({
        user,
        items: cart,
        address: addr ? addr.line : 'Bengaluru',
        scheduledDate: selectedDate || window.FixFlow.Utils.todayISO(1),
        timeSlot: selectedSlot,
        promoCode: appliedPromo,
      });
      if (!res.ok) {
        App.showToast(res.error, 'error');
        return;
      }
      cart = [];
      appliedPromo = '';
      promoError = '';
      App.closeDrawer();
      activeTab = 'bookings';
      App.showToast(`Booking ${res.booking.id} confirmed! Share OTP ${res.booking.otp} with your pro.`, 'success');
      App.render();
    },

    handleCancelBooking(bookingId) {
      const { State, App } = window.FixFlow;
      App.confirm({
        title: `Cancel Booking ${bookingId}?`,
        message: 'Are you sure you want to cancel this booking? This action is logged in real time.',
        confirmText: 'Yes, Cancel',
        danger: true,
        onConfirm: () => {
          const res = State.cancelBooking(bookingId, State.getSession());
          if (res.ok) App.showToast(`Booking ${bookingId} cancelled.`, 'warning');
          else App.showToast(res.error, 'error');
        },
      });
    },

    setReviewStar(bookingId, stars) {
      reviewDrafts[bookingId] = reviewDrafts[bookingId] || { rating: 5, comment: '' };
      reviewDrafts[bookingId].rating = stars;
      window.FixFlow.App.render();
    },

    setReviewComment(bookingId, text) {
      reviewDrafts[bookingId] = reviewDrafts[bookingId] || { rating: 5, comment: '' };
      reviewDrafts[bookingId].comment = text;
    },

    submitReview(bookingId) {
      const { State, App } = window.FixFlow;
      const draft = reviewDrafts[bookingId] || { rating: 5, comment: '' };
      const comment = document.getElementById(`review-comment-${bookingId}`)?.value || draft.comment;
      const res = State.submitReview(bookingId, draft.rating, comment, State.getSession());
      if (res.ok) {
        delete reviewDrafts[bookingId];
        App.showToast('Thank you! Your review updated our ratings live.', 'success');
      } else {
        App.showToast(res.error, 'error');
      }
    },

    // --- Printable Invoice Modal ---
    openInvoiceModal(bookingId) {
      const { State, Utils, App } = window.FixFlow;
      const st = State.get();
      const b = st.bookings.find((x) => x.id === bookingId);
      if (!b) return;
      const tech = st.technicians.find((t) => t.id === b.techId);

      App.openModal(`
        <div class="bg-white rounded-3xl max-w-xl w-full shadow-2xl overflow-hidden animate-modal-pop max-h-[92vh] flex flex-col">
          <div id="printable-invoice" class="p-6 sm:p-8 overflow-y-auto space-y-6">
            <div class="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center">
                    ${window.FixFlow.logoSVG('w-4 h-4')}
                  </div>
                  <span class="text-xl font-extrabold text-slate-900">Fix<span class="text-teal-600">Flow</span></span>
                </div>
                <div class="text-[11px] text-slate-500 mt-1.5">FixFlow Home Services Pvt. Ltd. • GSTIN: 29AABCF1234K1Z5</div>
              </div>
              <div class="text-right">
                <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tax Invoice</div>
                <div class="font-mono-code text-sm font-extrabold text-indigo-700">INV-${b.id}</div>
                <div class="text-[11px] text-slate-500">${Utils.formatDate(b.createdAt)}</div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div class="text-[10px] font-bold uppercase text-slate-400 mb-1">Billed To</div>
                <div class="font-bold text-slate-900">${Utils.escapeHtml(b.clientName)}</div>
                <div class="text-slate-500">${Utils.escapeHtml(b.clientEmail)}</div>
                <div class="text-slate-500 mt-0.5 leading-relaxed">${Utils.escapeHtml(b.address)}</div>
              </div>
              <div class="sm:text-right">
                <div class="text-[10px] font-bold uppercase text-slate-400 mb-1">Booking Details</div>
                <div class="font-bold text-slate-900">Schedule: ${Utils.formatDate(b.scheduledDate)} · ${Utils.escapeHtml(b.timeSlot)}</div>
                <div class="text-slate-500">Status: <strong class="text-slate-800">${b.status}</strong></div>
                <div class="text-slate-500">Technician: <strong class="text-slate-800">${tech ? Utils.escapeHtml(tech.name) : 'Pending Dispatch'}</strong></div>
              </div>
            </div>

            <div class="border border-slate-200 rounded-2xl overflow-hidden">
              <table class="w-full text-xs">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr>
                    <th class="text-left px-4 py-2.5 font-bold">Service Description</th>
                    <th class="text-center px-3 py-2.5 font-bold">Qty</th>
                    <th class="text-right px-4 py-2.5 font-bold">Amount</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${b.items
                    .map((it) => {
                      const aoRows = (it.addOns || [])
                        .map(
                          (ao) => `
                        <tr class="text-slate-600 bg-slate-50/40">
                          <td class="px-4 py-2 pl-7 text-[11px]">+ ${Utils.escapeHtml(ao.name)}</td>
                          <td class="text-center px-3 py-2">${it.qty}</td>
                          <td class="text-right px-4 py-2 font-medium">${Utils.formatINR(ao.price * it.qty)}</td>
                        </tr>
                      `
                        )
                        .join('');
                      return `
                        <tr>
                          <td class="px-4 py-2.5 font-bold text-slate-900">${Utils.escapeHtml(it.name)}</td>
                          <td class="text-center px-3 py-2.5">${it.qty}</td>
                          <td class="text-right px-4 py-2.5 font-bold">${Utils.formatINR(it.unitPrice * it.qty)}</td>
                        </tr>
                        ${aoRows}
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>

            <div class="flex justify-end">
              <div class="w-full sm:w-64 space-y-1.5 text-xs">
                <div class="flex justify-between text-slate-600"><span>Subtotal</span><span class="font-semibold">${Utils.formatINR(b.subtotal)}</span></div>
                ${b.surgeAmount > 0 ? `<div class="flex justify-between text-amber-700"><span>Surge (+15%)</span><span class="font-semibold">+${Utils.formatINR(b.surgeAmount)}</span></div>` : ''}
                ${b.discount > 0 ? `<div class="flex justify-between text-emerald-700"><span>Promo (${b.promoCode})</span><span class="font-semibold">−${Utils.formatINR(b.discount)}</span></div>` : ''}
                <div class="flex justify-between text-slate-600"><span>Taxes &amp; Safety Kit</span><span class="text-emerald-600 font-bold">Included</span></div>
                <div class="pt-2 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Total</span><span>${Utils.formatINR(b.total)}</span>
                </div>
              </div>
            </div>

            <div class="pt-4 border-t border-dashed border-slate-200 text-center text-[11px] text-slate-400">
              Thank you for choosing FixFlow! Covered under our 30-day doorstep service warranty.
            </div>
          </div>

          <div class="no-print px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
            <button onclick="FixFlow.App.closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100">
              Close
            </button>
            <button onclick="window.print()" class="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-500 text-white text-xs font-bold shadow-sm flex items-center gap-1.5">
              <i data-lucide="printer" class="w-3.5 h-3.5"></i>
              Print Invoice
            </button>
          </div>
        </div>
      `);
    },

    render() {
      const { State, Auth, Utils } = window.FixFlow;
      const st = State.get();
      const user = State.getSession();
      const promoOn = State.isPromoBannerActive();
      const maintenanceOn = State.isMaintenanceActive();
      const surgeOn = State.isSurgeActive();
      const myBookingCount = st.bookings.filter((b) => b.clientEmail === user.email || b.clientId === user.id).length;
      const categories = ['All', ...State.CATEGORIES];

      return `
        <div class="relative min-h-screen flex flex-col">
          <!-- Static crisp home-interior background + subtle neutral dark-slate scrim -->
          <div class="client-bg-stage" aria-hidden="true">
            <img src="${State.VERIFIED_IMAGES.clientBg}" alt="" class="client-bg-static" />
            <div class="client-bg-scrim"></div>
          </div>
          <div class="portal-content-layer min-h-screen flex flex-col relative z-10">
          <!-- Developer-Controlled Live Promo Banner -->
          ${
            promoOn
              ? `
            <div class="promo-banner-grad client-promo-frost text-white px-4 py-2 text-center text-xs font-semibold flex items-center justify-center gap-2 flex-wrap">
              <i data-lucide="sparkles" class="w-3.5 h-3.5 text-amber-300"></i>
              <span>${Utils.escapeHtml(st.featureFlags.promoBanner.message)}</span>
              <span class="font-mono-code text-[10px] px-2 py-0.5 rounded-full bg-white/20 font-bold">FIRST100</span>
            </div>
          `
              : ''
          }

          <!-- Top Sticky Frosted Navigation -->
          <header class="sticky top-0 z-30 client-glass-header">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <!-- Logo -->
              <div class="flex items-center gap-6 min-w-0">
                <button onclick="FixFlow.Client.setTab('explore')" class="flex items-center gap-2 shrink-0">
                  <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white flex items-center justify-center shadow-md shadow-teal-600/20">
                    ${window.FixFlow.logoSVG('w-4 h-4 sm:w-5 sm:h-5')}
                  </div>
                  <span class="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 hidden min-[410px]:inline">Fix<span class="text-teal-600">Flow</span></span>
                </button>

                <nav class="hidden md:flex items-center gap-1 bg-slate-900/5 p-1 rounded-xl">
                  <button
                    onclick="FixFlow.Client.setTab('explore')"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeTab === 'explore' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }"
                  >
                    Explore Services
                  </button>
                  <button
                    onclick="FixFlow.Client.setTab('bookings')"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                      activeTab === 'bookings' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }"
                  >
                    My Bookings
                    <span class="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      activeTab === 'bookings' ? 'bg-teal-100 text-teal-700' : 'bg-slate-200 text-slate-700'
                    }">${myBookingCount}</span>
                  </button>
                </nav>
              </div>

              <!-- Right Actions -->
              <div class="flex items-center gap-1.5 sm:gap-2">
                <button
                  onclick="FixFlow.App.openDirectChatModal('support-client:${Utils.escapeHtml(user.email)}', 'Support Team Chat', 'Private channel with FixFlow Support Desk')"
                  class="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-teal-50/90 hover:bg-teal-100 border border-teal-200 text-teal-700 text-xs font-bold transition"
                  title="Private Messages from Support Team"
                >
                  <i data-lucide="messages-square" class="w-3.5 h-3.5"></i>
                  <span class="hidden lg:inline">Support Chat</span>
                  ${
                    State.getUnreadCount('client', `support-client:${user.email}`) > 0
                      ? `<span class="min-w-[17px] h-[17px] px-1 rounded-full bg-orange-500 text-white text-[10px] font-extrabold flex items-center justify-center">${State.getUnreadCount('client', `support-client:${user.email}`)}</span>`
                      : ''
                  }
                </button>

                <button
                  onclick="FixFlow.App.openReportModal({})"
                  class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-700 text-xs font-bold transition"
                  title="Report an issue or contact Support"
                >
                  <i data-lucide="life-buoy" class="w-3.5 h-3.5"></i>
                  <span class="hidden md:inline">Report</span>
                </button>

                <button
                  onclick="FixFlow.Client.openCartDrawer()"
                  class="relative px-3 py-1.5 rounded-full bg-sky-50/90 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <i data-lucide="shopping-bag" class="w-4 h-4"></i>
                  <span class="hidden sm:inline">Cart</span>
                  <span id="client-cart-count" class="${getCartCount() === 0 ? 'hidden' : ''} min-w-[18px] h-[18px] px-1 rounded-full bg-sky-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    ${getCartCount()}
                  </span>
                </button>

                ${Auth.renderRoleSwitcher('client')}
                ${window.FixFlow.App.renderProfileSettingsButtons('client')}

                <button
                  onclick="FixFlow.Auth.logout()"
                  class="p-2 rounded-full border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-600 hover:text-rose-600 transition"
                  title="Logout"
                >
                  <i data-lucide="log-out" class="w-4 h-4"></i>
                </button>
              </div>
            </div>

            <!-- Mobile Tabs -->
            <div class="md:hidden px-4 pb-2.5 flex gap-2">
              <button
                onclick="FixFlow.Client.setTab('explore')"
                class="flex-1 py-1.5 rounded-lg text-xs font-bold border ${activeTab === 'explore' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'}"
              >Explore</button>
              <button
                onclick="FixFlow.Client.setTab('bookings')"
                class="flex-1 py-1.5 rounded-lg text-xs font-bold border ${activeTab === 'bookings' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'}"
              >My Bookings (${myBookingCount})</button>
            </div>
          </header>

          <!-- Main Content -->
          <main class="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1">
            <!-- Live Developer Feature Flag Status Banners -->
            ${
              maintenanceOn
                ? `
              <div class="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-3 shadow-sm">
                <div class="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <i data-lucide="construction" class="w-5 h-5 text-rose-600"></i>
                </div>
                <div class="text-xs sm:text-sm">
                  <div class="font-extrabold">Scheduled Maintenance Mode Active</div>
                  <p class="text-rose-700/90 mt-0.5">New bookings are temporarily paused by Developer Ops. You can still browse services and view existing bookings.</p>
                </div>
              </div>
            `
                : ''
            }

            ${
              surgeOn
                ? `
              <div class="mb-6 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
                  <i data-lucide="zap" class="w-4 h-4 text-amber-600 fill-amber-500"></i>
                  <span>High Demand Surge Active: <strong>+15% peak pricing</strong> applied live across all services &amp; add-ons.</span>
                </div>
                <span class="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">FLAG: SURGE_ON</span>
              </div>
            `
                : ''
            }

            ${
              activeTab === 'explore'
                ? `
              <!-- Clean Ocean Teal & Sky Blue Hero Banner -->
              <section class="relative overflow-hidden rounded-3xl client-hero-glow bg-gradient-to-br from-teal-700/95 via-sky-700/92 to-emerald-600/92 text-white p-6 sm:p-9 lg:p-10 mb-6">
                <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                  <div class="lg:col-span-7">
                    <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold mb-4">
                      <i data-lucide="map-pin" class="w-3.5 h-3.5 text-amber-300"></i>
                      Serving Bengaluru • Hello, ${Utils.escapeHtml(user.name.split(' ')[0])}
                    </div>
                    <h1 class="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                      Trusted home experts at your doorstep in 60 mins.
                    </h1>
                    <p class="mt-2.5 text-sm text-sky-50 max-w-xl">
                      Verified technicians, live chat &amp; call, transparent ₹ pricing, OTP check-in safety, and 30-day warranty on every visit.
                    </p>

                    <!-- Live Search Input -->
                    <div class="mt-6 relative max-w-xl">
                      <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2"></i>
                      <input
                        type="search"
                        value="${Utils.escapeHtml(searchQuery)}"
                        oninput="FixFlow.Client.handleSearch(this.value)"
                        placeholder="Search AC service, sofa cleaning, laptop repair, plumber..."
                        class="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white/95 text-slate-900 placeholder:text-slate-400 text-sm font-medium shadow-lg focus:outline-none focus:ring-4 focus:ring-amber-300/50"
                      />
                    </div>
                  </div>

                  <!-- Right Featured Photo Card -->
                  <div class="lg:col-span-5 hidden sm:block">
                    <div class="relative rounded-2xl overflow-hidden border border-white/35 shadow-2xl bg-white/10 backdrop-blur-sm">
                      <img
                        src="${State.VERIFIED_IMAGES.clientHero}"
                        alt="Bright modern home serviced by FixFlow"
                        class="w-full h-56 lg:h-64 object-cover"
                      />
                      <div class="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent"></div>
                      <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                        <div class="glass-card px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shadow-md">
                          <i data-lucide="star" class="w-3.5 h-3.5 text-amber-300 fill-amber-300"></i>
                          4.9★ Avg Rating
                        </div>
                        <div class="glass-card px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shadow-md">
                          <i data-lucide="zap" class="w-3.5 h-3.5 text-emerald-300"></i>
                          Instant Dispatch
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <!-- Frosted Glass Value Strip (Sky, Teal, Amber, Emerald) -->
              <section class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                <div class="client-value-card client-value-sky rounded-2xl p-3.5 flex items-center gap-3">
                  <span class="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-sky-600/25"><i data-lucide="badge-check" class="w-4 h-4"></i></span>
                  <div><div class="text-xs font-extrabold text-slate-900">Verified Pros</div><div class="text-[10px] text-slate-600">Background-checked</div></div>
                </div>
                <div class="client-value-card client-value-teal rounded-2xl p-3.5 flex items-center gap-3">
                  <span class="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-teal-600/25"><i data-lucide="shield-check" class="w-4 h-4"></i></span>
                  <div><div class="text-xs font-extrabold text-slate-900">OTP Check-In</div><div class="text-[10px] text-slate-600">4-digit safety code</div></div>
                </div>
                <div class="client-value-card client-value-amber rounded-2xl p-3.5 flex items-center gap-3">
                  <span class="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-500/25"><i data-lucide="tag" class="w-4 h-4"></i></span>
                  <div><div class="text-xs font-extrabold text-slate-900">FIRST100 Deal</div><div class="text-[10px] text-slate-600">₹100 off in cart</div></div>
                </div>
                <div class="client-value-card client-value-emerald rounded-2xl p-3.5 flex items-center gap-3">
                  <span class="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/25"><i data-lucide="messages-square" class="w-4 h-4"></i></span>
                  <div><div class="text-xs font-extrabold text-slate-900">Live Pro Chat</div><div class="text-[10px] text-slate-600">Call &amp; message direct</div></div>
                </div>
              </section>

              <!-- Interactive Category Filter Pills -->
              <div id="client-category-pills" class="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 pb-2 mb-6">
                ${categories
                  .map(
                    (cat) => `
                  <button
                    type="button"
                    data-cat="${Utils.escapeHtml(cat)}"
                    onclick="FixFlow.Client.setCategory('${cat}')"
                    class="px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 ${
                      activeCategory === cat ? 'client-pill-active' : 'client-pill-idle'
                    }"
                  >
                    ${Utils.escapeHtml(cat)}
                  </button>
                `
                  )
                  .join('')}
              </div>

              <!-- Service Grid -->
              <div id="client-service-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                ${renderServiceCards()}
              </div>
            `
                : renderMyBookings(user)
            }
          </main>

          <footer class="bg-white/85 backdrop-blur-md border-t border-slate-200/80 py-5 mt-8">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <div class="flex items-center gap-2 font-semibold text-slate-700">
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                FixFlow Client Portal • Real-time synced with Admin, Tech, Support &amp; Dev
              </div>
              <div>Promo tip: Use <span class="font-mono-code font-bold text-indigo-600">FIRST100</span> in Cart for ₹100 off</div>
            </div>
          </footer>
          </div>
        </div>
      `;
    },
  };

  window.FixFlow.Client = Client;
})();
