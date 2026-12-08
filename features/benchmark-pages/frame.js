// Content for cross-site frames: an ad creative, a video player, a social post, or an empty pixel frame.
// ?kind=ad|video|social|pixel&i=<index>&nested=<depth>
import { intParam, choiceParam, createRng, el, append, sentence, paragraphText, personName, between, crossSiteFrame } from './common.js';

const kind = choiceParam('kind', 'ad', ['ad', 'video', 'social', 'pixel']);
const index = intParam('i', 0);
const nested = intParam('nested', 0);
const rng = createRng(9000 + index);

function adCreative() {
    const wide = innerWidth > innerHeight * 3;
    const copy = el('div', { class: 'copy' }, el('strong', { text: `${between(rng, 10, 40)}% off garden tools this week` }), el('div', { text: sentence(rng) }));
    const box = el(
        'div',
        { class: wide ? 'wide' : 'creative' },
        el('img', { src: `img/creative-${(index % 4) + 1}.jpg?frame=${index}`, width: 300, height: 250, alt: '' }),
        copy,
        el('button', { type: 'button', text: 'Learn more' }),
    );
    // Rotating messages, as animated creatives do.
    const messages = ['Free delivery on orders over 50', 'New autumn range in store', 'Visit us in Fenmoor or Wrenfield'];
    let step = 0;
    setInterval(() => {
        copy.firstChild.textContent = messages[step++ % messages.length];
    }, 4000);
    return box;
}

function videoPlayer() {
    const fill = el('div', { class: 'fill' });
    const player = el(
        'div',
        { class: 'player' },
        el('img', { src: `img/photo-${(index % 8) + 1}.jpg?player=${index}`, width: 640, height: 400, alt: '' }),
        el('button', { class: 'play', type: 'button', 'aria-label': 'Play', text: '▶' }),
        el('div', { class: 'controls' }, el('div', { text: sentence(rng) }), el('div', { class: 'bar' }, fill)),
    );
    // A player's progress bar and buffering updates.
    let progress = 0;
    setInterval(() => {
        progress = (progress + 1) % 100;
        fill.style.width = `${progress}%`;
    }, 500);
    return player;
}

function socialPost() {
    return el(
        'div',
        { class: 'post' },
        el(
            'header',
            {},
            el('img', { src: `img/avatar-${(index % 6) + 1}.jpg?post=${index}`, width: 40, height: 40, alt: '' }),
            el('div', {}, el('div', { class: 'name', text: personName(rng) }), el('div', { class: 'handle', text: `@marrowbay${index}` })),
        ),
        el('p', { text: paragraphText(rng, 2, 3) }),
        el('img', { src: `img/photo-${((index + 3) % 8) + 1}.jpg?post=${index}`, width: 640, height: 400, alt: '' }),
        el(
            'div',
            { class: 'actions' },
            el('span', { text: `${between(rng, 2, 900)} replies` }),
            el('span', { text: `${between(rng, 10, 5000)} likes` }),
            el('span', { text: 'Share' }),
        ),
    );
}

const content = { ad: adCreative, video: videoPlayer, social: socialPost, pixel: () => null }[kind]();
append(document.body, [content]);

// Ad frames often load another frame inside them.
if (nested > 0 && kind !== 'pixel') {
    document.body.append(crossSiteFrame('pixel', index, { width: 1, height: 1, nested: nested - 1 }));
}
