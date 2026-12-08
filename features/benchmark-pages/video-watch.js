// Video watch page: a video site's page for one video. The player plays a 10-second 720p clip on a loop,
// muted (browsers only autoplay muted video), and moves its progress bar on every frame while it plays.
// A client-side app renders the chapters, which follow the playback, and an up-next list from a catalog
// of videos held in memory. Real-user monitoring runs from the site's own domain, and the player reports
// watch time to it. Tracker scripts start analytics, a tag manager, header bidding (which fills 3 ad
// slots with cross-site frames), ad verification, identity syncing and A/B testing in browsers that
// don't block them.
// ?players=<videos playing at once> (1; the others play as short previews under the video)
// &autoplay=0 to leave every video paused on its poster &trackers=<requests> (18)
// &catalog=<videos in memory> (600) &comments (40)
import { intParam, createRng, el, append, pick, between, icon, ICONS, headline, paragraphText, addTrackerRequests, logPageSize, WORDS } from './common.js';
import { h, mount, createStore } from './framework.js';
import { installVendors } from './vendors.js';
import { startRum } from './firstparty.js';
import { comments } from './news-layout.js';

const options = {
    players: Math.min(9, Math.max(1, intParam('players', 1))),
    autoplay: intParam('autoplay', 1),
    trackers: intParam('trackers', 18),
    catalog: Math.max(20, intParam('catalog', 600)),
    comments: intParam('comments', 40),
};
const rng = createRng(4242);
const NAME = 'Pellow';
const CHANNEL = 'Corrow Valley Outdoors';
const TITLE = 'Dusk over Corrow Valley: the river at last light';
const CLIP = 'video/clip-720p.mp4';
const POSTER = 'video/clip-poster.jpg';
const CHAPTERS = ['Dusk over the valley', 'Clouds coming in', 'The river at low light', 'Birds heading home', 'Last light on the hills'];
const CHAPTER_SECONDS = 2;
const PLAY = 'M8 5v14l11-7z';
const PAUSE = 'M6 5h4v14H6zm8 0h4v14h-4z';
const VOLUME_OFF = 'M3 9v6h4l5 5V4L7 9H3zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z';
const FULLSCREEN = 'M4 4h6v2H6v4H4V4zm10 0h6v6h-2V6h-4V4zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z';
const CHANNEL_KINDS = ['Outdoors', 'Kitchen', 'Workshop', 'Travels', 'Garden', 'Field Notes', 'Rail Films', 'Harbor Cam'];

function compact(value) {
    if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
    return String(value);
}

function clock(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const rest = String(total % 60).padStart(2, '0');
    return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

function age(days) {
    const [count, unit] = days < 7 ? [days, 'day'] : days < 30 ? [Math.floor(days / 7), 'week'] : days < 365 ? [Math.floor(days / 30), 'month'] : [Math.floor(days / 365), 'year'];
    return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

// The catalog the app keeps in memory: videos with their stats, tags, chapters and descriptions, as a
// video site's client-side state holds them.
function makeCatalog(count) {
    const videos = [];
    for (let i = 0; i < count; i++) {
        videos.push({
            id: `v${i}`,
            title: headline(rng),
            channel: `${pick(rng, WORDS.PLACES)} ${pick(rng, CHANNEL_KINDS)}`,
            views: between(rng, 120, 4800000),
            days: between(rng, 1, 2000),
            seconds: between(rng, 45, 3600),
            image: (i % 8) + 1,
            tags: Array.from({ length: 6 }, () => pick(rng, WORDS.PLACES).replace(/ /g, '')),
            chapters: Array.from({ length: between(rng, 0, 8) }, (_, c) => ({ at: c * 60, title: headline(rng) })),
            description: paragraphText(rng, 2, 4),
        });
    }
    return videos;
}

const catalog = makeCatalog(options.catalog);
const store = createStore({ chapter: 0, autoplayNext: true });
let blocked = 0;

function startPlayback(video) {
    if (!options.autoplay) return;
    video.play().catch(() => blocked++);
}

function videoElement(src, poster, attrs) {
    const video = el('video', { src, poster, preload: options.autoplay ? 'auto' : 'metadata', playsinline: true, loop: true, ...attrs });
    // The muted attribute only sets the default; autoplay rules check the property.
    video.muted = true;
    return video;
}

function Chapters({ state }) {
    return h(
        'div',
        { class: 'chapters' },
        CHAPTERS.map((title, i) =>
            h(
                'button',
                { key: i, type: 'button', class: i === state.chapter ? 'chapter current' : 'chapter', onClick: () => (main.currentTime = i * CHAPTER_SECONDS) },
                h('span', { class: 'at' }, clock(i * CHAPTER_SECONDS)),
                title,
            ),
        ),
    );
}

function UpNextCard({ video, index }) {
    return h(
        'a',
        { class: 'next', href: '#', key: video.id },
        h('span', { class: 'thumb' }, h('img', { src: `img/photo-${video.image}.jpg?v=${video.id}`, width: 168, height: 94, alt: '', loading: index < 6 ? 'eager' : 'lazy', decoding: 'async' }), h('span', { class: 'duration' }, clock(video.seconds))),
        h('span', { class: 'meta' }, h('span', { class: 'title' }, video.title), h('span', {}, video.channel), h('span', {}, `${compact(video.views)} views · ${age(video.days)}`)),
    );
}

function UpNext({ state }) {
    return h(
        'div',
        { class: 'upnext' },
        h(
            'div',
            { class: 'upnext-head' },
            h('h2', {}, 'Up next'),
            h('label', {}, 'Autoplay', h('input', { type: 'checkbox', checked: state.autoplayNext, onChange: () => store.setState((s) => ({ autoplayNext: !s.autoplayNext })) })),
        ),
        catalog.slice(0, 20).map((video, index) => h(UpNextCard, { key: video.id, video, index })),
    );
}

// The player: the video, a progress bar with what's buffered, and the controls.
const main = videoElement(CLIP, POSTER, { width: 1280, height: 720, 'aria-label': TITLE });
const fill = el('div', { class: 'fill' });
const buffered = el('div', { class: 'buffered' });
const time = el('span', { class: 'time', text: '0:00 / 0:10' });
const playButton = el('button', { type: 'button', 'aria-label': 'Play' }, icon(PLAY));
playButton.addEventListener('click', () => (main.paused ? main.play().catch(() => {}) : main.pause()));
main.addEventListener('play', () => playButton.replaceChildren(icon(PAUSE)));
main.addEventListener('pause', () => playButton.replaceChildren(icon(PLAY)));

// Players move the progress bar on every frame while the video plays, and update the time and the
// current chapter as they change.
let drawing = false;
let lastSecond = -1;
function drawProgress() {
    if (main.duration) {
        fill.style.transform = `scaleX(${main.currentTime / main.duration})`;
        if (main.buffered.length) buffered.style.transform = `scaleX(${main.buffered.end(main.buffered.length - 1) / main.duration})`;
        const second = Math.floor(main.currentTime);
        if (second !== lastSecond) {
            lastSecond = second;
            time.textContent = `${clock(second)} / ${clock(main.duration)}`;
        }
        const chapter = Math.min(CHAPTERS.length - 1, Math.floor(main.currentTime / CHAPTER_SECONDS));
        if (chapter !== store.getState().chapter) store.setState({ chapter });
    }
    drawing = !main.paused;
    if (drawing) requestAnimationFrame(drawProgress);
}
main.addEventListener('playing', () => {
    if (!drawing) {
        drawing = true;
        requestAnimationFrame(drawProgress);
    }
});

const player = el(
    'div',
    { class: 'player' },
    main,
    el('div', { class: 'bar-wrap' }, buffered, fill),
    el(
        'div',
        { class: 'controls' },
        playButton,
        el('button', { type: 'button', 'aria-label': 'Unmute' }, icon(VOLUME_OFF)),
        time,
        el('span', { class: 'spacer' }),
        el('span', { class: 'quality', text: '720p' }),
        el('button', { type: 'button', 'aria-label': 'Full screen' }, icon(FULLSCREEN)),
    ),
);

// Short previews that play at the same time, as feeds of short videos do.
const shorts = [];
for (let i = 1; i < options.players; i++) {
    const preview = videoElement(`${CLIP}?short=${i}`, `${POSTER}?short=${i}`, { width: 160, height: 284, 'aria-label': `Short ${i}` });
    shorts.push({ preview, card: el('a', { class: 'short', href: '#' }, preview, el('span', { class: 'title', text: headline(rng) }), el('span', { class: 'views', text: `${compact(between(rng, 1000, 900000))} views` })) });
}

const AD_SLOTS = [
    ['companion', 300, 250],
    ['below-video', 728, 90],
    ['sidebar', 300, 250],
];
const slots = Object.fromEntries(AD_SLOTS.map(([name]) => [name, el('div', { class: 'slot', 'data-slot': name })]));
const chaptersRoot = el('div', {});
const upNextRoot = el('div', {});

append(document.body, [
    el(
        'header',
        { class: 'masthead video-masthead' },
        el('button', { type: 'button', class: 'menu', 'aria-label': 'Menu' }, icon(ICONS.menu)),
        el('a', { class: 'brand', href: '#', text: NAME }),
        el(
            'form',
            { class: 'search', role: 'search', action: '#' },
            el('input', { type: 'search', name: 'q', placeholder: 'Search videos', 'aria-label': 'Search videos' }),
            el('button', { type: 'submit', 'aria-label': 'Search' }, icon(ICONS.search)),
        ),
        el('a', { href: '#', 'aria-label': 'Upload' }, icon(ICONS.video)),
        el('a', { href: '#', 'aria-label': 'Notifications' }, icon(ICONS.bell)),
        el('a', { href: '#', 'aria-label': 'Account' }, icon(ICONS.user)),
    ),
    el(
        'div',
        { class: 'watch' },
        el(
            'main',
            { class: 'primary' },
            player,
            el('h1', { class: 'video-title', text: TITLE }),
            el(
                'div',
                { class: 'channel-row' },
                el('img', { src: 'img/avatar-3.jpg', width: 40, height: 40, alt: '' }),
                el('div', {}, el('a', { class: 'channel-name', href: '#', text: CHANNEL }), el('div', { class: 'subs', text: '182K subscribers' })),
                el('button', { type: 'button', class: 'subscribe', text: 'Subscribe' }),
                el(
                    'div',
                    { class: 'video-actions' },
                    el('button', { type: 'button' }, icon(ICONS.heart, '12K')),
                    el('button', { type: 'button' }, icon(ICONS.share, 'Share')),
                    el('button', { type: 'button' }, icon(ICONS.bookmark, 'Save')),
                ),
            ),
            shorts.length ? el('section', { class: 'shorts', 'aria-label': 'Shorts' }, el('h2', { text: 'Shorts' }), el('div', { class: 'shorts-row' }, shorts.map((short) => short.card))) : null,
            slots['below-video'],
            el(
                'div',
                { class: 'description' },
                el('div', { class: 'stats', text: `1,204,331 views · ${age(23)}` }),
                el('p', { text: paragraphText(rng, 3, 5) }),
                el('h2', { text: 'Chapters' }),
                chaptersRoot,
                el('p', { text: paragraphText(rng, 2, 4) }),
                el(
                    'p',
                    { class: 'tags' },
                    ['CorrowValley', 'Dusk', 'Timelapse', 'RiverTrail'].map((tag) => el('a', { href: '#', text: `#${tag}` })),
                ),
            ),
            comments(rng, options.comments),
        ),
        el('aside', { class: 'secondary' }, slots.companion, upNextRoot, slots.sidebar),
    ),
]);

mount(chaptersRoot, store, (state) => h(Chapters, { state }));
mount(upNextRoot, store, (state) => h(UpNext, { state }));
startPlayback(main);
for (const short of shorts) startPlayback(short.preview);

// The player reports watch time to the site every 10 seconds.
setInterval(() => {
    if (main.paused) return;
    const quality = main.getVideoPlaybackQuality ? main.getVideoPlaybackQuality() : null;
    const body = JSON.stringify({ video: 'v-main', at: Math.round(main.currentTime), frames: quality && quality.totalVideoFrames, dropped: quality && quality.droppedVideoFrames });
    fetch('./watchtime', { method: 'POST', body, keepalive: true }).catch(() => {});
}, 10000);

startRum();
installVendors(['analytics', 'tagManager', 'headerBidding', 'verification', 'identitySync', 'abTesting'], {
    adSlots: AD_SLOTS.map(([name, width, height]) => ({ name, width, height, element: slots[name] })),
});
const pixels = el('div', { 'aria-hidden': 'true' });
document.body.append(pixels);
addTrackerRequests(options.trackers, pixels);
logPageSize('video-watch');

// Whether the videos played and how many frames they decoded, since browsers differ in what they
// let autoplay.
setTimeout(() => {
    const videos = Array.from(document.getElementsByTagName('video'));
    const qualities = videos.map((video) => (video.getVideoPlaybackQuality ? video.getVideoPlaybackQuality() : null)).filter(Boolean);
    console.log(
        '[benchmark-pages] video',
        JSON.stringify({
            videos: videos.length,
            playing: videos.filter((video) => !video.paused).length,
            blocked,
            decodedFrames: qualities.reduce((sum, quality) => sum + quality.totalVideoFrames, 0),
            droppedFrames: qualities.reduce((sum, quality) => sum + quality.droppedVideoFrames, 0),
        }),
    );
}, 10000);
