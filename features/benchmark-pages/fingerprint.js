// Browser fingerprinting the way ad verification, bot detection and fraud scripts do it. Each part
// reads APIs that anti-fingerprinting protections wrap or change: canvas and WebGL readback, audio
// rendering, font measurement, and navigator, screen and storage properties.

const FONTS = [
    'Arial', 'Arial Black', 'Avenir', 'Bahnschrift', 'Baskerville', 'Calibri', 'Cambria', 'Candara', 'Comic Sans MS', 'Consolas',
    'Constantia', 'Corbel', 'Courier New', 'Didot', 'Franklin Gothic', 'Futura', 'Garamond', 'Georgia', 'Gill Sans', 'Helvetica',
    'Helvetica Neue', 'Hoefler Text', 'Impact', 'Lucida Console', 'Lucida Grande', 'Menlo', 'Monaco', 'MS Gothic', 'Noto Sans', 'Optima',
    'Palatino', 'Roboto', 'Segoe UI', 'Source Sans Pro', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Ubuntu', 'Verdana', 'Zapfino',
];

export function hashString(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16);
}

function canvasPrint() {
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = '16px Arial';
    ctx.fillStyle = '#f60';
    ctx.fillRect(100, 1, 62, 20);
    ctx.fillStyle = '#069';
    ctx.fillText('Cwm fjordbank glyphs vext quiz, 😃', 2, 15);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
    ctx.fillText('Cwm fjordbank glyphs vext quiz, 😃', 4, 17);
    ctx.globalCompositeOperation = 'multiply';
    for (const [color, x] of [['#f2f', 40], ['#2ff', 80], ['#ff2', 60]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, 40, 30, 0, Math.PI * 2);
        ctx.fill();
    }
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 16) sum = (sum + pixels[i] * (i + 1)) % 1000000007;
    return { image: hashString(canvas.toDataURL()), pixels: sum };
}

function webglPrint() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    const info = {
        vendor: gl.getParameter(gl.VENDOR),
        renderer: gl.getParameter(gl.RENDERER),
        version: gl.getParameter(gl.VERSION),
        shading: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
        extensions: gl.getSupportedExtensions(),
        limits: [gl.MAX_TEXTURE_SIZE, gl.MAX_VIEWPORT_DIMS, gl.MAX_RENDERBUFFER_SIZE, gl.MAX_VERTEX_ATTRIBS, gl.MAX_VARYING_VECTORS, gl.ALIASED_LINE_WIDTH_RANGE].map((p) => String(gl.getParameter(p))),
    };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    if (debug) {
        info.unmaskedVendor = gl.getParameter(debug.UNMASKED_VENDOR_WEBGL);
        info.unmaskedRenderer = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    }
    gl.clearColor(0.2, 0.4, 0.6, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const pixel = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    info.pixel = Array.from(pixel);
    return info;
}

async function audioPrint() {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) return null;
    const context = new Offline(1, 5000, 44100);
    const oscillator = context.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = 10000;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -50;
    compressor.knee.value = 40;
    compressor.ratio.value = 12;
    compressor.attack.value = 0;
    compressor.release.value = 0.25;
    oscillator.connect(compressor);
    compressor.connect(context.destination);
    oscillator.start(0);
    const buffer = await context.startRendering();
    const data = buffer.getChannelData(0);
    let sum = 0;
    for (let i = 4500; i < 5000; i++) sum += Math.abs(data[i]);
    return sum;
}

function fontPrint() {
    const box = document.createElement('div');
    box.style.cssText = 'position: absolute; left: -9999px; top: 0; visibility: hidden; font-size: 72px; white-space: nowrap';
    const probes = [];
    for (const base of ['monospace', 'sans-serif', 'serif']) {
        for (const font of [null, ...FONTS]) {
            const span = document.createElement('span');
            span.style.fontFamily = font ? `'${font}', ${base}` : base;
            span.textContent = 'mmmmmmmmmmlli';
            box.append(span);
            probes.push([font, base, span]);
        }
    }
    document.body.append(box);
    const baseline = {};
    const found = new Set();
    for (const [font, base, span] of probes) {
        const size = `${span.offsetWidth}x${span.offsetHeight}`;
        if (!font) baseline[base] = size;
        else if (size !== baseline[base]) found.add(font);
    }
    box.remove();
    return [...found];
}

function environment() {
    const n = navigator;
    return {
        userAgent: n.userAgent,
        platform: n.platform,
        vendor: n.vendor,
        languages: Array.from(n.languages || []),
        hardwareConcurrency: n.hardwareConcurrency,
        deviceMemory: n.deviceMemory,
        maxTouchPoints: n.maxTouchPoints,
        cookieEnabled: n.cookieEnabled,
        webdriver: n.webdriver,
        pdfViewerEnabled: n.pdfViewerEnabled,
        plugins: Array.from(n.plugins || [], (plugin) => plugin.name),
        mimeTypes: Array.from(n.mimeTypes || [], (type) => type.type),
        screen: [screen.width, screen.height, screen.availWidth, screen.availHeight, screen.colorDepth, screen.pixelDepth],
        devicePixelRatio,
        window: [innerWidth, innerHeight, outerWidth, outerHeight],
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        timeZoneOffset: new Date().getTimezoneOffset(),
        media: ['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)', '(pointer: coarse)', '(hover: hover)', '(display-mode: standalone)'].map((query) => matchMedia(query).matches),
    };
}

async function optional(promise) {
    try {
        return await promise;
    } catch {
        return null;
    }
}

/** Collects a full fingerprint. Resolves to a summary object; never prompts for a permission. */
export async function collectFingerprint() {
    const result = { environment: environment(), canvas: canvasPrint(), webgl: webglPrint(), fonts: fontPrint() };
    result.audio = await optional(audioPrint());
    result.storage = await optional(navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : null);
    result.battery = await optional(navigator.getBattery ? navigator.getBattery().then((b) => ({ level: b.level, charging: b.charging })) : null);
    result.permission = await optional(navigator.permissions ? navigator.permissions.query({ name: 'notifications' }).then((p) => p.state) : null);
    result.devices = await optional(navigator.mediaDevices && navigator.mediaDevices.enumerateDevices ? navigator.mediaDevices.enumerateDevices().then((list) => list.map((d) => d.kind)) : null);
    result.id = hashString(JSON.stringify(result));
    return result;
}
