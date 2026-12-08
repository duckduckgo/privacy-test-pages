// Card fields inside a payment provider's cross-site frame, as most checkouts embed them. The provider
// formats and validates the fields, tells the page whether they're complete, and runs its own fraud
// checks inside the frame: a fingerprint plus keystroke and pointer timing, sent to the provider.
import { collectFingerprint } from './fingerprint.js';

const form = document.getElementById('card');
const number = form.elements.cardnumber;
const expiry = form.elements['exp-date'];
const signals = [];

function luhn(digits) {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
        let digit = Number(digits[digits.length - 1 - i]);
        if (i % 2 === 1) {
            digit *= 2;
            if (digit > 9) digit -= 9;
        }
        sum += digit;
    }
    return digits.length >= 12 && sum % 10 === 0;
}

number.addEventListener('input', () => {
    const digits = number.value.replace(/\D/g, '').slice(0, 19);
    number.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    number.setAttribute('aria-invalid', String(digits.length >= 12 && !luhn(digits)));
});
expiry.addEventListener('input', () => {
    const digits = expiry.value.replace(/\D/g, '').slice(0, 4);
    expiry.value = digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits;
});
form.addEventListener('input', () => {
    const complete = [...form.elements].every((field) => field.value.trim().length > 1);
    parent.postMessage({ type: 'payment-state', complete }, '*');
});
form.addEventListener('submit', (event) => event.preventDefault());

for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'focusin', 'paste']) {
    document.addEventListener(type, (event) => signals.push([type, Math.round(event.timeStamp)]), { passive: true, capture: true });
}
collectFingerprint().then((print) => {
    const send = () => fetch('./payment-signals', { method: 'POST', body: JSON.stringify({ print: print.id, signals: signals.splice(0) }), keepalive: true }).catch(() => {});
    send();
    setInterval(send, 5000);
});
parent.postMessage({ type: 'payment-ready' }, '*');
