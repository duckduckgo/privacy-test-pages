// First-party scripts that sites serve from their own domain, so they run in every browser, blockers
// included: real-user monitoring and a bot manager. Both post what they collect back to the site.
import { collectFingerprint } from './fingerprint.js';

function post(path, body) {
    fetch(path, { method: 'POST', body: JSON.stringify(body), keepalive: true }).catch(() => {});
}

/** Real-user monitoring: performance entries collected as they happen and sent every 10 seconds. */
export function startRum() {
    const entries = [];
    for (const type of ['paint', 'largest-contentful-paint', 'layout-shift', 'longtask', 'event', 'resource']) {
        try {
            new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) entries.push({ type, name: entry.name, start: Math.round(entry.startTime), duration: Math.round(entry.duration) });
            }).observe({ type, buffered: true });
        } catch {
            // This browser doesn't report this entry type.
        }
    }
    setInterval(() => {
        if (entries.length) post('./rum', entries.splice(0));
    }, 10000);
}

/**
 * Bot manager: a fingerprint at load, then pointer, touch, key and scroll timing, posted every
 * 5 seconds, the way bot managers served from the site's own domain work.
 */
export function startBotDefense() {
    const sensor = [];
    const record = (type) => (event) => {
        if (sensor.length < 5000) sensor.push([type, Math.round(event.timeStamp), event.clientX ?? 0, event.clientY ?? 0]);
    };
    for (const type of ['mousemove', 'mousedown', 'keydown', 'touchstart', 'touchmove', 'scroll', 'focus', 'blur']) {
        addEventListener(type, record(type), { passive: true, capture: true });
    }
    let round = 0;
    collectFingerprint().then((print) => {
        const send = () => post(`./sensor?round=${round++}`, { print: print.id, events: sensor.splice(0) });
        send();
        setInterval(send, 5000);
    });
}
