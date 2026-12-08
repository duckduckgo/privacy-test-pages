// Consent banner: a news home page that shows a cookie consent banner on every first visit, as most
// European sites do. ?consent=rule|cosmetic|heuristic|none picks how the banner can be handled.
import { intParam, choiceParam, createRng, el, append, headline, paragraphText, sentence, addConsentBanner, CONSENT_MODES, logPageSize } from './common.js';
import { topbar, masthead, sectionNav, storyGrid, rankedList, footer } from './news-layout.js';

const consent = choiceParam('consent', 'rule', CONSENT_MODES);
const stories = intParam('stories', 96);
const NAME = 'The Eastmere Post';
const rng = createRng(31337);

function sideStory() {
    return el('article', {}, el('h3', {}, el('a', { href: '#', text: headline(rng) })), el('p', { text: sentence(rng) }));
}

const side = [];
for (let i = 0; i < 6; i++) side.push(sideStory());

append(document.body, [
    topbar(rng),
    masthead(NAME),
    sectionNav(rng, { sections: 10, linksPerSection: 30 }),
    el(
        'section',
        { class: 'lead' },
        el(
            'article',
            {},
            el('img', { src: 'img/hero.jpg?home=1', width: 1280, height: 720, alt: 'Morning over the hills above Eastmere', fetchpriority: 'high' }),
            el('div', { class: 'kicker', text: 'Environment' }),
            el('h1', {}, el('a', { href: '#', text: headline(rng) })),
            el('p', { class: 'standfirst', text: paragraphText(rng, 2, 3) }),
        ),
        el('div', { class: 'side' }, side),
    ),
    el('h2', { class: 'section-title', text: 'Top stories' }),
    storyGrid(rng, stories),
    el('div', { class: 'layout' }, el('div', {}, el('h2', { text: 'Opinion' }), rankedList(rng, 'Columnists', 8, false)), el('aside', { class: 'rail' }, rankedList(rng, 'Most read', 10))),
    footer(rng, NAME, { columns: 6, linksPerColumn: 20 }),
]);

addConsentBanner(consent);
logPageSize('consent-banner');
