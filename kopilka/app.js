'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
const things = n => plural(n, 'находка', 'находки', 'находок');

const COLORS = { // field and the text that stays readable on it
  red: ['#f2542d', '#24110a'], pink: ['#f8a9c6', '#3d0f23'], blue: ['#2d4bd8', '#ffffff'], yellow: ['#ffc93c', '#33250a'],
  green: ['#1c7350', '#ffffff'], lilac: ['#bda8f5', '#23134f'], sky: ['#8dcdf4', '#0b2c42'], plum: ['#5b2358', '#ffffff'],
};
const ICONS = {
  pot: 'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM1.5 11H3v3H1.5zM21 11h1.5v3H21zM3 7h18v2H3zM10.5 4h3v2h-3z',
  bottle: 'M9 2h6v4H9zM7.5 7h9A2.5 2.5 0 0 1 19 9.5V20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9.5A2.5 2.5 0 0 1 7.5 7zM8 12v5h8v-5z',
  dress: 'M8 2h2l2 3 2-3h2v5l-1.5 4L19 21H5l4.5-10L8 7z',
  bag: 'M8 8V7a4 4 0 0 1 8 0v1h4l1 13H3L4 8zM10 8h4V7a2 2 0 0 0-4 0z',
  house: 'M12 3 2.5 11H5v10h5v-6h4v6h5V11h2.5z',
  gift: 'M3 8h8v3H3zM13 8h8v3h-8zM4 12.5h7V21H4zM13 12.5h7V21h-7zM12 7C9 7 6.5 6 7 4s4-1.5 5 1.5C13 2.5 16.5 2 17 4s-2 3-5 3z',
  plane: 'M21 3 2 10.5l6.5 2.5L16 7l-5.5 7.5V21l3.5-4.5 4 2z',
  book: 'M3 4h5.5c1.5 0 2.8.7 2.8 2v14c-.8-.7-1.8-1-3-1H3zM21 4h-5.5c-1.5 0-2.8.7-2.8 2v14c.8-.7 1.8-1 3-1H21z',
  heart: 'M12 21C5 15.5 2 12 2 8.300A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 10 2.300C22 12 19 15.5 12 21z',
  star: 'M12 2l3 6.5 7 .9-5.2 4.9 1.4 7L12 17.8 5.8 21.300l1.4-7L2 9.400l7-.9z',
};
const UI = {
  back: 'M15.5 3.5 7 12l8.5 8.5 2-2L11 12l6.5-6.5z',
  search: 'M10 3a7 7 0 1 0 4.2 12.600l4.6 4.6 1.6-1.6-4.6-4.600A7 7 0 0 0 10 3zm0 2.200a4.8 4.8 0 1 1 0 9.6 4.8 4.8 0 0 1 0-9.600z',
  more: 'M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  plus: 'M10.5 4h3v6.5H20v3h-6.5V20h-3v-6.5H4v-3h6.5z',
  check: 'M9.5 19 3 12.5l2.2-2.2 4.3 4.3 9.3-9.300L21 7.5z',
  arrow: 'M8.5 3.5 17 12l-8.5 8.5-2-2L13 12 6.5 5.5z',
  image: 'M3 4h18v16H3zM5.5 17h13l-4-6-3 4-2-2.5zM8 7a1.7 1.7 0 1 0 0 3.400A1.7 1.7 0 0 0 8 7z',
};
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${p}"/></svg>`;
const paint = b => { const [c, i] = COLORS[b?.color] || COLORS.lilac; return `style="--c:${c};--i:${i}"`; };
const boardIcon = b => svg(ICONS[b.icon] || ICONS.heart);

const pref = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem('kopilka:' + k);
    localStorage.setItem('kopilka:' + k, v);
  } catch { return null; }
};

/* ---------- State ---------- */
let boards = [], items = [];
let query = '', picking = null, skipped = new Set(), landing = null;
const boardOf = id => boards.find(b => b.id === id);
const inBoard = id => items.filter(i => i.board === id).sort((a, b) => b.at - a.at);
const loose = () => items.filter(i => !boardOf(i.board)).sort((a, b) => a.at - b.at);
const domain = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const label = i => i.title || i.note || domain(i.url) || 'Скриншот';

const saveItem = i => KDB.put('items', i);
const saveBoard = b => KDB.put('boards', b);

/* ---------- Pictures ---------- */
const urls = new Map(); // item id -> object URL of its thumbnail
const toUrl = r => URL.createObjectURL(new Blob([r.buf], { type: r.type }));
const dropUrl = id => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };
let fullUrl = null;

const seen = new IntersectionObserver(list => {
  for (const e of list) if (e.isIntersecting) { seen.unobserve(e.target); loadThumb(e.target); }
}, { rootMargin: '600px' });
async function loadThumb(img) {
  const id = img.dataset.t;
  if (!urls.has(id)) {
    const r = await KDB.get('thumbs', id).catch(() => null);
    if (r && !urls.has(id)) urls.set(id, toUrl(r));
  }
  if (urls.has(id)) img.src = urls.get(id);
}
const thumb = i => i.w ? `<img data-t="${esc(i.id)}" alt="">` : i.pic ? `<img src="${esc(i.pic)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '';

function decode(blob) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(blob), img = new Image();
    img.onload = () => ok({ img, done: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('decode')); };
    img.src = url;
  });
}
async function shrink(img, scale) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
  const out = { type: 'image/jpeg', buf: await blob.arrayBuffer(), w: c.width, h: c.height };
  c.width = c.height = 0; // iOS frees canvas memory only this way
  return out;
}
// Keeps text on screenshots readable, while a photo takes hundreds of kilobytes, not megabytes.
async function setPicture(item, blob) {
  const { img, done } = await decode(blob);
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    const full = await shrink(img, Math.min(1, 1440 / Math.min(w, h), Math.sqrt(16e6 / (w * h))));
    const small = await shrink(img, Math.min(1, 480 / w, Math.sqrt(1.5e6 / (w * h))));
    const next = { ...item, w: full.w, h: full.h };
    delete next.pic;
    await KDB.run(['items', 'images', 'thumbs'], 'readwrite', g => {
      g('images').put({ id: item.id, type: full.type, buf: full.buf });
      g('thumbs').put({ id: item.id, type: small.type, buf: small.buf });
      g('items').put(next);
    });
    delete item.pic;
    Object.assign(item, next);
    dropUrl(item.id);
  } finally { done(); }
}

/* ---------- Adding ---------- */
const newItem = (o = {}) => ({ id: uid(), board: null, title: '', note: '', url: '', at: Date.now(), ...o });
const fullDisk = e => /quota/i.test(e?.name || '');

async function addPictures(files, board) {
  const added = [];
  let bad = 0, n = 0;
  for (const f of files) {
    if (files.length > 1) toast(`Сохраняю ${++n} из ${files.length}…`, null, 60000);
    const it = newItem({ board, at: Date.now() + n });
    try { await setPicture(it, f); items.push(it); added.push(it); }
    catch (e) {
      if (fullDisk(e)) { toast('На телефоне не хватает места'); return added; }
      bad++;
    }
  }
  if (bad) toast(`Не удалось открыть: ${bad}`);
  else if (added.length) toast(`Сохранено: ${things(added.length)}`);
  return added;
}

const cleanUrl = s => {
  s = (s || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z\d+.-]*:/i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch { return null; }
};
function fromText(text) {
  text = text.trim();
  const m = text.match(/https?:\/\/[^\s<>"]+/i);
  if (!m) return !/\s/.test(text) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) && cleanUrl(text) ? { url: cleanUrl(text) } : { note: text };
  const rest = text.replace(m[0], ' ').replace(/\s+/g, ' ').trim();
  return { url: cleanUrl(m[0]) || '', ...(rest.length > 90 ? { note: rest } : { title: rest }) };
}
async function addText(text, board) {
  if (!text.trim()) return [];
  const it = newItem({ board, ...fromText(text) });
  await saveItem(it);
  items.push(it);
  return [it];
}
// New things go straight to sorting, unless they were added from inside a shelf.
function afterAdd(added, board) {
  if (!added.length) return render();
  navigator.storage?.persist?.();
  if (board) return render();
  added.forEach(i => skipped.delete(i.id));
  location.hash === '#/sort' ? render() : go('#/sort');
}

async function pasteClipboard(board) {
  try {
    const files = [];
    let text = '';
    for (const c of await navigator.clipboard.read()) {
      const type = c.types.find(t => t.startsWith('image/'));
      if (type) files.push(await c.getType(type));
      else if (c.types.includes('text/plain')) text += await (await c.getType('text/plain')).text();
      else if (c.types.includes('text/uri-list')) text += await (await c.getType('text/uri-list')).text();
    }
    if (!files.length && !text.trim()) return toast('Буфер обмена пуст');
    $('#sheet').close();
    afterAdd(files.length ? await addPictures(files, board) : await addText(text, board), board);
  } catch { toast('Не получилось прочитать буфер. Вставьте ссылку в поле.'); }
}

async function takeShared() {
  const shared = new URLSearchParams(location.search).get('shared');
  if (shared) history.replaceState(null, '', './' + location.hash);
  if (shared === 'error') toast('Не удалось принять файл');
  const rows = await KDB.all('pending');
  if (!rows.length) return;
  await KDB.run(['pending'], 'readwrite', g => { g('pending').clear(); });
  const added = [];
  for (const r of rows) {
    const text = [...new Set(r.text.map(t => t.trim()).filter(Boolean))].join(' ');
    if (r.files.length) {
      const pics = await addPictures(r.files.map(f => new Blob([f.buf], { type: f.type })), null);
      if (text && pics[0]) { Object.assign(pics[0], fromText(text)); await saveItem(pics[0]); }
      added.push(...pics);
    } else added.push(...await addText(text, null));
  }
  afterAdd(added, null);
}

/* ---------- Deleting, with undo ---------- */
async function removeItems(list) {
  const ids = list.map(i => i.id);
  const kept = await Promise.all(ids.map(async id => [await KDB.get('images', id), await KDB.get('thumbs', id)]));
  await KDB.run(['items', 'images', 'thumbs'], 'readwrite', g => {
    for (const id of ids) for (const s of ['items', 'images', 'thumbs']) g(s).delete(id);
  });
  items = items.filter(i => !ids.includes(i.id));
  ids.forEach(dropUrl);
  toast(`Удалено: ${things(list.length)}`, async () => {
    await KDB.run(['items', 'images', 'thumbs'], 'readwrite', g => {
      list.forEach((i, n) => {
        g('items').put(i);
        if (kept[n][0]) g('images').put(kept[n][0]);
        if (kept[n][1]) g('thumbs').put(kept[n][1]);
      });
    });
    items.push(...list);
    render();
  });
}
async function moveItems(list, board) {
  const before = list.map(i => i.board);
  const set = async vals => {
    list.forEach((i, n) => { i.board = vals[n]; });
    await KDB.run(['items'], 'readwrite', g => { list.forEach(i => g('items').put(i)); });
  };
  await set(list.map(() => board));
  const name = boardOf(board)?.name;
  toast(name ? `На полке «${name}»` : 'Убрано с полки', async () => {
    await set(before);
    list.forEach(i => skipped.delete(i.id));
    render();
  });
}

/* ---------- Toast and sheet ---------- */
let toastTimer;
function toast(text, undo, ms = undo ? 5000 : 2500) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button">Отменить</button>' : ''}`;
  // A modal dialog covers the rest of the page, so show the message inside it.
  ($('#sheet').open ? $('#sheet') : document.body).append(t);
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function sheet(html, wire) {
  const d = $('#sheet');
  document.body.append($('#toast'));
  d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  wire(d);
}
$('#sheet').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#sheet').addEventListener('close', () => document.body.append($('#toast')));

/* ---------- Views ---------- */
const go = h => { location.hash = h; };
const back = () => { const p = location.hash; if (landing === p) go('#/'); else history.back(); };
let shown = null;
const scrolls = {};

function render() {
  const h = location.hash || '#/';
  const [, page, id] = h.split('/');
  if (shown && shown !== h) { scrolls[shown] = scrollY; picking = null; }
  if (fullUrl) { URL.revokeObjectURL(fullUrl); fullUrl = null; }
  const v = $('#view'), changed = shown !== h;
  shown = h;
  const y = changed ? (page ? (scrolls[h] || 0) : scrolls['#/'] || 0) : scrollY;
  $('#add').hidden = true;
  seen.disconnect();
  let tint = null;
  if (page === 'b' && boardOf(id)) { viewBoard(v, boardOf(id)); tint = COLORS[boardOf(id).color]?.[0]; }
  else if (page === 'i' && items.some(i => i.id === id)) viewItem(v, items.find(i => i.id === id));
  else if (page === 'sort') viewSort(v);
  else if (page) return location.replace('#/');
  else viewHome(v);
  v.querySelectorAll('img[data-t]').forEach(i => urls.has(i.dataset.t) ? (i.src = urls.get(i.dataset.t)) : seen.observe(i));
  scrollTo(0, y);
  $('meta[name=theme-color]').content = tint || getComputedStyle(document.body).backgroundColor;
}

const boardTile = b => {
  const list = inBoard(b.id), pics = list.filter(i => i.w || i.pic).slice(0, 3);
  return `<button type="button" class="board" ${paint(b)} data-go="#/b/${esc(b.id)}">
    ${pics.length ? `<div class="fan">${pics.map(i => `<i>${thumb(i)}</i>`).join('')}</div>` : boardIcon(b)}
    <b>${esc(b.name)}</b><span>${list.length ? things(list.length) : 'Пока пусто'}</span></button>`;
};

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (shown === '#/') render(); });
const tip = () => standalone ? ''
  : isIOS ? '<p class="tip"><b>Сначала установите приложение.</b> В Safari нажмите «Поделиться», затем «На экран „Домой“», и дальше открывайте Копилку оттуда. То, что вы сохраните здесь, в браузере, в приложение не перейдёт.</p>'
  : installEvent ? '<div class="tip"><b>Копилку можно установить на телефон.</b> Тогда она появится в меню «Поделиться», и скриншоты можно будет отправлять прямо в неё.<button type="button" class="btn" id="install">Установить</button></div>' : '';

const backupDue = () => items.length >= 20 && Date.now() - (+pref('backup') || 0) > 30 * 864e5;

function viewHome(v) {
  v.innerHTML = `<div class="wrap">
    <div class="top"><h1>Копилка</h1><button type="button" class="icon ${backupDue() ? 'dot' : ''}" id="menu" aria-label="Настройки и копия">${svg(UI.more)}</button></div>
    <div class="search">${svg(UI.search)}<input id="q" type="search" placeholder="Найти среди сохранённого" aria-label="Поиск" value="${esc(query)}" enterkeyhint="search" autocomplete="off"></div>
    <div id="body"></div></div>`;
  $('#add').hidden = false;
  $('#menu').onclick = menuSheet;
  $('#q').oninput = e => { query = e.target.value; homeBody(); };
  homeBody();
}
function homeBody() {
  const b = $('#body'), q = query.trim().toLowerCase();
  if (q) {
    const hit = items.filter(i => [i.title, i.note, i.url, boardOf(i.board)?.name].join(' ').toLowerCase().includes(q)).sort((x, y) => y.at - x.at);
    b.innerHTML = hit.length ? '<div class="wall"></div>' : `<div class="empty">${svg(UI.search)}<b>Ничего не нашлось</b>Поиск смотрит названия, заметки, ссылки и полки. Текст на самих скриншотах он не читает.</div>`;
    if (hit.length) wall(b.firstChild, hit);
  } else {
    const n = loose().length;
    b.innerHTML = `${tip()}${n ? `<button type="button" class="inbox" data-go="#/sort"><span><b>Разложить по полкам</b>${things(n)} без полки</span>${svg(UI.arrow)}</button>` : ''}
      <div class="boards">${boards.map(boardTile).join('')}<button type="button" class="board new" id="newboard">${svg(UI.plus)}Новая полка</button></div>`;
    $('#newboard').onclick = () => boardSheet();
    if ($('#install')) $('#install').onclick = () => { installEvent.prompt(); installEvent = null; render(); };
  }
  b.querySelectorAll('img[data-t]').forEach(i => seen.observe(i));
}

const card = i => {
  const b = boardOf(i.board), on = picking?.has(i.id), site = domain(i.url);
  const pic = i.w || i.pic;
  const ratio = i.w ? Math.max(i.w / i.h, .62) : 1;
  return `<button type="button" class="card ${on ? 'picked' : ''}" data-item="${esc(i.id)}" ${picking ? `aria-pressed="${!!on}"` : ''} aria-label="${esc(label(i))}">
    ${pic ? `<span class="pic" style="aspect-ratio:${ratio}">${thumb(i)}</span>` : `<span class="pic plain" ${b ? paint(b) : ''}><span>${esc(label(i))}</span></span>`}
    ${pic && i.title ? `<span class="cap">${esc(i.title)}${site ? `<small>${esc(site)}</small>` : ''}</span>` : site && (pic || label(i) !== site) ? `<span class="cap"><small>${esc(site)}</small></span>` : ''}
    ${picking ? `<span class="check">${on ? svg(UI.check) : ''}</span>` : ''}</button>`;
};
function wall(el, list) {
  const n = Math.min(5, Math.max(2, Math.floor(el.clientWidth / 210)));
  const cols = Array.from({ length: n }, () => ({ h: 0, html: '' }));
  for (const i of list) {
    const c = cols.reduce((a, b) => b.h < a.h ? b : a);
    c.html += card(i);
    c.h += (i.w ? Math.min(i.h / i.w, 1.61) : i.pic ? 1 : .75) + (i.title ? .3 : .1);
  }
  el.innerHTML = cols.map(c => `<div>${c.html}</div>`).join('');
}

function viewBoard(v, b) {
  const list = inBoard(b.id);
  v.innerHTML = `<header class="head" ${paint(b)}><div>
      <div class="row"><button type="button" class="icon" id="back" aria-label="Назад">${svg(UI.back)}</button>
      <div class="row" style="margin:0">${list.length ? `<button type="button" class="textbtn" id="pick">${picking ? 'Отмена' : 'Выбрать'}</button>` : ''}
      <button type="button" class="icon" id="edit" aria-label="Изменить полку">${svg(UI.more)}</button></div></div>
      <h1>${esc(b.name)}</h1><p>${list.length ? things(list.length) : 'Пока пусто'}</p></div></header>
    <div class="wrap">${list.length ? '<div class="wall"></div>' : `<div class="empty" ${paint(b)}>${boardIcon(b)}<b>Здесь пока ничего нет</b>Нажмите «Добавить», и скриншот или ссылка сразу попадёт на эту полку.</div>`}</div>
    ${picking ? `<div class="bulk row"><button type="button" class="btn main" id="mv">Переложить${picking.size ? ` (${picking.size})` : ''}</button><button type="button" class="btn danger" id="rm">Удалить</button></div>` : ''}`;
  if (list.length) wall(v.querySelector('.wall'), list);
  $('#back').onclick = back;
  $('#edit').onclick = () => boardSheet(b);
  if ($('#pick')) $('#pick').onclick = () => { picking = picking ? null : new Set(); render(); };
  $('#add').hidden = !!picking;
  if (picking) {
    const chosen = () => list.filter(i => picking.has(i.id));
    $('#mv').disabled = $('#rm').disabled = !picking.size;
    $('#mv').onclick = () => sheet(`<h2>На какую полку?</h2><div class="chips" style="margin-top:16px;max-height:none">${chips(null, b.id)}</div>`, d => {
      d.querySelectorAll('[data-to]').forEach(c => { c.onclick = async () => { const l = chosen(); d.close(); picking = null; await moveItems(l, c.dataset.to); render(); }; });
    });
    $('#rm').onclick = async () => { const l = chosen(); picking = null; await removeItems(l); render(); };
  }
}

const chips = (current, except) => boards.filter(b => b.id !== except).map(b =>
  `<button type="button" class="chip" ${paint(b)} data-to="${esc(b.id)}" ${current === null ? '' : `aria-pressed="${b.id === current}"`}>${boardIcon(b)}${esc(b.name)}</button>`).join('');

async function showFull(img, item) {
  if (item.pic) { img.referrerPolicy = 'no-referrer'; img.src = item.pic; return; }
  const r = await KDB.get('images', item.id);
  if (!r || !img.isConnected) return;
  if (fullUrl) URL.revokeObjectURL(fullUrl);
  img.src = fullUrl = toUrl(r);
}

function viewSort(v) {
  const all = loose(), queue = all.filter(i => !skipped.has(i.id)), i = queue[0];
  if (!i) {
    skipped.clear();
    v.innerHTML = `<div class="sort"><div class="stage"><div class="empty">${svg(all.length ? UI.image : ICONS.heart)}<b>${all.length ? 'Остальное подождёт' : 'Всё разложено'}</b>${all.length ? `${things(all.length)} без полки. Вернуться к ним можно с главного экрана.` : 'Новые скриншоты и ссылки появятся здесь.'}</div></div><button type="button" class="btn main" id="home">К полкам</button></div>`;
    $('#home').onclick = () => location.replace('#/');
    return;
  }
  v.innerHTML = `<div class="sort"><div class="row"><button type="button" class="icon" id="back" aria-label="Закончить">${svg(UI.back)}</button>
      <b>${queue.length > 1 ? `Осталось ${queue.length}` : 'Последняя'}</b><button type="button" class="textbtn" id="skip">Позже</button></div>
    <div class="stage">${i.w || i.pic ? `<img id="full" alt="${esc(label(i))}">` : `<div class="plain"><span>${esc(label(i))}</span>${i.url ? `<small class="soft">${esc(domain(i.url))}</small>` : ''}</div>`}</div>
    <div class="chips">${chips(null)}<button type="button" class="chip" id="nb">${svg(UI.plus)}Новая</button><button type="button" class="chip" id="del">Удалить</button></div></div>`;
  if ($('#full')) showFull($('#full'), i);
  $('#back').onclick = () => { skipped.clear(); back(); };
  $('#skip').onclick = () => { skipped.add(i.id); render(); };
  $('#del').onclick = async () => { await removeItems([i]); render(); };
  $('#nb').onclick = () => boardSheet(null, async b => { await moveItems([i], b.id); render(); });
  v.querySelectorAll('[data-to]').forEach(c => { c.onclick = async () => { await moveItems([i], c.dataset.to); render(); }; });
}

function viewItem(v, i) {
  v.innerHTML = `<div class="item"><div class="row"><button type="button" class="icon" id="back" aria-label="Назад">${svg(UI.back)}</button>
      <div class="row" style="margin:0">${navigator.share ? '<button type="button" class="textbtn" id="share">Поделиться</button>' : ''}<button type="button" class="textbtn" id="del">Удалить</button></div></div>
    ${i.w || i.pic ? `<img class="full" id="full" alt="${esc(label(i))}" ${i.w ? `style="aspect-ratio:${i.w}/${i.h}"` : ''}>` : ''}
    <div class="stackv"><button type="button" class="btn main" id="open" ${i.url ? '' : 'hidden'}>Открыть ссылку</button>
      <button type="button" class="btn" id="preview" ${i.url && !i.w && !i.pic ? '' : 'hidden'}>Подтянуть картинку и название</button></div>
    <p class="group">Полка</p><div class="chips" style="max-height:none">${chips(i.board || '')}</div>
    <label>Название<input id="title" value="${esc(i.title)}" placeholder="Например, лимонный пирог" autocomplete="off"></label>
    <label>Заметка<textarea id="note" placeholder="Цена, размер, что понравилось">${esc(i.note)}</textarea></label>
    <label>Ссылка<input id="url" type="url" inputmode="url" value="${esc(i.url)}" placeholder="https://" autocomplete="off" autocapitalize="off"></label>
    <div class="stackv"><button type="button" class="btn" id="photo">${svg(UI.image)}${i.w || i.pic ? 'Заменить картинку' : 'Добавить картинку'}</button></div>
    <p class="soft" style="margin-top:16px">Дата: ${new Date(i.at).toLocaleDateString('ru')}. Изменения сохраняются сами.</p></div>`;
  if ($('#full')) showFull($('#full'), i);
  $('#back').onclick = back;
  $('#del').onclick = async () => { await removeItems([i]); back(); };
  $('#open').onclick = () => open(i.url, '_blank', 'noopener');
  $('#title').oninput = e => { i.title = e.target.value; saveItem(i); };
  $('#note').oninput = e => { i.note = e.target.value; saveItem(i); };
  $('#url').onchange = async e => {
    const u = cleanUrl(e.target.value);
    if (u === null) return toast('Это не похоже на ссылку');
    i.url = u; await saveItem(i); render();
  };
  $('#photo').onclick = () => { const f = $('#onefile'); f.value = ''; f.onchange = async () => {
    if (!f.files[0]) return;
    try { await setPicture(i, f.files[0]); } catch (e) { toast(fullDisk(e) ? 'На телефоне не хватает места' : 'Не удалось открыть картинку'); }
    render();
  }; f.click(); };
  $('#preview').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Ищу…'; const got = await fetchPreview(i); if (got === 'limit') toast('Бесплатный лимит картинок исчерпан. Попробуйте позже или добавьте скриншот.', null, 5000); else if (!got) toast('Сайт не отдал картинку. Можно добавить скриншот.', null, 5000); if (shown === '#/i/' + i.id) render(); };
  if ($('#share')) $('#share').onclick = async () => {
    const data = { title: label(i) };
    if (i.url) data.url = i.url;
    else if (i.w) { const r = await KDB.get('images', i.id); const f = new File([r.buf], 'kopilka.jpg', { type: r.type }); if (navigator.canShare?.({ files: [f] })) data.files = [f]; }
    else data.text = i.note;
    navigator.share(data).catch(() => {});
  };
  v.querySelectorAll('[data-to]').forEach(c => { c.onclick = async () => { await moveItems([i], i.board === c.dataset.to ? null : c.dataset.to); render(); }; });
}

// A page cannot read other sites itself, so the public microlink.io service does it.
// It learns the link, which is why this runs only when a button is pressed.
async function fetchPreview(i) {
  try {
    const res = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(i.url), { signal: AbortSignal.timeout(20000) });
    if (res.status === 429) return 'limit';
    const { status, data } = await res.json();
    if (status !== 'success') return false;
    if (!i.title && data.title) i.title = data.title;
    const src = data.image?.url;
    if (src && /^https:/.test(src)) {
      try { const r = await fetch(src, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw 0; await setPicture(i, await r.blob()); }
      catch { i.pic = src; }
    }
    await saveItem(i);
    return !!src;
  } catch { return false; }
}

/* ---------- Sheets ---------- */
function addSheet(board) {
  const b = boardOf(board);
  sheet(`<h2>${b ? `Добавить на полку «${esc(b.name)}»` : 'Что сохраняем?'}</h2>
    <div class="stackv"><button type="button" class="btn main" id="pics">${svg(UI.image)}Скриншоты из галереи</button>
      ${navigator.clipboard?.read ? '<button type="button" class="btn" id="paste">Вставить скопированное</button>' : ''}</div>
    <form id="linkform"><label>Ссылка или текст<input id="link" placeholder="Вставьте сюда" autocomplete="off" autocapitalize="off" enterkeyhint="done"></label>
      <div class="stackv"><button class="btn">Сохранить</button></div></form>`, d => {
    $('#pics').onclick = () => { const f = $('#files'); f.value = ''; f.onchange = async () => {
      const list = [...f.files];
      d.close();
      if (list.length) afterAdd(await addPictures(list, board), board);
    }; f.click(); };
    if ($('#paste')) $('#paste').onclick = () => pasteClipboard(board);
    $('#linkform').onsubmit = async e => {
      e.preventDefault();
      const t = $('#link').value;
      if (!t.trim()) return $('#link').focus();
      d.close();
      const added = await addText(t, board);
      toast('Сохранено');
      afterAdd(added, board);
    };
  });
}

function boardSheet(b, then) {
  let color = b?.color || Object.keys(COLORS).find(c => !boards.some(x => x.color === c)) || 'lilac';
  let icon = b?.icon || Object.keys(ICONS).find(c => !boards.some(x => x.icon === c)) || 'heart';
  sheet(`<form id="bf"><h2>${b ? 'Изменить полку' : 'Новая полка'}</h2>
    <label>Название<input id="bname" value="${esc(b?.name)}" maxlength="40" placeholder="Например, подарки" autocomplete="off"></label>
    <p class="group">Цвет</p><div class="swatches" id="cs">${Object.entries(COLORS).map(([k, [c]]) => `<button type="button" class="sw" style="--c:${c}" data-k="${k}" aria-label="Цвет ${k}"></button>`).join('')}</div>
    <p class="group">Значок</p><div class="swatches" id="is">${Object.entries(ICONS).map(([k, p]) => `<button type="button" class="sw" data-k="${k}" aria-label="Значок ${k}">${svg(p)}</button>`).join('')}</div>
    <div class="stackv"><button class="btn main">${b ? 'Готово' : 'Создать'}</button>
    ${b && boards[0] !== b ? '<button type="button" class="btn" id="first">Поставить первой</button>' : ''}
    ${b ? '<button type="button" class="btn danger" id="bdel">Удалить полку</button>' : ''}</div></form>`, d => {
    const mark = () => {
      $('#cs').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === color));
      $('#is').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === icon));
    };
    mark();
    $('#cs').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) { color = k; mark(); } };
    $('#is').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) { icon = k; mark(); } };
    $('#bf').onsubmit = async e => {
      e.preventDefault();
      const name = $('#bname').value.trim();
      if (!name) return $('#bname').focus();
      const x = b || { id: uid(), pos: Math.max(0, ...boards.map(y => y.pos)) + 1 };
      Object.assign(x, { name, color, icon });
      await saveBoard(x);
      if (!b) boards.push(x);
      d.close();
      then ? then(x) : render();
    };
    if ($('#first')) $('#first').onclick = async () => {
      b.pos = Math.min(...boards.map(y => y.pos)) - 1;
      boards.sort((x, y) => x.pos - y.pos);
      await saveBoard(b); d.close(); toast(`«${b.name}» теперь первая`); render();
    };
    if ($('#bdel')) $('#bdel').onclick = async () => {
      await KDB.run(['boards'], 'readwrite', g => { g('boards').delete(b.id); });
      boards = boards.filter(x => x !== b);
      d.close();
      // Items keep the shelf id, so they turn up as unsorted, and undo puts them back.
      toast(`Полка «${b.name}» удалена, находки остались без полки`, async () => { await saveBoard(b); boards.push(b); boards.sort((x, y) => x.pos - y.pos); render(); }, 7000);
      location.replace('#/'); render();
    };
  });
}

async function menuSheet() {
  const last = +pref('backup');
  const est = await navigator.storage?.estimate?.().catch(() => null);
  sheet(`<h2>Резервная копия</h2>
    <p style="margin-top:10px">Всё хранится только в этом телефоне: никто больше этого не видит. Но если удалить приложение или потерять телефон, находки пропадут. Раз в месяц сохраняйте копию в «Файлы» или на Google Диск.</p>
    <p class="soft" style="margin-top:10px">${last ? `Последняя копия: ${new Date(last).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}.` : 'Копии ещё нет.'} ${things(items.length)}${est?.usage ? `, занято ${Math.max(1, Math.round(est.usage / 1048576))} МБ` : ''}.</p>
    <div class="stackv"><button type="button" class="btn main" id="mk" ${items.length ? '' : 'disabled'}>Сделать копию</button><button type="button" class="btn" id="load">Восстановить из копии</button></div>
    <p class="soft" style="margin-top:18px">Кнопка «Подтянуть картинку и название» у ссылок отправляет адрес страницы сервису microlink.io. Без нажатия ничего не отправляется.</p>`, d => {
    $('#mk').onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const f = await makeBackup(n => { b.textContent = `Собираю ${n} из ${items.length}…`; });
        b.textContent = 'Сохранить файл'; b.disabled = false;
        // Sharing needs a fresh tap, and the file takes time to build, hence the second press.
        b.onclick = async () => {
          if (isIOS && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { return; } }
          else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
          pref('backup', Date.now()); d.close(); toast('Копия готова'); render();
        };
      } catch { b.textContent = 'Сделать копию'; b.disabled = false; toast('Не получилось собрать копию'); }
    };
    $('#load').onclick = () => { const f = $('#backupfile'); f.value = ''; f.onchange = async () => {
      if (!f.files[0]) return;
      $('#load').disabled = true; $('#load').textContent = 'Восстанавливаю…';
      let msg;
      try { msg = `Восстановлено: ${things(await readBackup(f.files[0]))}`; }
      catch (e) { msg = fullDisk(e) ? 'На телефоне не хватает места' : 'Файл не похож на копию Копилки или повреждён'; }
      await load(); d.close(); toast(msg); render();
    }; f.click(); };
  });
}

/* ---------- Backup: one JSON record per line, so big files never sit in memory whole ---------- */
const b64 = buf => new Promise((ok, fail) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = fail; r.readAsDataURL(new Blob([buf])); });
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
async function makeBackup(progress) {
  const parts = [JSON.stringify({ app: 'kopilka', version: 1, boards }) + '\n'];
  let n = 0;
  for (const item of items) {
    const rec = { item };
    for (const s of ['images', 'thumbs']) { const r = await KDB.get(s, item.id); if (r) rec[s] = { type: r.type, data: await b64(r.buf) }; }
    parts.push(new Blob([JSON.stringify(rec) + '\n']));
    progress(++n);
  }
  const d = new Date(), p = x => String(x).padStart(2, '0');
  return new File(parts, `kopilka-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`, { type: 'application/json' });
}
async function* lines(file) {
  const r = file.stream().getReader(), dec = new TextDecoder();
  let held = [];
  for (;;) {
    const { done, value } = await r.read();
    const bits = (done ? dec.decode() : dec.decode(value, { stream: true })).split('\n');
    held.push(bits[0]);
    for (let k = 1; k < bits.length; k++) { yield held.join(''); held = [bits[k]]; }
    if (done) { if (held.join('').trim()) yield held.join(''); return; }
  }
}
async function readBackup(file) {
  let n = 0, head = false;
  for await (const line of lines(file)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line);
    if (!head) {
      if (o.app !== 'kopilka') throw new Error('format');
      head = true;
      await KDB.run(['boards'], 'readwrite', g => { o.boards.forEach(b => g('boards').put(b)); });
      continue;
    }
    await KDB.run(['items', 'images', 'thumbs'], 'readwrite', g => {
      for (const s of ['images', 'thumbs']) if (o[s]) g(s).put({ id: o.item.id, type: o[s].type, buf: unb64(o[s].data) });
      g('items').put(o.item);
    });
    dropUrl(o.item.id);
    n++;
  }
  if (!head) throw new Error('empty');
  return n;
}

/* ---------- Start ---------- */
async function load() {
  [boards, items] = await Promise.all([KDB.all('boards'), KDB.all('items')]);
  boards.sort((a, b) => a.pos - b.pos);
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) return go(g.dataset.go);
  const c = e.target.closest('[data-item]');
  if (!c) return;
  const id = c.dataset.item;
  if (!picking) return go('#/i/' + id);
  picking.has(id) ? picking.delete(id) : picking.add(id);
  render();
});
const currentBoard = () => { const [, p, id] = location.hash.split('/'); return p === 'b' && boardOf(id) ? id : null; };
$('#add').onclick = () => addSheet(currentBoard());
document.addEventListener('paste', async e => {
  const files = [...e.clipboardData.files].filter(f => f.type.startsWith('image/'));
  const typing = e.target.closest?.('input, textarea');
  if (!files.length && typing) return;
  const text = e.clipboardData.getData('text/plain'), board = currentBoard();
  if (!files.length && !text.trim()) return;
  e.preventDefault();
  if ($('#sheet').open) $('#sheet').close();
  afterAdd(files.length ? await addPictures(files, board) : await addText(text, board), board);
});
addEventListener('hashchange', () => { if ($('#sheet').open) $('#sheet').close(); render(); });
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width && shown && !shown.startsWith('#/i/')) { width = innerWidth; render(); } });

(async () => {
  history.scrollRestoration = 'manual';
  try {
    await load();
    if (!boards.length && !items.length && !pref('started')) {
      boards = [['Рецепты', 'red', 'pot'], ['Косметика', 'pink', 'bottle'], ['Гардероб', 'blue', 'dress'], ['Сумки', 'yellow', 'bag']]
        // Fixed ids, so restoring a backup on a new phone does not double the starting shelves.
        .map(([name, color, icon], n) => ({ id: 'start-' + icon, name, color, icon, pos: n + 1 }));
      await KDB.run(['boards'], 'readwrite', g => { boards.forEach(b => g('boards').put(b)); });
    }
    pref('started', '1');
  } catch {
    $('#view').innerHTML = '<div class="wrap"><div class="empty"><b>Не удалось открыть хранилище</b>Возможно, включён частный режим браузера. Откройте Копилку в обычном окне.</div></div>';
    return;
  }
  landing = location.hash;
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  takeShared().catch(() => toast('Не удалось принять файл'));
})();
