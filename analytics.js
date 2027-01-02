// ============================================================
// MEASUREMENT
// 1. Remembers which campaign brought the visitor (utm_ words only), until the tab closes.
// 2. PostHog: no cookies, no personal details. Runs only on vedictrails.com.
// 3. Google Analytics and Google Ads: off until an ID is in content/site.json, and then only after the visitor agrees.
//    Never used for remarketing: Google treats places of worship as a sensitive category and does not allow it.
//    There is no Meta Pixel, because page addresses alone would tell Meta about a visitor's faith.
// Never sends names, phone numbers, notes, sankalpas or quiz answers to anyone.
// ============================================================
(function() {
  // ── 1. Campaign ───────────────────────────────────────────
  const clean = v => (v || '').replace(/[^\w .+-]/g, '').slice(0, 50);
  const q = new URLSearchParams(location.search);
  const utm = ['source', 'medium', 'campaign'].map(k => clean(q.get('utm_' + k)));
  try { if (utm[0]) sessionStorage.setItem('vt_from', utm.filter(Boolean).join(' / ')); } catch (e) {}
  window.vtSource = () => { try { return sessionStorage.getItem('vt_from') || ''; } catch (e) { return ''; } };

  const onLiveSite = /^(www\.)?vedictrails\.com$/.test(location.hostname);
  const journey = document.body.getAttribute('data-tour-id'), lp = document.body.getAttribute('data-lp');
  const base = { ...(journey ? { journey } : {}), ...(lp ? { landing_page: lp } : {}) };
  const sinks = [];
  const track = (event, props) => { const p = { ...base, ...props }; sinks.forEach(s => s(event, p)); };
  window.vtTrack = track;
  if (!onLiveSite) return;

  // ── 2. PostHog ────────────────────────────────────────────
  const POSTHOG_KEY = 'phc_AhQviHxDGvA9WwaECnNkKRzicnsVnM6GcCdHufrNQUxK'; // project key, starts with phc_ (safe to be public)
  const POSTHOG_REGION = 'us'; // 'eu' or 'us', must match the PostHog project
  const queue = []; let ready = false;
  sinks.push((event, props) => ready ? window.posthog.capture(event, props, { send_instantly: true }) : queue.push([event, props]));
  const lib = document.createElement('script');
  lib.async = true;
  lib.src = `https://${POSTHOG_REGION}-assets.i.posthog.com/static/array.js`;
  lib.onload = () => {
    window.posthog.init(POSTHOG_KEY, {
      api_host: `https://${POSTHOG_REGION}.i.posthog.com`,
      persistence: 'sessionStorage',   // no cookies; forgotten when the tab closes
      person_profiles: 'never', autocapture: false, disable_session_recording: true, disable_surveys: true,
      capture_heatmaps: false, capture_dead_clicks: false, capture_performance: false, capture_exceptions: false, advanced_disable_flags: true
    });
    ready = true;
    queue.splice(0).forEach(([event, props]) => window.posthog.capture(event, props, { send_instantly: true }));
  };
  document.head.appendChild(lib);

  // ── 3. Google, with consent ───────────────────────────────
  const GA4 = '__GA4__', ADS = '__ADS__', ADS_LABEL = '__ADS_LABEL__';
  if (GA4 || ADS) {
    const start = () => {
      window.dataLayer = window.dataLayer || [];
      const gtag = window.gtag = function () { window.dataLayer.push(arguments); };
      gtag('consent', 'default', { ad_storage: ADS ? 'granted' : 'denied', analytics_storage: 'granted', ad_user_data: 'denied', ad_personalization: 'denied' });
      gtag('js', new Date());
      if (GA4) gtag('config', GA4, { allow_google_signals: false, allow_ad_personalization_signals: false });
      if (ADS) gtag('config', ADS, { allow_ad_personalization_signals: false });
      const g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=' + (GA4 || ADS); document.head.appendChild(g);
      // only the event name is sent; Google also sees the page address, which is why it needs consent
      sinks.push(event => { gtag('event', event); if (event === 'enquiry_submitted' && ADS && ADS_LABEL) gtag('event', 'conversion', { send_to: `${ADS}/${ADS_LABEL}` }); });
    };
    let said = ''; try { said = localStorage.getItem('vt_consent') || ''; } catch (e) {}
    if (said === 'yes') start();
    else if (said !== 'no') {
      const box = document.createElement('div');
      box.className = 'vt-consent'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Cookies');
      box.innerHTML = 'May we use Google cookies to count visits and see which advertisements work? We never share your name, number or message. <a href="/privacy">Privacy</a><div><button data-say="no">No, thank you</button><button data-say="yes">Yes, that is fine</button></div>';
      box.addEventListener('click', e => { const say = e.target.dataset?.say; if (!say) return; try { localStorage.setItem('vt_consent', say); } catch (x) {} box.remove(); if (say === 'yes') start(); });
      document.body.appendChild(box);
    }
  }

  // ── What is counted ───────────────────────────────────────
  if (journey && !lp) track('journey_viewed');
  if (lp) track('landing_viewed');
  // Bubbles up after the page's own handlers, so their result is visible here.
  document.addEventListener('click', e => {
    const el = e.target.closest('a, button');
    if (!el) return;
    if (el.id === 'beginBtn') return track('quiz_started');
    if (el.matches('#screen-q5 .q-next.ready')) return track('quiz_completed');
    // Counts a valid form that opened WhatsApp, not a message actually sent.
    if (el.id === 'bookingSubmit') {
      const done = document.getElementById('bookingConfirm');
      if (done && done.classList.contains('show')) track('enquiry_submitted');
      return;
    }
    // Record the channel only: WhatsApp links can contain the visitor's details.
    const href = el.getAttribute('href') || '';
    if (/^https:\/\/wa\.me\//.test(href)) track('contact_clicked', { channel: 'whatsapp' });
    else if (/^tel:/.test(href)) track('contact_clicked', { channel: 'call' });
  });
})();
