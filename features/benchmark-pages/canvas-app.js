// Canvas app: a map that draws generated tiles on a canvas and pans and zooms for the whole load, like
// map and design apps. Tiles are cached after they're drawn, so panning keeps generating new ones.
// ?readback=<ms> reads a small block of pixels back at that interval, as apps do for hit testing
// (default 1000, 0 = never). ?export=1 also reads the whole canvas as an image each time.
import { intParam, createRng, el, append, pick, between, icon, ICONS, logPageSize, WORDS } from './common.js';

const readback = intParam('readback', 1000);
const exportImage = intParam('export', 0) === 1;
const rng = createRng(8080);
const TILE = 256;
const tiles = new Map();
const places = [];
for (let i = 0; i < 40; i++) {
    places.push({ name: `${pick(rng, WORDS.PLACES)}${pick(rng, ['', ' Mill', ' Green', ' Quay', ' Common'])}`, x: between(rng, -3000, 3000), y: between(rng, -3000, 3000), kind: pick(rng, ['Town', 'Village', 'Park', 'Station', 'Museum', 'Harbor']) });
}

// Deterministic value noise for terrain colors.
function hash(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const top = hash(xi, yi) + (hash(xi + 1, yi) - hash(xi, yi)) * sx;
    const bottom = hash(xi, yi + 1) + (hash(xi + 1, yi + 1) - hash(xi, yi + 1)) * sx;
    return top + (bottom - top) * sy;
}

function drawTile(z, tx, ty) {
    const small = document.createElement('canvas');
    small.width = 64;
    small.height = 64;
    const smallCtx = small.getContext('2d');
    const image = smallCtx.createImageData(64, 64);
    const scale = 2 ** (z - 12);
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
            const wx = (tx * TILE + x * 4) / scale;
            const wy = (ty * TILE + y * 4) / scale;
            const v = noise(wx / 300, wy / 300) * 0.7 + noise(wx / 60, wy / 60) * 0.3;
            const i = (y * 64 + x) * 4;
            if (v < 0.32) {
                image.data.set([150, 190, 225, 255], i);
            } else {
                const g = 170 + v * 60;
                image.data.set([g - 40 + v * 30, g, g - 70, 255], i);
            }
        }
    }
    smallCtx.putImageData(image, 0, 0);
    const tile = document.createElement('canvas');
    tile.width = TILE;
    tile.height = TILE;
    const ctx = tile.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(small, 0, 0, TILE, TILE);
    // Roads: a grid of gently curving lines.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        const offset = hash(tx * 7 + r, ty * 13) * TILE;
        ctx.moveTo(0, offset);
        ctx.bezierCurveTo(TILE / 3, offset + 30 * Math.sin(tx + r), (2 * TILE) / 3, offset - 30 * Math.cos(ty + r), TILE, offset);
        ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, TILE, TILE);
    return tile;
}

const canvas = el('canvas', { 'aria-label': 'Map' });
const placeList = places.map((place) => el('article', {}, el('h3', { text: place.name }), el('div', { class: 'meta', text: `${place.kind} · ${between(rng, 1, 40)} km away · open until ${between(rng, 5, 11)}pm` })));
const layers = ['Terrain', 'Transit', 'Cycling', 'Traffic'].map((name, i) => el('button', { type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false', text: name }));

append(document.body, [
    el(
        'header',
        { class: 'toolbar' },
        el('span', { class: 'brand', text: 'Atlas' }),
        el('form', { class: 'search', role: 'search', action: '#' }, el('input', { type: 'search', name: 'q', placeholder: 'Search places', 'aria-label': 'Search places' }), el('button', { type: 'submit' }, icon(ICONS.search))),
        el('span', {}, icon(ICONS.layers)),
        layers,
    ),
    el('div', { class: 'map' }, el('div', { class: 'places' }, placeList), el('div', { style: 'min-height: 0' }, canvas)),
]);

const ctx = canvas.getContext('2d');
let width = 0;
let height = 0;
function resize() {
    const ratio = devicePixelRatio || 1;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
resize();
addEventListener('resize', resize);

const start = performance.now();
function frame(now) {
    const t = (now - start) / 1000;
    // Pan along a slow loop and switch zoom level every 12 seconds.
    const z = 12 + (Math.floor(t / 12) % 2);
    const scale = 2 ** (z - 12);
    const cx = Math.sin(t / 20) * 2500 * scale;
    const cy = Math.cos(t / 27) * 2500 * scale;
    const left = cx - width / 2;
    const top = cy - height / 2;
    let generated = 0;
    for (let ty = Math.floor(top / TILE); ty * TILE < top + height; ty++) {
        for (let tx = Math.floor(left / TILE); tx * TILE < left + width; tx++) {
            const key = `${z}/${tx}/${ty}`;
            let tile = tiles.get(key);
            if (!tile && generated < 4) {
                tile = drawTile(z, tx, ty);
                tiles.set(key, tile);
                generated++;
            }
            if (tile) ctx.drawImage(tile, tx * TILE - left, ty * TILE - top);
            else {
                ctx.fillStyle = '#e8ede4';
                ctx.fillRect(tx * TILE - left, ty * TILE - top, TILE, TILE);
            }
        }
    }
    ctx.font = '600 13px -apple-system, system-ui, sans-serif';
    for (const place of places) {
        const x = place.x * scale - left;
        const y = place.y * scale - top;
        if (x < -50 || y < -50 || x > width + 50 || y > height + 50) continue;
        ctx.fillStyle = '#c4512b';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1d232b';
        ctx.fillText(place.name, x + 9, y + 4);
    }
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (readback > 0) {
    setInterval(() => {
        // Hit test: read the pixels around the center of the map.
        const ratio = devicePixelRatio || 1;
        ctx.getImageData(Math.floor((width / 2) * ratio), Math.floor((height / 2) * ratio), 16, 16);
        if (exportImage) canvas.toDataURL('image/png');
    }, readback);
}
logPageSize('canvas-app');
