// Site chrome shared by the news pages: top bar, masthead, section menu, story cards, comments and footer.
import { el, pick, between, headline, paragraphText, personName, sentence, icon, ICONS, WORDS } from './common.js';

export function topbar(rng) {
    return el(
        'div',
        { class: 'topbar' },
        el('span', { text: `${pick(rng, ['Monday', 'Tuesday', 'Wednesday', 'Thursday'])}, ${between(rng, 1, 28)} October` }),
        el('span', { text: `${pick(rng, WORDS.PLACES)} ${between(rng, 8, 24)}°C, light wind` }),
        el('span', {}, el('a', { href: '#', text: 'Today’s paper' }), ' · ', el('a', { href: '#', text: 'Sign in' })),
    );
}

export function masthead(name) {
    return el(
        'header',
        { class: 'masthead' },
        el('a', { class: 'brand', href: '#', text: name }),
        el(
            'form',
            { class: 'search', role: 'search', action: '#' },
            el('input', { type: 'search', name: 'q', placeholder: 'Search stories', 'aria-label': 'Search stories' }),
            el('button', { type: 'submit' }, icon(ICONS.search)),
        ),
    );
}

/** Section menu with a hidden mega menu under each section, as large news sites have. */
export function sectionNav(rng, { sections = 12, linksPerSection = 40 } = {}) {
    const items = [];
    for (let s = 0; s < sections; s++) {
        const name = WORDS.SECTIONS[s % WORDS.SECTIONS.length];
        const links = [];
        for (let l = 0; l < linksPerSection; l++) {
            links.push(el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} ${pick(rng, ['news', 'guide', 'updates', 'archive', 'events', 'people', 'data', 'photos'])}` }));
        }
        items.push(el('li', {}, el('a', { href: '#', text: name }), el('div', { class: 'megamenu' }, links)));
    }
    return el('nav', { class: 'mainnav', 'aria-label': 'Sections' }, el('ul', {}, items));
}

export function storyCard(rng, index, { image = true, lazy = true } = {}) {
    return el(
        'article',
        { class: 'story-card' },
        el(
            'a',
            { href: '#' },
            image
                ? el(
                      'figure',
                      { style: 'margin: 0' },
                      el('img', {
                          src: `img/photo-${(index % 8) + 1}.jpg?card=${index}`,
                          width: 640,
                          height: 400,
                          alt: '',
                          loading: lazy ? 'lazy' : 'eager',
                          decoding: 'async',
                      }),
                  )
                : null,
            el('h4', { text: headline(rng) }),
        ),
        el('p', { class: 'summary', text: sentence(rng) }),
        el(
            'div',
            { class: 'meta' },
            el('span', { class: 'kicker', text: pick(rng, WORDS.SECTIONS) }),
            ' · ',
            el('time', { text: `${between(rng, 1, 23)} hours ago` }),
        ),
    );
}

export function storyGrid(rng, count, { firstIndex = 0, lazy = true } = {}) {
    const cards = [];
    for (let i = 0; i < count; i++) cards.push(storyCard(rng, firstIndex + i, { lazy }));
    return el('div', { class: 'story-grid' }, cards);
}

export function comments(rng, count) {
    const list = [];
    for (let i = 0; i < count; i++) {
        list.push(
            el(
                'div',
                { class: 'comment' },
                el('img', { src: `img/avatar-${(i % 6) + 1}.jpg?c=${i}`, width: 40, height: 40, alt: '', loading: 'lazy' }),
                el(
                    'div',
                    {},
                    el('div', {}, el('span', { class: 'who', text: personName(rng) }), el('span', { class: 'when', text: `${between(rng, 1, 59)} min ago` })),
                    el('p', { text: paragraphText(rng, 1, 3) }),
                    el(
                        'div',
                        { class: 'comment-actions' },
                        el('button', { type: 'button' }, icon(ICONS.heart, String(between(rng, 0, 240)))),
                        el('button', { type: 'button', text: 'Reply' }),
                        el('button', { type: 'button', text: 'Report' }),
                    ),
                ),
            ),
        );
    }
    return el('section', { class: 'comments', 'aria-label': 'Comments' }, el('h2', { text: `${count} comments` }), list);
}

export function rankedList(rng, title, count, ordered = true) {
    const items = [];
    for (let i = 0; i < count; i++) items.push(el('li', {}, el('a', { href: '#', text: headline(rng) })));
    return el('div', { class: 'widget' }, el('h3', { text: title }), el(ordered ? 'ol' : 'ul', {}, items));
}

export function signupBox() {
    return el(
        'div',
        { class: 'widget signup' },
        el('h3', { text: 'The morning briefing' }),
        el('p', { text: 'The five stories you need, in your inbox before breakfast.' }),
        el(
            'form',
            { action: '#' },
            el('input', { type: 'email', name: 'email', autocomplete: 'email', placeholder: 'Email address', 'aria-label': 'Email address' }),
            el('button', { type: 'submit', text: 'Sign up' }),
        ),
    );
}

export function footer(rng, name, { columns = 8, linksPerColumn = 25 } = {}) {
    const cols = [];
    for (let c = 0; c < columns; c++) {
        const links = [];
        for (let l = 0; l < linksPerColumn; l++) links.push(el('li', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} ${pick(rng, ['news', 'sport', 'weather', 'jobs', 'homes', 'events', 'letters', 'obituaries'])}` })));
        cols.push(el('div', {}, el('h4', { text: WORDS.SECTIONS[c % WORDS.SECTIONS.length] }), el('ul', {}, links)));
    }
    return el(
        'footer',
        { class: 'footer' },
        el('div', { class: 'footer-columns' }, cols),
        el('p', { class: 'legal', text: `© ${name}. ${sentence(rng)} All stories and places on this site are invented for browser testing.` }),
    );
}
