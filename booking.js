// ============================================================
// BOOKING DIALOG — "Reserve This Journey"
// Reads sankalpa from localStorage, generates WhatsApp message
// Submits via a concierge-handoff (WhatsApp + email fallback)
// ============================================================
(function() {
  const tourId   = document.body.getAttribute('data-tour-id') || 'general';
  const tourName = document.querySelector('.hero-title')?.innerText?.replace(/\s+/g, ' ').trim()
                || document.querySelector('h1')?.innerText?.replace(/\s+/g, ' ').trim()
                || 'this journey';
  const enquiry  = document.body.hasAttribute('data-enquiry'); // price on request
  const levels   = [...document.querySelectorAll('.levels input')]; // Premium and Comfort hotels
  const level    = () => levels.find(l => l.checked);
  const cardPrice = enquiry ? '' : document.querySelector('.booking-price')?.textContent?.trim() || '';
  const askPrice = () => level() ? level().dataset.price.replace(/^On request$/, '') : cardPrice;

  // ── Inject dialog HTML ────────────────────────────────────
  // Inject minimal style to control SVG sizes in dialog
  const bookingStyle = document.createElement('style');
  bookingStyle.textContent = '.booking-dialog svg { display:inline-block; flex-shrink:0; } .booking-overlay, .booking-dialog { font-family: system-ui, -apple-system, sans-serif; }';
  document.head.appendChild(bookingStyle);

  const overlay = document.createElement('div');
  overlay.className = 'booking-overlay';
  overlay.id = 'bookingOverlay';

  const dialog = document.createElement('div');
  dialog.className = 'booking-dialog';
  dialog.id = 'bookingDialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Reserve your journey');

  // The intention chosen on the page, read each time it is needed: the guest may choose it after the page has loaded
  const sankalpaNow = () => {
    try { return (JSON.parse(localStorage.getItem('sankalpa_' + tourId) || 'null') || {}).label || ''; } catch (e) { return ''; }
  };
  const sankalpaBadge = `<div class="booking-dialog-sankalpa" id="dialogSankalpaBadge">
        <span class="booking-dialog-sankalpa-icon">ॐ</span>
        <span>Your sankalpa: <em id="dialogSankalpaText"></em>. We will share it with your guide.</span>
       </div>`;

  dialog.innerHTML = `
    <button class="booking-dialog-close" id="bookingDialogClose" aria-label="Close">✕</button>

    <div id="bookingFormState">
      <div class="booking-dialog-eyebrow">${enquiry ? 'Ask About This Yatra' : 'Reserve This Journey'}</div>
      <h2 class="booking-dialog-title">${tourName}</h2>
      <p class="booking-dialog-subtitle">${enquiry ? 'No payment now. Tell us your dates and group, and we will send you a written quote.' : 'No payment now. Our concierge will contact you within one working day to confirm dates, group size, and your preferences.'}</p>

      ${sankalpaBadge}

      <div class="booking-form" id="bookingForm">
        <div class="booking-field">
          <label for="bf-name">Your Name</label>
          <input type="text" id="bf-name" placeholder="Full name" autocomplete="name" required />
        </div>
        <div class="booking-field">
          <label for="bf-phone">Phone / WhatsApp</label>
          <input type="tel" id="bf-phone" placeholder="+91 98765 43210" autocomplete="tel" required />
        </div>
        <div class="booking-field">
          <label for="bf-month">Preferred Travel Month</label>
          <select id="bf-month">
            <option value="">Select month</option>
            ${Array.from({ length: 18 }, (_, i) => {
              const now = new Date();
              return '<option>' + new Date(now.getFullYear(), now.getMonth() + i, 1)
                .toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) + '</option>';
            }).join('')}<option>Flexible</option>
          </select>
        </div>
        <div class="booking-field">
          <label for="bf-pax">Travellers</label>
          <select id="bf-pax">
            <option>1 person</option><option selected>2 people</option>
            <option>3 people</option><option>4 people</option>
            <option>5–8 people</option><option>9–16 people</option>
            <option>16+ (group)</option>
          </select>
        </div>
        ${levels.length ? `<div class="booking-field full">
          <label for="bf-level">Hotels</label>
          <select id="bf-level">${levels.map(l => `<option value="${l.value}"${l.checked ? ' selected' : ''}>${l.value}, ${l.closest('.level').querySelector('.level-text').textContent} (${l.dataset.price}${/₹/.test(l.dataset.price) ? ' per person' : ''})</option>`).join('')}</select>
        </div>` : ''}
        <div class="booking-field full">
          <label for="bf-notes">Anything we should know</label>
          <textarea id="bf-notes" placeholder="Dietary requirements, mobility considerations, special dates, or any questions…"></textarea>
        </div>
        <input type="text" id="bf-website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px" />
        <details class="booking-more">
          <summary>Add more, if you like</summary>
          <div>
            <div class="booking-field"><label for="bf-dates">Exact dates</label><input type="text" id="bf-dates" placeholder="12 to 16 March" /></div>
            <div class="booking-field"><label for="bf-city">Travelling from</label><input type="text" id="bf-city" placeholder="City" autocomplete="address-level2" /></div>
            <div class="booking-field"><label for="bf-budget">Budget per person</label><input type="text" id="bf-budget" inputmode="numeric" placeholder="₹" /></div>
          </div>
        </details>
      </div>

      <div class="booking-dialog-divider"></div>

      <p class="booking-error" id="bookingError" role="alert" hidden>Please add your name and a phone number.</p>
      <button class="booking-dialog-submit" id="bookingSubmit">${enquiry ? 'Send request' : 'Send reservation request'}</button>
      <div class="booking-dialog-actions">
        <a href="https://wa.me/919920120186" class="booking-dialog-whatsapp" id="bookingWA" target="_blank" rel="noopener">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M.057 24l1.687-6.163a11.867 11.867 0 01-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 018.413 3.488 11.824 11.824 0 013.48 8.413c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 01-5.688-1.448L.057 24z"/></svg>
          Chat on WhatsApp
        </a>
        <a href="tel:+919920120186" class="booking-dialog-call">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
          Call us now
        </a>
      </div>
      <p class="booking-dialog-trust">${enquiry ? 'No payment to enquire.' : 'No payment required to reserve.'} We will call you to confirm every detail before proceeding. We use your details only to answer you: see <a href="/privacy">Privacy</a>.</p>
    </div>

    <div class="booking-dialog-confirm" id="bookingConfirm">
      <div class="booking-dialog-confirm-glyph">ॐ</div>
      <h3 class="booking-dialog-confirm-title" id="bookingDoneTitle">One more step: press send.</h3>
      <p class="booking-dialog-confirm-body" id="bookingDoneText" aria-live="polite">Your request is written out in WhatsApp. It reaches us only when you press send there. A member of our team will then reply within one working day.</p>
      <a class="booking-dialog-submit booking-again" id="bookingAgain" target="_blank" rel="noopener">Open WhatsApp again</a>
      <div class="booking-dialog-confirm-ref" id="bookingRef"></div>
      <p class="booking-dialog-trust">WhatsApp did not open? Call us on <a href="tel:+919920120186">+91 99201 20186</a>.</p>
    </div>
  `;

  document.body.appendChild(overlay);
  document.body.appendChild(dialog);

  // Month and traveller menus in the site's design (menu.js)
  const menus = document.createElement('script');
  menus.src = '/menu.js';
  document.body.appendChild(menus);

  // The choice on the page and the choice in the form are one choice
  const levelSelect = document.getElementById('bf-level');
  // and the big price on the card follows it. "Starting From" is only true of the lower price.
  const bigPrice = document.querySelector('.booking-price');
  const bigLabel = document.querySelector('.booking-eyebrow');
  const showPrice = () => {
    if (!level() || !bigPrice) return;
    bigPrice.textContent = level().dataset.price;
    if (bigLabel) bigLabel.textContent = level().value === 'Comfort' ? 'Starting From' : `${level().value} Price`;
  };
  const followCard = () => { if (!level()) return; levelSelect.value = level().value; levelSelect.dispatchEvent(new Event('change')); showPrice(); refreshWA(); };
  bigPrice?.setAttribute('aria-live', 'polite');
  levels.forEach(l => l.addEventListener('change', followCard));
  levelSelect?.addEventListener('input', () => { levels.forEach(l => { l.checked = l.value === levelSelect.value; }); showPrice(); });
  window.addEventListener('pageshow', followCard); // a browser may bring back an earlier choice

  // ── Open / Close ──────────────────────────────────────────
  let sent = false, begun = false;
  dialog.addEventListener('input', () => { if (!begun) { begun = true; window.vtTrack?.('enquiry_started'); } });
  function openDialog() {
    const intention = sankalpaNow();
    document.getElementById('dialogSankalpaText').textContent = `"${intention}"`;
    document.getElementById('dialogSankalpaBadge').classList.toggle('show', !!intention);
    refreshWA();
    overlay.classList.add('open');
    dialog.classList.add('open');
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('bf-name')?.focus(), 500);
  }
  function closeDialog() {
    if (begun && !sent && dialog.classList.contains('open')) window.vtTrack?.('enquiry_abandoned');
    overlay.classList.remove('open');
    dialog.classList.remove('open');
    document.body.style.overflow = '';
  }

  // Wire all "Reserve" buttons on the page
  document.querySelectorAll('.booking-btn, [data-open-booking]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      openDialog();
    });
  });

  document.getElementById('bookingDialogClose').addEventListener('click', closeDialog);
  overlay.addEventListener('click', closeDialog);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog(); });

  // ── Update WhatsApp link dynamically ─────────────────────
  function buildWAMessage(ref = '') {
    const name  = document.getElementById('bf-name')?.value  || '';
    const phone = document.getElementById('bf-phone')?.value || '';
    const month = document.getElementById('bf-month')?.value || 'Flexible';
    const pax   = document.getElementById('bf-pax')?.value   || '2';
    const notes = document.getElementById('bf-notes')?.value || '';
    const more = [['Dates', 'bf-dates'], ['Travelling from', 'bf-city'], ['Budget per person', 'bf-budget']]
      .map(([k, id]) => [k, document.getElementById(id)?.value.trim()]).filter(x => x[1]).map(([k, v]) => `\n${k}: ${v}`).join('');
    const from = ref && window.vtSource?.() ? `\nFound you through: ${window.vtSource()}` : '';
    const sankalpa = sankalpaNow() ? `\nSankalpa: "${sankalpaNow()}"` : '';

    const msg = `Hello Vedic Trails 🙏\n\n${enquiry ? "I'd like a quote for" : "I'd like to reserve"}: *${tourName}*${askPrice() ? ` (${askPrice()} per person)` : ''}${level() ? `\nHotels: ${level().value}` : ''}\n\nName: ${name}\nPhone: ${phone}\nTravel: ${month}\nGroup: ${pax}${sankalpa}${more}${notes ? `\nNotes: ${notes}` : ''}${ref ? `\nReference: ${ref}` : ''}${from}\n\nPlease contact me to confirm.`;
    return encodeURIComponent(msg);
  }

  function refreshWA() {
    const wa = document.getElementById('bookingWA');
    if (wa) wa.href = `https://wa.me/919920120186?text=${buildWAMessage()}`;
  }
  ['bf-name','bf-phone','bf-month','bf-pax','bf-level','bf-notes','bf-dates','bf-city','bf-budget'].forEach(id => document.getElementById(id)?.addEventListener('input', refreshWA));

  // Saves the enquiry with us as well, so it is not lost if the guest never presses send in WhatsApp (api/lead.js)
  const save = lead => fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead), keepalive: true })
    .then(r => r.json()).then(d => d.saved === true).catch(() => false);

  // ── Submit ────────────────────────────────────────────────
  document.getElementById('bookingSubmit').addEventListener('click', () => {
    const name  = document.getElementById('bf-name')?.value.trim();
    const phone = document.getElementById('bf-phone')?.value.trim();
    const callable = (phone || '').replace(/\D/g, '').length >= 7;
    if (!name || !callable) {
      document.getElementById('bf-name').style.borderColor = name ? '' : '#A8312A';
      document.getElementById('bf-phone').style.borderColor = callable ? '' : '#A8312A';
      document.getElementById('bookingError').hidden = false;
      document.getElementById(name ? 'bf-phone' : 'bf-name').focus();
      return;
    }

    document.getElementById('bookingError').hidden = true;
    ['bf-name', 'bf-phone'].forEach(id => { document.getElementById(id).style.borderColor = ''; });

    // Generate a reference number
    const ref = 'VT-' + Date.now().toString(36).toUpperCase().slice(-6);
    localStorage.setItem('booking_ref_' + tourId, ref);

    // Save to localStorage for the concierge-sankalpa strip
    localStorage.setItem('pending_reservation', JSON.stringify({
      tourId, tourName, ref,
      name, phone,
      month: document.getElementById('bf-month')?.value,
      pax:   document.getElementById('bf-pax')?.value,
      hotels: level()?.value,
      notes: document.getElementById('bf-notes')?.value,
      sankalpa: sankalpaNow(),
      ts: Date.now()
    }));

    sent = true;
    // Open WhatsApp with pre-filled message (primary handoff)
    const waUrl = `https://wa.me/919920120186?text=${buildWAMessage(ref)}`;
    document.getElementById('bookingAgain').href = waUrl;
    window.open(waUrl, '_blank', 'noopener');

    const val = id => document.getElementById(id)?.value.trim() || '';
    save({ name, phone, yatra: tourName, when: [val('bf-month'), val('bf-dates')].filter(Boolean).join(', '), pax: val('bf-pax'), hotels: level() ? `${level().value}${askPrice() ? `, ${askPrice()}` : ''}` : '', city: val('bf-city'),
      budget: val('bf-budget'), notes: val('bf-notes'), sankalpa: sankalpaNow(), from: window.vtSource?.() || '', ref, website: val('bf-website') }).then(ok => {
      if (!ok) return; // the words already on screen stay true: only WhatsApp carries the request
      document.getElementById('bookingDoneTitle').textContent = 'We have your request.';
      document.getElementById('bookingDoneText').textContent = 'A member of our team will reply within one working day. To talk to us sooner, press send in WhatsApp, where your request is already written out.';
      const line = document.getElementById('bookingSankalpaStatusText'); if (line) line.textContent = 'Request received · Ref: ' + ref;
    });

    // Show confirmation
    document.getElementById('bookingFormState').style.display = 'none';
    document.getElementById('bookingRef').textContent = 'Reference: ' + ref;
    document.getElementById('bookingConfirm').classList.add('show');
    // Update the booking card status if on page
    const statusEl = document.getElementById('bookingSankalpaStatus');
    if (statusEl) {
      statusEl.classList.add('show');
      const textEl = document.getElementById('bookingSankalpaStatusText');
      if (textEl) textEl.textContent = 'Request written in WhatsApp · Ref: ' + ref;
    }
  });

  // ── Floating WhatsApp button, phones only (styles in photos.css) ──
  const float = document.createElement('a');
  float.className = 'wa-float';
  float.target = '_blank';
  float.rel = 'noopener';
  float.setAttribute('aria-label', 'Chat on WhatsApp about this yatra');
  float.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413"/></svg>';
  const aimFloat = () => {
    const hotels = level() ? ` (${level().value}${askPrice() ? `, ${askPrice()} per person` : ''})` : '';
    float.href = `https://wa.me/919920120186?text=${encodeURIComponent(`Hello Vedic Trails 🙏 I'd like to know more about *${tourName}*${hotels}.`)}`;
  };
  ['pointerdown', 'focus', 'click'].forEach(e => float.addEventListener(e, aimFloat));
  aimFloat();
  document.body.appendChild(float);
  // Step aside while the page's own booking and WhatsApp buttons are on screen, so nothing is covered
  const seen = new Set();
  if ('IntersectionObserver' in window) {
    const watch = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
      float.classList.toggle('aside', seen.size > 0);
    });
    document.querySelectorAll('.booking-btn, .booking-btn-outline, .concierge-btn').forEach(b => watch.observe(b));
  }
})();
