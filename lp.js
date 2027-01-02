// Short enquiry form on the advertising landing pages (/offers/...). Opens WhatsApp with the words filled in.
(function () {
  const form = document.getElementById('lpForm'); if (!form) return;
  const name = document.getElementById('lp-name'), phone = document.getElementById('lp-phone'), when = document.getElementById('lp-when'), err = document.getElementById('lpErr'), note = document.getElementById('lpNote');
  let begun = false;
  form.addEventListener('input', () => { if (!begun) { begun = true; window.vtTrack?.('enquiry_started'); } });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const missing = [name, phone].filter(f => !f.value.trim() || (f === phone && f.value.replace(/\D/g, '').length < 7));
    [name, phone].forEach(f => f.setAttribute('aria-invalid', missing.includes(f)));
    err.hidden = !missing.length;
    if (missing.length) return missing[0].focus();
    const ref = 'VT-' + Date.now().toString(36).toUpperCase().slice(-6), from = window.vtSource?.() || '';
    const text = `Hello Vedic Trails 🙏\n\nPlease send me a plan and a price for: *${document.body.dataset.name}*\n\nName: ${name.value.trim()}\nPhone: ${phone.value.trim()}${when.value.trim() ? `\nTravel: ${when.value.trim()}` : ''}\nReference: ${ref}${from ? `\nFound you through: ${from}` : ''}`;
    window.open('https://wa.me/919920120186?text=' + encodeURIComponent(text), '_blank', 'noopener');
    note.textContent = `Your request is written in WhatsApp. It reaches us only when you press send there. Your reference is ${ref}.`;
    note.classList.add('done');
    window.vtTrack?.('enquiry_submitted');
  });
})();
