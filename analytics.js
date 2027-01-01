// ============================================================
// ANALYTICS: PostHog, five events plus page views
// Off until POSTHOG_KEY is filled in. Runs only on vedictrails.com.
// Never sends names, phone numbers, notes, sankalpas or quiz answers.
// ============================================================
(function() {
  const POSTHOG_KEY = 'phc_AhQviHxDGvA9WwaECnNkKRzicnsVnM6GcCdHufrNQUxK';        // project key, starts with phc_ (safe to be public)
  const POSTHOG_REGION = 'eu';   // 'eu' or 'us', must match the PostHog project

  const onLiveSite = /^(www\.)?vedictrails\.com$/.test(location.hostname);
  if (!POSTHOG_KEY || !onLiveSite) return;

  const queue = [];
  let ready = false;
  function track(event, props) {
    if (ready) window.posthog.capture(event, props, { send_instantly: true });
    else queue.push([event, props]);
  }

  const lib = document.createElement('script');
  lib.async = true;
  lib.src = `https://${POSTHOG_REGION}-assets.i.posthog.com/static/array.js`;
  lib.onload = () => {
    window.posthog.init(POSTHOG_KEY, {
      api_host: `https://${POSTHOG_REGION}.i.posthog.com`,
      persistence: 'sessionStorage',   // no cookies; forgotten when the tab closes
      person_profiles: 'never',
      autocapture: false,
      disable_session_recording: true,
      disable_surveys: true,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      capture_exceptions: false,
      advanced_disable_flags: true
    });
    ready = true;
    queue.splice(0).forEach(([event, props]) => track(event, props));
  };
  document.head.appendChild(lib);

  const journey = document.body.getAttribute('data-tour-id');
  const base = journey ? { journey } : {};

  if (journey) track('journey_viewed', base);

  // Bubbles up after the page's own handlers, so their result is visible here.
  document.addEventListener('click', e => {
    const el = e.target.closest('a, button');
    if (!el) return;

    if (el.id === 'beginBtn') return track('quiz_started');
    if (el.matches('#screen-q5 .q-next.ready')) return track('quiz_completed');

    // Counts a valid form that opened WhatsApp, not a message actually sent.
    if (el.id === 'bookingSubmit') {
      const done = document.getElementById('bookingConfirm');
      if (done && done.classList.contains('show')) track('enquiry_submitted', base);
      return;
    }

    // Record the channel only: WhatsApp links can contain the visitor's details.
    const href = el.getAttribute('href') || '';
    if (/^https:\/\/wa\.me\//.test(href)) track('contact_clicked', { ...base, channel: 'whatsapp' });
    else if (/^tel:/.test(href)) track('contact_clicked', { ...base, channel: 'call' });
  });
})();
