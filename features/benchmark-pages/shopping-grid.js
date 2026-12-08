// Shopping grid: a store's category page. The header and promo banner are plain HTML; the filters,
// product grid and carousel are a client-side app that keeps the whole catalog in memory, renders from
// it, and re-renders on timers (a deal countdown, price updates, a rotating carousel). A bot manager and
// real-user monitoring run from the store's own domain. Tracker scripts start analytics, a tag
// manager, header bidding, ad verification, identity syncing, session replay, recommendations and
// A/B testing in browsers that don't block them.
// ?products=<cards shown> (96) &catalog=<products in memory> (4000) &trackers=<requests> (24)
// &botcheck=0 to skip the bot manager &nested=1 for a frame inside each ad frame
import { intParam, createRng, el, append, pick, between, icon, ICONS, personName, headline, paragraphText, addTrackerRequests, logPageSize, WORDS } from './common.js';
import { h, mount, createStore } from './framework.js';
import { installVendors } from './vendors.js';
import { startRum, startBotDefense } from './firstparty.js';

const options = {
    products: intParam('products', 96),
    catalog: Math.max(intParam('catalog', 4000), intParam('products', 96) + 12),
    trackers: intParam('trackers', 24),
    botcheck: intParam('botcheck', 1),
    nested: intParam('nested', 0),
};
const rng = createRng(2024);
const NAME = 'Fenmoor Outfitters';

const BRANDS = ['Northfold', 'Larkline', 'Ridgecraft', 'Saltwind', 'Holloway Works', 'Tamsin & Co', 'Oakhollow', 'Brindle'];
const ITEMS = ['Trail Jacket', 'Rain Shell', 'Daypack 24L', 'Insulated Bottle', 'Camp Stove', 'Trekking Poles', 'Wool Socks', 'Fleece Pullover', 'Tent 2P', 'Sleeping Bag', 'Headlamp', 'Hiking Boots', 'Rain Pants', 'Base Layer', 'Camp Chair', 'Water Filter'];
const FITS = ['Men’s', 'Women’s', 'Unisex', 'Kids’'];
const DEPARTMENTS = ['Clothing', 'Footwear', 'Camping', 'Climbing', 'Cycling', 'Paddling', 'Running', 'Travel', 'Kids', 'Sale'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = ['Black', 'Blue', 'Green', 'Grey', 'Orange', 'Red', 'Yellow', 'White'];
const ACTIVITIES = ['Hiking', 'Camping', 'Travel', 'Running', 'Climbing', 'Everyday'];

// The catalog the app keeps in memory: products with variants, reviews and price history, as a store's
// client-side state holds them.
function makeCatalog(count) {
    const products = [];
    for (let i = 0; i < count; i++) {
        const price = between(rng, 9, 420);
        products.push({
            id: `p${i}`,
            sku: `FO-${100000 + i}`,
            brand: pick(rng, BRANDS),
            name: `${pick(rng, ITEMS)}, ${pick(rng, FITS)}`,
            department: pick(rng, DEPARTMENTS),
            activity: pick(rng, ACTIVITIES),
            price,
            cents: between(rng, 0, 9),
            was: rng() < 0.3 ? price + between(rng, 5, 60) : null,
            stars: between(rng, 3, 5),
            reviewCount: between(rng, 2, 3800),
            reviews: Array.from({ length: 4 }, () => ({ author: personName(rng), stars: between(rng, 1, 5), title: headline(rng), body: paragraphText(rng, 2, 3) })),
            variants: Array.from({ length: between(rng, 6, 24) }, (_, v) => ({ sku: `${100000 + i}-${v}`, size: pick(rng, SIZES), color: pick(rng, COLORS), stock: between(rng, 0, 40) })),
            priceHistory: Array.from({ length: 60 }, () => price + between(rng, -20, 20)),
            description: paragraphText(rng, 3, 5),
            image: (i % 12) + 1,
        });
    }
    return products;
}

const catalog = makeCatalog(options.catalog);
const shown = catalog.slice(0, options.products);
const recent = catalog.slice(options.products, options.products + 12);
const store = createStore({ filters: {}, sort: 'Featured', deal: 3600, carousel: 0, priceTick: 0 });
const FACETS = [
    ['Department', (p) => p.department, DEPARTMENTS],
    ['Brand', (p) => p.brand, BRANDS],
    ['Activity', (p) => p.activity, ACTIVITIES],
    ['Color', (p) => p.variants[0].color, COLORS],
    ['Size', (p) => p.variants[0].size, SIZES],
    ['Rating', (p) => `${p.stars} stars`, ['5 stars', '4 stars', '3 stars']],
];

function visibleProducts(state) {
    let list = shown.filter((product) => FACETS.every(([facet, value]) => !state.filters[facet] || state.filters[facet] === value(product)));
    if (state.sort === 'Price: low to high') list = [...list].sort((a, b) => a.price - b.price);
    else if (state.sort === 'Price: high to low') list = [...list].sort((a, b) => b.price - a.price);
    else if (state.sort === 'Top rated') list = [...list].sort((a, b) => b.stars - a.stars || b.reviewCount - a.reviewCount);
    return list;
}

function Filters({ state }) {
    // Counts come from the whole catalog, recomputed on every render.
    return h(
        'form',
        { class: 'filters', 'aria-label': 'Filters' },
        FACETS.map(([facet, value, values]) => {
            const counts = new Map();
            for (const product of catalog) counts.set(value(product), (counts.get(value(product)) || 0) + 1);
            return h(
                'fieldset',
                { key: facet },
                h('legend', {}, facet),
                values.map((option) =>
                    h(
                        'label',
                        { key: option },
                        h('input', {
                            type: 'checkbox',
                            name: facet,
                            checked: state.filters[facet] === option,
                            onChange: () => store.setState((s) => ({ filters: { ...s.filters, [facet]: s.filters[facet] === option ? null : option } })),
                        }),
                        option,
                        h('span', { class: 'count' }, String(counts.get(option) || 0)),
                    ),
                ),
            );
        }),
    );
}

function ProductCard({ product, priceTick }) {
    const price = product.price + ((Number(product.id.slice(1)) + priceTick) % 7 === 0 ? -1 : 0);
    return h(
        'article',
        { class: 'product', key: product.id },
        product.was ? h('span', { class: 'badge' }, 'Sale') : null,
        h('a', { href: '#' }, h('img', { src: `img/product-${product.image}.jpg?p=${product.id}`, width: 400, height: 400, alt: '', loading: Number(product.id.slice(1)) >= 8 ? 'lazy' : 'eager', decoding: 'async' })),
        h('span', { class: 'brandname' }, product.brand),
        h('a', { class: 'name', href: '#' }, product.name),
        h('div', { class: 'rating', 'aria-label': `${product.stars} out of 5 stars` }, '★'.repeat(product.stars), h('span', {}, ` (${product.reviewCount})`)),
        h('div', { class: 'price' }, `${price}.${product.cents}9`, product.was ? h('span', { class: 'was' }, `${product.was}.99`) : null),
        h('button', { type: 'button' }, 'Add to cart'),
    );
}

function Shop({ state }) {
    const list = visibleProducts(state);
    const minutes = String(Math.floor(state.deal / 60)).padStart(2, '0');
    const seconds = String(state.deal % 60).padStart(2, '0');
    return h(
        'div',
        { class: 'shop' },
        h(Filters, { state }),
        h(
            'main',
            {},
            h('div', { class: 'deal' }, h('strong', {}, 'Flash deal: '), `20% off tents for the next ${minutes}:${seconds}`),
            h(
                'div',
                { class: 'toolbar' },
                h('h1', { style: 'margin: 0; font-size: 24px' }, `Camping gear (${catalog.length} items)`),
                h(
                    'select',
                    { 'aria-label': 'Sort by', onChange: (event) => store.setState({ sort: event.target.value }) },
                    ['Featured', 'Price: low to high', 'Price: high to low', 'Top rated'].map((option) => h('option', { key: option, selected: state.sort === option }, option)),
                ),
            ),
            h(
                'div',
                { class: 'grid' },
                list.map((product) => h(ProductCard, { key: product.id, product, priceTick: state.priceTick })),
            ),
            h('nav', { class: 'pager', 'aria-label': 'Pages' }, Array.from({ length: 7 }, (_, i) => h('a', { href: '#', key: i }, String(i + 1)))),
        ),
    );
}

function Carousel({ state }) {
    const items = recent.map((_, i) => recent[(i + state.carousel) % recent.length]);
    return h(
        'div',
        { class: 'carousel' },
        items.map((product) => h(ProductCard, { key: product.id, product, priceTick: state.priceTick })),
    );
}

function header() {
    const menus = DEPARTMENTS.map((dept) => {
        const links = [];
        for (let l = 0; l < 20; l++) links.push(el('a', { href: '#', text: `${pick(rng, BRANDS)} ${pick(rng, ITEMS)}` }));
        return el('li', {}, el('a', { href: '#', text: dept }), el('div', { class: 'megamenu' }, links));
    });
    return [
        el('div', { class: 'topbar' }, el('span', { text: 'Free delivery on orders over 50' }), el('span', {}, el('a', { href: '#', text: 'Find a store' }), ' · ', el('a', { href: '#', text: 'Help' }))),
        el(
            'header',
            { class: 'masthead' },
            el('a', { class: 'brand', href: '#', text: NAME }),
            el(
                'form',
                { class: 'search', role: 'search', action: '#' },
                el('select', { name: 'department', 'aria-label': 'Department' }, ['All', ...DEPARTMENTS].map((d) => el('option', { text: d }))),
                el('input', { type: 'search', name: 'q', placeholder: 'Search outdoor gear', 'aria-label': 'Search outdoor gear' }),
                el('button', { type: 'submit' }, icon(ICONS.search)),
            ),
            el('a', { href: '#' }, icon(ICONS.user, 'Account')),
            el('a', { href: '#' }, icon(ICONS.cart, 'Cart (0)')),
        ),
        el('nav', { class: 'mainnav', 'aria-label': 'Departments' }, el('ul', {}, menus)),
    ];
}

const adSlots = [
    { name: 'top', width: 728, height: 90 },
    { name: 'mid', width: 728, height: 90 },
    { name: 'bottom', width: 728, height: 90 },
].map((slot) => ({ ...slot, element: el('div', { class: 'slot', 'data-slot': slot.name }) }));
const widgetSlot = el('div', { class: 'widget-slot' });
const shopRoot = el('div', {});
const carouselRoot = el('div', {});

append(document.body, [
    header(),
    el('div', { class: 'promo' }, el('a', { href: '#' }, el('img', { src: 'img/shop-hero.jpg', width: 1280, height: 400, alt: 'Autumn sale: up to 40% off jackets', fetchpriority: 'high' }))),
    adSlots[0].element,
    el('div', { class: 'crumbs' }, el('a', { href: '#', text: 'Home' }), ' / ', el('a', { href: '#', text: 'Camping' }), ' / ', el('span', { text: 'All camping gear' })),
    shopRoot,
    adSlots[1].element,
    el('h2', { class: 'section-title', text: 'Recently viewed' }),
    carouselRoot,
    widgetSlot,
    adSlots[2].element,
    el(
        'footer',
        { class: 'footer' },
        el(
            'div',
            { class: 'footer-columns' },
            ['Shop', 'Help', 'Stores', 'About', 'Rewards', 'Guides'].map((title) =>
                el('div', {}, el('h4', { text: title }), el('ul', {}, Array.from({ length: 15 }, () => el('li', {}, el('a', { href: '#', text: `${pick(rng, WORDS.PLACES)} ${pick(rng, ['store', 'returns', 'guides', 'events', 'repairs'])}` }))))),
            ),
        ),
        el('p', { class: 'legal', text: `© ${NAME}. Every product, brand and store on this page is invented for browser testing.` }),
    ),
    el('button', { class: 'chat', type: 'button', 'aria-label': 'Chat with us' }, icon(ICONS.comment)),
]);

mount(shopRoot, store, (state) => h(Shop, { state }));
mount(carouselRoot, store, (state) => h(Carousel, { state }));
setInterval(() => store.setState((s) => ({ deal: Math.max(0, s.deal - 1) })), 1000);
setInterval(() => store.setState((s) => ({ priceTick: s.priceTick + 1 })), 5000);
setInterval(() => store.setState((s) => ({ carousel: s.carousel + 1 })), 4000);

startRum();
if (options.botcheck) startBotDefense();
installVendors(['analytics', 'tagManager', 'headerBidding', 'verification', 'identitySync', 'sessionReplay', 'recommendations', 'abTesting'], {
    adSlots,
    nestedAds: options.nested,
    widgetSlot,
    widgetTitle: 'Customers also viewed',
    abSelector: '.product button',
});
const pixels = el('div', { 'aria-hidden': 'true' });
document.body.append(pixels);
addTrackerRequests(options.trackers, pixels);
logPageSize('shopping-grid');
