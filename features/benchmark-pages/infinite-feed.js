// Infinite feed: a single-page social app. It fetches posts as JSON and keeps appending them on a timer
// (and when the end of the feed scrolls into view), so the page's DOM keeps changing for the whole load.
// With routes=1 it also changes the URL and the title for every batch after the first, as feeds of short
// videos and other single-page apps change them without loading a new page.
// ?batch=<posts per fetch>&interval=<ms>&max=<posts>&keep=<posts kept in the DOM, 0 = all>&embeds=<every Nth post embeds a frame, 0 = none>&routes=1
import { intParam, createRng, el, append, pick, between, icon, ICONS, crossSiteFrame, logPageSize, WORDS } from './common.js';

const options = {
    batch: Math.max(1, intParam('batch', 10)),
    interval: Math.max(100, intParam('interval', 3000)),
    max: intParam('max', 150),
    keep: intParam('keep', 0),
    embeds: intParam('embeds', 0),
    routes: intParam('routes', 0),
};
const rng = createRng(555);
const feed = el('div', { class: 'posts' });
const loading = el('div', { class: 'loading', text: 'Loading more posts…' });
let page = 0;
let rendered = 0;
let busy = false;
let timer = null;

function count(value) {
    return value >= 1000 ? `${(value / 1000).toFixed(1)}K` : String(value);
}

function post(entry, index) {
    let media = null;
    if (options.embeds > 0 && (index + 1) % options.embeds === 0) {
        const kind = index % 2 ? 'video' : 'social';
        media = crossSiteFrame(kind, index, kind === 'video' ? { width: 560, height: 315 } : { width: 500, height: 560 });
    } else if (entry.image) {
        media = el('div', { class: 'media' }, el('img', { src: `img/photo-${(index % 8) + 1}.jpg?post=${index}`, width: 640, height: 400, alt: '', loading: 'lazy', decoding: 'async' }));
    }
    const minutes = between(rng, 1, 59);
    return el(
        'article',
        { class: 'post' },
        el('img', { class: 'avatar', src: `img/avatar-${(index % 6) + 1}.jpg?a=${index}`, width: 44, height: 44, alt: '', loading: 'lazy' }),
        el(
            'div',
            {},
            el('div', { class: 'head' }, el('span', { class: 'name', text: entry.author }), el('span', { class: 'handle', text: `@${entry.handle}` }), '·', el('time', { 'data-minutes': minutes, text: `${minutes}m` })),
            el('p', {}, entry.text, ' ', el('a', { href: '#', text: `#${pick(rng, WORDS.PLACES).replace(/ /g, '')}` })),
            media,
            el(
                'div',
                { class: 'actions' },
                el('button', { type: 'button', 'aria-label': 'Reply' }, icon(ICONS.comment), count(between(rng, 0, 400))),
                el('button', { type: 'button', 'aria-label': 'Share' }, icon(ICONS.share), count(between(rng, 0, 900))),
                el('button', { type: 'button', 'aria-label': 'Like' }, icon(ICONS.heart), count(between(rng, 0, 9000))),
                el('button', { type: 'button', 'aria-label': 'Save' }, icon(ICONS.bookmark)),
            ),
        ),
    );
}

async function loadMore() {
    if (busy || rendered >= options.max) return;
    busy = true;
    try {
        const response = await fetch(`feed.json?page=${page}`, { cache: 'no-store' });
        const { posts } = await response.json();
        const fragment = document.createDocumentFragment();
        const count = Math.min(options.batch, options.max - rendered);
        const first = posts[(page * options.batch) % posts.length];
        for (let i = 0; i < count; i++) {
            fragment.append(post(posts[(page * options.batch + i) % posts.length], rendered));
            rendered++;
        }
        feed.append(fragment);
        if (options.keep > 0) {
            while (feed.children.length > options.keep) feed.firstElementChild.remove();
        }
        if (options.routes && page > 0) {
            const url = new URL(location.href);
            url.searchParams.set('post', String(rendered - count));
            history.pushState({ post: rendered - count }, '', url);
            document.title = `${first.author} on Holloway`;
        }
        page++;
    } finally {
        busy = false;
    }
    if (rendered >= options.max) {
        clearInterval(timer);
        loading.textContent = 'You’re all caught up';
    }
}

function rightColumn() {
    const trends = [];
    for (let i = 0; i < 10; i++) {
        trends.push(el('div', { class: 'trend' }, el('div', { class: 'handle', text: `Trending in ${pick(rng, WORDS.PLACES)}` }), el('div', { class: 'topic', text: `#${pick(rng, ['Tram', 'Harbor', 'RiverTrail', 'Market', 'NightBus', 'MillMuseum', 'SeedLibrary'])}` }), el('div', { class: 'handle', text: `${count(between(rng, 200, 40000))} posts` })));
    }
    const follows = [];
    for (let i = 0; i < 6; i++) {
        follows.push(el('div', { class: 'follow' }, el('img', { src: `img/avatar-${(i % 6) + 1}.jpg?follow=${i}`, width: 40, height: 40, alt: '' }), el('div', {}, el('div', { class: 'name', text: `${pick(rng, WORDS.FIRST_NAMES)} ${pick(rng, WORDS.LAST_NAMES)}` }), el('div', { class: 'handle', text: `@${pick(rng, WORDS.FIRST_NAMES).toLowerCase()}${between(rng, 1, 99)}` })), el('button', { type: 'button', text: 'Follow' })));
    }
    return el('aside', { class: 'right' }, el('div', { class: 'box' }, el('h2', { text: 'What’s happening' }), trends), el('div', { class: 'box' }, el('h2', { text: 'Who to follow' }), follows));
}

const navItems = [
    ['Home', ICONS.home],
    ['Explore', ICONS.search],
    ['Notifications', ICONS.bell],
    ['Messages', ICONS.comment],
    ['Bookmarks', ICONS.bookmark],
    ['Profile', ICONS.user],
    ['More', ICONS.menu],
];

append(document.body, [
    el(
        'div',
        { class: 'app' },
        el('nav', { class: 'leftnav', 'aria-label': 'Main' }, el('a', { class: 'brand', href: '#', text: 'Holloway' }), navItems.map(([label, path]) => el('a', { href: '#' }, icon(path), label))),
        el(
            'main',
            { class: 'feed' },
            el('h1', { text: 'Home' }),
            el(
                'form',
                { class: 'compose', action: '#' },
                el('img', { src: 'img/avatar-2.jpg?me=1', width: 44, height: 44, alt: '' }),
                el('textarea', { rows: 2, name: 'post', placeholder: 'What’s happening in your town?', 'aria-label': 'New post' }),
                el('button', { type: 'submit', text: 'Post' }),
            ),
            feed,
            loading,
        ),
        rightColumn(),
    ),
]);

// Relative timestamps tick up, as social apps refresh them.
let ticks = 0;
setInterval(() => {
    ticks++;
    for (const time of feed.getElementsByTagName('time')) time.textContent = `${Number(time.dataset.minutes) + ticks}m`;
}, 15000);

timer = setInterval(loadMore, options.interval);
loadMore().then(() => {
    logPageSize('infinite-feed');
    // Scrolling to the end loads the next batch straight away. Observing only after the first batch
    // keeps loads without scrolling on the timer alone, so they grow the feed at the same pace.
    new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore();
    }).observe(loading);
});
