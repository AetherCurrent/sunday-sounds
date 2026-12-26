'use strict';

const el = id => document.getElementById(id);
const movie = el('film');
const seek = el('seek');
const captions = movie.textTracks[0];
const sharing = el('sharing');
const watch = document.querySelector('link[rel="canonical"]').href;
const invitation = {title: 'Sunday Sounds — Aether Current', text: 'Watch Sunday Sounds, a short film from Vancouver Island.', url: watch};
const snippet = `<div style="position:relative;padding-top:calc(56.25% + 46px)"><iframe src="${watch}?embed=1" title="Sunday Sounds — Aether Current" loading="lazy" allow="fullscreen; web-share; clipboard-write" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`;
const stamp = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

const instructions = el('feedback').textContent;
function feedback(message) {
  el('manual').hidden = true;
  el('feedback').textContent = message;
}

async function copy(value, message) {
  try {
    await navigator.clipboard.writeText(value);
    feedback(message);
  } catch {
    feedback('Clipboard access is unavailable. Copy the selected text below.');
    const field = el('manual');
    field.value = value;
    field.hidden = false;
    field.focus();
    field.select();
  }
}

el('share').onclick = () => {
  movie.pause();
  feedback(instructions);
  sharing.showModal();
};
el('close-share').onclick = () => sharing.close();
el('link').onclick = () => copy(watch, 'Link copied. Paste it into a message or email.');
el('embed').onclick = () => copy(snippet, 'Embed code copied. Paste it into an HTML block on your website.');
el('email').href = 'mailto:?subject=' + encodeURIComponent(invitation.title)
  + '&body=' + encodeURIComponent(invitation.text + '\n\n' + watch);
el('send').hidden = !navigator.share || (navigator.canShare && !navigator.canShare(invitation));
el('send').onclick = async () => {
  try {
    await navigator.share(invitation);
    sharing.close();
  } catch (error) {
    if (error.name !== 'AbortError') feedback('Sharing is unavailable here. Choose Email a friend or Copy link.');
  }
};

function label(id, name) {
  const button = el(id);
  button.title = name;
  button.setAttribute('aria-label', name);
  button.querySelector('span').textContent = name;
}

function update() {
  const now = movie.currentTime;
  const duration = movie.duration || Number(seek.max);
  seek.value = now;
  seek.style.setProperty('--p', (100 * now / duration) + '%');
  el('time').textContent = stamp(now);
  seek.setAttribute('aria-valuetext', stamp(now) + ' of ' + stamp(duration));
}

function playback() {
  // Leave the decoded brand frame in place when the soundtrack ends.
  const paused = movie.paused || movie.ended;
  label('play', paused ? 'Play' : 'Pause');
  el('play').querySelector('path').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 3h5v18H5zM14 3h5v18h-5z');
  update();
}

function warning(message) {
  el('error').textContent = message;
  el('error').hidden = false;
}

async function start() {
  try {
    await movie.play();
    el('error').hidden = true;
  } catch (e) {
    if (e.name !== 'AbortError') warning('The film could not play. Please reload the page and try again.');
  }
}

function toggle() {
  if (movie.paused || movie.ended) start();
  else movie.pause();
}

el('replay').onclick = () => { movie.currentTime = 0; start(); };
el('play').onclick = movie.onclick = toggle;
function jump(time) {
  if (!movie.readyState) movie.preload = 'metadata';
  movie.currentTime = time;
  update();
}
seek.oninput = () => jump(Number(seek.value));
el('mute').onclick = () => { movie.muted = !movie.muted; };
function sound() {
  label('mute', movie.muted ? 'Unmute' : 'Mute');
  el('waves').setAttribute('d', movie.muted ? 'M16 9l6 6m-6 0 6-6' : 'M16 9q3 3 0 6M19 5.5q6 6.5 0 13');
}

function captionState() {
  el('cc').setAttribute('aria-pressed', String(captions.mode === 'showing'));
}
movie.textTracks.onchange = captionState;
el('cc').onclick = () => {
  captions.mode = captions.mode === 'showing' ? 'disabled' : 'showing';
  captionState();
};
movie.querySelector('track').onerror = () => warning('The English captions could not load.');

el('fs').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await el('cinema').requestFullscreen();
    else if (movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
    else throw new Error();
  } catch {
    warning('Full screen is unavailable in this browser.');
    setTimeout(() => { el('error').hidden = true; }, 2500);
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  label('fs', full ? 'Exit full screen' : 'Full screen');
  el('fs').querySelector('path').setAttribute('d', full ?
    'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3' : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
});

function metadata() {
  seek.max = movie.duration;
  el('length').textContent = ' / ' + stamp(movie.duration);
  update();
}
movie.onloadedmetadata = metadata;
if (movie.readyState >= 1) metadata();
movie.ontimeupdate = movie.onseeked = update;
movie.onplaying = movie.onseeking = () => { el('poster').hidden = true; };
movie.onplay = movie.onpause = movie.onended = playback;
movie.onvolumechange = sound;
movie.onerror = () => warning('The film could not load. Please reload the page and try again.');
if (movie.error) movie.onerror();

document.addEventListener('keydown', e => {
  if (sharing.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('a')) return;
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    toggle();
    return;
  }
  const action = {k: 'play', r: 'replay', m: 'mute', c: 'cc', f: 'fs'}[e.key.toLowerCase()];
  if (action && !e.repeat) {
    e.preventDefault();
    el(action).click();
    return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    jump(Math.max(0, Math.min(Number(seek.max), movie.currentTime + (e.key === 'ArrowLeft' ? -5 : 5))));
  }
});
playback();
sound();
captionState();
