// Video call: the page calls itself over WebRTC, so it needs no camera, microphone or server. Its own
// "camera" is an animated canvas and its "microphone" a generated tone that rises and falls like speech.
// Each extra participant is another pair of peer connections in the page, carrying the same stream and a
// chat data channel. Each tile shows a speaking-level meter, read from an audio analyser on every frame,
// as call apps do.
// ?participants=<count including you> (default 2) &meter=0 to leave out the speaking-level meters.
// Some browsers only connect peers in the same page once the page has camera permission; without it the
// call stays at "connecting" and still runs every WebRTC call up to that point. Browsers that start
// audio only after a tap or click leave the audio silent, and the meters still read it on every frame.
import { intParam, createRng, el, append, pick, personName, icon, ICONS, logPageSize } from './common.js';

const participants = Math.min(9, Math.max(2, intParam('participants', 2)));
const showMeters = intParam('meter', 1) !== 0;
const rng = createRng(6060);
const LINES = ['Can everyone see my screen?', 'The tram figures came in this morning.', 'Let’s move the market item to next week.', 'I’ll send the notes after the call.', 'Sounds good to me.', 'Who is taking the survey results?', 'The footbridge repair is on schedule.', 'Quick question about the budget.'];

const messages = el('div', { class: 'messages', 'aria-live': 'polite' });
const stats = el('span', { class: 'stats', text: 'connecting…' });
const tiles = el('div', { class: 'tiles' });
let audio = null;
try {
    audio = new AudioContext();
} catch {
    // No Web Audio in this browser; the call carries video only.
}

function tile(name, stream, muted) {
    const video = el('video', { autoplay: true, playsinline: true, muted });
    video.muted = muted;
    video.srcObject = stream;
    const level = showMeters ? el('span', { class: 'level', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')) : null;
    tiles.append(el('div', { class: 'tile' }, video, el('span', { class: 'who', text: name }), level));
    return { video, level };
}

// Speaking-level meters: an analyser on each participant's audio, read on every frame.
const meters = [];

function addMeter(stream, level) {
    if (!audio || !level || stream.getAudioTracks().length === 0) return;
    const analyser = audio.createAnalyser();
    analyser.fftSize = 256;
    audio.createMediaStreamSource(stream).connect(analyser);
    meters.push({ analyser, bars: Array.from(level.children), data: new Uint8Array(analyser.frequencyBinCount) });
}

function drawMeters() {
    for (const meter of meters) {
        meter.analyser.getByteFrequencyData(meter.data);
        let sum = 0;
        for (const value of meter.data) sum += value;
        const loudness = sum / meter.data.length / 255;
        meter.bars.forEach((bar, i) => {
            bar.style.transform = `scaleY(${Math.max(0.15, Math.min(1, loudness * (i === 1 ? 6 : 4)))})`;
        });
    }
    requestAnimationFrame(drawMeters);
}

// Local "camera": shapes moving across a canvas. Local "microphone": a tone whose volume rises and falls
// about three times a second, like syllables.
function cameraStream() {
    const canvas = el('canvas', { width: 640, height: 360 });
    const ctx = canvas.getContext('2d');
    let frame = 0;
    setInterval(() => {
        frame++;
        ctx.fillStyle = '#2b4a6b';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#e8c07a';
        ctx.beginPath();
        ctx.arc(320 + 200 * Math.sin(frame / 40), 180 + 80 * Math.cos(frame / 30), 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 28px -apple-system, system-ui, sans-serif';
        ctx.fillText(`Frame ${frame}`, 24, 48);
    }, 33);
    const stream = canvas.captureStream(30);
    if (audio) {
        const tone = audio.createOscillator();
        const voice = audio.createGain();
        const syllables = audio.createOscillator();
        const depth = audio.createGain();
        const destination = audio.createMediaStreamDestination();
        tone.frequency.value = 220;
        voice.gain.value = 0.5;
        syllables.frequency.value = 3;
        depth.gain.value = 0.5;
        syllables.connect(depth).connect(voice.gain);
        tone.connect(voice).connect(destination);
        tone.start();
        syllables.start();
        for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
    }
    return stream;
}

async function connect(local, index, name) {
    const caller = new RTCPeerConnection();
    const callee = new RTCPeerConnection();
    caller.addEventListener('icecandidate', (event) => event.candidate && callee.addIceCandidate(event.candidate).catch(() => {}));
    callee.addEventListener('icecandidate', (event) => event.candidate && caller.addIceCandidate(event.candidate).catch(() => {}));
    const remote = tile(name, null, true);
    callee.addEventListener('track', (event) => {
        remote.video.srcObject = event.streams[0];
        if (event.track.kind === 'audio') addMeter(event.streams[0], remote.level);
    });
    callee.addEventListener('datachannel', (event) => {
        event.channel.addEventListener('message', (message) => {
            messages.append(el('p', {}, el('span', { class: 'from', text: `${name}:` }), message.data));
            messages.scrollTop = messages.scrollHeight;
        });
    });
    const chat = caller.createDataChannel('chat');
    for (const track of local.getTracks()) caller.addTrack(track, local);
    const offer = await caller.createOffer();
    await caller.setLocalDescription(offer);
    await callee.setRemoteDescription(offer);
    const answer = await callee.createAnswer();
    await callee.setLocalDescription(answer);
    await caller.setRemoteDescription(answer);
    let line = index;
    setInterval(() => {
        if (chat.readyState === 'open') chat.send(LINES[line++ % LINES.length]);
    }, 3000 + index * 700);
    return caller;
}

append(document.body, [
    el('header', { class: 'callbar' }, el('span', { class: 'brand', text: 'Huddle' }), el('span', { text: `Weekly planning · ${participants} people` }), stats),
    el(
        'div',
        { class: 'stage' },
        tiles,
        el(
            'aside',
            { class: 'chat' },
            el('h2', { text: 'Chat' }),
            messages,
            el('form', { action: '#' }, el('input', { name: 'message', placeholder: 'Send a message', 'aria-label': 'Message' }), el('button', { type: 'submit', text: 'Send' })),
        ),
    ),
    el(
        'footer',
        { class: 'controls' },
        el('button', { type: 'button', 'aria-label': 'Mute' }, icon(ICONS.mic)),
        el('button', { type: 'button', 'aria-label': 'Camera' }, icon(ICONS.video)),
        el('button', { type: 'button', 'aria-label': 'Share screen' }, icon(ICONS.layers)),
        el('button', { type: 'button', class: 'leave', text: 'Leave' }),
    ),
]);

const local = cameraStream();
addMeter(local, tile('You', local, true).level);
if (showMeters) requestAnimationFrame(drawMeters);
const connections = [];
for (let i = 1; i < participants; i++) connections.push(await connect(local, i, personName(rng)));

// Call apps poll connection stats about once a second.
setInterval(async () => {
    const report = await connections[0].getStats();
    let bytes = 0;
    report.forEach((entry) => {
        if (entry.type === 'outbound-rtp') bytes += entry.bytesSent || 0;
    });
    stats.textContent = `${connections[0].connectionState} · ${Math.round(bytes / 1024)} KB sent · ${pick(rng, ['good', 'good', 'fair'])} connection`;
}, 1000);
logPageSize('webrtc-call');
// Whether the audio runs: browsers that wait for a tap or click leave it suspended, and the meters then
// read silence.
console.log('[benchmark-pages] audio', JSON.stringify({ state: audio ? audio.state : 'none', meters: meters.length }));
