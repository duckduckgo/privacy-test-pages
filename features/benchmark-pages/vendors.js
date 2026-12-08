// Third-party scripts: analytics, a tag manager, header bidding, ad verification, identity syncing,
// session replay, a recommendations widget, A/B testing and a consent bridge. Each does the kind of
// work its real counterpart does: reading browser APIs, setting cookies and storage, sending beacons,
// opening ad frames, observing the DOM and changing it.
//
// They run only when a tracker script loads. The pages load
// https://bad.third-party.site/privacy-protections/request-blocking/block-me/script.js, which calls
// window.scriptLoadedCallback(); browsers that block that domain never run a vendor, as with real
// trackers, and the work happens with the tracker's script on the call stack.
import { createRng, pick, between, el, sentence, headline, crossSiteFrame, WORDS } from './common.js';
import { collectFingerprint } from './fingerprint.js';

const TRACKER = 'https://bad.third-party.site/privacy-protections/request-blocking/block-me';
let beaconCount = 0;

function beacon(kind, body) {
    const url = `${TRACKER}/fetch.json?ev=${kind}&n=${beaconCount++}`;
    if (navigator.sendBeacon) navigator.sendBeacon(url, body);
    else fetch(url, { method: 'POST', body, mode: 'no-cors', keepalive: true }).catch(() => {});
}

function pixel(query) {
    const image = new Image(1, 1);
    image.src = `${TRACKER}/img.jpg?${query}`;
    return image;
}

function setCookie(name, value, days) {
    document.cookie = `${name}=${value}; max-age=${days * 86400}; path=/; SameSite=Lax`;
}

const VENDORS = {
    analytics(context, rng) {
        const visitor = `${between(rng, 100000000, 999999999)}.${between(rng, 100000000, 999999999)}`;
        setCookie('_hl_an', visitor, 730);
        setCookie('_hl_an_s', `${between(rng, 1, 99999)}`, 1);
        localStorage.setItem('_hl_an', JSON.stringify({ visitor, sessions: 1, pages: [location.pathname] }));
        sessionStorage.setItem('_hl_an_session', String(between(rng, 1, 1e9)));
        const page = () =>
            JSON.stringify({
                visitor,
                url: location.href,
                referrer: document.referrer,
                title: document.title,
                cookies: document.cookie.length,
                screen: [screen.width, screen.height, devicePixelRatio],
                language: navigator.language,
                userAgent: navigator.userAgent,
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                resources: performance.getEntriesByType('resource').length,
                navigation: performance.getEntriesByType('navigation').map((entry) => entry.toJSON()),
            });
        beacon('pageview', page());
        let depth = 0;
        addEventListener('scroll', () => (depth = Math.max(depth, scrollY + innerHeight)), { passive: true });
        document.addEventListener('visibilitychange', () => beacon('visibility', document.visibilityState));
        document.addEventListener(
            'click',
            (event) => {
                const link = event.target.closest && event.target.closest('a');
                if (link) beacon('click', link.textContent.slice(0, 80));
            },
            true,
        );
        setInterval(() => beacon('heartbeat', JSON.stringify({ depth, engaged: Math.round(performance.now()) })), 5000);
    },

    tagManager(context, rng) {
        // Triggers evaluated on every data layer event, as tag managers do.
        const rules = [];
        for (let i = 0; i < 400; i++) {
            rules.push({ id: i, event: pick(rng, ['pageview', 'click', 'scroll', 'timer', 'submit', 'dom']), pattern: new RegExp(`${pick(rng, WORDS.PLACES).split(' ')[0]}|${pick(rng, ['news', 'shop', 'checkout', 'article', 'product'])}`, 'i') });
        }
        const fired = [];
        const layer = (window.dataLayer = window.dataLayer || []);
        const evaluate = (event) => {
            const subject = `${location.href} ${document.title} ${event.label || ''}`;
            for (const rule of rules) {
                if (rule.event === event.event && rule.pattern.test(subject)) fired.push(rule.id);
            }
        };
        const push = layer.push.bind(layer);
        layer.push = (...events) => {
            events.forEach(evaluate);
            return push(...events);
        };
        layer.push({ event: 'pageview' }, { event: 'dom', label: document.querySelectorAll('*').length });
        let timer = 0;
        setInterval(() => layer.push({ event: 'timer', label: String(timer++) }), 10000);
        document.addEventListener('click', (event) => layer.push({ event: 'click', label: event.target.textContent }), true);
        for (let i = 0; i < 3; i++) pixel(`tag=${i}&fired=${fired.length}`);
    },

    headerBidding(context, rng) {
        // One request per bidder, an auction per slot, then the winning creatives in cross-site frames.
        const bidders = ['alpha', 'beacon', 'cobalt', 'delta', 'ember', 'flint'];
        const slots = context.adSlots.filter((slot) => !slot.element.firstElementChild);
        const cache = new Map();
        const requests = bidders.map((bidder) =>
            fetch(`${TRACKER}/fetch.json?bidder=${bidder}&slots=${slots.length}`, { mode: 'no-cors', credentials: 'include' }).catch(() => {}),
        );
        const timeout = new Promise((resolve) => setTimeout(resolve, 1000));
        Promise.race([Promise.all(requests), timeout]).then(() => {
            slots.forEach((slot, index) => {
                const bids = bidders.map((bidder) => ({ bidder, cpm: between(rng, 5, 900) / 100, creative: `<div class="creative">${sentence(rng)}</div>`.repeat(8) }));
                bids.sort((a, b) => b.cpm - a.cpm);
                cache.set(slot.name, bids);
                slot.element.append(crossSiteFrame('ad', 100 + index, { width: slot.width, height: slot.height, nested: context.nestedAds ? 1 : 0 }));
                pixel(`win=${bids[0].bidder}&slot=${slot.name}&cpm=${bids[0].cpm}`);
            });
            window.__hbCache = cache;
        });
    },

    verification(context) {
        // Viewability: observe each ad slot and measure it on every frame for 20 seconds.
        const seen = new Map();
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) seen.set(entry.target, entry.intersectionRatio);
            },
            { threshold: [0, 0.5, 1] },
        );
        for (const slot of context.adSlots) observer.observe(slot.element);
        const samples = [];
        let moves = 0;
        document.addEventListener('mousemove', () => moves++, { passive: true });
        const until = performance.now() + 20000;
        const measure = () => {
            for (const slot of context.adSlots) {
                const box = slot.element.getBoundingClientRect();
                samples.push(box.top < innerHeight && box.bottom > 0 ? 1 : 0);
            }
            if (performance.now() < until) requestAnimationFrame(measure);
            else beacon('viewability', JSON.stringify({ samples: samples.length, seen: [...seen.values()], moves }));
        };
        requestAnimationFrame(measure);
        // Bot checks: a full fingerprint, sent with the viewability data.
        collectFingerprint().then((print) => beacon('fingerprint', JSON.stringify(print)));
    },

    identitySync(context, rng) {
        const id = `${between(rng, 1e8, 9e8)}${between(rng, 1e8, 9e8)}`;
        for (let i = 0; i < 6; i++) setCookie(`_hl_sync${i}`, `${id}-${i}`, 390);
        for (let i = 0; i < 4; i++) localStorage.setItem(`_hl_uid${i}`, JSON.stringify({ id, partner: i, seen: i * 1000 }));
        for (let i = 0; i < 8; i++) pixel(`sync=${i}&uid=${id}`);
        const request = indexedDB.open('hl-identity', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('ids');
        request.onsuccess = () => {
            const tx = request.result.transaction('ids', 'readwrite');
            tx.objectStore('ids').put({ id, partners: Array.from({ length: 20 }, (_, i) => `p${i}-${id}`) }, 'me');
        };
    },

    sessionReplay(context, rng) {
        // Records the whole DOM, then every mutation and interaction, and uploads in batches.
        const ids = new WeakMap();
        let nextId = 1;
        const serialize = (node) => {
            ids.set(node, nextId++);
            if (node.nodeType === Node.TEXT_NODE) return node.data;
            if (node.nodeType !== Node.ELEMENT_NODE) return null;
            const attributes = {};
            for (const attribute of node.attributes) attributes[attribute.name] = attribute.value;
            return [node.tagName.toLowerCase(), attributes, Array.from(node.childNodes, serialize)];
        };
        const buffer = [{ type: 'snapshot', data: serialize(document.documentElement) }];
        new MutationObserver((records) => {
            for (const record of records) {
                buffer.push({
                    type: record.type,
                    target: ids.get(record.target) || 0,
                    added: Array.from(record.addedNodes, serialize),
                    removed: record.removedNodes.length,
                    attribute: record.attributeName,
                    value: record.type === 'characterData' ? record.target.data : null,
                });
            }
        }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
        let last = 0;
        document.addEventListener('mousemove', (event) => {
            if (event.timeStamp - last < 50) return;
            last = event.timeStamp;
            buffer.push({ type: 'move', x: event.clientX, y: event.clientY });
        });
        addEventListener('scroll', () => buffer.push({ type: 'scroll', y: scrollY }), { passive: true });
        document.addEventListener('input', (event) => buffer.push({ type: 'input', target: ids.get(event.target) || 0, length: String(event.target.value || '').length }), true);
        let batch = between(rng, 0, 9);
        setInterval(() => {
            const body = JSON.stringify(buffer.splice(0));
            fetch(`${TRACKER}/fetch.json?replay=${batch++}`, { method: 'POST', body, mode: 'no-cors' }).catch(() => {});
        }, 10000);
    },

    recommendations(context, rng) {
        if (!context.widgetSlot) return;
        fetch(`${TRACKER}/fetch.json?widget=1`, { mode: 'no-cors' })
            .catch(() => {})
            .then(() => {
                const cards = [];
                for (let i = 0; i < 12; i++) {
                    cards.push(
                        el(
                            'a',
                            { class: 'rec-card', href: '#' },
                            el('img', { src: `${TRACKER}/img.jpg?rec=${i}`, width: 200, height: 120, alt: '' }),
                            el('span', { text: headline(rng) }),
                            el('small', { text: `Sponsored · ${pick(rng, WORDS.PLACES)} Living` }),
                        ),
                    );
                    pixel(`rec-impression=${i}`);
                }
                context.widgetSlot.append(el('section', { class: 'rec-widget' }, el('h3', { text: context.widgetTitle || 'You may also like' }), el('div', { class: 'rec-grid' }, cards)));
            });
    },

    abTesting(context, rng) {
        // A large experiment config, then changes applied to the page and re-applied as it updates.
        const experiments = [];
        for (let i = 0; i < 500; i++) {
            experiments.push({ id: i, traffic: between(rng, 1, 100), variations: Array.from({ length: 3 }, (_, v) => ({ id: v, weight: between(rng, 1, 100), changes: [sentence(rng), sentence(rng)] })), audience: { places: [pick(rng, WORDS.PLACES), pick(rng, WORDS.PLACES)] } });
        }
        window.__abConfig = experiments;
        const apply = () => {
            for (const button of document.querySelectorAll(context.abSelector || 'button')) {
                if (button.dataset.ab) continue;
                button.dataset.ab = 'b';
                button.style.fontWeight = '700';
            }
        };
        apply();
        new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
        beacon('experiments', JSON.stringify(experiments.slice(0, 20).map((e) => e.id)));
    },

    consentBridge(context) {
        // The IAB TCF API that consent platforms expose to every frame on the page.
        window.__tcfapi = (command, version, callback) => callback({ gdprApplies: true, tcString: 'CPbenchmark', eventStatus: 'tcloaded', cmpStatus: 'loaded' }, true);
        addEventListener('message', (event) => {
            const call = event.data && event.data.__tcfapiCall;
            if (call && event.source) event.source.postMessage({ __tcfapiReturn: { returnValue: { gdprApplies: true }, success: true, callId: call.callId } }, '*');
        });
        let callId = 0;
        const ping = () => {
            for (const frame of document.querySelectorAll('iframe')) frame.contentWindow?.postMessage({ __tcfapiCall: { command: 'ping', version: 2, callId: callId++ } }, '*');
        };
        ping();
        setInterval(ping, 5000);
    },
};

/**
 * Registers the vendors that tracker scripts start: the tracker request with ?bench=<3n> starts
 * `names[n]`. `context` gives vendors the page's ad slots and widget slot.
 */
export function installVendors(names, context) {
    const started = new Set();
    window.scriptLoadedCallback = () => {
        const src = document.currentScript && document.currentScript.src;
        const bench = src ? Number(new URL(src).searchParams.get('bench')) : NaN;
        const index = Number.isFinite(bench) ? Math.floor(bench / 3) : started.size;
        const name = names[index];
        if (!name || started.has(index)) return;
        started.add(index);
        try {
            VENDORS[name](context, createRng(7000 + index));
        } catch (error) {
            console.warn(`[benchmark-pages] vendor ${name} failed`, error);
        }
    };
}

export const VENDOR_NAMES = Object.keys(VENDORS);
