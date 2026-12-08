// News article: a long story page like a large ad-supported news site. The article is plain HTML with
// embedded video and social posts from another site. The rail and the story grid are a client-side
// app over an archive of articles held in memory, with a live ticker and a most-read list that
// re-render on timers. Real-user monitoring runs from the site's own domain. Tracker scripts start
// analytics, a tag manager, header bidding (which fills the ad slots with cross-site frames), ad
// verification, identity syncing, session replay, a recommendations widget and a consent bridge, in
// browsers that don't block them. A consent banner shows on every first visit.
// ?frames=<frames in every browser> (3: the embeds; 16 also fills the ad slots) &trackers=<requests> (24)
// &consent=rule|cosmetic|heuristic|none (rule) &archive=<articles in memory> (2000) &nested=1
// &paragraphs (24) &stories (160) &comments (80)
import {
    intParam,
    choiceParam,
    createRng,
    el,
    append,
    pick,
    between,
    richParagraph,
    paragraphText,
    personName,
    sentence,
    headline,
    crossSiteFrame,
    addTrackerRequests,
    addConsentBanner,
    CONSENT_MODES,
    logPageSize,
    WORDS,
} from './common.js';
import { h, mount, createStore } from './framework.js';
import { installVendors } from './vendors.js';
import { startRum } from './firstparty.js';
import { topbar, masthead, sectionNav, comments, signupBox, footer } from './news-layout.js';

const options = {
    frames: intParam('frames', 3),
    nested: intParam('nested', 0),
    trackers: intParam('trackers', 24),
    consent: choiceParam('consent', 'rule', CONSENT_MODES),
    archive: intParam('archive', 2000),
    paragraphs: intParam('paragraphs', 24),
    stories: intParam('stories', 160),
    comments: intParam('comments', 80),
};

const NAME = 'The Marrow Bay Herald';
const rng = createRng(4242);
const slots = {};

function slot(name) {
    slots[name] = el('div', { class: 'slot', 'data-slot': name });
    return slots[name];
}

// The archive the app keeps in memory: article summaries with bodies, tags and related stories.
const archive = [];
for (let i = 0; i < Math.max(options.archive, options.stories + 40); i++) {
    archive.push({
        id: `a${i}`,
        headline: headline(rng),
        summary: sentence(rng),
        body: Array.from({ length: 3 }, () => paragraphText(rng, 3, 5)),
        section: pick(rng, WORDS.SECTIONS),
        author: personName(rng),
        tags: Array.from({ length: 5 }, () => pick(rng, WORDS.PLACES)),
        related: Array.from({ length: 8 }, () => `a${between(rng, 0, options.archive)}`),
        views: between(rng, 100, 90000),
        hoursAgo: between(rng, 1, 23),
        image: (i % 8) + 1,
    });
}
const store = createStore({ tick: 0, live: archive.slice(0, 20).map((a) => a.id) });
const byId = new Map(archive.map((article) => [article.id, article]));

function StoryCard({ article }) {
    return h(
        'article',
        { class: 'story-card', key: article.id },
        h('a', { href: '#' }, h('figure', { style: 'margin: 0' }, h('img', { src: `img/photo-${article.image}.jpg?card=${article.id}`, width: 640, height: 400, alt: '', loading: 'lazy', decoding: 'async' })), h('h4', {}, article.headline)),
        h('p', { class: 'summary' }, article.summary),
        h('div', { class: 'meta' }, h('span', { class: 'kicker' }, article.section), ' · ', h('time', {}, `${article.hoursAgo} hours ago`)),
    );
}

function StoryGrid() {
    return h('div', { class: 'story-grid' }, archive.slice(40, 40 + options.stories).map((article) => h(StoryCard, { key: article.id, article })));
}

function Rail({ state }) {
    // Most read: re-ranked from view counts that change as the page stays open.
    const ranked = archive.slice(0, 40).map((article, i) => ({ article, views: article.views + ((i * 7919 + state.tick * 104729) % 5000) }));
    ranked.sort((a, b) => b.views - a.views);
    return h(
        'div',
        {},
        h('div', { class: 'widget' }, h('h3', {}, 'Live updates'), h('ul', {}, state.live.map((id, i) => h('li', { key: id }, h('a', { href: '#' }, `${i === 0 ? 'Just now' : `${i * 3} min ago`}: ${byId.get(id).summary}`))))),
        h('div', { class: 'widget' }, h('h3', {}, 'Most read'), h('ol', {}, ranked.slice(0, 10).map(({ article }) => h('li', { key: article.id }, h('a', { href: '#' }, article.headline))))),
    );
}

function figure(index, caption) {
    return el(
        'figure',
        {},
        el('img', { src: `img/photo-${index}.jpg?inline=${index}`, width: 640, height: 400, alt: '', loading: 'lazy', decoding: 'async' }),
        el('figcaption', { text: caption }),
    );
}

function articleBody() {
    const body = el('div', { class: 'article-body' });
    const keyPoints = el('ul', { class: 'keypoints' });
    for (let i = 0; i < 4; i++) keyPoints.append(el('li', { text: sentence(rng) }));
    body.append(keyPoints);
    // Paragraph number -> what follows it.
    const extras = {
        3: () => figure(1, `${sentence(rng)} (Staff photo)`),
        4: () => slot('body-1'),
        6: () => el('blockquote', { class: 'pullquote', text: paragraphText(rng, 1, 1) }),
        7: () => slot('video'),
        9: () => figure(2, sentence(rng)),
        10: () => slot('body-2'),
        12: () => el('aside', { class: 'inline-related' }, el('strong', { text: 'Read more: ' }), el('a', { href: '#', text: headline(rng) })),
        13: () => slot('social-1'),
        15: () => figure(3, sentence(rng)),
        16: () => slot('body-3'),
        18: () => el('blockquote', { class: 'pullquote', text: paragraphText(rng, 1, 1) }),
        19: () => slot('social-2'),
        21: () => figure(4, sentence(rng)),
        22: () => slot('body-4'),
    };
    for (let p = 1; p <= options.paragraphs; p++) {
        body.append(richParagraph(rng, { links: between(rng, 1, 3) }));
        if (extras[p]) body.append(extras[p]());
    }
    for (const name of ['body-1', 'video', 'body-2', 'social-1', 'body-3', 'social-2', 'body-4']) {
        if (!slots[name]) body.append(slot(name));
    }
    return body;
}

const railApp = el('div', {});
const gridApp = el('div', {});
const widgetSlot = el('div', { class: 'widget-slot' });

append(document.body, [
    topbar(rng),
    masthead(NAME),
    sectionNav(rng, { sections: 12, linksPerSection: 80 }),
    slot('leaderboard'),
    el(
        'div',
        { class: 'layout' },
        el(
            'article',
            {},
            el('div', { class: 'kicker', text: 'Local · Harbor' }),
            el('h1', { class: 'headline', text: 'Harbor redevelopment moves ahead in Marrow Bay after a close vote' }),
            el('p', { class: 'standfirst', text: paragraphText(rng, 1, 2) }),
            el(
                'div',
                { class: 'byline' },
                el('img', { src: 'img/avatar-1.jpg', width: 40, height: 40, alt: '' }),
                el('span', {}, 'By ', el('a', { href: '#', text: personName(rng) }), ` · Updated ${between(rng, 1, 9)} hours ago · ${between(rng, 6, 14)} min read`),
            ),
            el('figure', {}, el('img', { src: 'img/hero.jpg', width: 1280, height: 720, alt: 'The harbor at dawn', fetchpriority: 'high' }), el('figcaption', { text: `${sentence(rng)} (Staff photo)` })),
            articleBody(),
            widgetSlot,
            comments(rng, options.comments),
        ),
        el('aside', { class: 'rail' }, signupBox(), slot('rail-1'), railApp, slot('rail-2'), slot('rail-3')),
    ),
    el('h2', { class: 'section-title', text: 'More from the Herald' }),
    gridApp,
    slot('bottom'),
    el('h2', { class: 'section-title', text: 'From around the web' }),
    el('div', { class: 'slot partner' }, slot('partner-1'), slot('partner-2'), slot('partner-3')),
    footer(rng, NAME, { columns: 8, linksPerColumn: 40 }),
]);

mount(railApp, store, (state) => h(Rail, { state }));
mount(gridApp, store, () => h(StoryGrid, {}));
let nextLive = 20;
setInterval(() => store.setState((s) => ({ live: [archive[nextLive++ % archive.length].id, ...s.live.slice(0, 19)] })), 5000);
setInterval(() => store.setState((s) => ({ tick: s.tick + 1 })), 10000);

// Ad slots in page order, with their sizes. Embeds load in every browser; ads come from header bidding.
const AD_SLOTS = [
    ['leaderboard', 728, 90],
    ['rail-1', 300, 250],
    ['body-1', 300, 250],
    ['rail-2', 300, 250],
    ['body-2', 300, 250],
    ['body-3', 300, 250],
    ['rail-3', 300, 250],
    ['body-4', 300, 250],
    ['bottom', 728, 90],
    ['partner-1', 300, 250],
    ['partner-2', 300, 250],
    ['partner-3', 300, 250],
];
const EMBEDS = [
    ['video', 'video', 640, 360],
    ['social-1', 'social', 500, 560],
    ['social-2', 'social', 500, 560],
];
// ?frames=N loads N frames in every browser: the embeds first, then ads in the ad slots, then more ads.
const staticFrames = [...EMBEDS, ...AD_SLOTS.map(([name, width, height]) => [name, 'ad', width, height])];
for (let i = 0; i < options.frames; i++) {
    const [name, kind, width, height] = staticFrames[i] || ['partner-3', 'ad', 300, 250];
    slots[name].append(crossSiteFrame(kind, i, { width, height, nested: options.nested }));
}

startRum();
installVendors(['analytics', 'tagManager', 'headerBidding', 'verification', 'identitySync', 'sessionReplay', 'recommendations', 'consentBridge'], {
    adSlots: AD_SLOTS.map(([name, width, height]) => ({ name, width, height, element: slots[name] })),
    nestedAds: options.nested,
    widgetSlot,
    widgetTitle: 'Around the web',
});
const pixels = el('div', { 'aria-hidden': 'true' });
document.body.append(pixels);
addTrackerRequests(options.trackers, pixels);
addConsentBanner(options.consent);
logPageSize('news-article');
