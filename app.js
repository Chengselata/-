const {rooms, preface, closing, poems, themeExcerpt} = window.catalog;
const byId = id => document.getElementById(id);
function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function fillParagraphs(parent, paragraphs) {
  parent.replaceChildren(...paragraphs.map(text => element('p', '', text)));
}
fillParagraphs(byId('intro'), preface);
fillParagraphs(byId('theme-text'), themeExcerpt);
fillParagraphs(byId('farewell'), closing.slice(1));

for (const room of rooms) {
  const link = element('a', 'room-link');
  link.href = '#hall-' + room.n;
  link.append(element('small', '', room.label), element('span', '', room.title));
  byId('room-links').append(link);

  const section = element('section', 'room room-' + room.n);
  section.id = 'hall-' + room.n;
  section.setAttribute('aria-labelledby', 'hall-title-' + room.n);
  const header = element('header', 'room-head');
  const title = element('h2', '', room.title);
  title.id = 'hall-title-' + room.n;
  const details = element('details');
  const prose = element('div', 'prose');
  fillParagraphs(prose, room.intro.slice(1));
  details.append(element('summary', '', '阅读展厅导言'), prose);
  header.append(element('p', 'eyebrow', room.label + ' · ' + room.stage), title, element('p', 'lead', room.intro[0]), details);
  section.append(header);
  const worksByNumber = new Map(room.works.map(work => [work.n, work]));
  const groups = room.groups || [{numbers: room.works.map(work => work.n)}];
  for (const group of groups) {
    const wall = element('section', group.title ? 'display-wall' : '');
    if (group.title) wall.append(element('h3', 'wall-title', group.title));
    const collection = element('div', 'collection');
    collection.dataset.count = group.numbers.length;
    for (const n of group.numbers) {
      const work = worksByNumber.get(n);
      const card = element('button', 'work' + ([33, 37, 40].includes(work.n) ? ' feature' : ''));
      card.type = 'button';
      card.dataset.work = work.n;
      card.id = 'work-' + work.n;
      card.setAttribute('aria-label', '查看《' + work.title + '》');
      const artFrame = element('span', 'art-frame');
      const image = element('img');
      image.src = work.image || work.thumb;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      artFrame.append(image);
      const caption = element('span', 'caption');
      const original = element('span', 'caption-original', work.original);
      original.lang = 'en';
      caption.append(element('strong', '', work.title));
      if (work.original) caption.append(original);
      if (work.medium) caption.append(element('span', 'caption-medium', work.medium));
      caption.append(element('span', 'caption-teaser', work.teaser));
      card.append(artFrame, caption);
      card.addEventListener('click', () => openWork(work, card));
      if (poems[work.n]) {
        const pairing = element('div', 'work-with-poem');
        pairing.append(card);
        const poem = poems[work.n];
        const wall = element('aside', 'poetry');
        wall.append(element('h3', '', poem.title));
        for (const excerpt of poem.items) {
          const verse = element('p', '', excerpt.text);
          verse.lang = excerpt.lang;
          if (excerpt.lang === 'fa') verse.dir = 'rtl';
          const column = element('div', 'verse-column');
          const name = {en:'英语',fr:'法语',fa:'波斯语'}[excerpt.lang];
          column.append(element('span', 'verse-language', name), verse);
          wall.append(column);
        }
        pairing.append(wall);
        collection.append(pairing);
      } else collection.append(card);
    }
    wall.append(collection);
    section.append(wall);
  }
  const next = rooms[room.n];
  const route = element('div', 'next-room');
  const onward = element('a', '', next ? next.label + ' · ' + next.title : '阅读展览结语');
  onward.href = next ? '#hall-' + next.n : '#closing';
  route.append(onward);
  section.append(route);
  byId('rooms').append(section);
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && typeof Element.prototype.animate === 'function' && !reducedMotion.matches) {
  const artworkObserver = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      artworkObserver.unobserve(target);
      if (reducedMotion.matches || target.matches(':focus-within')) continue;
      target.animate(
        [{opacity:.08, transform:'translateY(23px)'}, {opacity:1, transform:'translateY(0)'}],
        {duration:540, delay:Number(target.dataset.entranceDelay), easing:'cubic-bezier(.21,.71,.25,1)', fill:'backwards'}
      );
    }
  }, {rootMargin:'0px 0px 70px 0px',threshold:0});
  for (const collection of document.querySelectorAll('.collection')) {
    collection.querySelectorAll('.work').forEach((card,index) => {
      card.dataset.entranceDelay = String((index % 4) * 44);
      artworkObserver.observe(card);
    });
  }
}

const works = rooms.flatMap(room => room.works);
const viewer = byId('viewer');
const stage = byId('stage');
const photo = byId('work-image');
const tabs = {photo:byId('photo-tab'), angles:byId('angles-tab'), model:byId('model-tab')};
let active;
let opener;
let mode = 'photo';
let angle = 0;
let scale = 1;
let x = 0;
let y = 0;
let pinch = null;
let modelModule;
const pointers = new Map();
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
function openWork(work, from, initialMode = 'photo') {
  active = work;
  if (from) opener = from;
  const room = rooms[work.hall - 1];
  byId('work-room').textContent = room.label + ' · ' + room.title;
  byId('work-title').textContent = work.labelTitle || work.title;
  byId('work-original').textContent = work.original;
  fillParagraphs(byId('work-description'), work.description.split('\n'));
  byId('label-credit').hidden = Boolean(work.officialLabel);
  const meta = byId('work-meta');
  meta.replaceChildren();
  for (const [name, value] of [['作者', work.maker], ['地区与年代', work.originDate || work.date], ['材质', work.medium], ['尺寸', work.size], ['馆藏编号', work.accession]]) {
    if (value) meta.append(element('dt', '', name), element('dd', '', value));
  }
  const link = byId('museum-link');
  link.hidden = !work.url;
  if (work.url) link.href = work.url;
  tabs.angles.hidden = !work.views?.length;
  tabs.model.hidden = !work.solid;
  const idx = works.indexOf(work);
  byId('previous-work').disabled = idx === 0;
  byId('next-work').disabled = idx === works.length - 1;
  setMode(initialMode);
  if (!viewer.open) {
    viewer.showModal();
    byId('close-view').focus();
  }
  viewer.scrollTop = 0;
}
function resetZoom() {
  scale = 1;
  x = y = 0;
  applyView();
}
function applyView() {
  const boxWidth = stage.clientWidth;
  const boxHeight = stage.clientHeight;
  if (photo.naturalWidth && boxHeight) {
    const ratio = Math.min(boxWidth / photo.naturalWidth, boxHeight / photo.naturalHeight);
    const limitX = Math.max(0, (photo.naturalWidth * ratio * scale - boxWidth) / 2);
    const limitY = Math.max(0, (photo.naturalHeight * ratio * scale - boxHeight) / 2);
    x = clamp(x, -limitX, limitX);
    y = clamp(y, -limitY, limitY);
  }
  photo.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  stage.dataset.zoomed = scale > 1;
  byId('zoom-value').value = Math.round(scale * 100) + '%';
  byId('zoom-in').disabled = scale >= 8;
  byId('zoom-out').disabled = scale <= 1;
}
function zoom(value, atX = 0, atY = 0) {
  const next = clamp(value, 1, 8);
  const ratio = next / scale;
  x = atX - (atX - x) * ratio;
  y = atY - (atY - y) * ratio;
  scale = next;
  applyView();
}
function setMode(next) {
  mode = next;
  angle = 0;
  pointers.clear();
  pinch = null;
  stage.dataset.dragging = false;
  for (const [key, button] of Object.entries(tabs)) button.setAttribute('aria-pressed', key === mode);
  byId('photo-pane').hidden = mode === 'model';
  byId('model-pane').hidden = mode !== 'model';
  byId('model-pane').dispatchEvent(new Event('model:dispose'));
  byId('model-pane').replaceChildren();
  byId('angle-controls').hidden = mode !== 'angles';
  if (mode === 'model') {
    showModel();
    return;
  }
  renderPhoto();
}
function renderPhoto() {
  const images = [active.image || active.thumb, ...(active.views || [])];
  photo.src = images[mode === 'angles' ? angle : 0];
  photo.alt = active.title + (mode === 'angles' ? '，馆藏图像 ' + (angle + 1) : '');
  resetZoom();
  const note = byId('image-note');
  note.textContent = mode === 'angles'
    ? '馆方提供的不同视角或局部。可左右拖动切换，放大后可拖动查看细节。'
    : (active.imageNote || (active.image ? '滚轮、双指或按钮缩放，放大后可拖动查看。' : '展览大纲缩略图。可缩放，细节受原图清晰度限制。'));
  if (mode !== 'angles') return;
  const controls = byId('angle-controls');
  controls.replaceChildren();
  for (let i = 0; i < images.length; i++) {
    const btn = element('button', '', String(i + 1));
    btn.type = 'button';
    btn.setAttribute('aria-label', '查看馆藏图像 ' + (i + 1));
    btn.setAttribute('aria-pressed', i === angle);
    btn.addEventListener('click', () => setAngle(i, true));
    controls.append(btn);
  }
}
function setAngle(i, focus = false) {
  const total = active.views.length + 1;
  angle = (i + total) % total;
  renderPhoto();
  if (focus) byId('angle-controls').children[angle]?.focus();
}
function showModel() {
  const pane = byId('model-pane');
  const note = byId('image-note');
  if (active.solid && !active.model) {
    const preview = pane;
    const number = active.n;
    note.textContent = '参照馆藏照片制作的近似模型。拖动旋转或俯仰，滚轮或双指捏合缩放。';
    import('./models.js?v=artifact-studio').then(module => {
      if (mode !== 'model' || active.n !== number || !viewer.open || preview.hidden) return;
      module.mountModel(preview, number).catch(() => { note.textContent = '此浏览器暂时无法显示 3D 模型。'; });
    }).catch(() => { note.textContent = '3D 模型加载失败。'; });
    return;
  }
  if (!active.model) {
    pane.append(element('p', '', '这件展品暂无可用的 3D 模型。'));
    if (active.views?.length) {
      const switcher = element('button', 'cta', '查看馆藏多角度图像');
      switcher.type = 'button';
      switcher.addEventListener('click', () => setMode('angles'));
      pane.append(switcher);
    }
    note.textContent = '提供对应的 GLB 或 glTF 模型后即可启用环绕查看。';
    return;
  }
  const model = element('model-viewer');
  model.setAttribute('src', active.model);
  model.setAttribute('alt', active.title + '的三维模型');
  model.setAttribute('camera-controls', '');
  model.setAttribute('touch-action', 'pan-y');
  model.addEventListener('error', () => { note.textContent = '3D 模型加载失败。'; });
  pane.append(model);
  note.textContent = '拖动旋转模型，滚轮或双指调整观看距离。';
  if (!modelModule) {
    modelModule = import('https://cdn.jsdelivr.net/npm/@google/model-viewer@4.1.0/dist/model-viewer.min.js').catch(() => {
      modelModule = undefined;
      if (pane.contains(model)) note.textContent = '3D 查看器暂时无法加载。';
    });
  }
}
for (const [key, button] of Object.entries(tabs)) button.addEventListener('click', () => setMode(key));
byId('close-view').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => {
  byId('model-pane').dispatchEvent(new Event('model:dispose'));
  byId('model-pane').replaceChildren();
  opener?.focus();
});
window.addEventListener('gallery:work', event => {
  const {number, orbit} = event.detail;
  const work = works.find(item => item.n === number);
  if (work) openWork(work, byId('gallery-focus'), orbit && work.solid ? 'model' : 'photo');
});
byId('previous-work').addEventListener('click', () => openWork(works[works.indexOf(active) - 1]));
byId('next-work').addEventListener('click', () => openWork(works[works.indexOf(active) + 1]));
byId('zoom-in').addEventListener('click', () => zoom(scale * 1.35));
byId('zoom-out').addEventListener('click', () => zoom(scale / 1.35));
byId('zoom-reset').addEventListener('click', resetZoom);
photo.addEventListener('load', applyView);
new ResizeObserver(applyView).observe(stage);
stage.addEventListener('wheel', event => {
  event.preventDefault();
  const box = stage.getBoundingClientRect();
  zoom(scale * Math.exp(clamp(-event.deltaY * .002, -.6, .6)), event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
}, {passive:false});
function distance() {
  const [first, second] = pointers.values();
  return Math.hypot(first.x - second.x, first.y - second.y);
}
stage.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointers.size >= 2) return;
  stage.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, {x:event.clientX, y:event.clientY, start:event.clientX, moved:false});
  if (pointers.size === 2) {
    pinch = Math.max(1, distance());
    for (const point of pointers.values()) point.moved = true;
  }
  stage.dataset.dragging = true;
});
stage.addEventListener('pointermove', event => {
  const point = pointers.get(event.pointerId);
  if (!point) return;
  const dx = event.clientX - point.x;
  const dy = event.clientY - point.y;
  point.x = event.clientX;
  point.y = event.clientY;
  if (pointers.size === 2) {
    const next = Math.max(1, distance());
    zoom(scale * next / pinch);
    pinch = next;
  } else if (scale > 1) {
    x += dx;
    y += dy;
    applyView();
  }
});
function stopPointer(event) {
  const point = pointers.get(event.pointerId);
  if (!point) return;
  pointers.delete(event.pointerId);
  pinch = null;
  stage.dataset.dragging = pointers.size > 0;
  const delta = event.clientX - point.start;
  if (event.type === 'pointerup' && mode === 'angles' && scale === 1 && !point.moved && Math.abs(delta) > 40) setAngle(angle + (delta < 0 ? 1 : -1));
}
stage.addEventListener('pointerup', stopPointer);
stage.addEventListener('pointercancel', stopPointer);
stage.addEventListener('lostpointercapture', stopPointer);
stage.addEventListener('dblclick', event => {
  const box = stage.getBoundingClientRect();
  zoom(scale > 1 ? 1 : 2.5, event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2);
});
stage.addEventListener('keydown', event => {
  const move = {ArrowLeft:[40,0], ArrowRight:[-40,0], ArrowUp:[0,40], ArrowDown:[0,-40]}[event.key];
  if (move && scale > 1) {
    x += move[0];
    y += move[1];
    applyView();
  } else if (mode === 'angles' && ['ArrowLeft','ArrowRight'].includes(event.key)) {
    setAngle(angle + (event.key === 'ArrowRight' ? 1 : -1));
  } else if (['+', '=', '-', '0'].includes(event.key)) {
    zoom(event.key === '0' ? 1 : scale * (event.key === '-' ? 1 / 1.35 : 1.35));
  } else return;
  event.preventDefault();
});
