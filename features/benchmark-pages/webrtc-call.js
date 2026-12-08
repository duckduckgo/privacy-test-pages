// Video call: the page calls itself over WebRTC, so it needs no camera, microphone or server. Its own
// "camera" is an animated canvas and its "microphone" a generated tone. Each extra participant is
// another pair of peer connections in the page, carrying the same stream and a chat data channel.
// ?participants=<count including you> (default 2). Some browsers only connect peers in the same page
// once the page has camera permission; without it the call stays at "connecting" and still runs
// every WebRTC call up to that point.
import { intParam, createRng, el, append, pick, personName, icon, ICONS, logPageSize } from './common.js';

const participants = Math.min(9, Math.max(2, intParam('participants', 2)));
const rng = createRng(6060);
const LINES = ['Can everyone see my screen?', 'The tram figures came in this morning.', 'Let’s move the market item to next week.', 'I’ll send the notes after the call.', 'Sounds good to me.', 'Who is taking the survey results?', 'The footbridge repair is on schedule.', 'Quick question about the budget.'];

const messages = el('div', { class: 'messages', 'aria-live': 'polite' });
const stats = el('span', { class: 'stats', text: 'connecting…' });
const tiles = el('div', { class: 'tiles' });

function tile(name, stream, muted) {
    const video = el('video', { autoplay: true, playsinline: true, muted });
    video.muted = muted;
    video.srcObject = stream;
    tiles.append(el('div', { class: 'tile' }, video, el('span', { class: 'who', text: name })));
    return video;
}

// Local "camera": shapes moving across a canvas.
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
    try {
        const audio = new AudioContext();
        const tone = audio.createOscillator();
        const destination = audio.createMediaStreamDestination();
        tone.frequency.value = 220;
        tone.connect(destination);
        tone.start();
        for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
    } catch {
        // No audio in this browser; the call carries video only.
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
        remote.srcObject = event.streams[0];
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
tile('You', local, true);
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
