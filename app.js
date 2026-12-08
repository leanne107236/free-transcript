const form = document.querySelector('#transcript');
const input = document.querySelector('#query');
const label = document.querySelector('#query-label');
const hint = document.querySelector('#hint');
const error = document.querySelector('#error');
const destination = document.querySelector('#destination');

const modes = {
  video: {
    label: 'YouTube 影片網址',
    placeholder: 'https://youtu.be/…',
    hint: '可使用一般影片、Shorts 或直播網址。',
  },
  keyword: {
    label: '影片關鍵字',
    placeholder: '例如：訪談剪輯教學',
    hint: '輸入影片標題或想搜尋的主題。',
  },
  playlist: {
    label: 'YouTube 播放清單網址',
    placeholder: 'https://www.youtube.com/playlist?list=…',
    hint: '可貼上播放清單，或清單內含 list 參數的影片網址。',
  },
};
const drafts = {};
const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be']);
let mode = 'video';

function validate(raw, mode) {
  const value = raw.trim();
  if (!value) throw new Error(`請輸入${modes[mode].label}。`);

  if (mode === 'keyword') {
    if (/^(?:[a-z][a-z\d+.-]*:\/\/|(?:www\.|youtube\.com\/|youtu\.be\/))/i.test(value)) {
      throw new Error('這看起來是網址。請切換到單支影片或播放清單。');
    }
    return value;
  }

  let url;
  try {
    if (/[\s\\\u0000-\u001f\u007f]/.test(value)) throw new Error();
    const withScheme = /^(?:[a-z][a-z\d+.-]*:)/i.test(value) ? value : `https://${value}`;
    if (!/^https?:\/\/[^/]/i.test(withScheme)) throw new Error();
    url = new URL(withScheme);
  } catch {
    throw new Error('請貼上一個完整的 YouTube 網址，每次輸入一個。');
  }
  if (!youtubeHosts.has(url.hostname) || url.port || url.username || url.password) {
    throw new Error('請使用 youtube.com 或 youtu.be 的網址。');
  }

  const shortLink = url.hostname === 'youtu.be';
  const pathVideo = url.pathname.match(shortLink ? /^\/([^/]+)\/?$/ : /^\/(?:shorts|live|embed|v)\/([^/]+)\/?$/);
  const watch = !shortLink && /^\/watch\/?$/.test(url.pathname);
  const video = watch ? url.searchParams.get('v') : pathVideo?.[1];
  const validVideo = /^[A-Za-z0-9_-]{11}$/.test(video ?? '');
  const playlistPage = !shortLink && /^\/playlist\/?$/.test(url.pathname);
  const list = url.searchParams.get('list');
  const validList = /^[A-Za-z0-9_-]{2,}$/.test(list ?? '');

  if (mode === 'playlist') {
    if (validList && (playlistPage || validVideo)) {
      return `https://www.youtube.com/playlist?list=${list}`;
    }
    throw new Error(validVideo ? '這個網址缺少播放清單資訊。請切換到單支影片，或複製整份清單的網址。' : '請貼上含有 list 參數的 YouTube 播放清單網址。');
  }
  if (!validVideo) {
    throw new Error(playlistPage && validList ? '這是播放清單網址，請切換到播放清單。' : '找不到有效的影片 ID。請從影片的「分享」選單重新複製網址。');
  }
  return `https://www.youtube.com/watch?v=${video}`;
}

function clearError() {
  input.removeAttribute('aria-invalid');
  error.textContent = '';
}

form.addEventListener('change', (event) => {
  if (event.target.name !== 'mode') return;
  drafts[mode] = input.value;
  mode = event.target.value;
  const config = modes[mode];
  label.textContent = config.label;
  input.placeholder = config.placeholder;
  input.inputMode = mode === 'keyword' ? 'search' : 'url';
  hint.textContent = config.hint;
  input.value = drafts[mode] ?? '';
  clearError();
});

input.addEventListener('input', clearError);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  let query;
  try {
    query = validate(input.value, mode);
  } catch (err) {
    input.setAttribute('aria-invalid', 'true');
    error.textContent = err.message;
    input.focus();
    return;
  }
  clearError();
  input.value = query;
  const target = new URL('https://lynote.ai/youtube-transcript');
  target.searchParams.set('q', query);
  const link = document.createElement('a');
  link.href = target.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = '重新開啟 Lynote';
  destination.replaceChildren('若新分頁未開啟，可點選', link, '。');
  window.open(target.href, '_blank', 'noopener,noreferrer');
});
