// Long reference article: an encyclopedia page about an invented river, with dense links, citations,
// tables, a long reference list and navigation boxes. It stands in for large wiki articles, whose text
// and element counts are far above a typical page.
// ?scale=<percent> grows or shrinks every part of the article (default 100, about 17,000 elements).
import { intParam, createRng, el, append, pick, between, sentence, personName, logPageSize, WORDS } from './common.js';

const scale = Math.max(1, intParam('scale', 100)) / 100;
const rng = createRng(77);
const n = (count) => Math.max(1, Math.round(count * scale));
const RIVER = 'Tamsin River';
let citations = 0;

const HILLS = ['Greyfell Moor', 'the Corrow Hills', 'Sallow Edge', 'Brackwater Down'];
const LANDFORMS = ['a narrow gorge', 'wide water meadows', 'a chain of shallow lakes', 'wooded valleys', 'a broad floodplain'];
const TAXA = ['freshwater fish', 'dragonflies', 'water birds', 'mosses', 'mayflies', 'bats'];
const STRUCTURES = ['stone bridge', 'weir', 'lock', 'mill race', 'flood gate', 'footbridge'];
const MEANINGS = ['slow water', 'dark stream', 'river of reeds', 'boundary water'];

const WIKI_SENTENCES = [
    () => `The ${RIVER} rises on ${pick(rng, HILLS)} at an elevation of ${between(rng, 180, 640)} metres and flows ${pick(rng, ['east', 'south-east', 'north-east'])} for ${between(rng, 40, 210)} kilometres.`,
    () => `Between ${pick(rng, WORDS.PLACES)} and ${pick(rng, WORDS.PLACES)}, the river passes through ${pick(rng, LANDFORMS)}.`,
    () => `A survey in ${between(rng, 1950, 2022)} recorded ${between(rng, 8, 140)} species of ${pick(rng, TAXA)} along this stretch of the river.`,
    () => `The ${pick(rng, STRUCTURES)} at ${pick(rng, WORDS.PLACES)} was completed in ${between(rng, 1620, 1890)} and rebuilt in ${between(rng, 1900, 2015)}.`,
    () => `By the ${pick(rng, ['seventeenth', 'eighteenth', 'nineteenth'])} century, ${between(rng, 12, 90)} mills worked along the river and its tributaries.`,
    () => `The name is thought to come from an old word meaning "${pick(rng, MEANINGS)}".`,
    () => `Average flow at ${pick(rng, WORDS.PLACES)} is ${between(rng, 8, 95)} cubic metres per second, rising to ${between(rng, 120, 900)} during winter floods.`,
    () => sentence(rng),
];

function cite() {
    citations++;
    return el('sup', { class: 'reference', id: `cite-ref-${citations}` }, el('a', { href: `#cite-note-${citations}`, text: `[${citations}]` }));
}

let lastTemplate = -1;
function wikiSentence() {
    let index = Math.floor(rng() * WIKI_SENTENCES.length);
    if (index === lastTemplate) index = (index + 1) % WIKI_SENTENCES.length;
    lastTemplate = index;
    return WIKI_SENTENCES[index]();
}

/** Paragraph with many links and citations, as encyclopedia text has. */
function wikiParagraph({ links = 10, cites = 3 } = {}) {
    const p = el('p');
    const count = between(rng, 4, 7);
    let linksLeft = links;
    let citesLeft = cites;
    for (let s = 0; s < count; s++) {
        const words = wikiSentence().split(' ');
        let i = 0;
        while (i < words.length) {
            const remaining = count - s;
            // Link names and longer words, as articles do, rather than words like "the".
            const linkable = /^[A-Z]/.test(words[i]) || words[i].length >= 5;
            const wantLink = linkable && linksLeft > 0 && rng() < Math.min(0.9, linksLeft / (remaining * 3));
            if (wantLink && i < words.length - 2) {
                const span = between(rng, 1, 2);
                p.append(el('a', { href: '#', title: words.slice(i, i + span).join(' '), text: words.slice(i, i + span).join(' ') }), ' ');
                linksLeft--;
                i += span;
            } else {
                const word = words[i];
                p.append(/\d/.test(word) && rng() < 0.3 ? el('span', { class: 'nowrap', text: word }) : word, ' ');
                i++;
            }
        }
        if (citesLeft > 0 && rng() < 0.6) {
            p.append(cite());
            citesLeft--;
        }
    }
    return p;
}

function heading(level, text, id) {
    return el(`h${level}`, { id }, el('span', { class: 'headline-text', text }), el('span', { class: 'edit' }, '[', el('a', { href: '#', text: 'edit' }), ']'));
}

function thumb(index, caption) {
    return el(
        'figure',
        { class: 'thumb' },
        el('a', { href: '#' }, el('img', { src: `img/photo-${(index % 8) + 1}.jpg?thumb=${index}`, width: 640, height: 400, alt: '', loading: 'lazy', decoding: 'async' })),
        el('figcaption', {}, el('span', { text: caption }), cite()),
    );
}

function table(caption, headers, rows, rowBuilder) {
    const head = el('tr', {}, headers.map((h) => el('th', { scope: 'col', text: h })));
    const body = [];
    for (let r = 0; r < rows; r++) body.push(el('tr', {}, rowBuilder(r)));
    return el('table', { class: 'wikitable' }, el('caption', { text: caption }), el('thead', {}, head), el('tbody', {}, body));
}

const TABLES = {
    Bridges: () =>
        table('Bridges over the river, from source to mouth', ['Crossing', 'Place', 'Type', 'Opened', 'Length (m)', 'Notes'], n(70), () => [
            el('td', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} ${pick(rng, ['Bridge', 'Footbridge', 'Viaduct', 'Crossing'])}` })),
            el('td', {}, el('a', { href: '#', text: pick(rng, WORDS.PLACES) })),
            el('td', { text: pick(rng, ['Stone arch', 'Iron truss', 'Concrete beam', 'Suspension', 'Timber']) }),
            el('td', { text: String(between(rng, 1560, 2021)) }),
            el('td', { text: String(between(rng, 12, 480)) }),
            el('td', {}, sentence(rng), cite()),
        ]),
    Settlements: () =>
        table('Settlements on the river', ['Settlement', 'Bank', 'Population', 'Distance from source (km)', 'District'], n(180), () => [
            el('td', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)}${pick(rng, ['', ' Upper', ' Lower', ' Mill', ' End'])}` })),
            el('td', { text: pick(rng, ['Left', 'Right', 'Both']) }),
            el('td', { text: between(rng, 120, 98000).toLocaleString('en-US') }),
            el('td', { text: String(between(rng, 1, 210)) }),
            el('td', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} District` })),
        ]),
    Tributaries: () =>
        table('Main tributaries', ['Tributary', 'Bank', 'Length (km)', 'Joins at', 'Basin (km²)'], n(60), () => [
            el('td', {}, el('a', { href: '#', text: `${pick(rng, ['Ash', 'Bell', 'Cold', 'Fern', 'Mill', 'Stony', 'Wren', 'Holly'])} ${pick(rng, ['Brook', 'Beck', 'Water', 'Burn', 'Stream'])}` })),
            el('td', { text: pick(rng, ['Left', 'Right']) }),
            el('td', { text: String(between(rng, 3, 64)) }),
            el('td', {}, el('a', { href: '#', text: pick(rng, WORDS.PLACES) })),
            el('td', { text: String(between(rng, 9, 940)) }),
        ]),
};

const SECTIONS = [
    ['Etymology', []],
    ['Course', ['Source', 'Upper course', 'Middle course', 'Lower course', 'Estuary']],
    ['Hydrology', ['Flow', 'Floods', 'Water quality']],
    ['Geology', ['Bedrock', 'Glacial history']],
    ['History', ['Prehistory', 'Early settlement', 'Mills and trade', 'Industrial era', 'Twentieth century', 'Recent history']],
    ['Ecology', ['Fish', 'Birds', 'Plants', 'Mammals', 'Invasive species']],
    ['Economy', ['Fishing', 'Shipping', 'Tourism', 'Agriculture']],
    ['Crossings', ['Bridges', 'Ferries', 'Tunnels']],
    ['Settlements', []],
    ['Tributaries', []],
    ['Culture', ['Literature', 'Painting', 'Music', 'Festivals']],
    ['Management', ['Conservation', 'Flood defenses', 'Recreation']],
];

const slug = (text) => text.toLowerCase().replace(/[^a-z]+/g, '-');

function body() {
    const parts = [];
    const toc = el('ol');
    let figures = 0;
    SECTIONS.forEach(([title, subsections], s) => {
        parts.push(heading(2, title, slug(title)));
        const tocSubs = el('ol');
        toc.append(el('li', {}, el('a', { href: `#${slug(title)}` }, el('span', { class: 'tocnumber', text: `${s + 1}` }), ' ', el('span', { class: 'toctext', text: title })), subsections.length ? tocSubs : null));
        const groups = subsections.length ? subsections : [null];
        groups.forEach((sub, i) => {
            if (sub) {
                parts.push(heading(3, sub, slug(`${title} ${sub}`)));
                tocSubs.append(el('li', {}, el('a', { href: `#${slug(`${title} ${sub}`)}` }, el('span', { class: 'tocnumber', text: `${s + 1}.${i + 1}` }), ' ', el('span', { class: 'toctext', text: sub }))));
            }
            if ((s + i) % 2 === 0) parts.push(thumb(figures++, sentence(rng)));
            const paragraphs = n(subsections.length ? 4 : 6);
            for (let p = 0; p < paragraphs; p++) parts.push(wikiParagraph({ links: between(rng, 8, 14), cites: between(rng, 2, 4) }));
            const tableName = TABLES[sub] ? sub : TABLES[title] && !sub ? title : null;
            if (tableName) parts.push(TABLES[tableName]());
        });
    });
    return { parts, toc };
}

function infobox() {
    const rows = [];
    const labels = ['Country', 'Region', 'District', 'Cities', 'Source', 'Source elevation', 'Mouth', 'Length', 'Basin size', 'Average discharge', 'Minimum discharge', 'Maximum discharge', 'Left tributaries', 'Right tributaries', 'Navigable', 'Locks', 'Bridges', 'Protected areas'];
    for (let r = 0; r < n(40); r++) {
        const label = labels[r % labels.length];
        rows.push(el('tr', {}, el('th', { scope: 'row', text: label }), el('td', {}, el('a', { href: '#', text: pick(rng, WORDS.PLACES) }), `, ${between(rng, 2, 900)}`, cite())));
    }
    return el(
        'table',
        { class: 'infobox' },
        el('caption', { text: RIVER }),
        el('tbody', {}, el('tr', {}, el('td', { colspan: 2 }, el('img', { src: 'img/photo-5.jpg?infobox=1', width: 640, height: 400, alt: `The ${RIVER} near Fenmoor`, fetchpriority: 'high' }))), rows),
    );
}

function references() {
    const list = el('ol', { class: 'references' });
    for (let c = 1; c <= citations; c++) {
        const author = personName(rng).split(' ');
        list.append(
            el(
                'li',
                { id: `cite-note-${c}` },
                el('span', { class: 'mw-cite-backlink' }, el('a', { href: `#cite-ref-${c}`, text: '^' })),
                ' ',
                el(
                    'span',
                    { class: 'reference-text' },
                    el(
                        'cite',
                        { class: 'citation' },
                        `${author[1]}, ${author[0]} (${between(rng, 1920, 2024)}). `,
                        el('a', { href: '#', text: `"${sentence(rng).replace(/\.$/, '')}"` }),
                        '. ',
                        el('i', { text: `${pick(rng, ['Journal of River Studies', 'Regional History Review', 'Freshwater Ecology', 'Bulletin of the Corrow Society'])}` }),
                        '. ',
                        el('b', { text: String(between(rng, 1, 80)) }),
                        ` (${between(rng, 1, 12)}): ${between(rng, 1, 300)}–${between(rng, 301, 600)}. `,
                        el('span', { class: 'id' }, 'doi:', el('a', { href: '#', text: `10.${between(rng, 1000, 9999)}/tr.${c}` })),
                    ),
                ),
            ),
        );
    }
    return list;
}

function navbox(title) {
    const rows = [];
    for (let r = 0; r < n(8); r++) {
        const links = [];
        for (let l = 0; l < 25; l++) links.push(el('li', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} ${pick(rng, ['Brook', 'Bridge', 'Mill', 'Lock', 'Weir', 'Reach', 'Common', 'Marsh'])}` })));
        rows.push(el('tr', {}, el('th', { scope: 'row', text: pick(rng, ['Tributaries', 'Crossings', 'Settlements', 'Nature reserves', 'Mills', 'Locks and weirs', 'Museums', 'Trails']) }), el('td', {}, el('ul', {}, links))));
    }
    return el('table', { class: 'navbox' }, el('caption', { text: title }), el('tbody', {}, rows));
}

function linkList(count, make) {
    const items = [];
    for (let i = 0; i < count; i++) items.push(el('li', {}, make(i)));
    return el('ul', {}, items);
}

function sidebar() {
    const languages = ['Afrikaans', 'Asturianu', 'Brezhoneg', 'Català', 'Čeština', 'Cymraeg', 'Dansk', 'Deutsch', 'Eesti', 'Español', 'Esperanto', 'Euskara', 'Français', 'Gaeilge', 'Galego', 'Hrvatski', 'Italiano', 'Latviešu', 'Lietuvių', 'Magyar', 'Nederlands', 'Norsk', 'Polski', 'Português', 'Română', 'Slovenčina', 'Suomi', 'Svenska', 'Türkçe', 'Íslenska'];
    return el(
        'nav',
        { class: 'sidebar', 'aria-label': 'Site' },
        el('h3', { text: 'Navigation' }),
        linkList(12, (i) => el('a', { href: '#', text: ['Main page', 'Contents', 'Current events', 'Random article', 'About', 'Contact', 'Help', 'Community', 'Recent changes', 'Upload file', 'Special pages', 'Donate'][i] })),
        el('h3', { text: 'Tools' }),
        linkList(15, (i) => el('a', { href: '#', text: ['What links here', 'Related changes', 'Permanent link', 'Page information', 'Cite this page', 'Short link', 'Download QR code', 'Print', 'Download as PDF', 'Data item', 'Expand all', 'Edit links', 'Page history', 'Talk', 'Watch'][i] })),
        el('h3', { text: 'Languages' }),
        el('div', { class: 'languages' }, linkList(n(240), (i) => el('a', { href: '#', lang: 'en', text: `${languages[i % languages.length]}${i >= languages.length ? ` ${Math.floor(i / languages.length) + 1}` : ''}` }))),
    );
}

// Built in page order, so citation numbers run from the top of the page down.
const box = infobox();
const lead = [];
for (let p = 0; p < n(4); p++) lead.push(wikiParagraph({ links: 14, cites: 3 }));
const { parts, toc } = body();
const content = el(
    'main',
    { class: 'content' },
    el('h1', { text: RIVER }),
    el('div', { class: 'tagline', text: 'From Openpedia, the free encyclopedia of invented places' }),
    box,
    lead,
    el('div', { class: 'toc', role: 'navigation' }, el('strong', { text: 'Contents' }), toc),
    parts,
    heading(2, 'See also', 'see-also'),
    linkList(n(30), () => el('a', { href: '#', text: `List of rivers of ${pick(rng, WORDS.PLACES)}` })),
    heading(2, 'References', 'references'),
);
content.append(references());
append(content, [
    heading(2, 'Further reading', 'further-reading'),
    linkList(n(20), () => el('cite', {}, `${personName(rng)} (${between(rng, 1950, 2024)}). `, el('i', { text: `The ${RIVER}: ${pick(rng, ['A History', 'Water and Work', 'Mills and Meadows', 'A Natural History'])}` }), '.')),
    heading(2, 'External links', 'external-links'),
    linkList(n(15), () => el('a', { href: '#', text: `${pick(rng, WORDS.GROUPS)}: ${pick(rng, ['river levels', 'fishing permits', 'walking routes', 'flood maps'])}` })),
]);
for (const title of ['Rivers of the Corrow region', 'Tamsin River crossings', 'Mills of the Tamsin valley', 'Nature reserves of Fenmoor', 'Settlements on the Tamsin', 'Locks and navigations', 'Long-distance trails', 'Water management in the region']) {
    content.append(navbox(title));
}
content.append(el('div', { class: 'catlinks' }, el('a', { href: '#', text: 'Categories' }), ': ', linkList(n(25), () => el('a', { href: '#', text: `Rivers of ${pick(rng, WORDS.PLACES)}` }))));

append(document.body, [
    el(
        'header',
        { class: 'site-header' },
        el('a', { class: 'logo', href: '#', text: 'Openpedia' }),
        el('form', { role: 'search', action: '#' }, el('input', { type: 'search', name: 'search', placeholder: 'Search Openpedia', 'aria-label': 'Search Openpedia' }), el('button', { type: 'submit', text: 'Search' })),
        el('a', { href: '#', text: 'Create account' }),
        el('a', { href: '#', text: 'Log in' }),
    ),
    el('div', { class: 'page' }, sidebar(), content),
    el('footer', { class: 'site-footer' }, el('p', { text: `This page was last edited on ${between(rng, 1, 28)} September. Every place, person and source on this page is invented for browser testing.` })),
]);
logPageSize('long-article');
