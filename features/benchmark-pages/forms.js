// Forms: sign-in, account, checkout, promo, contact and newsletter forms in the page's HTML, with the
// card fields in a payment provider's cross-site frame (?payment=frame, the default) or in the page
// (?payment=inline). Analytics, a tag manager, session replay and identity syncing load as tracker
// scripts (?trackers=12 by default; browsers that block trackers never run them).
import { intParam, choiceParam, el, crossSiteUrl, addTrackerRequests, logPageSize } from './common.js';
import { installVendors } from './vendors.js';

const payment = choiceParam('payment', 'frame', ['frame', 'inline']);
const trackers = intParam('trackers', 12);

if (payment === 'frame') {
    const fieldset = document.getElementById('payment');
    for (const row of fieldset.querySelectorAll('.row')) row.remove();
    fieldset.append(el('iframe', { src: crossSiteUrl('payment.html'), title: 'Secure card payment', class: 'payment-frame', style: 'width: 100%; height: 200px; border: 0' }));
}

// Nothing on this page goes anywhere: submitting shows a short note instead of navigating.
for (const form of document.forms) {
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const note = form.querySelector('.sent') || form.appendChild(document.createElement('p'));
        note.className = 'sent';
        note.textContent = 'Nothing was sent. This is a test page.';
    });
}

installVendors(['analytics', 'sessionReplay', 'tagManager', 'identitySync'], { adSlots: [] });
const pixels = el('div', { 'aria-hidden': 'true' });
document.body.append(pixels);
addTrackerRequests(trackers, pixels);
logPageSize('forms');
