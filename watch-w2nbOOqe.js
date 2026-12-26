'use strict';

const el = id => document.getElementById(id);
const movie = el('film');
const download = el('download');
// Select the delivery format before playback. The shareable file is always the compact MP4.
const hdSource = movie.src;
// GitHub release downloads are octet-stream attachments. Apple browsers
// need the range-served video/mp4 address, including desktop Safari.
const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  || /Macintosh|iPhone|iPad|iPod/.test(navigator.userAgent);
const mp4 = movie.canPlayType('video/mp4; codecs="avc1.640029, mp4a.40.2"');
const webm = movie.canPlayType('video/webm; codecs="vp9, opus"');
const useWebM = !mp4 && !!webm;
if (useWebM) movie.src = new URL('Sunday-Sounds-HD.webm', hdSource).href;
else if (!apple) movie.src = movie.dataset.full;
const streamSource = movie.src;
movie.controls = false;
el('poster').hidden = false;
document.querySelector('.bar').hidden = false;
const seek = el('seek');
const captions = movie.textTracks[0];
const sharing = el('sharing');
const watch = el('cinema').dataset.watch;
const invitation = {title: 'Sunday Sounds', url: watch};
const snippet = `<div style="position:relative;padding-top:calc(56.25% + 46px)"><iframe src="${watch}" title="Sunday Sounds" loading="lazy" allow="fullscreen; web-share; clipboard-write" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`;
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
  if (file) offerFile();
  else feedback(instructions);
  sharing.showModal();
};
el('close-share').onclick = () => sharing.close();
el('link').onclick = () => copy(watch, 'Link copied. Paste it into a message or email.');
el('embed').onclick = () => copy(snippet, 'Embed code copied. Paste it into an HTML block on your website.');
el('email').href = 'mailto:?subject=' + encodeURIComponent(invitation.title)
  + '&body=' + encodeURIComponent(watch);
el('send').hidden = !navigator.share || (navigator.canShare && !navigator.canShare(invitation));
el('send').onclick = async () => {
  try {
    await navigator.share(invitation);
    sharing.close();
  } catch (error) {
    if (error.name !== 'AbortError') feedback('Sharing is unavailable here. Choose Email link or Copy link.');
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
  cinema.classList.toggle('finished', movie.ended);
  label('play', paused ? 'Play' : 'Pause');
  el('play').querySelector('path').setAttribute('d', paused ? 'M6 3v18l15-9z' : 'M5 3h5v18H5zM14 3h5v18h-5z');
  update();
}

function warning(message, media = false) {
  el('problem').textContent = message;
  el('direct').hidden = !media;
  el('error').hidden = false;
}

async function start() {
  el('error').hidden = true;
  try {
    await movie.play();
  } catch (e) {
    if (e.name !== 'AbortError') warning('This viewer could not play the film.', true);
  }
}

function toggle() {
  if (movie.paused || movie.ended) start();
  else movie.pause();
}

const theatre = el('theatre');
const cinema = el('cinema');
const homeLink = el('film-home');
if (document.documentElement.classList.contains('embed')) {
  if (window.self !== window.top) {
    document.documentElement.classList.add('framed');
    homeLink.target = '_blank';
    homeLink.rel = 'noopener';
  }
  movie.poster = movie.dataset.poster;
  theatre.open = true;
} else {
  let returnTo, leaving = false;
  function showFilm() {
    theatre.showModal();
    if (!movie.poster) movie.poster = movie.dataset.poster;
  }
  for (const link of document.querySelectorAll('.watch')) {
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !theatre.showModal) return;
      event.preventDefault();
      returnTo = link;
      homeLink.href = location.href;
      history.pushState({aetherFilm: true}, '', new URL(watch).pathname);
      showFilm();
      // iPhone's native player can enter full screen on play before metadata
      // is available. Other browsers need the request in this same click.
      const nativeVideo = !document.fullscreenEnabled && !!movie.webkitEnterFullscreen &&
        /iPhone|iPod/.test(navigator.userAgent);
      movie.playsInline = !nativeVideo;
      start();
      if (!nativeVideo) toggleScreen();
    };
  }
  function leaveFilm(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (leaving) return;
    leaving = true;
    movie.pause();
    history.back();
  }
  homeLink.onclick = el('leave').onclick = theatre.oncancel = leaveFilm;
  window.addEventListener('popstate', async () => {
    leaving = false;
    if (history.state?.aetherFilm) {
      // Forward restores the player without starting sound on a history traversal.
      if (!theatre.open) showFilm();
      return;
    }
    if (!theatre.open) return;
    movie.pause();
    if (sharing.open) sharing.close();
    if (document.fullscreenElement === cinema) await toggleScreen();
    if (!history.state?.aetherFilm) theatre.close();
  });
  theatre.onclose = () => {
    if (theatre.open) return;
    movie.pause();
    movie.playsInline = true;
    returnTo?.focus({preventScroll: true});
  };
}

el('replay').onclick = () => { movie.currentTime = 0; start(); };
el('play').onclick = movie.onclick = toggle;
el('poster').onclick = start;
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
const track = movie.querySelector('track');
el('cc').onclick = async () => {
  // The GitHub release does not support CORS. Load the small caption track independently.
  if (!track.hasAttribute('src')) {
    el('cc').disabled = true;
    try {
      const response = await fetch(track.dataset.src);
      if (!response.ok) throw new Error();
      track.src = URL.createObjectURL(new Blob([await response.text()], {type: 'text/vtt'}));
    } catch {
      warning('The English captions could not load.');
      return;
    } finally {
      el('cc').disabled = false;
    }
  }
  captions.mode = captions.mode === 'showing' ? 'disabled' : 'showing';
  captionState();
};
movie.querySelector('track').onerror = () => warning('The English captions could not load.');

async function toggleScreen() {
  try {
    if (document.fullscreenElement === cinema) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await cinema.requestFullscreen();
    else if (movie.webkitEnterFullscreen) movie.webkitEnterFullscreen();
    else throw new Error();
  } catch {
    if (!theatre.open || !el('error').hidden) return;
    const message = 'Full screen is unavailable in this browser.';
    warning(message);
    setTimeout(() => {
      if (el('problem').textContent === message) el('error').hidden = true;
    }, 2500);
  }
}
el('fs').onclick = toggleScreen;
document.addEventListener('fullscreenchange', () => {
  const full = document.fullscreenElement === cinema;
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
movie.onerror = () => warning('This viewer could not load the film.', true);
if (movie.error) movie.onerror();

document.addEventListener('keydown', e => {
  if (!theatre.open || sharing.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('a')) return;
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

// A file share uses only the MP4. Keep the second tap as the native share gesture.
const fileShare = el('file-share');
const prepareLabel = fileShare.textContent;
let file, localURL, pending;
async function prepare() {
  if (file) return file;
  if (!pending) pending = fetch(hdSource).then(async response => {
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('video/mp4')) throw new Error();
    const data = await response.blob();
    if (data.size !== Number(movie.dataset.shareBytes)) throw new Error();
    file = new File([data], 'Sunday-Sounds.mp4', {type: 'video/mp4'});
    localURL = URL.createObjectURL(file);
    download.href = localURL;
    return file;
  }).finally(() => { pending = null; });
  return pending;
}

function offerFile() {
  const canSend = !!navigator.share && !!navigator.canShare?.({files: [file]});
  fileShare.hidden = !canSend;
  download.hidden = canSend;
  fileShare.textContent = 'Send video file';
  feedback(canSend ? 'Tap Send video file and choose Messages. Only the MP4 will be attached.'
    : 'Save the MP4, then attach it to your message.');
}
fileShare.onclick = async () => {
  if (file) {
    try {
      await navigator.share({files: [file]});
      sharing.close();
    } catch (error) {
      if (error.name === 'AbortError') return;
      feedback('Save the MP4, then attach it to your message.');
      download.hidden = false;
    }
    return;
  }
  fileShare.disabled = true;
  fileShare.textContent = 'Preparing video…';
  feedback('Keep this window open while the video downloads.');
  try {
    await prepare();
    offerFile();
  } catch {
    feedback('The file could not be downloaded. Check your connection and try again.');
    fileShare.textContent = prepareLabel;
  } finally {
    fileShare.disabled = false;
  }
};

// An explicit local playback option for viewers that refuse to stream embedded video.
const direct = el('direct');
if (useWebM) direct.textContent = 'Load WebM file';
const directLabel = direct.textContent;
direct.onclick = async () => {
  direct.disabled = true;
  direct.textContent = 'Loading video…';
  try {
    if (useWebM) {
      const response = await fetch(streamSource);
      if (!response.ok) throw new Error();
      movie.src = URL.createObjectURL(await response.blob());
    } else {
      await prepare();
      movie.src = localURL;
    }
    el('poster').hidden = true;
    el('error').hidden = true;
    movie.load();
    await start();
  } catch {
    warning('Download failed. Check your connection and try again.', true);
  } finally {
    direct.disabled = false;
    direct.textContent = directLabel;
  }
};
