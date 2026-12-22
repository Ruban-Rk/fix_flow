/**
 * FixFlow — Centralized State Store, Persistence, Audit Logger & Feature Flags
 * All 4 portals share this single live localStorage-backed store.
 */
window.FixFlow = window.FixFlow || {};

(function () {
  'use strict';

  const STATE_KEY = 'fixflow_state_v1';
  const SESSION_KEY = 'fixflow_session_v1';
  const MAX_AUDIT_LOGS = 200;

  const CATEGORIES = [
    'AC & Appliances',
    'Cleaning',
    'Tech Repair',
    'Plumbing',
    'Electrical',
  ];

  const BOOKING_STATUSES = [
    'Pending',
    'Assigned',
    'On the Way',
    'In Progress',
    'Completed',
    'Cancelled',
  ];

  // Verified HTTP 200 Unsplash image URLs
  const VERIFIED_IMAGES = {
    ac: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
    washing: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
    fridge: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=800&q=80',
    homeClean: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80',
    kitchen: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
    sofa: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
    bathroom: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
    laptop: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80',
    phone: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80',
    plumbing: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=800&q=80',
    pipe: 'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80',
    electrical: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=800&q=80',
    lighting: 'https://images.unsplash.com/photo-1565814329452-e1efa11c5b89?auto=format&fit=crop&w=800&q=80',
    hero: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
    loginBg: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80',
    clientHero: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80',
    supportBg: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1400&q=80',
    techBg: 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?auto=format&fit=crop&w=1400&q=80',
    adminBg: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80',
    clientBg: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1400&q=80',
  };

  // Utility Helpers
  const Utils = {
    escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    formatINR(amount) {
      const num = Math.round(Number(amount) || 0);
      return '₹' + num.toLocaleString('en-IN');
    },
    formatDate(isoOrDate) {
      if (!isoOrDate) return '—';
      const d = new Date(isoOrDate);
      if (isNaN(d.getTime())) return String(isoOrDate);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    },
    formatTime(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso);
      return d.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    },
    formatDateTime(iso) {
      return `${Utils.formatDate(iso)}, ${Utils.formatTime(iso)}`;
    },
    todayISO(offsetDays = 0) {
      const d = new Date();
      d.setDate(d.getDate() + offsetDays);
      return d.toISOString().split('T')[0];
    },
    generateOTP() {
      return String(Math.floor(1000 + Math.random() * 9000));
    },
    generateId(prefix) {
      const rand = Math.floor(1000 + Math.random() * 9000);
      return `${prefix}-${rand}`;
    },
    statusBadgeClasses(status) {
      const map = {
        Pending: 'bg-amber-100 text-amber-800 border-amber-200',
        Assigned: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        'On the Way': 'bg-cyan-100 text-cyan-800 border-cyan-200',
        'In Progress': 'bg-violet-100 text-violet-800 border-violet-200',
        Completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        Cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
      };
      return map[status] || 'bg-slate-100 text-slate-700 border-slate-200';
    },
    syntaxHighlightJSON(obj) {
      const json = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
      const escaped = Utils.escapeHtml(json);
      return escaped.replace(
        /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
        (match) => {
          let cls = 'json-number';
          if (/^"/.test(match)) {
            cls = /:$/.test(match) ? 'json-key' : 'json-string';
          } else if (/true|false/.test(match)) {
            cls = 'json-boolean';
          } else if (/null/.test(match)) {
            cls = 'json-null';
          }
          return `<span class="${cls}">${match}</span>`;
        }
      );
    },
    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 500);
    },
  };

  function createSeedState() {
    const now = Date.now();
    const min = 60 * 1000;
    const hr = 60 * min;
    const day = 24 * hr;

    return {
      version: '1.0.0',
      createdAt: new Date(now - 7 * day).toISOString(),
      users: [
        {
          id: 'usr-client-1',
          name: 'Ananya Verma',
          email: 'client@fixflow.in',
          password: 'client123',
          role: 'client',
          phone: '+91 98765 43210',
          avatarInitials: 'AV',
        },
        {
          id: 'usr-admin-1',
          name: 'Siddharth Rao',
          email: 'admin@fixflow.in',
          password: 'admin123',
          role: 'admin',
          phone: '+91 98200 11223',
          avatarInitials: 'SR',
        },
        {
          id: 'usr-tech-1',
          name: 'Rahul Sharma',
          email: 'tech@fixflow.in',
          password: 'tech123',
          role: 'technician',
          techId: 'tech-1',
          techCode: 'FF-TECH-0001',
          phone: '+91 99100 55667',
          avatarInitials: 'RS',
        },
        {
          id: 'usr-dev-1',
          name: 'Meera Krishnan',
          email: 'dev@fixflow.in',
          password: 'dev123',
          role: 'developer',
          phone: '+91 97400 88990',
          avatarInitials: 'MK',
        },
        {
          id: 'usr-support-1',
          name: 'Divya Menon',
          email: 'support@fixflow.in',
          password: 'support123',
          role: 'support',
          phone: '+91 98801 44556',
          avatarInitials: 'DM',
        },
      ],
      addresses: [
        {
          id: 'addr-1',
          label: 'Home',
          line: '402, Emerald Heights, 12th Main, Indiranagar, Bengaluru 560038',
        },
        {
          id: 'addr-2',
          label: 'Work Studio',
          line: '2nd Floor, Orbit Hub, 80 Feet Road, Koramangala, Bengaluru 560034',
        },
        {
          id: 'addr-3',
          label: 'Parents Home',
          line: 'Villa 14, Palm Meadows, Whitefield, Bengaluru 560066',
        },
      ],
      services: [
        {
          id: 'srv-1',
          name: 'AC Foam-Jet Deep Service',
          category: 'AC & Appliances',
          description: 'Complete split/window AC cleaning with foam-jet coil wash, drain flush, gas pressure check, and cooling optimization.',
          price: 599,
          originalPrice: 799,
          duration: '60 mins',
          rating: 4.9,
          reviewsCount: 1420,
          image: VERIFIED_IMAGES.ac,
          active: true,
          badge: 'Bestseller',
          highlights: ['Foam-jet indoor & outdoor unit wash', 'Mess-free splash jacket protection', '30-day FixFlow cooling warranty'],
          addOns: [
            { id: 'ao-1a', name: 'Anti-rust Coil Coating', price: 249 },
            { id: 'ao-1b', name: 'Gas Top-up Check & Valve Seal', price: 399 },
            { id: 'ao-1c', name: 'Stabilizer & Socket Safety Audit', price: 149 },
          ],
        },
        {
          id: 'srv-2',
          name: 'Washing Machine Diagnostics & Fix',
          category: 'AC & Appliances',
          description: 'Front-load & top-load inspection covering drum vibration, drainage blockages, PCB faults, and motor calibration.',
          price: 449,
          originalPrice: 599,
          duration: '50 mins',
          rating: 4.8,
          reviewsCount: 874,
          image: VERIFIED_IMAGES.washing,
          active: true,
          badge: 'Top Rated',
          highlights: ['Genuine OEM spare parts guidance', 'Noise & spin cycle balance test', 'Transparent quote before part change'],
          addOns: [
            { id: 'ao-2a', name: 'Drum Descaling Deep Clean', price: 299 },
            { id: 'ao-2b', name: 'Inlet Hose Replacement', price: 199 },
          ],
        },
        {
          id: 'srv-3',
          name: 'Refrigerator Cooling & Gas Repair',
          category: 'AC & Appliances',
          description: 'Fast troubleshooting for single, double-door, and inverter fridges with thermostat testing and compressor health check.',
          price: 499,
          originalPrice: 649,
          duration: '55 mins',
          rating: 4.7,
          reviewsCount: 612,
          image: VERIFIED_IMAGES.fridge,
          active: true,
          badge: null,
          highlights: ['Cooling coil & defrost sensor test', 'Door gasket airtight check', '30-day service assurance'],
          addOns: [
            { id: 'ao-3a', name: 'Condenser Coil Vacuuming', price: 179 },
            { id: 'ao-3b', name: 'Door Gasket Alignment', price: 249 },
          ],
        },
        {
          id: 'srv-4',
          name: 'Full Home Deep Cleaning (2 BHK)',
          category: 'Cleaning',
          description: 'Hospital-grade sanitization across bedrooms, living hall, kitchen surfaces, balconies, fans, and hard-to-reach corners.',
          price: 2499,
          originalPrice: 3299,
          duration: '4 hrs',
          rating: 4.9,
          reviewsCount: 2150,
          image: VERIFIED_IMAGES.homeClean,
          active: true,
          badge: 'Bestseller',
          highlights: ['2–3 background-verified specialists', 'Eco-safe enzyme cleaning solutions', 'High-suction HEPA vacuuming'],
          addOns: [
            { id: 'ao-4a', name: 'Interior Window & Track Detailing', price: 399 },
            { id: 'ao-4b', name: 'Refrigerator Interior Sanitize', price: 249 },
            { id: 'ao-4c', name: 'Ceiling Fans & Light Fixtures', price: 299 },
          ],
        },
        {
          id: 'srv-5',
          name: 'Kitchen Chimney & Oil Degreasing',
          category: 'Cleaning',
          description: 'Heavy grease removal for modular kitchen tiles, stove hob, chimney baffle filters, cabinets exterior, and sink polishing.',
          price: 999,
          originalPrice: 1299,
          duration: '90 mins',
          rating: 4.8,
          reviewsCount: 930,
          image: VERIFIED_IMAGES.kitchen,
          active: true,
          badge: 'Popular',
          highlights: ['Food-safe degreaser chemicals', 'Chimney filter steam wash', 'Stainless steel streak-free polish'],
          addOns: [
            { id: 'ao-5a', name: 'Microwave & Oven Steam Clean', price: 299 },
            { id: 'ao-5b', name: 'Cabinet Interior Wipe-down', price: 349 },
          ],
        },
        {
          id: 'srv-6',
          name: 'Sofa & Upholstery Shampooing',
          category: 'Cleaning',
          description: 'Deep foam extraction cleaning for 5-seater fabric or suede sofas removing stains, dust mites, pet hair, and odors.',
          price: 799,
          originalPrice: 1099,
          duration: '75 mins',
          rating: 4.8,
          reviewsCount: 1185,
          image: VERIFIED_IMAGES.sofa,
          active: true,
          badge: null,
          highlights: ['Quick-dry fabric-safe shampoo', 'Allergen & odor neutralization', 'Includes 5 cushions free'],
          addOns: [
            { id: 'ao-6a', name: 'Anti-Stain Fabric Guard Spray', price: 299 },
            { id: 'ao-6b', name: 'Extra Carpet/Rug Clean (medium)', price: 399 },
          ],
        },
        {
          id: 'srv-7',
          name: 'Bathroom Scrub & Sanitization',
          category: 'Cleaning',
          description: 'Removes hard-water scaling, soap scum, and grout stains across tiles, glass partition, faucets, mirror, and WC.',
          price: 499,
          originalPrice: 699,
          duration: '60 mins',
          rating: 4.9,
          reviewsCount: 1640,
          image: VERIFIED_IMAGES.bathroom,
          active: true,
          badge: 'Top Rated',
          highlights: ['Chrome fittings descaling shine', 'Exhaust fan & mirror detailing', 'Disinfectant fog finish'],
          addOns: [
            { id: 'ao-7a', name: 'Add 2nd Bathroom (-15% bundle)', price: 399 },
            { id: 'ao-7b', name: 'Anti-fungal Grout Treatment', price: 199 },
          ],
        },
        {
          id: 'srv-8',
          name: 'Laptop Diagnostics & Thermal Tune-up',
          category: 'Tech Repair',
          description: 'Overheating fix, internal dust cleanup, premium thermal paste repasting, SSD health check, and OS speed optimization.',
          price: 699,
          originalPrice: 999,
          duration: '60 mins',
          rating: 4.9,
          reviewsCount: 740,
          image: VERIFIED_IMAGES.laptop,
          active: true,
          badge: 'New',
          highlights: ['Works for MacBook, Dell, HP, Lenovo', 'Arctic-grade thermal paste used', 'Data-privacy first doorstep service'],
          addOns: [
            { id: 'ao-8a', name: 'OS Malware & Startup Optimization', price: 299 },
            { id: 'ao-8b', name: 'Data Backup to External Drive', price: 249 },
          ],
        },
        {
          id: 'srv-9',
          name: 'Smartphone Screen & Battery Check',
          category: 'Tech Repair',
          description: 'Doorstep precision repair for cracked glass, rapid battery drain, charging port lint block, and speaker tuning.',
          price: 549,
          originalPrice: 749,
          duration: '45 mins',
          rating: 4.7,
          reviewsCount: 520,
          image: VERIFIED_IMAGES.phone,
          active: true,
          badge: null,
          highlights: ['Certified ESD-safe technician kit', 'Battery cycle & health printout', '6-month spare warranty option'],
          addOns: [
            { id: 'ao-9a', name: 'Edge-to-Edge Tempered Glass', price: 199 },
            { id: 'ao-9b', name: 'Port & Speaker Ultrasonic Clean', price: 149 },
          ],
        },
        {
          id: 'srv-10',
          name: 'Tap, Leak & Pipe Repair',
          category: 'Plumbing',
          description: 'Fix dripping mixers, concealed pipe leaks, jammed flush valves, jet sprays, and under-sink water traps quickly.',
          price: 349,
          originalPrice: 499,
          duration: '45 mins',
          rating: 4.8,
          reviewsCount: 1320,
          image: VERIFIED_IMAGES.plumbing,
          active: true,
          badge: 'Express',
          highlights: ['30-min rapid arrival guarantee', 'Zero-seepage Teflon & silicone seal', 'No hidden inspection fees'],
          addOns: [
            { id: 'ao-10a', name: 'Water-Saver Aerator Upgrade', price: 149 },
            { id: 'ao-10b', name: 'Silicone Sink Edge Resealing', price: 199 },
          ],
        },
        {
          id: 'srv-11',
          name: 'Drain Blockage & RO Flush',
          category: 'Plumbing',
          description: 'High-pressure drain unclogging for kitchen sinks/balconies plus RO sediment filter flush and TDS water testing.',
          price: 449,
          originalPrice: 599,
          duration: '50 mins',
          rating: 4.7,
          reviewsCount: 488,
          image: VERIFIED_IMAGES.pipe,
          active: true,
          badge: null,
          highlights: ['Digital TDS purity reading', 'Chemical-free hydro-coil unclog', 'Clean post-job wipe-down'],
          addOns: [
            { id: 'ao-11a', name: 'Pre-Filter Candle Swap', price: 249 },
            { id: 'ao-11b', name: 'Floor Trap Pest Guard Fit', price: 179 },
          ],
        },
        {
          id: 'srv-12',
          name: 'Switchboard & Wiring Safety Audit',
          category: 'Electrical',
          description: 'Diagnose tripping MCBs, loose sockets, sparking switches, earthing voltage drops, and inverter changeover issues.',
          price: 399,
          originalPrice: 549,
          duration: '45 mins',
          rating: 4.9,
          reviewsCount: 1095,
          image: VERIFIED_IMAGES.electrical,
          active: true,
          badge: 'Safety Pick',
          highlights: ['Thermal hotspot load check', 'Earthing & phase balance report', 'Licensed Grade-A electrician'],
          addOns: [
            { id: 'ao-12a', name: 'Smart Surge Protector Install', price: 299 },
            { id: 'ao-12b', name: 'Modular Switch Replacement (up to 3)', price: 199 },
          ],
        },
        {
          id: 'srv-13',
          name: 'Ceiling Fan & Smart Lighting Install',
          category: 'Electrical',
          description: 'Clean mounting and wiring of BLDC ceiling fans, decorative pendant lights, LED strips, and Wi-Fi smart dimmers.',
          price: 349,
          originalPrice: 449,
          duration: '40 mins',
          rating: 4.8,
          reviewsCount: 645,
          image: VERIFIED_IMAGES.lighting,
          active: true,
          badge: null,
          highlights: ['Laser-leveled drilling & dust catch', 'App pairing for smart bulbs', 'Load & wobble-free balance test'],
          addOns: [
            { id: 'ao-13a', name: 'Old Fixture Safe Removal', price: 99 },
            { id: 'ao-13b', name: 'Smart Switch App Calibration', price: 199 },
          ],
        },
      ],
      technicians: [
        {
          id: 'tech-1',
          techCode: 'FF-TECH-0001',
          name: 'Rahul Sharma',
          email: 'tech@fixflow.in',
          phone: '+91 99100 55667',
          specialties: ['AC & Appliances', 'Electrical', 'Tech Repair'],
          rating: 4.9,
          jobsCompleted: 148,
          status: 'Online',
          avatarInitials: 'RS',
          avatarGradient: 'from-emerald-500 to-cyan-600',
          city: 'Indiranagar Zone',
        },
        {
          id: 'tech-2',
          techCode: 'FF-TECH-0002',
          name: 'Priya Nair',
          email: 'priya.nair@fixflow.in',
          phone: '+91 98450 33441',
          specialties: ['Cleaning'],
          rating: 4.9,
          jobsCompleted: 214,
          status: 'Online',
          avatarInitials: 'PN',
          avatarGradient: 'from-violet-500 to-indigo-600',
          city: 'Koramangala Zone',
        },
        {
          id: 'tech-3',
          techCode: 'FF-TECH-0003',
          name: 'Arjun Patel',
          email: 'arjun.patel@fixflow.in',
          phone: '+91 97390 77882',
          specialties: ['Plumbing', 'AC & Appliances'],
          rating: 4.8,
          jobsCompleted: 112,
          status: 'Busy',
          avatarInitials: 'AP',
          avatarGradient: 'from-amber-500 to-orange-600',
          city: 'HSR Layout Zone',
        },
        {
          id: 'tech-4',
          techCode: 'FF-TECH-0004',
          name: 'Vikram Singh',
          email: 'vikram.singh@fixflow.in',
          phone: '+91 96111 22994',
          specialties: ['Electrical', 'Tech Repair', 'Plumbing'],
          rating: 4.7,
          jobsCompleted: 89,
          status: 'Online',
          avatarInitials: 'VS',
          avatarGradient: 'from-cyan-500 to-blue-600',
          city: 'Whitefield Zone',
        },
      ],
      bookings: [
        {
          id: 'BK-4821',
          clientId: 'usr-client-1',
          clientName: 'Ananya Verma',
          clientEmail: 'client@fixflow.in',
          address: '402, Emerald Heights, 12th Main, Indiranagar, Bengaluru 560038',
          scheduledDate: Utils.todayISO(0),
          timeSlot: '11:30 AM',
          items: [
            {
              serviceId: 'srv-1',
              name: 'AC Foam-Jet Deep Service',
              category: 'AC & Appliances',
              unitPrice: 599,
              qty: 1,
              addOns: [{ id: 'ao-1a', name: 'Anti-rust Coil Coating', price: 249 }],
            },
          ],
          subtotal: 848,
          surgeAmount: 0,
          discount: 100,
          promoCode: 'FIRST100',
          total: 748,
          status: 'Assigned',
          accepted: false,
          claimedBy: 'admin',
          distanceKm: 2.1,
          etaMins: 11,
          techId: 'tech-1',
          otp: '4829',
          otpVerified: false,
          createdAt: new Date(now - 3 * hr).toISOString(),
          updatedAt: new Date(now - 90 * min).toISOString(),
          review: null,
        },
        {
          id: 'BK-4820',
          clientId: 'usr-client-1',
          clientName: 'Ananya Verma',
          clientEmail: 'client@fixflow.in',
          address: '2nd Floor, Orbit Hub, 80 Feet Road, Koramangala, Bengaluru 560034',
          scheduledDate: Utils.todayISO(0),
          timeSlot: '02:00 PM',
          items: [
            {
              serviceId: 'srv-8',
              name: 'Laptop Diagnostics & Thermal Tune-up',
              category: 'Tech Repair',
              unitPrice: 699,
              qty: 1,
              addOns: [{ id: 'ao-8a', name: 'OS Malware & Startup Optimization', price: 299 }],
            },
          ],
          subtotal: 998,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 998,
          status: 'On the Way',
          accepted: true,
          claimedBy: 'pro',
          distanceKm: 1.4,
          etaMins: 7,
          techId: 'tech-1',
          otp: '7314',
          otpVerified: false,
          createdAt: new Date(now - 6 * hr).toISOString(),
          updatedAt: new Date(now - 25 * min).toISOString(),
          review: null,
        },
        {
          id: 'BK-4819',
          clientId: 'usr-client-1',
          clientName: 'Ananya Verma',
          clientEmail: 'client@fixflow.in',
          address: '402, Emerald Heights, 12th Main, Indiranagar, Bengaluru 560038',
          scheduledDate: Utils.todayISO(1),
          timeSlot: '04:30 PM',
          items: [
            {
              serviceId: 'srv-10',
              name: 'Tap, Leak & Pipe Repair',
              category: 'Plumbing',
              unitPrice: 349,
              qty: 2,
              addOns: [],
            },
          ],
          subtotal: 698,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 698,
          status: 'Pending',
          accepted: false,
          claimedBy: null,
          distanceKm: 1.8,
          etaMins: 9,
          techId: null,
          otp: '5902',
          otpVerified: false,
          createdAt: new Date(now - 45 * min).toISOString(),
          updatedAt: new Date(now - 45 * min).toISOString(),
          review: null,
        },
        {
          id: 'BK-4818',
          clientId: 'usr-ext-1',
          clientName: 'Rohan Malhotra',
          clientEmail: 'rohan.m@gmail.com',
          address: '19, Maple Residency, HSR Sector 2, Bengaluru 560102',
          scheduledDate: Utils.todayISO(0),
          timeSlot: '09:00 AM',
          items: [
            {
              serviceId: 'srv-4',
              name: 'Full Home Deep Cleaning (2 BHK)',
              category: 'Cleaning',
              unitPrice: 2499,
              qty: 1,
              addOns: [{ id: 'ao-4c', name: 'Ceiling Fans & Light Fixtures', price: 299 }],
            },
          ],
          subtotal: 2798,
          surgeAmount: 0,
          discount: 100,
          promoCode: 'FIRST100',
          total: 2698,
          status: 'In Progress',
          accepted: true,
          techId: 'tech-2',
          otp: '6145',
          otpVerified: true,
          createdAt: new Date(now - 18 * hr).toISOString(),
          updatedAt: new Date(now - 40 * min).toISOString(),
          review: null,
        },
        {
          id: 'BK-4815',
          clientId: 'usr-client-1',
          clientName: 'Ananya Verma',
          clientEmail: 'client@fixflow.in',
          address: 'Villa 14, Palm Meadows, Whitefield, Bengaluru 560066',
          scheduledDate: Utils.todayISO(-1),
          timeSlot: '11:30 AM',
          items: [
            {
              serviceId: 'srv-12',
              name: 'Switchboard & Wiring Safety Audit',
              category: 'Electrical',
              unitPrice: 399,
              qty: 1,
              addOns: [{ id: 'ao-12a', name: 'Smart Surge Protector Install', price: 299 }],
            },
          ],
          subtotal: 698,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 698,
          status: 'Completed',
          accepted: true,
          claimedBy: 'pro',
          distanceKm: 1.4,
          etaMins: 7,
          techId: 'tech-1',
          otp: '2298',
          otpVerified: true,
          createdAt: new Date(now - 1.5 * day).toISOString(),
          updatedAt: new Date(now - 1 * day).toISOString(),
          completedAt: new Date(now - 1 * day).toISOString(),
          review: null,
        },
        {
          id: 'BK-4812',
          clientId: 'usr-ext-2',
          clientName: 'Kavya Iyer',
          clientEmail: 'kavya.iyer@outlook.com',
          address: '7B, Lotus Terrace, Bellandur, Bengaluru 560103',
          scheduledDate: Utils.todayISO(-2),
          timeSlot: '02:00 PM',
          items: [
            {
              serviceId: 'srv-5',
              name: 'Kitchen Chimney & Oil Degreasing',
              category: 'Cleaning',
              unitPrice: 999,
              qty: 1,
              addOns: [{ id: 'ao-5a', name: 'Microwave & Oven Steam Clean', price: 299 }],
            },
          ],
          subtotal: 1298,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 1298,
          status: 'Completed',
          accepted: true,
          techId: 'tech-2',
          otp: '8831',
          otpVerified: true,
          createdAt: new Date(now - 2.5 * day).toISOString(),
          updatedAt: new Date(now - 2 * day).toISOString(),
          completedAt: new Date(now - 2 * day).toISOString(),
          review: {
            rating: 5,
            comment: 'Super spotless kitchen chimney and polite pro! Highly recommend.',
            createdAt: new Date(now - 1.9 * day).toISOString(),
          },
        },
        {
          id: 'BK-4809',
          clientId: 'usr-ext-3',
          clientName: 'Nikhil Joshi',
          clientEmail: 'nikhil.j@gmail.com',
          address: '88, Greenwoods, JP Nagar 6th Phase, Bengaluru 560078',
          scheduledDate: Utils.todayISO(-3),
          timeSlot: '07:00 PM',
          items: [
            {
              serviceId: 'srv-3',
              name: 'Refrigerator Cooling & Gas Repair',
              category: 'AC & Appliances',
              unitPrice: 499,
              qty: 1,
              addOns: [],
            },
          ],
          subtotal: 499,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 499,
          status: 'Cancelled',
          accepted: false,
          claimedBy: null,
          distanceKm: 1.8,
          etaMins: 9,
          techId: null,
          otp: '3410',
          otpVerified: false,
          createdAt: new Date(now - 3.2 * day).toISOString(),
          updatedAt: new Date(now - 3 * day).toISOString(),
          review: null,
        },
        {
          id: 'BK-4805',
          clientId: 'usr-ext-4',
          clientName: 'Sneha Kulkarni',
          clientEmail: 'sneha.k@gmail.com',
          address: '12, Lakeview Enclave, Hebbal, Bengaluru 560024',
          scheduledDate: Utils.todayISO(-3),
          timeSlot: '11:30 AM',
          items: [
            {
              serviceId: 'srv-2',
              name: 'Washing Machine Diagnostics & Fix',
              category: 'AC & Appliances',
              unitPrice: 449,
              qty: 1,
              addOns: [{ id: 'ao-2a', name: 'Drum Descaling Deep Clean', price: 299 }],
            },
          ],
          subtotal: 748,
          surgeAmount: 0,
          discount: 0,
          promoCode: null,
          total: 748,
          status: 'Completed',
          accepted: true,
          techId: 'tech-3',
          otp: '9042',
          otpVerified: true,
          createdAt: new Date(now - 3.6 * day).toISOString(),
          updatedAt: new Date(now - 3.1 * day).toISOString(),
          completedAt: new Date(now - 3.1 * day).toISOString(),
          review: {
            rating: 5,
            comment: 'Fixed our spin drum rattle in 30 minutes!',
            createdAt: new Date(now - 3 * day).toISOString(),
          },
        },
      ],
      featureFlags: {
        promoBanner: {
          enabled: true,
          label: 'Promo Banner',
          description: 'Show vibrant discount ribbon at the top of the Client Portal.',
          message: 'Use code FIRST100 for ₹100 off your first service — 30-day warranty included!',
          style: 'dev',
        },
        maintenanceMode: {
          enabled: false,
          label: 'Maintenance Mode',
          description: 'Pause new client bookings and display a live maintenance banner.',
          style: 'danger',
        },
        surgePricing: {
          enabled: false,
          label: 'Surge Pricing +15%',
          description: 'Apply a +15% peak-demand surcharge across catalog prices & cart.',
          style: 'amber',
        },
        allowNewSignups: {
          enabled: true,
          label: 'Allow New Signups',
          description: 'Enable the Create Account registration tab on the Login page.',
          style: 'dev',
        },
      },
      messages: [
        {
          id: 'MSG-101',
          bookingId: 'BK-4820',
          senderRole: 'technician',
          senderName: 'Rahul Sharma',
          text: 'Hi Ananya! I am on the way to Orbit Hub, Koramangala. Reaching in ~7 mins.',
          timestamp: new Date(now - 22 * min).toISOString(),
        },
        {
          id: 'MSG-102',
          bookingId: 'BK-4820',
          senderRole: 'client',
          senderName: 'Ananya Verma',
          text: 'Thanks Rahul! Security gate will let you in to the 2nd floor reception.',
          timestamp: new Date(now - 19 * min).toISOString(),
        },
      ],
      tickets: [
        {
          id: 'TKT-301',
          sourceRole: 'client',
          reporterName: 'Ananya Verma',
          reporterEmail: 'client@fixflow.in',
          bookingId: 'BK-4821',
          category: 'Delay',
          priority: 'Medium',
          subject: 'Confirming AC tech arrival window',
          message: 'Could Support confirm if the technician will reach before 11:45 AM? I have a meeting after noon.',
          status: 'Open',
          escalatedToDev: false,
          devFixed: false,
          createdAt: new Date(now - 50 * min).toISOString(),
          updatedAt: new Date(now - 50 * min).toISOString(),
          replies: [],
        },
        {
          id: 'TKT-302',
          sourceRole: 'technician',
          reporterName: 'Rahul Sharma',
          reporterEmail: 'tech@fixflow.in',
          bookingId: 'BK-4820',
          category: 'App Bug',
          priority: 'High',
          subject: 'GPS pin slightly offset near 80ft Road',
          message: 'Customer address marker snaps 150m behind Orbit Hub on narrow lanes. Please have Dev check geocode fallback.',
          status: 'In Progress',
          escalatedToDev: true,
          devFixed: false,
          createdAt: new Date(now - 2 * hr).toISOString(),
          updatedAt: new Date(now - 35 * min).toISOString(),
          replies: [
            {
              senderRole: 'support',
              senderName: 'Divya Menon',
              text: 'Thanks Rahul! Escalated to Developer Ops for map pin offset tuning.',
              timestamp: new Date(now - 35 * min).toISOString(),
            },
          ],
        },
        {
          id: 'TKT-303',
          sourceRole: 'admin',
          reporterName: 'Siddharth Rao',
          reporterEmail: 'admin@fixflow.in',
          bookingId: 'BK-4809',
          category: 'Pricing',
          priority: 'Low',
          subject: 'Refund receipt check for cancelled job',
          message: 'Client requested confirmation email copy for cancelled booking BK-4809.',
          status: 'Resolved',
          escalatedToDev: false,
          devFixed: false,
          createdAt: new Date(now - 1 * day).toISOString(),
          updatedAt: new Date(now - 18 * hr).toISOString(),
          replies: [
            {
              senderRole: 'support',
              senderName: 'Divya Menon',
              text: 'Confirmed zero charge and sent cancellation confirmation to nikhil.j@gmail.com.',
              timestamp: new Date(now - 18 * hr).toISOString(),
            },
          ],
        },
      ],
      profiles: {
        client: {
          name: 'Ananya Verma',
          email: 'client@fixflow.in',
          phone: '+91 98765 43210',
          defaultAddress: '402, Emerald Heights, 12th Main, Indiranagar, Bengaluru 560038',
          avatarColor: 'from-indigo-600 to-teal-500',
        },
        technician: {
          name: 'Rahul Sharma',
          zone: 'Indiranagar Zone',
          skills: 'AC & Appliances, Electrical, Tech Repair',
          vehicleBadge: 'KA-01-FX-4821 • Pro ID #FF-104',
          phone: '+91 99100 55667',
        },
        admin: {
          name: 'Siddharth Rao',
          roleTitle: 'Head of City Operations',
          department: 'Dispatch & Growth',
          accessLevel: 'L3 Super Admin',
        },
        support: {
          name: 'Divya Menon',
          queueSpecialization: 'Escalations & Quality Assurance',
          shift: 'Morning (08:00 – 16:00 IST)',
          deskCode: 'DESK-BLR-02',
        },
        developer: {
          name: 'Meera Krishnan',
          handle: '@meera.ops',
          apiKey: 'ff_live_98k2pL4xQ7mV2wR8sN',
          environment: 'PRODUCTION-MOCK (localStorage)',
        },
      },
      settings: {
        client: {
          smsEmailAlerts: true,
          preferredSlot: '11:30 AM',
          autoApplyPromo: true,
          accentMode: 'Vibrant Indigo',
        },
        technician: {
          autoAcceptRadiusKm: 3,
          soundAlerts: true,
          payoutCycle: 'Instant (Per Job)',
          dutyHours: '08:00 AM – 08:00 PM',
        },
        admin: {
          dispatchMode: 'Hybrid',
          slaThresholdMins: 15,
          dailyDigest: true,
          defaultCommissionPct: 25,
        },
        support: {
          autoAssignTickets: true,
          slaWarningMins: 20,
          cannedReplies: true,
          escalationEmailAlerts: true,
        },
        developer: {
          logVerbosity: 'INFO',
          snowEnabled: true,
          snowIntensity: 60,
          telemetryRefreshSec: 15,
          autoBackupReminder: true,
        },
      },
      internalMessages: {
        'support-admin': [
          {
            id: 'IM-101',
            senderRole: 'support',
            senderName: 'Divya Menon',
            text: 'Hey Siddharth! Client Ananya asked to confirm AC arrival window for BK-4821.',
            timestamp: new Date(now - 38 * min).toISOString(),
          },
          {
            id: 'IM-102',
            senderRole: 'admin',
            senderName: 'Siddharth Rao',
            text: 'Got it — Rahul is assigned and notified. ETA looks solid before 11:35 AM.',
            timestamp: new Date(now - 31 * min).toISOString(),
          },
        ],
        'support-dev': [
          {
            id: 'IM-103',
            senderRole: 'support',
            senderName: 'Divya Menon',
            text: 'Escalated TKT-302 (GPS pin offset near 80ft Road). Can your team check fallback coords?',
            timestamp: new Date(now - 34 * min).toISOString(),
          },
        ],
        'dev-admin': [
          {
            id: 'IM-104',
            senderRole: 'developer',
            senderName: 'Meera Krishnan',
            text: 'All 4 runtime feature flags synced cleanly. Latency hovering around 24 ms.',
            timestamp: new Date(now - 75 * min).toISOString(),
          },
        ],
        'tech-admin': [
          {
            id: 'IM-105',
            senderRole: 'technician',
            senderName: 'Rahul Sharma',
            text: 'Heads up — I am online in Indiranagar Zone and ready for afternoon open orders.',
            timestamp: new Date(now - 52 * min).toISOString(),
          },
        ],
        'tech-dev': [
          {
            id: 'IM-106',
            senderRole: 'technician',
            senderName: 'Rahul Sharma',
            text: 'Route map ETA widget looks super crisp! Pinged TKT-302 for minor Orbit Hub offset.',
            timestamp: new Date(now - 48 * min).toISOString(),
          },
        ],
        'support-client:client@fixflow.in': [
          {
            id: 'IM-107',
            senderRole: 'support',
            senderName: 'Divya Menon',
            text: 'Hi Ananya! This is Support Desk. We are monitoring BK-4821 and will keep you posted on arrival.',
            timestamp: new Date(now - 26 * min).toISOString(),
          },
        ],
      },
      threadReads: {
        client: {},
        technician: {},
        admin: {},
        support: {},
        developer: {},
      },
      auditLogs: [
        {
          id: 'LOG-1008',
          timestamp: new Date(now - 25 * min).toISOString(),
          role: 'technician',
          actor: 'Rahul Sharma',
          category: 'DISPATCH',
          action: 'MARK_ON_THE_WAY',
          details: 'Booking BK-4820 marked On the Way to Orbit Hub, Koramangala.',
          level: 'info',
        },
        {
          id: 'LOG-1007',
          timestamp: new Date(now - 40 * min).toISOString(),
          role: 'technician',
          actor: 'Priya Nair',
          category: 'OTP',
          action: 'OTP_VERIFIED',
          details: '4-digit OTP matched for BK-4818. Job status moved to In Progress.',
          level: 'success',
        },
        {
          id: 'LOG-1006',
          timestamp: new Date(now - 45 * min).toISOString(),
          role: 'client',
          actor: 'Ananya Verma',
          category: 'BOOKING',
          action: 'CREATE_BOOKING',
          details: 'New booking BK-4819 created (Tap, Leak & Pipe Repair ×2) — ₹698.',
          level: 'success',
        },
        {
          id: 'LOG-1005',
          timestamp: new Date(now - 90 * min).toISOString(),
          role: 'admin',
          actor: 'Siddharth Rao',
          category: 'DISPATCH',
          action: 'ASSIGN_TECHNICIAN',
          details: 'Assigned Rahul Sharma to booking BK-4821 (AC Foam-Jet Deep Service).',
          level: 'info',
        },
        {
          id: 'LOG-1004',
          timestamp: new Date(now - 3 * hr).toISOString(),
          role: 'client',
          actor: 'Ananya Verma',
          category: 'BOOKING',
          action: 'PROMO_APPLIED',
          details: 'Applied promo code FIRST100 (-₹100) on booking BK-4821.',
          level: 'info',
        },
        {
          id: 'LOG-1003',
          timestamp: new Date(now - 1 * day).toISOString(),
          role: 'technician',
          actor: 'Rahul Sharma',
          category: 'BOOKING',
          action: 'JOB_COMPLETED',
          details: 'Completed BK-4815. Technician payout share (75%): ₹524.',
          level: 'success',
        },
        {
          id: 'LOG-1002',
          timestamp: new Date(now - 2 * day).toISOString(),
          role: 'developer',
          actor: 'Meera Krishnan',
          category: 'FLAG',
          action: 'FLAG_CONFIG_INIT',
          details: 'Initialized 4 runtime flags (promoBanner=ON, surgePricing=OFF).',
          level: 'info',
        },
        {
          id: 'LOG-1001',
          timestamp: new Date(now - 7 * day).toISOString(),
          role: 'system',
          actor: 'FixFlow Kernel',
          category: 'SYSTEM',
          action: 'SEED_DATABASE',
          details: 'Bootstrapped FixFlow localStorage store with 13 services & 4 pros.',
          level: 'info',
        },
      ],
    };
  }

  let state = loadState();
  const listeners = new Set();
  let realtimeChannel = null;
  let supabaseSyncStarted = false;

  // --- Supabase Cloud Sync & Realtime Layer (snake_case PostgreSQL schema) ---
  function getSupabase() {
    return window.FixFlow && window.FixFlow.supabase ? window.FixFlow.supabase : null;
  }

  function bookingToRow(b) {
    const items = Array.isArray(b.items) ? b.items : [];
    const first = items[0] || {};
    const qty = items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0) || 1;
    const tech = b.techId ? (state.technicians || []).find((t) => t.id === b.techId) : null;
    const total = Number(b.total) || 0;
    return {
      id: b.id,
      client_id: b.clientId || null,
      client_name: b.clientName || '',
      client_email: b.clientEmail || '',
      tech_id: b.techId || null,
      tech_name: tech?.name || b.techName || null,
      service_id: first.serviceId || null,
      service_title: first.name || '',
      category: first.category || '',
      quantity: qty,
      slot_date: b.scheduledDate || null,
      slot_time: b.timeSlot || null,
      address: b.address || '',
      distance_km: b.distanceKm ?? null,
      eta_mins: b.etaMins ?? null,
      base_price: Number(b.subtotal) || 0,
      surge_applied: Boolean((Number(b.surgeAmount) || 0) > 0),
      promo_code: b.promoCode || null,
      discount: Number(b.discount) || 0,
      total_price: total,
      tech_payout: Math.round(total * 0.75),
      otp: b.otp || null,
      status: b.status || 'Pending',
      created_at: b.createdAt || new Date().toISOString(),
      updated_at: b.updatedAt || new Date().toISOString(),
    };
  }

  function rowToBooking(row, existing) {
    const basePrice = Number(row.base_price) || 0;
    const totalPrice = Number(row.total_price) || 0;
    const discount = Number(row.discount) || 0;
    const qty = Math.max(1, Number(row.quantity) || 1);
    const surgeAmount = row.surge_applied ? Math.max(0, totalPrice + discount - basePrice) : 0;
    const items =
      existing && Array.isArray(existing.items) && existing.items.length
        ? existing.items
        : row.service_title
          ? [
              {
                serviceId: row.service_id || '',
                name: row.service_title,
                category: row.category || '',
                unitPrice: Math.round(basePrice / qty) || basePrice,
                qty,
                addOns: [],
              },
            ]
          : [];
    return {
      ...(existing || {}),
      id: row.id,
      clientId: row.client_id ?? existing?.clientId ?? null,
      clientName: row.client_name ?? existing?.clientName ?? '',
      clientEmail: row.client_email ?? existing?.clientEmail ?? '',
      techId: row.tech_id ?? null,
      techName: row.tech_name ?? existing?.techName ?? null,
      items,
      scheduledDate: row.slot_date ?? existing?.scheduledDate ?? '',
      timeSlot: row.slot_time ?? existing?.timeSlot ?? '',
      address: row.address ?? existing?.address ?? '',
      distanceKm: row.distance_km ?? existing?.distanceKm ?? 1.8,
      etaMins: row.eta_mins ?? existing?.etaMins ?? 9,
      subtotal: basePrice,
      surgeAmount,
      promoCode: row.promo_code ?? null,
      discount,
      total: totalPrice,
      otp: row.otp ?? existing?.otp ?? '',
      status: row.status ?? existing?.status ?? 'Pending',
      createdAt: row.created_at ?? existing?.createdAt ?? new Date().toISOString(),
      updatedAt: row.updated_at ?? existing?.updatedAt ?? new Date().toISOString(),
      accepted: existing?.accepted ?? (row.status === 'On the Way' || row.status === 'In Progress' || row.status === 'Completed'),
      otpVerified: existing?.otpVerified ?? (row.status === 'In Progress' || row.status === 'Completed'),
      claimedBy: existing?.claimedBy ?? (row.tech_id ? 'pro' : null),
      review: existing?.review ?? null,
    };
  }

  function ticketToRow(t) {
    return {
      id: t.id,
      source_role: t.sourceRole || 'client',
      booking_id: t.bookingId || null,
      author_name: t.reporterName || '',
      author_email: t.reporterEmail || '',
      subject: t.subject || '',
      category: t.category || 'Other',
      priority: t.priority || 'Medium',
      status: t.status || 'Open',
      escalated_to_dev: Boolean(t.escalatedToDev),
      fixed_by_dev: Boolean(t.devFixed),
      created_at: t.createdAt || new Date().toISOString(),
      updated_at: t.updatedAt || new Date().toISOString(),
    };
  }

  function rowToTicket(row, existing) {
    return {
      ...(existing || {}),
      id: row.id,
      sourceRole: row.source_role ?? existing?.sourceRole ?? 'client',
      bookingId: row.booking_id ?? null,
      reporterName: row.author_name ?? existing?.reporterName ?? '',
      reporterEmail: row.author_email ?? existing?.reporterEmail ?? '',
      subject: row.subject ?? existing?.subject ?? '',
      category: row.category ?? existing?.category ?? 'Other',
      priority: row.priority ?? existing?.priority ?? 'Medium',
      status: row.status ?? existing?.status ?? 'Open',
      escalatedToDev: Boolean(row.escalated_to_dev),
      devFixed: Boolean(row.fixed_by_dev),
      createdAt: row.created_at ?? existing?.createdAt ?? new Date().toISOString(),
      updatedAt: row.updated_at ?? existing?.updatedAt ?? new Date().toISOString(),
      message: existing?.message ?? row.subject ?? '',
      replies: Array.isArray(existing?.replies) ? existing.replies : [],
    };
  }

  function inferTeamReceiverRole(threadId, senderRole) {
    const tid = String(threadId || '');
    if (tid.startsWith('support-client:')) return senderRole === 'client' ? 'support' : 'client';
    const pair = tid.split('-');
    if (pair.length === 2) {
      const other = pair.find((p) => p !== senderRole && !(p === 'dev' && senderRole === 'developer') && !(p === 'tech' && senderRole === 'technician'));
      if (other === 'dev') return 'developer';
      if (other === 'tech') return 'technician';
      if (other) return other;
    }
    return null;
  }

  function messageToRow({ id, channelType, refId, senderName, senderRole, receiverRole, body, createdAt }) {
    return {
      id,
      channel_type: channelType,
      ref_id: refId || '',
      sender_name: senderName || 'User',
      sender_role: senderRole || 'system',
      receiver_role: receiverRole || null,
      body: body || '',
      created_at: createdAt || new Date().toISOString(),
    };
  }

  function flagEntryToRow(key, flag, updatedBy) {
    return {
      key,
      enabled: Boolean(flag?.enabled),
      value: flag?.message ?? null,
      updated_by: updatedBy || 'System',
      updated_at: new Date().toISOString(),
    };
  }

  function rowToFlagEntry(row, existing) {
    const entry = {
      ...(existing || {}),
      enabled: Boolean(row.enabled),
      label: existing?.label || row.key,
      description: existing?.description || '',
      style: existing?.style || 'dev',
    };
    if (row.value !== undefined && row.value !== null) {
      entry.message = row.value;
    }
    return entry;
  }

  function auditLogToRow(entry) {
    return {
      id: entry.id,
      actor: entry.actor || 'System',
      role: entry.role || 'system',
      action: entry.action || '',
      details: entry.details || '',
      created_at: entry.timestamp || new Date().toISOString(),
    };
  }

  function rowToAuditLog(row, existing) {
    return {
      id: row.id,
      actor: row.actor ?? existing?.actor ?? 'System',
      role: row.role ?? existing?.role ?? 'system',
      category: existing?.category ?? 'SYSTEM',
      action: row.action ?? existing?.action ?? '',
      details: row.details ?? existing?.details ?? '',
      level: existing?.level ?? 'info',
      timestamp: row.created_at ?? existing?.timestamp ?? new Date().toISOString(),
    };
  }

  function upsertBookingRemote(booking) {
    const sb = getSupabase();
    if (!sb || !booking || !booking.id) return;
    sb.from('bookings')
      .upsert(bookingToRow(booking), { onConflict: 'id' })
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase bookings upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase bookings upsert error:', err));
  }

  function upsertTicketRemote(ticket) {
    const sb = getSupabase();
    if (!sb || !ticket || !ticket.id) return;
    sb.from('tickets')
      .upsert(ticketToRow(ticket), { onConflict: 'id' })
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase tickets upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase tickets upsert error:', err));
  }

  function insertMessageRemote(msgPayload) {
    const sb = getSupabase();
    if (!sb || !msgPayload || !msgPayload.id) return;
    sb.from('messages')
      .insert(messageToRow(msgPayload))
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase messages insert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase messages insert error:', err));
  }

  function upsertFeatureFlagRemote(key, flag, updatedBy) {
    const sb = getSupabase();
    if (!sb || !key || !flag) return;
    sb.from('feature_flags')
      .upsert(flagEntryToRow(key, flag, updatedBy), { onConflict: 'key' })
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase feature_flags upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase feature_flags upsert error:', err));
  }

  function serviceToRow(srv) {
    return {
      id: srv.id,
      title: srv.name || '',
      category: srv.category || '',
      description: srv.description || '',
      price: Number(srv.price) || 0,
      original_price: Number(srv.originalPrice) || Math.round((Number(srv.price) || 0) * 1.25),
      duration: srv.duration || '60 mins',
      badge: srv.badge ?? null,
      rating: Number(srv.rating) || 4.8,
      image_url: srv.image || VERIFIED_IMAGES.ac,
      is_active: srv.active !== false,
      created_at: srv.createdAt || new Date().toISOString(),
    };
  }

  function rowToService(row, existing) {
    return {
      ...(existing || {}),
      id: row.id,
      name: row.title ?? existing?.name ?? '',
      category: row.category ?? existing?.category ?? CATEGORIES[0],
      description: row.description ?? existing?.description ?? '',
      price: Number(row.price) || 0,
      originalPrice: Number(row.original_price) || existing?.originalPrice || Math.round((Number(row.price) || 0) * 1.25),
      duration: row.duration ?? existing?.duration ?? '60 mins',
      badge: row.badge !== undefined ? row.badge : existing?.badge ?? null,
      rating: Number(row.rating) || existing?.rating || 4.8,
      reviewsCount: existing?.reviewsCount ?? 1,
      image: row.image_url ?? existing?.image ?? VERIFIED_IMAGES.ac,
      active: row.is_active !== false,
      createdAt: row.created_at ?? existing?.createdAt ?? new Date().toISOString(),
      highlights: Array.isArray(existing?.highlights) && existing.highlights.length
        ? existing.highlights
        : [
            'Background-verified FixFlow specialist',
            'Standard tools & safety kit included',
            '30-day post-service warranty',
          ],
      addOns: Array.isArray(existing?.addOns) ? existing.addOns : [],
    };
  }

  function upsertServiceRemote(srv) {
    const sb = getSupabase();
    if (!sb || !srv || !srv.id) return;
    sb.from('services')
      .upsert(serviceToRow(srv), { onConflict: 'id' })
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase services upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase services upsert error:', err));
  }

  function deleteServiceRemote(serviceId) {
    const sb = getSupabase();
    if (!sb || !serviceId) return;
    sb.from('services')
      .delete()
      .eq('id', serviceId)
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase services delete failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase services delete error:', err));
  }

  function isMissingColumnError(error, colName) {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    return (
      error.code === 'PGRST204' ||
      error.code === '42703' ||
      (msg.includes('column') && msg.includes(String(colName || '').toLowerCase())) ||
      (msg.includes('could not find') && msg.includes(String(colName || '').toLowerCase()))
    );
  }

  function upsertProfileRemote(user) {
    const sb = getSupabase();
    if (!sb || !user || !user.id) return;
    const baseRow = {
      id: user.id,
      name: user.name || '',
      email: (user.email || '').trim().toLowerCase(),
      phone: user.phone || '',
      role: user.role || 'client',
      ...(user.zone !== undefined ? { zone: user.zone } : {}),
      ...(user.status !== undefined ? { status: user.status } : {}),
      ...(user.rating !== undefined ? { rating: user.rating } : {}),
    };
    const rowWithTechId = user.techCode ? { ...baseRow, technician_id: user.techCode } : baseRow;
    sb.from('profiles')
      .upsert(rowWithTechId, { onConflict: 'id' })
      .then(({ error }) => {
        if (!error) return;
        if (user.techCode && isMissingColumnError(error, 'technician_id')) {
          return sb
            .from('profiles')
            .upsert(baseRow, { onConflict: 'id' })
            .then(({ error: retryErr }) => {
              if (retryErr) console.warn('FixFlow Supabase profiles upsert retry failed:', retryErr.message);
            });
        }
        console.warn('FixFlow Supabase profiles upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase profiles upsert error:', err));
  }

  function upsertTechnicianKycRemote(kyc) {
    const sb = getSupabase();
    if (!sb || !kyc || !kyc.id) return;
    sb.from('technician_kyc')
      .upsert(kyc, { onConflict: 'id' })
      .then(({ error }) => {
        if (!error) return;
        if (kyc.technician_id && isMissingColumnError(error, 'technician_id')) {
          const fallback = { ...kyc };
          delete fallback.technician_id;
          return sb
            .from('technician_kyc')
            .upsert(fallback, { onConflict: 'id' })
            .then(({ error: retryErr }) => {
              if (retryErr) console.warn('FixFlow Supabase technician_kyc upsert retry failed:', retryErr.message);
            });
        }
        console.warn('FixFlow Supabase technician_kyc upsert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase technician_kyc upsert error:', err));
  }

  function generateTechCode() {
    const used = new Set();
    let maxNum = 0;
    const scan = (val) => {
      const m = String(val || '').toUpperCase().match(/^FF-TECH-(\d+)$/);
      if (m) {
        used.add(m[0]);
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    };
    (state.users || []).forEach((u) => scan(u.techCode));
    (state.technicians || []).forEach((t) => scan(t.techCode));
    (state.technicianKyc || []).forEach((k) => scan(k.technician_id));
    let next = Math.max(maxNum + 1, 1);
    let candidate = `FF-TECH-${String(next).padStart(4, '0')}`;
    while (used.has(candidate)) {
      next += 1;
      candidate = `FF-TECH-${String(next).padStart(4, '0')}`;
    }
    return candidate;
  }

  function insertAuditLogRemote(entry) {
    const sb = getSupabase();
    if (!sb || !entry || !entry.id) return;
    sb.from('audit_logs')
      .insert(auditLogToRow(entry))
      .then(({ error }) => {
        if (error) console.warn('FixFlow Supabase audit_logs insert failed:', error.message);
      })
      .catch((err) => console.warn('FixFlow Supabase audit_logs insert error:', err));
  }

  async function seedTableIfEmpty(sb, table, rows, conflictKey) {
    if (!rows || !rows.length) return;
    try {
      const { error } = conflictKey
        ? await sb.from(table).upsert(rows, { onConflict: conflictKey })
        : await sb.from(table).insert(rows);
      if (error) console.warn(`FixFlow Supabase seed failed for ${table}:`, error.message);
    } catch (err) {
      console.warn(`FixFlow Supabase seed error for ${table}:`, err);
    }
  }

  function mergeIncomingMessage(row) {
    if (!row || !row.id) return false;
    const channelType = row.channel_type;
    const refId = String(row.ref_id || '');
    const text = row.body ?? '';
    const timestamp = row.created_at || new Date().toISOString();

    if (channelType === 'team') {
      if (!refId) return false;
      if (!state.internalMessages) state.internalMessages = {};
      if (!Array.isArray(state.internalMessages[refId])) state.internalMessages[refId] = [];
      if (state.internalMessages[refId].some((m) => m.id === row.id)) return false;
      state.internalMessages[refId].push({
        id: row.id,
        senderRole: row.sender_role,
        senderName: row.sender_name,
        text,
        timestamp,
      });
      return true;
    }

    if (channelType === 'ticket') {
      const ticket = (state.tickets || []).find((t) => t.id === refId);
      if (!ticket) return false;
      if (!Array.isArray(ticket.replies)) ticket.replies = [];
      const dup = ticket.replies.some(
        (r) => (r.id && r.id === row.id) || (r.senderName === row.sender_name && r.text === text && r.timestamp === timestamp)
      );
      if (dup) return false;
      ticket.replies.push({
        id: row.id,
        senderRole: row.sender_role,
        senderName: row.sender_name,
        text,
        timestamp,
      });
      return true;
    }

    // Default: 'booking'
    if (!Array.isArray(state.messages)) state.messages = [];
    if (state.messages.some((m) => m.id === row.id)) return false;
    state.messages.push({
      id: row.id,
      bookingId: refId,
      senderRole: row.sender_role,
      senderName: row.sender_name,
      text,
      timestamp,
    });
    return true;
  }

  function handleRealtimeChange(table, payload) {
    const eventType = payload?.eventType;
    const row = payload?.new;
    const oldRow = payload?.old;
    let changed = false;

    if (table === 'bookings') {
      if (eventType === 'DELETE' && oldRow?.id) {
        const idx = state.bookings.findIndex((b) => b.id === oldRow.id);
        if (idx !== -1) {
          state.bookings.splice(idx, 1);
          changed = true;
        }
      } else if (row?.id) {
        const idx = state.bookings.findIndex((b) => b.id === row.id);
        const mapped = rowToBooking(row, idx !== -1 ? state.bookings[idx] : null);
        if (idx !== -1) state.bookings[idx] = mapped;
        else state.bookings.unshift(mapped);
        changed = true;
      }
    } else if (table === 'tickets') {
      if (!Array.isArray(state.tickets)) state.tickets = [];
      if (eventType === 'DELETE' && oldRow?.id) {
        const idx = state.tickets.findIndex((t) => t.id === oldRow.id);
        if (idx !== -1) {
          state.tickets.splice(idx, 1);
          changed = true;
        }
      } else if (row?.id) {
        const idx = state.tickets.findIndex((t) => t.id === row.id);
        const mapped = rowToTicket(row, idx !== -1 ? state.tickets[idx] : null);
        if (idx !== -1) state.tickets[idx] = mapped;
        else state.tickets.unshift(mapped);
        changed = true;
      }
    } else if (table === 'messages') {
      if (eventType === 'DELETE' && oldRow?.id) {
        if (Array.isArray(state.messages)) {
          const idx = state.messages.findIndex((m) => m.id === oldRow.id);
          if (idx !== -1) {
            state.messages.splice(idx, 1);
            changed = true;
          }
        }
      } else if (row?.id) {
        changed = mergeIncomingMessage(row);
      }
    } else if (table === 'feature_flags') {
      const flagKey = row?.key;
      if (eventType === 'DELETE' && oldRow?.key) {
        if (state.featureFlags?.[oldRow.key]) {
          delete state.featureFlags[oldRow.key];
          changed = true;
        }
      } else if (flagKey) {
        if (!state.featureFlags) state.featureFlags = {};
        state.featureFlags[flagKey] = rowToFlagEntry(row, state.featureFlags[flagKey]);
        changed = true;
      }
    } else if (table === 'audit_logs') {
      if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
      if (eventType === 'DELETE' && oldRow?.id) {
        const idx = state.auditLogs.findIndex((l) => l.id === oldRow.id);
        if (idx !== -1) {
          state.auditLogs.splice(idx, 1);
          changed = true;
        }
      } else if (row?.id) {
        if (!state.auditLogs.some((l) => l.id === row.id)) {
          state.auditLogs.unshift(rowToAuditLog(row, null));
          if (state.auditLogs.length > MAX_AUDIT_LOGS) {
            state.auditLogs = state.auditLogs.slice(0, MAX_AUDIT_LOGS);
          }
          changed = true;
        }
      }
    } else if (table === 'services') {
      if (!Array.isArray(state.services)) state.services = [];
      if (eventType === 'DELETE' && oldRow?.id) {
        const idx = state.services.findIndex((s) => s.id === oldRow.id);
        if (idx !== -1) {
          state.services.splice(idx, 1);
          changed = true;
        }
      } else if (row?.id) {
        const idx = state.services.findIndex((s) => s.id === row.id);
        const mapped = rowToService(row, idx !== -1 ? state.services[idx] : null);
        if (idx !== -1) state.services[idx] = mapped;
        else state.services.unshift(mapped);
        changed = true;
      }
    }

    if (changed) {
      saveState(true);
    }
  }

  function subscribeRealtime() {
    const sb = getSupabase();
    if (!sb || typeof sb.channel !== 'function' || realtimeChannel) return;
    try {
      const tables = ['bookings', 'tickets', 'messages', 'feature_flags', 'audit_logs', 'services'];
      let channel = sb.channel('fixflow-realtime');
      tables.forEach((table) => {
        channel = channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          (payload) => handleRealtimeChange(table, payload)
        );
      });
      realtimeChannel = channel.subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('FixFlow Supabase realtime channel error; falling back to local cache.');
        }
      });
    } catch (err) {
      console.warn('FixFlow Supabase realtime subscription failed:', err);
    }
  }

  async function syncFromSupabase() {
    const sb = getSupabase();
    if (!sb) return;
    const seed = createSeedState();
    let anyChanged = false;

    try {
      const [flagsRes, bookingsRes, ticketsRes, messagesRes, logsRes, servicesRes, profilesRes] = await Promise.allSettled([
        sb.from('feature_flags').select('*'),
        sb.from('bookings').select('*').order('created_at', { ascending: false }),
        sb.from('tickets').select('*').order('created_at', { ascending: false }),
        sb.from('messages').select('*').order('created_at', { ascending: true }),
        sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(MAX_AUDIT_LOGS),
        sb.from('services').select('*').order('created_at', { ascending: false }),
        sb.from('profiles').select('*'),
      ]);

      // feature_flags
      if (flagsRes.status === 'fulfilled' && !flagsRes.value.error) {
        const rows = flagsRes.value.data || [];
        if (rows.length > 0) {
          if (!state.featureFlags) state.featureFlags = {};
          rows.forEach((row) => {
            if (row.key) state.featureFlags[row.key] = rowToFlagEntry(row, state.featureFlags[row.key] || seed.featureFlags[row.key]);
          });
          anyChanged = true;
        } else {
          const seedRows = Object.entries(seed.featureFlags).map(([k, f]) => flagEntryToRow(k, f, 'Seed'));
          await seedTableIfEmpty(sb, 'feature_flags', seedRows, 'key');
        }
      } else if (flagsRes.status === 'fulfilled' && flagsRes.value.error) {
        console.warn('FixFlow Supabase feature_flags fetch failed:', flagsRes.value.error.message);
      }

      // bookings
      if (bookingsRes.status === 'fulfilled' && !bookingsRes.value.error) {
        const rows = bookingsRes.value.data || [];
        if (rows.length > 0) {
          const byId = new Map((state.bookings || []).map((b) => [b.id, b]));
          state.bookings = rows.map((row) => rowToBooking(row, byId.get(row.id) || null));
          anyChanged = true;
        } else {
          await seedTableIfEmpty(sb, 'bookings', seed.bookings.map(bookingToRow), 'id');
        }
      } else if (bookingsRes.status === 'fulfilled' && bookingsRes.value.error) {
        console.warn('FixFlow Supabase bookings fetch failed:', bookingsRes.value.error.message);
      }

      // tickets
      if (ticketsRes.status === 'fulfilled' && !ticketsRes.value.error) {
        const rows = ticketsRes.value.data || [];
        if (rows.length > 0) {
          const byId = new Map((state.tickets || []).map((t) => [t.id, t]));
          state.tickets = rows.map((row) => rowToTicket(row, byId.get(row.id) || null));
          anyChanged = true;
        } else {
          await seedTableIfEmpty(sb, 'tickets', seed.tickets.map(ticketToRow), 'id');
        }
      } else if (ticketsRes.status === 'fulfilled' && ticketsRes.value.error) {
        console.warn('FixFlow Supabase tickets fetch failed:', ticketsRes.value.error.message);
      }

      // messages
      if (messagesRes.status === 'fulfilled' && !messagesRes.value.error) {
        const rows = messagesRes.value.data || [];
        if (rows.length > 0) {
          const bookingMsgs = [];
          const teamMsgs = {};
          rows.forEach((row) => {
            if (row.channel_type === 'team') {
              const tid = String(row.ref_id || '');
              if (!tid) return;
              if (!teamMsgs[tid]) teamMsgs[tid] = [];
              teamMsgs[tid].push({
                id: row.id,
                senderRole: row.sender_role,
                senderName: row.sender_name,
                text: row.body ?? '',
                timestamp: row.created_at,
              });
            } else if (row.channel_type === 'ticket') {
              mergeIncomingMessage(row);
            } else {
              bookingMsgs.push({
                id: row.id,
                bookingId: row.ref_id,
                senderRole: row.sender_role,
                senderName: row.sender_name,
                text: row.body ?? '',
                timestamp: row.created_at,
              });
            }
          });
          state.messages = bookingMsgs;
          if (Object.keys(teamMsgs).length > 0) {
            state.internalMessages = { ...(state.internalMessages || {}), ...teamMsgs };
          }
          anyChanged = true;
        } else {
          const seedMsgRows = [];
          (seed.messages || []).forEach((m) => {
            seedMsgRows.push(
              messageToRow({
                id: m.id,
                channelType: 'booking',
                refId: m.bookingId,
                senderName: m.senderName,
                senderRole: m.senderRole,
                receiverRole: m.senderRole === 'technician' ? 'client' : 'technician',
                body: m.text,
                createdAt: m.timestamp,
              })
            );
          });
          Object.entries(seed.internalMessages || {}).forEach(([tid, list]) => {
            (list || []).forEach((m) => {
              seedMsgRows.push(
                messageToRow({
                  id: m.id,
                  channelType: 'team',
                  refId: tid,
                  senderName: m.senderName,
                  senderRole: m.senderRole,
                  receiverRole: inferTeamReceiverRole(tid, m.senderRole),
                  body: m.text,
                  createdAt: m.timestamp,
                })
              );
            });
          });
          await seedTableIfEmpty(sb, 'messages', seedMsgRows, 'id');
        }
      } else if (messagesRes.status === 'fulfilled' && messagesRes.value.error) {
        console.warn('FixFlow Supabase messages fetch failed:', messagesRes.value.error.message);
      }

      // audit_logs
      if (logsRes.status === 'fulfilled' && !logsRes.value.error) {
        const rows = logsRes.value.data || [];
        if (rows.length > 0) {
          const byId = new Map((state.auditLogs || []).map((l) => [l.id, l]));
          state.auditLogs = rows.slice(0, MAX_AUDIT_LOGS).map((row) => rowToAuditLog(row, byId.get(row.id) || null));
          anyChanged = true;
        } else {
          await seedTableIfEmpty(sb, 'audit_logs', seed.auditLogs.map(auditLogToRow), 'id');
        }
      } else if (logsRes.status === 'fulfilled' && logsRes.value.error) {
        console.warn('FixFlow Supabase audit_logs fetch failed:', logsRes.value.error.message);
      }

      // services
      if (servicesRes.status === 'fulfilled' && !servicesRes.value.error) {
        const rows = servicesRes.value.data || [];
        if (rows.length > 0) {
          const seedById = new Map((seed.services || []).map((s) => [s.id, s]));
          const byId = new Map((state.services || []).map((s) => [s.id, s]));
          state.services = rows.map((row) => rowToService(row, byId.get(row.id) || seedById.get(row.id) || null));
          anyChanged = true;
        } else {
          await seedTableIfEmpty(sb, 'services', seed.services.map(serviceToRow), 'id');
        }
      } else if (servicesRes.status === 'fulfilled' && servicesRes.value.error) {
        console.warn('FixFlow Supabase services fetch failed:', servicesRes.value.error.message);
      }

      // profiles (merge newly registered client/technician profiles so they can sign in on any device)
      if (profilesRes.status === 'fulfilled' && !profilesRes.value.error) {
        const rows = profilesRes.value.data || [];
        if (rows.length > 0) {
          if (!Array.isArray(state.users)) state.users = [];
          rows.forEach((row) => {
            if (!row || !['client', 'technician'].includes(row.role) || !row.email) return;
            const cleanEmail = String(row.email).trim().toLowerCase();
            const existing = state.users.find((u) => u.id === row.id || (u.email || '').toLowerCase() === cleanEmail);
            if (existing) {
              if (row.role === 'technician' && row.technician_id && !existing.techCode) {
                existing.techCode = row.technician_id;
                anyChanged = true;
              }
              return;
            }
            const name = row.name || cleanEmail.split('@')[0] || 'User';
            const initials = name
              .trim()
              .split(/\s+/)
              .map((w) => w[0])
              .join('')
              .toUpperCase()
              .slice(0, 2) || (row.role === 'technician' ? 'TH' : 'CL');
            const matchedTech = row.role === 'technician'
              ? (state.technicians || []).find((t) => (t.email || '').toLowerCase() === cleanEmail)
              : null;
            const mappedTechCode =
              row.role === 'technician'
                ? row.technician_id || matchedTech?.techCode || (cleanEmail === 'tech@fixflow.in' ? 'FF-TECH-0001' : generateTechCode())
                : null;
            state.users.push({
              id: row.id,
              name,
              email: cleanEmail,
              password: '',
              role: row.role,
              ...(row.role === 'technician' ? { techId: matchedTech?.id || row.id, techCode: mappedTechCode } : {}),
              phone: row.phone || '',
              avatarInitials: initials,
              fromRemote: true,
            });
            anyChanged = true;
          });
        }
      } else if (profilesRes.status === 'fulfilled' && profilesRes.value.error) {
        console.warn('FixFlow Supabase profiles fetch failed:', profilesRes.value.error.message);
      }

      if (anyChanged) {
        saveState(true);
      }
    } catch (err) {
      console.warn('FixFlow Supabase initial sync failed; using localStorage cache:', err);
    }
  }

  function initSupabaseSync() {
    if (supabaseSyncStarted) return;
    supabaseSyncStarted = true;
    syncFromSupabase();
    subscribeRealtime();
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.services) && Array.isArray(parsed.bookings)) {
          // Seamless schema upgrade for pre-existing localStorage snapshots
          const seed = createSeedState();
          if (!parsed.users?.some((u) => u.email === 'support@fixflow.in')) {
            parsed.users = parsed.users || [];
            parsed.users.push(seed.users.find((u) => u.role === 'support'));
          }
          if (!Array.isArray(parsed.messages)) parsed.messages = seed.messages;
          if (!Array.isArray(parsed.tickets)) parsed.tickets = seed.tickets;
          if (!parsed.profiles) parsed.profiles = seed.profiles;
          if (!parsed.settings) parsed.settings = seed.settings;
          if (!parsed.internalMessages) parsed.internalMessages = seed.internalMessages;
          if (!parsed.threadReads) parsed.threadReads = seed.threadReads;
          if (!Array.isArray(parsed.technicianKyc)) parsed.technicianKyc = [];
          // Backfill unique FF-TECH-XXXX codes for pre-existing localStorage snapshots
          (parsed.technicians || []).forEach((t, idx) => {
            if (!t.techCode) {
              t.techCode = t.id === 'tech-1' ? 'FF-TECH-0001' : `FF-TECH-${String(idx + 1).padStart(4, '0')}`;
            }
          });
          (parsed.users || []).forEach((u) => {
            if (u.role === 'technician' && !u.techCode) {
              if ((u.email || '').toLowerCase() === 'tech@fixflow.in' || u.techId === 'tech-1') {
                u.techCode = 'FF-TECH-0001';
              } else {
                const matched = (parsed.technicians || []).find((t) => t.id === u.techId || (t.email || '').toLowerCase() === (u.email || '').toLowerCase());
                u.techCode = matched?.techCode || 'FF-TECH-0001';
              }
            }
          });
          // Ensure every role has default profile & settings keys
          Object.keys(seed.profiles).forEach((role) => {
            if (!parsed.profiles[role]) parsed.profiles[role] = seed.profiles[role];
            else parsed.profiles[role] = { ...seed.profiles[role], ...parsed.profiles[role] };
            if (!parsed.settings[role]) parsed.settings[role] = seed.settings[role];
            else parsed.settings[role] = { ...seed.settings[role], ...parsed.settings[role] };
          });
          parsed.bookings.forEach((b, i) => {
            if (b.distanceKm === undefined) b.distanceKm = Number((1.2 + ((i * 0.7) % 3.4)).toFixed(1));
            if (b.etaMins === undefined) b.etaMins = Math.max(6, Math.round(b.distanceKm * 5));
            if (b.claimedBy === undefined) b.claimedBy = b.techId ? (b.accepted ? 'pro' : 'admin') : null;
          });
          return parsed;
        }
      }
    } catch (e) {
      console.warn('FixFlow: Corrupted state detected, re-seeding.', e);
    }
    const seed = createSeedState();
    localStorage.setItem(STATE_KEY, JSON.stringify(seed));
    return seed;
  }

  function saveState(notify = true) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('FixFlow: Failed to persist state.', e);
    }
    if (notify) emit();
  }

  function emit() {
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (e) {
        console.error('FixFlow state listener error:', e);
      }
    });
  }

  // Sync across multiple browser tabs
  window.addEventListener('storage', (e) => {
    if (e.key === STATE_KEY && e.newValue) {
      try {
        state = JSON.parse(e.newValue);
        emit();
      } catch (err) {
        console.warn('FixFlow: Cross-tab sync error', err);
      }
    }
  });

  function logEvent({ role = 'system', actor = 'System', category = 'SYSTEM', action, details, level = 'info' }) {
    const entry = {
      id: `LOG-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`,
      timestamp: new Date().toISOString(),
      role,
      actor,
      category,
      action,
      details,
      level,
    };
    state.auditLogs.unshift(entry);
    if (state.auditLogs.length > MAX_AUDIT_LOGS) {
      state.auditLogs = state.auditLogs.slice(0, MAX_AUDIT_LOGS);
    }
    insertAuditLogRemote(entry);
    return entry;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      const safe = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        techId: user.techId || null,
        techCode: user.techCode || null,
        avatarInitials: user.avatarInitials || user.name.slice(0, 2).toUpperCase(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(safe));
    }
  }

  function getEffectivePrice(basePrice) {
    const surgeOn = Boolean(state.featureFlags?.surgePricing?.enabled);
    const num = Number(basePrice) || 0;
    return surgeOn ? Math.round(num * 1.15) : Math.round(num);
  }

  function getStorageSizeKB() {
    let bytes = 0;
    try {
      const s1 = localStorage.getItem(STATE_KEY) || '';
      const s2 = localStorage.getItem(SESSION_KEY) || '';
      bytes = new Blob([s1, s2]).size;
    } catch {
      bytes = (localStorage.getItem(STATE_KEY) || '').length * 2;
    }
    return (bytes / 1024).toFixed(2);
  }

  const State = {
    CATEGORIES,
    BOOKING_STATUSES,
    VERIFIED_IMAGES,
    STATE_KEY,
    SESSION_KEY,

    get() {
      return state;
    },

    getSupabase,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSession,
    setSession,
    getEffectivePrice,
    getStorageSizeKB,

    isSurgeActive() {
      return Boolean(state.featureFlags?.surgePricing?.enabled);
    },

    isMaintenanceActive() {
      return Boolean(state.featureFlags?.maintenanceMode?.enabled);
    },

    isPromoBannerActive() {
      return Boolean(state.featureFlags?.promoBanner?.enabled);
    },

    isSignupAllowed() {
      return Boolean(state.featureFlags?.allowNewSignups?.enabled);
    },

    recordEvent(payload) {
      logEvent(payload);
      saveState(true);
    },

    // --- Auth Actions ---
    registerClient({ name, email, password, phone, id }) {
      const cleanEmail = email.trim().toLowerCase();
      if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const initials = name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'CL';
      const newUser = {
        id: id || Utils.generateId('usr'),
        name: name.trim(),
        email: cleanEmail,
        password,
        role: 'client',
        phone: phone?.trim() || '+91 98000 00000',
        avatarInitials: initials,
      };
      state.users.push(newUser);
      upsertProfileRemote(newUser);
      logEvent({
        role: 'client',
        actor: newUser.name,
        category: 'AUTH',
        action: 'CLIENT_SIGNUP',
        details: `New client registered: ${newUser.email}`,
        level: 'success',
      });
      saveState(true);
      return { ok: true, user: newUser };
    },

    registerTechnician({ name, email, password, phone, id, zone, kyc }) {
      const cleanEmail = (email || '').trim().toLowerCase();
      if (state.users.some((u) => (u.email || '').toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const initials = name
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'TH';
      const techId = Utils.generateId('tech');
      const techCode = kyc?.techCode || generateTechCode();
      const userId = id || Utils.generateId('usr');
      const now = new Date().toISOString();

      const newUser = {
        id: userId,
        name: name.trim(),
        email: cleanEmail,
        password,
        role: 'technician',
        techId,
        techCode,
        phone: phone?.trim() || '',
        avatarInitials: initials,
        zone: zone || 'Indiranagar Zone',
        kycStatus: 'pending',
      };
      state.users.push(newUser);

      const newTech = {
        id: techId,
        techCode,
        name: name.trim(),
        email: cleanEmail,
        phone: phone?.trim() || '',
        specialties: Array.isArray(kyc?.specialties) && kyc.specialties.length ? kyc.specialties : ['AC & Appliances'],
        rating: 0,
        jobsCompleted: 0,
        status: 'Offline',
        avatarInitials: initials,
        avatarGradient: 'from-emerald-500 to-cyan-600',
        city: zone || 'Indiranagar Zone',
        kycStatus: 'pending',
      };
      if (!Array.isArray(state.technicians)) state.technicians = [];
      state.technicians.push(newTech);

      const kycRecord = {
        id: Utils.generateId('kyc'),
        profile_id: userId,
        technician_id: techCode,
        full_name: name.trim(),
        email: cleanEmail,
        phone: phone?.trim() || '',
        service_zone: zone || '',
        emergency_contact: kyc?.emergencyContact || '',
        aadhaar_number: kyc?.aadhaarNumber || '',
        pan_number: kyc?.panNumber || '',
        driving_licence: kyc?.drivingLicence || null,
        vehicle_type: kyc?.vehicleType || 'Bike',
        specialties: kyc?.specialties || [],
        years_experience: Number(kyc?.yearsExperience) || 0,
        resume_url: kyc?.resumeUrl || null,
        experience_summary: kyc?.experienceSummary || '',
        tool_kit_photo_url: kyc?.toolKitPhotoUrl || null,
        bg_check_consent: Boolean(kyc?.bgCheckConsent),
        specialty_proofs: kyc?.specialtyProofs || {},
        bank_holder_name: kyc?.bankHolderName || '',
        bank_account_number: kyc?.bankAccountNumber || '',
        bank_ifsc: kyc?.bankIfsc || '',
        upi_id: kyc?.upiId || null,
        kyc_status: 'pending',
        created_at: now,
        updated_at: now,
      };
      if (!Array.isArray(state.technicianKyc)) state.technicianKyc = [];
      state.technicianKyc.unshift(kycRecord);

      upsertProfileRemote({
        id: userId,
        name: name.trim(),
        email: cleanEmail,
        phone: phone?.trim() || '',
        role: 'technician',
        techCode,
        zone: zone || '',
        status: 'Offline',
        rating: 0,
      });
      upsertTechnicianKycRemote(kycRecord);

      logEvent({
        role: 'technician',
        actor: newUser.name,
        category: 'AUTH',
        action: 'TECH_SIGNUP_KYC',
        details: `New technician onboarded (${techCode} • ${kycRecord.specialties.join(', ')}) — KYC pending review.`,
        level: 'info',
      });
      saveState(true);
      return { ok: true, user: newUser, kyc: kycRecord, techCode };
    },

    // --- Client Actions ---
    addAddress(label, line) {
      const addr = {
        id: Utils.generateId('addr'),
        label: label.trim() || 'Saved Place',
        line: line.trim(),
      };
      state.addresses.unshift(addr);
      saveState(true);
      return addr;
    },

    createBooking({ user, items, address, scheduledDate, timeSlot, promoCode }) {
      if (State.isMaintenanceActive()) {
        return { ok: false, error: 'Bookings are temporarily paused for maintenance.' };
      }
      if (!items || !items.length) {
        return { ok: false, error: 'Your cart is empty.' };
      }

      const rawSubtotal = items.reduce((sum, item) => {
        const addOnSum = (item.addOns || []).reduce((a, x) => a + Number(x.price), 0);
        return sum + (Number(item.unitPrice) + addOnSum) * item.qty;
      }, 0);

      const surgeOn = State.isSurgeActive();
      const surgeAmount = surgeOn ? Math.round(rawSubtotal * 0.15) : 0;
      const cleanPromo = (promoCode || '').trim().toUpperCase();
      const discount = cleanPromo === 'FIRST100' && rawSubtotal >= 200 ? 100 : 0;
      const total = Math.max(0, rawSubtotal + surgeAmount - discount);

      const booking = {
        id: Utils.generateId('BK'),
        clientId: user.id,
        clientName: user.name,
        clientEmail: user.email,
        address,
        scheduledDate,
        timeSlot,
        items: items.map((it) => ({ ...it, addOns: (it.addOns || []).map((a) => ({ ...a })) })),
        subtotal: rawSubtotal,
        surgeAmount,
        discount,
        promoCode: discount > 0 ? 'FIRST100' : null,
        total,
        status: 'Pending',
        accepted: false,
        claimedBy: null,
        distanceKm: Number((1.1 + Math.random() * 2.8).toFixed(1)),
        etaMins: 8 + Math.floor(Math.random() * 11),
        techId: null,
        otp: Utils.generateOTP(),
        otpVerified: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        review: null,
      };

      state.bookings.unshift(booking);
      logEvent({
        role: 'client',
        actor: user.name,
        category: 'BOOKING',
        action: 'CREATE_BOOKING',
        details: `Created ${booking.id} (${items.map((i) => i.name).join(', ')}) — ${Utils.formatINR(total)}${discount ? ' [FIRST100 applied]' : ''}${surgeOn ? ' [+15% surge]' : ''}.`,
        level: 'success',
      });
      upsertBookingRemote(booking);
      saveState(true);
      return { ok: true, booking };
    },

    cancelBooking(bookingId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b) return { ok: false, error: 'Booking not found.' };
      if (b.status === 'Completed' || b.status === 'Cancelled') {
        return { ok: false, error: `Cannot cancel a ${b.status} booking.` };
      }
      b.status = 'Cancelled';
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: actorUser?.role || 'client',
        actor: actorUser?.name || 'User',
        category: 'BOOKING',
        action: 'CANCEL_BOOKING',
        details: `Cancelled booking ${b.id} (${b.items.map((i) => i.name).join(', ')}).`,
        level: 'warning',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b };
    },

    submitReview(bookingId, rating, comment, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b || b.status !== 'Completed') {
        return { ok: false, error: 'Only completed bookings can be reviewed.' };
      }
      b.review = {
        rating: Number(rating),
        comment: (comment || '').trim() || 'Great service!',
        createdAt: new Date().toISOString(),
      };
      // Gently adjust service rating count
      b.items.forEach((item) => {
        const srv = state.services.find((s) => s.id === item.serviceId);
        if (srv) {
          const newCount = srv.reviewsCount + 1;
          srv.rating = Number((((srv.rating * srv.reviewsCount) + Number(rating)) / newCount).toFixed(1));
          srv.reviewsCount = newCount;
        }
      });
      if (b.techId) {
        const tech = state.technicians.find((t) => t.id === b.techId);
        if (tech) {
          tech.rating = Number((((tech.rating * Math.max(10, tech.jobsCompleted)) + Number(rating)) / (Math.max(10, tech.jobsCompleted) + 1)).toFixed(2));
        }
      }
      logEvent({
        role: 'client',
        actor: actorUser?.name || b.clientName,
        category: 'BOOKING',
        action: 'SUBMIT_REVIEW',
        details: `Rated ${b.id} ${rating}/5 stars: "${b.review.comment}"`,
        level: 'success',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b };
    },

    // --- Admin Actions ---
    assignTechnician(bookingId, techId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      const tech = state.technicians.find((t) => t.id === techId);
      if (!b || !tech) return { ok: false, error: 'Invalid booking or technician.' };

      b.techId = tech.id;
      b.claimedBy = 'admin';
      if (b.status === 'Pending') {
        b.status = 'Assigned';
        b.accepted = false;
      }
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || 'Admin',
        category: 'DISPATCH',
        action: 'ASSIGN_TECHNICIAN',
        details: `Assigned ${tech.name} to ${b.id} (${b.scheduledDate} · ${b.timeSlot}).`,
        level: 'info',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b, tech };
    },

    // --- Shadowfax-style Technician Self-Claim Open Job ---
    techClaimOpenJob(bookingId, techId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      const tech = state.technicians.find((t) => t.id === techId);
      if (!b || !tech) return { ok: false, error: 'Invalid booking or technician.' };
      if (b.status !== 'Pending') {
        return { ok: false, error: 'This open order was already claimed.' };
      }
      b.techId = tech.id;
      b.status = 'Assigned';
      b.accepted = true;
      b.claimedBy = 'pro';
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: 'technician',
        actor: actorUser?.name || tech.name,
        category: 'DISPATCH',
        action: 'PRO_SELF_CLAIM',
        details: `${tech.name} self-accepted open booking ${b.id} (${b.distanceKm || 1.8} km away) — payout ${Utils.formatINR(Math.round(b.total * 0.75))}.`,
        level: 'success',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b, tech };
    },

    // --- Live In-App Chat (Client <-> Technician) ---
    getMessages(bookingId) {
      return (state.messages || []).filter((m) => m.bookingId === bookingId);
    },

    sendMessage({ bookingId, user, text }) {
      const clean = (text || '').trim();
      if (!clean) return null;
      if (!Array.isArray(state.messages)) state.messages = [];
      const msg = {
        id: Utils.generateId('MSG'),
        bookingId,
        senderRole: user?.role || 'client',
        senderName: user?.name || 'User',
        text: clean,
        timestamp: new Date().toISOString(),
      };
      state.messages.push(msg);
      logEvent({
        role: msg.senderRole,
        actor: msg.senderName,
        category: 'BOOKING',
        action: 'CHAT_MESSAGE',
        details: `Sent message on ${bookingId}: "${clean.slice(0, 60)}"`,
        level: 'info',
      });
      insertMessageRemote({
        id: msg.id,
        channelType: 'booking',
        refId: bookingId,
        senderName: msg.senderName,
        senderRole: msg.senderRole,
        receiverRole: msg.senderRole === 'technician' ? 'client' : 'technician',
        body: msg.text,
        createdAt: msg.timestamp,
      });
      saveState(true);
      return msg;
    },

    // --- Unified Support Tickets & Dev Escalations ---
    createTicket({ user, bookingId, category, priority, subject, message, escalateToDev = false }) {
      if (!Array.isArray(state.tickets)) state.tickets = [];
      const ticket = {
        id: Utils.generateId('TKT'),
        sourceRole: user?.role || 'client',
        reporterName: user?.name || 'User',
        reporterEmail: user?.email || '',
        bookingId: (bookingId || '').trim() || null,
        category: category || 'Other',
        priority: priority || 'Medium',
        subject: (subject || '').trim() || `${category || 'Support'} Request`,
        message: (message || '').trim(),
        status: escalateToDev ? 'In Progress' : 'Open',
        escalatedToDev: Boolean(escalateToDev),
        devFixed: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        replies: [],
      };
      state.tickets.unshift(ticket);
      logEvent({
        role: ticket.sourceRole,
        actor: ticket.reporterName,
        category: 'SYSTEM',
        action: escalateToDev ? 'ESCALATE_DEV_TICKET' : 'CREATE_TICKET',
        details: `Submitted ${ticket.id} [${ticket.category}/${ticket.priority}]${ticket.bookingId ? ` for ${ticket.bookingId}` : ''}: "${ticket.subject}"`,
        level: ticket.priority === 'High' || escalateToDev ? 'warning' : 'info',
      });
      upsertTicketRemote(ticket);
      saveState(true);
      return ticket;
    },

    replyToTicket(ticketId, user, text) {
      const t = (state.tickets || []).find((x) => x.id === ticketId);
      const clean = (text || '').trim();
      if (!t || !clean) return null;
      const reply = {
        senderRole: user?.role || 'support',
        senderName: user?.name || 'Support Team',
        text: clean,
        timestamp: new Date().toISOString(),
      };
      t.replies.push(reply);
      if (t.status === 'Open') t.status = 'In Progress';
      t.updatedAt = new Date().toISOString();
      logEvent({
        role: reply.senderRole,
        actor: reply.senderName,
        category: 'SYSTEM',
        action: 'TICKET_REPLY',
        details: `Replied on ${t.id}: "${clean.slice(0, 60)}"`,
        level: 'info',
      });
      upsertTicketRemote(t);
      insertMessageRemote({
        id: Utils.generateId('MSG'),
        channelType: 'ticket',
        refId: t.id,
        senderName: reply.senderName,
        senderRole: reply.senderRole,
        receiverRole: t.sourceRole || 'client',
        body: reply.text,
        createdAt: reply.timestamp,
      });
      saveState(true);
      return reply;
    },

    updateTicketStatus(ticketId, status, user) {
      const t = (state.tickets || []).find((x) => x.id === ticketId);
      if (!t) return null;
      t.status = status;
      t.updatedAt = new Date().toISOString();
      logEvent({
        role: user?.role || 'support',
        actor: user?.name || 'Support Team',
        category: 'SYSTEM',
        action: 'TICKET_STATUS',
        details: `Marked ${t.id} as ${status}.`,
        level: status === 'Resolved' ? 'success' : 'info',
      });
      upsertTicketRemote(t);
      saveState(true);
      return t;
    },

    escalateTicketToDev(ticketId, user) {
      const t = (state.tickets || []).find((x) => x.id === ticketId);
      if (!t) return null;
      t.escalatedToDev = true;
      t.status = 'In Progress';
      t.updatedAt = new Date().toISOString();
      logEvent({
        role: user?.role || 'support',
        actor: user?.name || 'Support Team',
        category: 'SYSTEM',
        action: 'ESCALATE_TO_DEV',
        details: `Escalated ticket ${t.id} ("${t.subject}") to Developer Ops queue.`,
        level: 'warning',
      });
      upsertTicketRemote(t);
      saveState(true);
      return t;
    },

    resolveDevTicket(ticketId, user) {
      const t = (state.tickets || []).find((x) => x.id === ticketId);
      if (!t) return null;
      t.devFixed = true;
      t.status = 'Resolved';
      t.updatedAt = new Date().toISOString();
      const devReply = {
        senderRole: 'developer',
        senderName: user?.name || 'Developer Ops',
        text: 'Root cause patched and verified in live store. Marking ticket Fixed / Closed.',
        timestamp: new Date().toISOString(),
      };
      t.replies.push(devReply);
      logEvent({
        role: 'developer',
        actor: user?.name || 'Developer Ops',
        category: 'SYSTEM',
        action: 'DEV_TICKET_FIXED',
        details: `Fixed & closed escalated ticket ${t.id} ("${t.subject}").`,
        level: 'success',
      });
      upsertTicketRemote(t);
      insertMessageRemote({
        id: Utils.generateId('MSG'),
        channelType: 'ticket',
        refId: t.id,
        senderName: devReply.senderName,
        senderRole: devReply.senderRole,
        receiverRole: t.sourceRole || 'support',
        body: devReply.text,
        createdAt: devReply.timestamp,
      });
      saveState(true);
      return t;
    },

    clearAuditLogs(user) {
      state.auditLogs = [];
      logEvent({
        role: user?.role || 'developer',
        actor: user?.name || 'Developer',
        category: 'SYSTEM',
        action: 'LOGS_CLEARED',
        details: 'Audit stream cleared via Developer Console command bar.',
        level: 'warning',
      });
      saveState(true);
    },

    resetFeatureFlags(user) {
      state.featureFlags.promoBanner.enabled = true;
      state.featureFlags.maintenanceMode.enabled = false;
      state.featureFlags.surgePricing.enabled = false;
      state.featureFlags.allowNewSignups.enabled = true;
      logEvent({
        role: user?.role || 'developer',
        actor: user?.name || 'Developer',
        category: 'FLAG',
        action: 'FLAGS_RESET',
        details: 'All 4 runtime feature flags reset to defaults.',
        level: 'info',
      });
      Object.entries(state.featureFlags).forEach(([k, f]) => upsertFeatureFlagRemote(k, f, user?.name || 'Developer'));
      saveState(true);
    },

    addService(data, actorUser) {
      const srv = {
        id: Utils.generateId('srv'),
        name: data.name.trim(),
        category: data.category,
        description: data.description.trim() || 'Professional doorstep home service with verified technician and 30-day warranty.',
        price: Math.max(49, Number(data.price) || 499),
        originalPrice: Math.round((Number(data.price) || 499) * 1.25),
        duration: data.duration.trim() || '60 mins',
        rating: 4.8,
        reviewsCount: 1,
        image: data.image?.trim() || VERIFIED_IMAGES.ac,
        active: true,
        badge: data.badge?.trim() || 'New',
        highlights: [
          'Background-verified FixFlow specialist',
          'Standard tools & safety kit included',
          '30-day post-service warranty',
        ],
        addOns: data.addOns?.length
          ? data.addOns
          : [
              { id: Utils.generateId('ao'), name: 'Express Priority Slot', price: 149 },
              { id: Utils.generateId('ao'), name: 'Extended 90-Day Warranty', price: 199 },
            ],
      };
      state.services.unshift(srv);
      upsertServiceRemote(srv);
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || 'Admin',
        category: 'CATALOG',
        action: 'ADD_SERVICE',
        details: `Added service "${srv.name}" (${srv.category}) at ${Utils.formatINR(srv.price)}.`,
        level: 'success',
      });
      saveState(true);
      return srv;
    },

    updateService(serviceId, patch, actorUser) {
      const srv = state.services.find((s) => s.id === serviceId);
      if (!srv) return { ok: false, error: 'Service not found.' };
      const oldPrice = srv.price;
      Object.assign(srv, patch);
      if (patch.price !== undefined) {
        srv.price = Math.max(49, Number(patch.price) || oldPrice);
        if (!patch.originalPrice && srv.originalPrice <= srv.price) {
          srv.originalPrice = Math.round(srv.price * 1.25);
        }
      }
      upsertServiceRemote(srv);
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || 'Admin',
        category: 'CATALOG',
        action: 'UPDATE_SERVICE',
        details: `Updated "${srv.name}" (${Utils.formatINR(oldPrice)} → ${Utils.formatINR(srv.price)}).`,
        level: 'info',
      });
      saveState(true);
      return { ok: true, service: srv };
    },

    toggleServiceActive(serviceId, actorUser) {
      const srv = state.services.find((s) => s.id === serviceId);
      if (!srv) return;
      srv.active = !srv.active;
      upsertServiceRemote(srv);
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || 'Admin',
        category: 'CATALOG',
        action: 'TOGGLE_SERVICE',
        details: `Set "${srv.name}" to ${srv.active ? 'ACTIVE' : 'HIDDEN'} in Client catalog.`,
        level: srv.active ? 'info' : 'warning',
      });
      saveState(true);
    },

    deleteService(serviceId, actorUser) {
      const idx = state.services.findIndex((s) => s.id === serviceId);
      if (idx === -1) return;
      const [removed] = state.services.splice(idx, 1);
      deleteServiceRemote(removed.id);
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || 'Admin',
        category: 'CATALOG',
        action: 'DELETE_SERVICE',
        details: `Deleted service "${removed.name}" (${removed.id}).`,
        level: 'warning',
      });
      saveState(true);
    },

    setTechStatus(techId, status, actorUser) {
      const tech = state.technicians.find((t) => t.id === techId);
      if (!tech) return;
      const prev = tech.status;
      tech.status = status;
      logEvent({
        role: actorUser?.role || 'admin',
        actor: actorUser?.name || tech.name,
        category: 'DISPATCH',
        action: 'TECH_STATUS_CHANGE',
        details: `${tech.name} status changed: ${prev} → ${status}.`,
        level: status === 'Online' ? 'success' : status === 'Offline' ? 'warning' : 'info',
      });
      saveState(true);
    },

    // --- Technician Workflow Actions ---
    acceptJob(bookingId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b || b.status !== 'Assigned') return { ok: false, error: 'Job cannot be accepted in current state.' };
      b.accepted = true;
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: 'technician',
        actor: actorUser?.name || 'Technician',
        category: 'DISPATCH',
        action: 'ACCEPT_JOB',
        details: `Accepted assigned job ${b.id} (${b.items.map((i) => i.name).join(', ')}).`,
        level: 'success',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b };
    },

    markOnTheWay(bookingId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b || b.status !== 'Assigned') return { ok: false, error: 'Accept job first.' };
      b.accepted = true;
      b.status = 'On the Way';
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: 'technician',
        actor: actorUser?.name || 'Technician',
        category: 'DISPATCH',
        action: 'MARK_ON_THE_WAY',
        details: `En route to ${b.clientName} for booking ${b.id}.`,
        level: 'info',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b };
    },

    startJobWithOTP(bookingId, enteredOtp, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b || b.status !== 'On the Way') return { ok: false, error: 'Booking must be On the Way to verify OTP.' };
      const clean = String(enteredOtp || '').trim();
      if (clean !== String(b.otp)) {
        logEvent({
          role: 'technician',
          actor: actorUser?.name || 'Technician',
          category: 'OTP',
          action: 'OTP_FAILED',
          details: `Invalid OTP attempt ("${clean || 'empty'}") for booking ${b.id}.`,
          level: 'error',
        });
        saveState(true);
        return { ok: false, error: 'Invalid 4-digit OTP. Please confirm with the client.' };
      }
      b.otpVerified = true;
      b.status = 'In Progress';
      b.startedAt = new Date().toISOString();
      b.updatedAt = new Date().toISOString();
      logEvent({
        role: 'technician',
        actor: actorUser?.name || 'Technician',
        category: 'OTP',
        action: 'OTP_VERIFIED',
        details: `OTP ${clean} verified for ${b.id}. Service started!`,
        level: 'success',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b };
    },

    completeJob(bookingId, actorUser) {
      const b = state.bookings.find((x) => x.id === bookingId);
      if (!b || b.status !== 'In Progress') return { ok: false, error: 'Job must be In Progress to complete.' };
      b.status = 'Completed';
      b.completedAt = new Date().toISOString();
      b.updatedAt = new Date().toISOString();
      const tech = state.technicians.find((t) => t.id === b.techId);
      if (tech) {
        tech.jobsCompleted += 1;
      }
      const payout = Math.round(b.total * 0.75);
      logEvent({
        role: 'technician',
        actor: actorUser?.name || 'Technician',
        category: 'BOOKING',
        action: 'JOB_COMPLETED',
        details: `Completed ${b.id}. Payout credited (75%): ${Utils.formatINR(payout)}.`,
        level: 'success',
      });
      upsertBookingRemote(b);
      saveState(true);
      return { ok: true, booking: b, payout };
    },

    // --- Developer Feature Flags & Ops ---
    toggleFeatureFlag(flagKey, actorUser) {
      const flag = state.featureFlags[flagKey];
      if (!flag) return;
      flag.enabled = !flag.enabled;
      logEvent({
        role: actorUser?.role || 'developer',
        actor: actorUser?.name || 'Developer',
        category: 'FLAG',
        action: 'FLAG_TOGGLED',
        details: `Feature flag "${flag.label}" (${flagKey}) flipped to ${flag.enabled ? 'ENABLED' : 'DISABLED'}.`,
        level: flagKey === 'maintenanceMode' && flag.enabled ? 'warning' : 'info',
      });
      upsertFeatureFlagRemote(flagKey, flag, actorUser?.name || 'Developer');
      saveState(true);
      return flag;
    },

    updatePromoBannerMessage(message, actorUser) {
      if (!state.featureFlags.promoBanner) return;
      state.featureFlags.promoBanner.message = message.trim() || 'Use code FIRST100 for ₹100 off your first home service!';
      logEvent({
        role: actorUser?.role || 'developer',
        actor: actorUser?.name || 'Developer',
        category: 'FLAG',
        action: 'BANNER_UPDATED',
        details: `Updated Promo Banner copy: "${state.featureFlags.promoBanner.message}"`,
        level: 'info',
      });
      upsertFeatureFlagRemote('promoBanner', state.featureFlags.promoBanner, actorUser?.name || 'Developer');
      saveState(true);
    },

    resetDemoData(actorUser) {
      state = createSeedState();
      logEvent({
        role: actorUser?.role || 'developer',
        actor: actorUser?.name || 'Developer',
        category: 'SYSTEM',
        action: 'RESET_DEMO_DATA',
        details: 'Reset FixFlow localStorage store back to factory demo seed.',
        level: 'warning',
      });
      saveState(true);
    },

    getBookingsCSV() {
      const headers = ['Booking ID', 'Client', 'Email', 'Services', 'Date', 'Slot', 'Status', 'Technician', 'Subtotal', 'Surge', 'Discount', 'Total', 'OTP', 'Rating'];
      const rows = state.bookings.map((b) => {
        const tech = state.technicians.find((t) => t.id === b.techId);
        const srvList = b.items.map((i) => `${i.name} (x${i.qty})`).join('; ');
        return [
          b.id,
          b.clientName,
          b.clientEmail,
          srvList,
          b.scheduledDate,
          b.timeSlot,
          b.status,
          tech ? tech.name : 'Unassigned',
          b.subtotal,
          b.surgeAmount || 0,
          b.discount || 0,
          b.total,
          b.otp,
          b.review ? b.review.rating : '',
        ]
          .map((val) => `"${String(val).replace(/"/g, '""')}"`)
          .join(',');
      });
      return [headers.join(','), ...rows].join('\n');
    },

    // --- Universal Profile & Settings ---
    getProfile(role) {
      const defaults = createSeedState().profiles;
      return (state.profiles && state.profiles[role]) || defaults[role] || {};
    },

    updateProfile(role, patch, actorUser) {
      if (!state.profiles) state.profiles = createSeedState().profiles;
      state.profiles[role] = { ...(state.profiles[role] || {}), ...patch };
      // Mirror name changes back into active session & matching user/tech records
      if (patch.name) {
        const u = state.users.find((x) => x.role === role);
        if (u) u.name = patch.name;
        const sess = getSession();
        if (sess && sess.role === role) {
          sess.name = patch.name;
          sess.avatarInitials = patch.name
            .trim()
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
          localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
        }
        if (role === 'technician') {
          const tech = state.technicians.find((t) => t.id === 'tech-1' || t.email === 'tech@fixflow.in');
          if (tech) {
            tech.name = patch.name;
            if (patch.zone) tech.city = patch.zone;
            if (patch.phone) tech.phone = patch.phone;
            if (patch.skills) {
              tech.specialties = patch.skills
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            }
          }
        }
      }
      if (role === 'client' && patch.defaultAddress && state.addresses.length) {
        state.addresses[0].line = patch.defaultAddress;
      }
      logEvent({
        role,
        actor: patch.name || actorUser?.name || role,
        category: 'SYSTEM',
        action: 'PROFILE_UPDATED',
        details: `Updated ${role.toUpperCase()} profile details in localStorage.`,
        level: 'info',
      });
      saveState(true);
      return state.profiles[role];
    },

    getSettings(role) {
      const defaults = createSeedState().settings;
      return (state.settings && state.settings[role]) || defaults[role] || {};
    },

    updateSettings(role, patch, actorUser) {
      if (!state.settings) state.settings = createSeedState().settings;
      state.settings[role] = { ...(state.settings[role] || {}), ...patch };
      logEvent({
        role,
        actor: actorUser?.name || role,
        category: 'SYSTEM',
        action: 'SETTINGS_UPDATED',
        details: `Saved ${role.toUpperCase()} preferences (${Object.keys(patch).join(', ')}).`,
        level: 'info',
      });
      saveState(true);
      return state.settings[role];
    },

    // --- Shared Internal Role-to-Role Messaging Store ---
    getInternalMessages(threadId) {
      if (!state.internalMessages) state.internalMessages = {};
      return state.internalMessages[threadId] || [];
    },

    sendInternalMessage({ threadId, user, text }) {
      const clean = (text || '').trim();
      if (!clean || !threadId) return null;
      if (!state.internalMessages) state.internalMessages = {};
      if (!Array.isArray(state.internalMessages[threadId])) {
        state.internalMessages[threadId] = [];
      }
      const msg = {
        id: Utils.generateId('IM'),
        senderRole: user?.role || 'system',
        senderName: user?.name || 'User',
        text: clean,
        timestamp: new Date().toISOString(),
      };
      state.internalMessages[threadId].push(msg);
      if (user?.role) {
        State.markThreadRead(user.role, threadId, false);
      }
      logEvent({
        role: msg.senderRole,
        actor: msg.senderName,
        category: 'SYSTEM',
        action: 'INTERNAL_MSG',
        details: `Sent message in [${threadId}]: "${clean.slice(0, 55)}"`,
        level: 'info',
      });
      insertMessageRemote({
        id: msg.id,
        channelType: 'team',
        refId: threadId,
        senderName: msg.senderName,
        senderRole: msg.senderRole,
        receiverRole: inferTeamReceiverRole(threadId, msg.senderRole),
        body: msg.text,
        createdAt: msg.timestamp,
      });
      saveState(true);
      return msg;
    },

    markThreadRead(role, threadId, persist = true) {
      if (!role || !threadId) return;
      if (!state.threadReads) state.threadReads = {};
      if (!state.threadReads[role]) state.threadReads[role] = {};
      state.threadReads[role][threadId] = (state.internalMessages?.[threadId] || []).length;
      if (persist) saveState(false);
    },

    getUnreadCount(role, threadId) {
      const msgs = state.internalMessages?.[threadId] || [];
      const seen = state.threadReads?.[role]?.[threadId] || 0;
      const diff = msgs.length - seen;
      if (diff <= 0) return 0;
      // Only count messages not authored by the same role
      return msgs.slice(seen).filter((m) => m.senderRole !== role).length;
    },

    getTotalUnreadForRole(role, userEmail = '') {
      const im = state.internalMessages || {};
      const relevant = Object.keys(im).filter((tid) => {
        if (role === 'client') return tid === `support-client:${userEmail || 'client@fixflow.in'}`;
        if (role === 'admin') return ['support-admin', 'dev-admin', 'tech-admin'].includes(tid);
        if (role === 'support') return tid === 'support-admin' || tid === 'support-dev' || tid.startsWith('support-client:');
        if (role === 'developer') return tid === 'support-dev' || tid === 'dev-admin' || tid === 'tech-dev';
        if (role === 'technician') return tid === 'tech-admin' || tid === 'tech-dev';
        return false;
      });
      return relevant.reduce((sum, tid) => sum + State.getUnreadCount(role, tid), 0);
    },
  };

  window.FixFlow.Utils = Utils;
  window.FixFlow.State = State;

  // Kick off live Supabase hydration & realtime subscription without blocking local UI boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSupabaseSync);
  } else {
    initSupabaseSync();
  }
})();
