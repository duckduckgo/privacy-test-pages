// Shared helpers for the benchmark pages.
//
// Every page is deterministic: the same URL builds the same page, with the same text and the same
// number of elements, frames and requests, in every browser and on every load. Randomness comes from a
// seeded generator, never from Math.random() or the clock.

export const params = new URLSearchParams(location.search);

/** Whole number from the URL, or the fallback when the parameter is missing or invalid. */
export function intParam(name, fallback) {
    const raw = params.get(name);
    if (raw === null || raw === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

/** String from the URL, limited to the allowed values. */
export function choiceParam(name, fallback, allowed) {
    const raw = params.get(name);
    return raw !== null && allowed.includes(raw) ? raw : fallback;
}

/** Seeded random number generator (mulberry32). Returns numbers in [0, 1). */
export function createRng(seed) {
    let state = seed >>> 0;
    return function next() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
}

export function between(rng, min, max) {
    return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Builds an element. Attributes go through setAttribute, except `class` (className) and `text`
 * (textContent). Children can be strings, nodes, arrays, or null/false to skip.
 */
export function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs || {})) {
        if (value === null || value === undefined || value === false) continue;
        if (name === 'class') node.className = value;
        else if (name === 'text') node.textContent = value;
        else node.setAttribute(name, value === true ? '' : String(value));
    }
    append(node, children);
    return node;
}

export function append(parent, children) {
    for (const child of children.flat(Infinity)) {
        if (child === null || child === undefined || child === false) continue;
        parent.append(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return parent;
}

/** Small inline SVG icon: one path in a 24x24 box. */
export function icon(pathData, label) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'icon');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', pathData);
    svg.append(path);
    if (!label) return svg;
    return el('span', { class: 'icon-label' }, svg, label);
}

export const ICONS = {
    search: 'M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
    heart: 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z',
    comment: 'M4 4h16v12H8l-4 4V4z',
    share: 'M18 8a3 3 0 1 0-2.8-4L8.9 7.4a3 3 0 1 0 0 4.2l6.3 3.4A3 3 0 1 0 16 13l-6.3-3.4 6.3-3.4A3 3 0 0 0 18 8z',
    bookmark: 'M6 3h12v18l-6-4-6 4V3z',
    cart: 'M3 4h2l2.4 10.2A2 2 0 0 0 9.3 16H18l2-8H7',
    user: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-9 10a9 9 0 0 1 18 0H3z',
    menu: 'M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z',
    star: 'M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5L5.5 21l2-7.5L2 9h7l3-7z',
    home: 'M3 11l9-8 9 8v10h-6v-6H9v6H3V11z',
    bell: 'M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm7-6V11a7 7 0 0 0-14 0v5l-2 2v1h18v-1l-2-2z',
    mic: 'M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3zm6-3a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.9V22h2v-2.1a8 8 0 0 0 7-7.9h-2z',
    video: 'M3 6h12v12H3V6zm13 4l5-3v10l-5-3v-4z',
    layers: 'M12 2l10 6-10 6L2 8l10-6zm-8.2 9.9L12 17l8.2-5.1L22 13l-10 6-10-6 1.8-1.1z',
};

// ---------------------------------------------------------------------------------------------------
// Text. Original sentences about invented places, built from small word lists. The lists avoid the
// phrases that on-page detectors look for (ad blocker notices, paywalls, bot checks), so the pages
// never match a detector by accident.

const PLACES = ['Wrenfield', 'Marrow Bay', 'Fenmoor', 'Holloway Ridge', 'Eastmere', 'Corrow Valley', 'Larkspur Point', 'Tamsin Falls', 'Brindle Cross', 'Oakhollow', 'Saltmarsh', 'Pellow Green'];
const GROUPS = ['the city council', 'the regional water board', 'the transit authority', 'local farmers', 'the library trust', 'a group of volunteers', 'the harbor commission', 'researchers at the state university', 'the parks department', 'small business owners', 'the school board', 'the historical society'];
const THINGS = ['the new tram line', 'the river cleanup', 'the community garden network', 'the harbor redevelopment', 'the school lunch program', 'the solar cooperative', 'the old mill museum', 'the flood barrier', 'the weekend market', 'the bike lane plan', 'the seed library', 'the night bus service', 'the footbridge repair', 'the tree planting drive'];
const VERBS = ['approved', 'expanded', 'delayed', 'reviewed', 'funded', 'redesigned', 'opened', 'measured', 'debated', 'extended', 'surveyed', 'rebuilt'];
const ADJECTIVES = ['ambitious', 'modest', 'long-awaited', 'contested', 'popular', 'experimental', 'costly', 'temporary', 'unexpected', 'gradual', 'careful', 'overdue'];
const TIMES = ['last spring', 'in early March', 'over the summer', 'this week', 'in the past decade', 'since 2019', 'two years ago', 'during the winter', 'in the autumn session', 'earlier this month'];
const FUTURES = ['before the autumn session', 'early next year', 'within the next few months', 'after a second public hearing', 'once the survey results are in', 'by the end of the decade'];
const ACTIVITIES = ['shop for groceries', 'get to work', 'spend their weekends', 'raise their children', 'run their businesses', 'plan their mornings', 'visit the waterfront', 'meet their neighbors'];
const BENEFITS = ['cut travel times', 'lower energy bills', 'bring visitors back to the waterfront', 'make the streets quieter', 'protect homes from spring floods', 'give students more time outdoors', 'keep the old mills standing', 'help the fishing fleet'];
const CONCERNS = ['rising maintenance costs', 'noise during construction', 'the loss of parking spaces', 'the effect on older residents', 'how long the work will take', 'whether the funding will last', 'the impact on wildlife', 'higher local taxes'];
const QUOTES = ['It took a while, but people are starting to notice the difference', 'We heard from hundreds of residents before we made a choice', 'Nobody expected the first year to go this smoothly', 'There is still a lot of work ahead of us', 'The numbers tell a more complicated story', 'My neighbors ask me about it every week', 'We would do it the same way again', 'The river looks better than it has in years'];
const FIRST_NAMES = ['Maya', 'Tomas', 'Priya', 'Elliot', 'Hana', 'Owen', 'Lucia', 'Samir', 'Grace', 'Jonah', 'Ines', 'Felix', 'Nora', 'Arlo', 'Wren', 'Dalia'];
const LAST_NAMES = ['Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Byrne', 'Castell', 'Novak', 'Haddad', 'Rowe', 'Ferreira', 'Kowal', 'Ames', 'Quill', 'Marsh'];
const OUTCOMES = ['finished ahead of schedule', 'ran over budget', 'were paused after a dry summer', 'doubled their ridership', 'drew more volunteers than expected', 'needed a second round of funding', 'were copied by three other towns'];
const MEASURES = ['water temperature', 'traffic noise', 'soil moisture', 'air quality', 'foot traffic', 'bird counts', 'river depth', 'tree cover'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SECTIONS = ['Local', 'Business', 'Science', 'Environment', 'Transport', 'Education', 'Culture', 'Sport', 'Opinion', 'Travel', 'Food', 'Weather'];

export const WORDS = { PLACES, GROUPS, THINGS, FIRST_NAMES, LAST_NAMES, SECTIONS };

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function personName(rng) {
    return `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
}

const SENTENCES = [
    (r) => `${capitalize(pick(r, GROUPS))} ${pick(r, VERBS)} ${pick(r, THINGS)} ${pick(r, TIMES)}, according to figures released on ${pick(r, WEEKDAYS)}.`,
    (r) => `Residents of ${pick(r, PLACES)} said ${pick(r, THINGS)} had changed how they ${pick(r, ACTIVITIES)}.`,
    (r) => `The ${pick(r, ADJECTIVES)} plan would cost about ${between(r, 2, 90)} million and take ${between(r, 2, 9)} years to finish.`,
    (r) => `"${pick(r, QUOTES)}," said ${personName(r)}, who has lived in ${pick(r, PLACES)} for ${between(r, 3, 40)} years.`,
    (r) => `Supporters say ${pick(r, THINGS)} will ${pick(r, BENEFITS)}, while others worry about ${pick(r, CONCERNS)}.`,
    (r) => `In ${pick(r, PLACES)}, ${between(r, 12, 88)} percent of households now take part, up from ${between(r, 2, 11)} percent ${pick(r, TIMES)}.`,
    (r) => `Officials expect a final decision on ${pick(r, THINGS)} ${pick(r, FUTURES)}.`,
    (r) => `Similar projects in ${pick(r, PLACES)} and ${pick(r, PLACES)} ${pick(r, OUTCOMES)}.`,
    (r) => `Engineers measured ${pick(r, MEASURES)} at ${between(r, 4, 60)} sites along the river ${pick(r, TIMES)}.`,
    (r) => `${capitalize(pick(r, GROUPS))} plans to publish a full report ${pick(r, FUTURES)}.`,
    (r) => `The first stage covers ${between(r, 2, 14)} kilometers between ${pick(r, PLACES)} and ${pick(r, PLACES)}.`,
    (r) => `${personName(r)}, who chairs the committee, said the ${pick(r, ADJECTIVES)} timetable was realistic.`,
];

export function sentence(rng) {
    return pick(rng, SENTENCES)(rng);
}

export function paragraphText(rng, min = 3, max = 6) {
    const count = between(rng, min, max);
    const parts = [];
    for (let i = 0; i < count; i++) parts.push(sentence(rng));
    return parts.join(' ');
}

export function headline(rng) {
    const thing = pick(rng, THINGS);
    const forms = [
        () => `${capitalize(thing.replace(/^the /, ''))} ${pick(rng, ['wins support', 'faces new questions', 'moves ahead', 'hits a snag', 'gets a second look'])} in ${pick(rng, PLACES)}`,
        () => `${capitalize(pick(rng, GROUPS))} ${pick(rng, VERBS)} ${thing} after ${pick(rng, ['a long debate', 'a public survey', 'a dry summer', 'a close vote', 'months of delays'])}`,
        () => `What ${thing} means for ${pick(rng, PLACES)}`,
        () => `${pick(rng, PLACES)} ${pick(rng, ['weighs', 'backs', 'questions', 'celebrates'])} ${thing}`,
    ];
    return pick(rng, forms)();
}

/**
 * Paragraph element with a few inline links, like article text on real sites. Links point at '#'
 * so nothing navigates away during a measurement.
 */
export function richParagraph(rng, { links = 2, min = 3, max = 6 } = {}) {
    const p = el('p');
    const count = between(rng, min, max);
    let linksLeft = links;
    for (let i = 0; i < count; i++) {
        const text = sentence(rng);
        if (linksLeft > 0 && rng() < 0.6) {
            const words = text.split(' ');
            const at = Math.min(words.length - 2, between(rng, 1, 6));
            p.append(`${words.slice(0, at).join(' ')} `);
            p.append(el('a', { href: '#', text: words.slice(at, at + 2).join(' ') }));
            p.append(` ${words.slice(at + 2).join(' ')} `);
            linksLeft--;
        } else {
            p.append(`${text} `);
        }
    }
    return p;
}

// ---------------------------------------------------------------------------------------------------
// Other sites. Frames and requests that real pages load from other sites.

const TEST_SITE = 'privacy-test-pages.site';
const PAGE_DIR = new URL('.', import.meta.url).pathname;

/**
 * Origin of another site serving this same repository. On privacy-test-pages.site that is
 * <subdomain>.third-party.site. Locally, localhost and 127.0.0.1 are different sites.
 */
export function otherSiteOrigin(subdomain = 'good') {
    const { hostname, protocol, port } = location;
    if (hostname === TEST_SITE || hostname.endsWith(`.${TEST_SITE}`)) return `https://${subdomain}.third-party.site`;
    const portPart = port ? `:${port}` : '';
    if (hostname === 'localhost') return `${protocol}//127.0.0.1${portPart}`;
    if (hostname === '127.0.0.1') return `${protocol}//localhost${portPart}`;
    return location.origin;
}

/** URL of a file in this folder, served by another site. */
export function crossSiteUrl(file, subdomain = 'good') {
    return `${otherSiteOrigin(subdomain)}${PAGE_DIR}${file}`;
}

/** Cross-site frame: an ad, a video player, a social post or a map, served by frame.html. */
export function crossSiteFrame(kind, index, { width, height, nested = 0 } = {}) {
    const query = new URLSearchParams({ kind, i: String(index) });
    if (nested) query.set('nested', String(nested));
    return el('iframe', {
        src: crossSiteUrl(`frame.html?${query}`),
        width,
        height,
        title: `${kind} ${index}`,
        loading: 'eager',
        class: `embed embed-${kind}`,
    });
}

// Resources on a domain that tracker blocklists include for testing, the same ones the
// request-blocking test page loads. Browsers that block trackers skip them; others load them.
const TRACKER_BASE = 'https://bad.third-party.site/privacy-protections/request-blocking/block-me';

/** Adds `count` tracker requests: a third each of scripts, pixels and fetches. */
export function addTrackerRequests(count, container) {
    for (let i = 0; i < count; i++) {
        const kind = i % 3;
        if (kind === 0) {
            document.head.append(el('script', { src: `${TRACKER_BASE}/script.js?bench=${i}`, async: true }));
        } else if (kind === 1) {
            container.append(el('img', { src: `${TRACKER_BASE}/img.jpg?bench=${i}`, width: 1, height: 1, alt: '', class: 'pixel' }));
        } else {
            fetch(`${TRACKER_BASE}/fetch.json?bench=${i}`, { mode: 'no-cors', credentials: 'include' }).catch(() => {});
        }
    }
}

// ---------------------------------------------------------------------------------------------------
// Consent banner. `rule` matches autoconsent's "Test page CMP" rule, which clicks "Reject all".
// `cosmetic` matches its cosmetic rule, which hides the banner. `heuristic` has no rule and relies on
// heuristic detection. The banner records clicks in window.results, which the rules' test steps read.

export const CONSENT_MODES = ['rule', 'cosmetic', 'heuristic', 'none'];

export function addConsentBanner(mode) {
    if (mode === 'none') return null;
    window.results = { page: `benchmark-pages-${mode}`, results: [] };
    const ids = {
        rule: 'privacy-test-page-cmp-test',
        cosmetic: 'privacy-test-page-cmp-test-banner',
        heuristic: 'benchmark-consent-banner',
    };
    const reject = el('button', { id: 'reject-all', type: 'button', text: 'Reject all' });
    const accept = el('button', { id: 'accept-all', type: 'button', text: 'Accept all' });
    const banner = el(
        'div',
        { id: ids[mode], class: 'consent', role: 'dialog', 'aria-label': 'Cookie choices' },
        el('p', {
            text: 'We use cookies and similar technologies to run this site, remember your settings and understand how the site is used. You can accept all of them, or reject the ones that are not needed for the site to work.',
        }),
        el('div', { class: 'consent-actions' }, mode === 'cosmetic' ? null : reject, accept, el('a', { href: '#', text: 'Manage choices' })),
    );
    reject.addEventListener('click', () => {
        window.results.results.push('button_clicked');
        banner.hidden = true;
    });
    accept.addEventListener('click', () => {
        window.results.results.push('accept_button_clicked');
        banner.hidden = true;
    });
    document.body.append(banner);
    if (mode === 'cosmetic') {
        setTimeout(() => {
            if (getComputedStyle(banner).display === 'none') window.results.results.push('banner_hidden');
        }, 500);
    }
    return banner;
}

/** Logs what the page built, so a run can confirm the page's size without changing its DOM. */
export function logPageSize(name) {
    const log = (stage) =>
        console.log(
            `[benchmark-pages] ${stage}`,
            JSON.stringify({
                page: name,
                elements: document.getElementsByTagName('*').length,
                iframes: document.getElementsByTagName('iframe').length,
                images: document.images.length,
            }),
        );
    log('built');
    if (document.readyState === 'complete') log('load');
    else window.addEventListener('load', () => log('load'));
}
