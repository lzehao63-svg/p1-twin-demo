import { dot, makeCamera, project } from '../v03/build/geometry.js';
import { floors, planView, viewBounds } from '../p1-three-floors-plan/floors.js';
import { axes, loadSection } from '../p1-three-floors/scene.js';

const $ = id => document.getElementById(id);
const stage = $('map');
const views = [...document.querySelectorAll('[data-view]')];
const floorButtons = [...document.querySelectorAll('[data-floor]')];
const modeButtons = [...document.querySelectorAll('[data-mode]')].filter(button => button.tagName === 'BUTTON');
const controls = [...views, $('in'), $('out'), $('reset')];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const pointers = new Map();
const modes = ['section', '2d'];
const query = new URLSearchParams(location.search);
const initialFloor = query.get('floor')?.toLowerCase();
let floor = Object.hasOwn(floors, initialFloor) ? floors[initialFloor] : floors['1f'];
let mode = modes.includes(query.get('mode')) ? query.get('mode') : 'section';
let model, current, fit, selected = 'full', animation = 0, panMode = false;
let transition, engine, clickStart;
let frame = null;
export const mapEvents = new EventTarget();
export function state() { return { floor, mode, frame }; }
const emit = (type, detail) => mapEvents.dispatchEvent(new CustomEvent(type, { detail }));

export async function locate(floorId, position, span = 56) {
  const next = Object.values(floors).find(candidate => candidate.floorId === floorId);
  if (!next) return false;
  if (next !== floor || !model) await select(next, mode);
  if (next !== floor || !model) return false;
  current.target = [...position];
  current.span = span;
  draw();
  return true;
}

function compose(view) {
  const detail = view === 'equipment';
  const bounds = viewBounds(floor, detail);
  const { heading, pitch } = mode === '2d' ? planView : { heading: 39, pitch: -43 };
  const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
  const camera = makeCamera(bounds, heading, pitch, width, height, detail ? .04 : .075);
  return { heading, pitch, span: camera.orthographicWidth, target: camera.target };
}

function draw() {
  if (animation) return;
  animation = requestAnimationFrame(() => {
    animation = 0;
    if (!model) return;
    model.setCamera(current);
    const width = stage.clientWidth, height = stage.clientHeight;
    const { right, up } = axes(current.heading, current.pitch);
    const target = [...current.target], scale = width / current.span;
    frame = {
      width, height, span: current.span,
      project: model.screen ?? (position => {
        const offset = position.map((value, index) => value - target[index]);
        return [width / 2 + dot(offset, right) * scale, height / 2 - dot(offset, up) * scale];
      }),
    };
    emit('frame', frame);
  });
}

function choose(view) {
  selected = view;
  current = compose(view);
  fit = current.span;
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === view));
  draw();
}

function moveTarget(right, up, horizontal, vertical) {
  current.target = current.target.map((n, i) => n + right[i] * horizontal + up[i] * vertical);
}

function rotate(dx, dy) {
  if (mode === '2d') return;
  current.heading = ((current.heading - dx * .33) % 360 + 360) % 360;
  current.pitch = clamp(current.pitch - dy * .24, -89, -19);
  draw();
}

function pan(dx, dy) {
  const { right, up } = axes(current.heading, current.pitch);
  const metres = current.span / stage.clientWidth;
  moveTarget(right, up, -dx * metres, dy * metres);
  draw();
}

function center() { return [stage.clientWidth / 2, stage.clientHeight / 2]; }

function zoom(factor, anchor = center()) {
  const [cx, cy] = center();
  const next = clamp(current.span / factor, 9, Math.max(680, cx / cy * 570));
  const scale = (current.span - next) / (cx * 2);
  const { right, up } = axes(current.heading, current.pitch);
  moveTarget(right, up, (anchor[0] - cx) * scale, (cy - anchor[1]) * scale);
  current.span = next;
  draw();
}

function point(event) {
  const rect = stage.getBoundingClientRect();
  return [event.clientX - rect.left, event.clientY - rect.top];
}
const middle = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const ignore = event => !model || event.target.closest('.controls,.loading,.hint,.detail,.map-caption');

stage.addEventListener('contextmenu', event => { if (!ignore(event)) event.preventDefault(); });
stage.addEventListener('wheel', event => {
  if (ignore(event)) return;
  event.preventDefault();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1);
  zoom(Math.exp(-clamp(delta, -360, 360) * .00175), point(event));
}, { passive: false });
stage.addEventListener('pointerdown', event => {
  if (ignore(event) || (event.button !== 0 && event.button !== 2) || pointers.size >= 2) return;
  if (!pointers.size) {
    panMode = mode === '2d' || event.button === 2 || event.shiftKey;
    clickStart = event.button === 0 ? point(event) : null;
  } else clickStart = null;
  emit('hover', null);
  pointers.set(event.pointerId, point(event));
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('dragging');
});
stage.addEventListener('pointermove', event => {
  const previous = pointers.get(event.pointerId);
  if (!model) return;
  if (!previous) {
    if (!pointers.size) emit('hover', ignore(event) ? null : point(event));
    return;
  }
  if (clickStart && distance(point(event), clickStart) > 5) clickStart = null;
  const next = point(event);
  pointers.set(event.pointerId, next);
  if (pointers.size === 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
    const then = middle(previous, other), now = middle(next, other);
    zoom(Math.max(1, distance(next, other)) / Math.max(1, distance(previous, other)), then);
    pan(now[0] - then[0], now[1] - then[1]);
    return;
  }
  const dx = next[0] - previous[0], dy = next[1] - previous[1];
  if (panMode) pan(dx, dy);
  else rotate(dx, dy);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, event => {
  pointers.delete(event.pointerId);
  if (!pointers.size) {
    stage.classList.remove('dragging');
    if (type === 'pointerup' && clickStart && distance(point(event), clickStart) <= 5) emit('pick', point(event));
    clickStart = null;
  }
});
stage.addEventListener('pointerleave', () => emit('hover', null));
stage.addEventListener('keydown', event => {
  if (event.target !== stage || !model) return;
  const move = mode === '2d' ? pan : rotate;
  switch (event.key) {
    case 'ArrowLeft': move(-28, 0); break;
    case 'ArrowRight': move(28, 0); break;
    case 'ArrowUp': move(0, -28); break;
    case 'ArrowDown': move(0, 28); break;
    case '+': case '=': zoom(1.25); break;
    case '-': zoom(.8); break;
    case '0': choose(selected); break;
    default: return;
  }
  event.preventDefault();
});
for (const button of views) button.onclick = () => choose(button.dataset.view);
for (const button of floorButtons) button.onclick = () => {
  const next = floors[button.dataset.floor];
  if (floor !== next) select(next, mode);
};
for (const button of modeButtons) button.onclick = () => {
  if (mode !== button.dataset.mode) select(floor, button.dataset.mode);
};
$('in').onclick = () => zoom(1.25);
$('out').onclick = () => zoom(.8);
$('reset').onclick = () => choose(selected);
$('retry').onclick = () => select(floor, mode);

function report(error, signal) {
  if (signal.aborted) return;
  if(mode==='section' && !signal.aborted){
    const failed=model;
    model=null;
    if(failed)queueMicrotask(failed.dispose);
    console.warn('三维不可用，改用二维底图',error);
    queueMicrotask(async()=>{
      if(signal.aborted) return;
      await select(floor,'2d');
      if(mode==='2d' && stage.dataset.ready==='true') $('summary').textContent='三维加载失败 · 已转为 2D';
    });
    return;
  }
  stage.dataset.ready = 'error';
  frame = null;
  emit('change', state());
  $('loading-text').textContent = error?.message || '实时模型加载失败';
  $('loading').hidden = false;
  $('retry').hidden = false;
  pointers.clear();
  stage.classList.remove('dragging');
  if (model) {
    const failed = model;
    model = null;
    queueMicrotask(failed.dispose);
  }
  for (const button of controls) button.disabled = true;
}

function ensureCesium() {
  if (window.Cesium) return Promise.resolve();
  engine ??= new Promise((resolve, reject) => {
    window.CESIUM_BASE_URL = new URL('../../vendor/Cesium/', import.meta.url).href;
    const script = document.createElement('script');
    script.src = new URL('Cesium.js', window.CESIUM_BASE_URL).href;
    script.onload = resolve;
    script.onerror = () => {
      engine = null;
      script.remove();
      reject(new Error('本地三维引擎加载失败'));
    };
    document.head.append(script);
  });
  return engine;
}

async function loadPlan(container, floor, signal) {
  const response = await fetch(floor.plan, { signal });
  if (!response.ok) throw new Error('平面图投影配置读取失败');
  const camera = await response.json();
  const { width, height, orthographicWidth } = camera;
  if (camera.floorId !== floor.floorId || camera.heading_degrees !== planView.heading ||
      camera.pitch_degrees !== planView.pitch || camera.roll_degrees !== 0) {
    throw new Error('底图与楼层投影参数不匹配');
  }
  signal.throwIfAborted();
  const image = new Image();
  image.className = 'plan-image';
  image.alt = '';
  image.width = width;
  image.height = height;
  image.src = floor.planImage.replace('.png','.webp');
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel, { once: true });
  try { await image.decode(); }
  finally { signal.removeEventListener('abort', cancel); }
  signal.throwIfAborted();
  if (image.naturalWidth !== width || image.naturalHeight !== height) {
    throw new Error('底图尺寸与投影参数不匹配');
  }
  container.append(image);
  let x, y, scale;
  return {
    screen(position) {
      const [u, v] = project(camera, position);
      return [x + u * scale, y + v * scale];
    },
    setCamera(state) {
      scale = container.clientWidth * orthographicWidth / (state.span * width);
      const [u, v] = project(camera, state.target);
      x = container.clientWidth / 2 - u * scale;
      y = container.clientHeight / 2 - v * scale;
      image.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    },
    dispose: () => image.remove(),
  };
}

async function select(nextFloor, nextMode) {
  transition?.abort();
  model?.dispose();
  model = null;
  frame = null;
  const previous = current;
  const isSameFloor = floor === nextFloor;
  const relativeScale = previous && fit ? previous.span / fit : 1;
  const controller = new AbortController();
  transition = controller;
  const { signal } = controller;
  const container = document.createElement('div');
  container.className = 'surface';
  $('scene').replaceChildren(container);
  const credits = document.createElement('div');
  $('credits').replaceChildren(credits);

  floor = nextFloor;
  mode = nextMode;
  stage.dataset.floor = floor.level;
  stage.dataset.mode = mode;
  $('qbox').hidden = mode === '2d';
  stage.dataset.quality=mode==='2d'?'plan':'preview';
  stage.dataset.ready = 'false';
  emit('change', state());
  pointers.clear();
  stage.classList.remove('dragging');
  $('loading').hidden = false;
  $('retry').hidden = true;
  $('summary').textContent = mode === '2d' ? '4096 × 3072 轻量底图' : '轻量总览';
  stage.querySelector('.mouse').textContent = mode === '2d' ? '拖拽平移 · 滚轮缩放' : '左键旋转 · 右键平移 · 滚轮缩放';
  stage.querySelector('.touch').textContent = mode === '2d' ? '单指平移 · 双指缩放' : '单指旋转 · 双指平移和缩放';
  $('loading-text').textContent = `正在加载 P1 ${floor.label}`;
  $('quality').disabled=true;
  for (const button of controls) button.disabled = true;
  for (const button of floorButtons) button.setAttribute('aria-pressed', String(button.dataset.floor === floor.level));
  for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  choose(isSameFloor ? selected : 'full');
  if (previous && isSameFloor) {
    current.target.splice(0, 2, ...previous.target.slice(0, 2));
    current.span *= relativeScale;
  }
  const url = new URL(location.href);
  url.searchParams.set('floor', floor.level);
  url.searchParams.set('mode', mode);
  history.replaceState(null, '', url);

  try {
    const activeFloor = floor;
    let opened;
    if (mode === '2d') {
      opened = await loadPlan(container, activeFloor, signal);
    } else {
      await ensureCesium();
      signal.throwIfAborted();
      opened = await loadSection(container, credits, activeFloor, current, {
        signal, overview:true,
        onQuality:q=>{
          if(signal.aborted) return;
          stage.dataset.quality=q;
          $('summary').textContent=({preview:'轻量总览',pending:'准备加载细节',loading:'正在补充分区细节',detail:'分区精细模型',fallback:'细节加载失败 · 保留总览'})[q];
        },
        onProgress: count => { if (!signal.aborted) $('loading-text').textContent = `正在加载 P1 ${activeFloor.label} · 已就绪 ${count} 组`; },
        onError: error => report(error, signal),
      });
    }
    if (signal.aborted) {
      opened.dispose();
      return;
    }
    model = opened;
    $('quality').disabled=false;
    stage.dataset.ready = 'true';
    $('loading').hidden = true;
    for (const button of controls) button.disabled = false;
    if (mode === 'section') $('loading-text').textContent = '';
    draw();
  } catch (error) {
    report(error, signal);
  }
}

new ResizeObserver(() => {
  if (!current || !stage.clientWidth || !stage.clientHeight) return;
  const next = compose(selected).span;
  if (next !== fit) {
    current.span *= next / fit;
    fit = next;
  }
  draw();
}).observe(stage);
select(floor, mode);
