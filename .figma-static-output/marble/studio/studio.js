// The studio: a panel for designing the world while it runs. So far, the colours of
// the day, stars and ripples; split it into modes when a second subject arrives.
// Plugged in by one line at the end of main.js; nothing else knows about it.
//
// It edits world/day.js's data in memory. Every change is kept in this browser at once,
// so refreshing is safe. "Copy" puts the changed values on the clipboard, to be written
// into world/day.js.

import { format, fromPolar, parse, toPolar } from '../engine/color.js';
import { colorsOf, lighting, momentsAt } from '../engine/day.js';
import { amountControls, baseControls, lightControls, skyControls } from './controls.js';
import * as templates from './templates.js';

const { world, day, clock, camera, invalidate } = window.marble;
const STORE = 'marble-studio';
const BASE = 'day';      // Plain daylight, so this is where base colours are edited.
const names = Object.keys(day.moments);
const titles = { [BASE]: 'Base' };
const wrap = hour => ((hour % 24) + 24) % 24;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

// ── State ──────────────────────────────────────────────────────────────────

const original = JSON.stringify(day);
const history = [];
let tab = BASE;
let section = 'light'; // Remembered while switching moments.

/** Copies values into place, so sliders keep pointing at the right objects. */
function assign(target, values) {
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'object') assign(target[key], value); else target[key] = value;
  }
}
const load = json => assign(day, JSON.parse(json));

function save() {
  // While comparing, the edits are set aside.
  const kept = { original, edited: edited ?? JSON.stringify(day), hour: clock.hour };
  try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* Storage is off. */ }
}

/**
 * Brings back what this browser kept. When the code has changed since, its new values
 * win, but edits to anything else stay.
 */
function restore() {
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(STORE)); } catch { /* Storage is off. */ }
  if (!kept?.edited) return;
  const merge = (now, was, edited) => {
    for (const key of Object.keys(now)) {
      if (typeof now[key] === 'object') merge(now[key], was?.[key], edited?.[key]);
      else if (now[key] === was?.[key] && typeof edited?.[key] === typeof now[key]) now[key] = edited[key];
    }
  };
  merge(day, JSON.parse(kept.original), JSON.parse(kept.edited));
  clock.hour = kept.hour ?? clock.hour;
}

/** Call before a change, so it can be undone as one step. */
function remember() {
  const now = JSON.stringify(day);
  if (history.at(-1) !== now) history.push(now);
}

/** Only what differs from the code, to keep what is pasted into a chat short. */
function changes() {
  const differing = (now, was) => Object.fromEntries(Object.entries(now).flatMap(([key, value]) => {
    if (typeof value !== 'object') return value === was[key] ? [] : [[key, value]];
    const inner = differing(value, was[key]);
    return Object.keys(inner).length ? [[key, inner]] : [];
  }));
  return differing(day, JSON.parse(original));
}

// ── Colour sliders ─────────────────────────────────────────────────────────

// Remembers slider positions a colour cannot express, like the hue of a grey.
const positions = new Map();

function polar(hex, key, hues) {
  const known = positions.get(key);
  if (known?.hex === hex) return known;
  let { l, c, h } = toPolar(parse(hex));
  if (c < 0.002) h = known?.h ?? (hues[0] + hues[1]) / 2;
  while (h < hues[0]) h += 360;
  while (h > hues[1] && h - 360 >= hues[0]) h -= 360;
  const position = { hex, l, c, h };
  positions.set(key, position);
  return position;
}

// ── Elements ───────────────────────────────────────────────────────────────

function el(tag, props = {}, ...children) {
  const { on = {}, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  for (const [type, handler] of Object.entries(on)) node.addEventListener(type, handler);
  node.append(...children);
  return node;
}

const button = (label, title, act) =>
  el('button', { type: 'button', textContent: label, title, ariaLabel: title, on: { click: act } });

/** Calls `move(fraction moved, event)` while a finger drags sideways on `node`. */
function draggable(node, { start = () => {}, move, end = () => {} }) {
  let last = null;
  const stop = e => {
    if (last === null) return;
    last = null;
    end(e);
  };
  node.addEventListener('pointerdown', e => {
    if (e.button) return;
    node.setPointerCapture(e.pointerId);
    last = e.clientX;
    start(e);
  });
  node.addEventListener('pointermove', e => {
    if (last === null) return;
    move((e.clientX - last) / node.clientWidth, e);
    last = e.clientX;
  });
  node.addEventListener('pointerup', stop);
  node.addEventListener('pointercancel', stop);
}

/**
 * A slider dragged from anywhere on it, so a finger never makes it jump.
 * `get`, `set`, `range`, `show`; `track(steps)` gives colours to paint it with; a
 * `neutral` position is marked. `step` is what an arrow key moves, as part of the range.
 */
function slider({ label, range, get, set, show, track, neutral, step = 0.01 }) {
  const thumb = el('i');
  const value = el('output');
  const mark = neutral === undefined ? [] : [el('b')];
  const node = el('div', { className: 'slider', role: 'slider', tabIndex: 0, ariaLabel: label },
    ...mark, thumb, el('span', { textContent: label }), value);
  let raw = 0;
  const change = fraction => {
    const [lo, hi] = range();
    raw += fraction * (hi - lo);
    set(clamp(raw, lo, hi));
    node.refresh();
    save();
    invalidate();
  };
  draggable(node, {
    start() { raw = get(); remember(); settle(); panel.classList.add('sliding'); node.classList.add('active'); },
    move: change,
    end() { panel.classList.remove('sliding'); node.classList.remove('active'); refresh(); },
  });
  node.addEventListener('keydown', e => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    raw = get();
    remember();
    settle();
    change(direction * step);
    refresh();
  });
  node.refresh = () => {
    const [lo, hi] = range(), v = get();
    const share = clamp((v - lo) / (hi - lo), 0, 1);
    thumb.style.left = `${share * 100}%`;
    if (mark.length) mark[0].style.left = `${(neutral - lo) / (hi - lo) * 100}%`;
    value.textContent = show?.(v) ?? '';
    node.ariaValueNow = String(Math.round(share * 100));
    node.ariaValueText = value.textContent || `${Math.round(share * 100)}%`;
    node.style.backgroundImage = track
      ? `linear-gradient(90deg, ${track(Array.from({ length: 13 }, (_, i) => lo + (hi - lo) * i / 12)).join()})`
      : `linear-gradient(90deg, #6a6a6a ${share * 100}%, #3c3c3c 0)`;
  };
  return node;
}

/** One channel of a base colour. All three share one position. */
function colorSlider({ key, label, range, channel }, hues) {
  const now = () => polar(day.base[key], key, hues);
  return slider({
    label, range: () => range, get: () => now()[channel],
    set(v) {
      const position = { ...now(), [channel]: v };
      position.hex = day.base[key] = format(fromPolar(position));
      positions.set(key, position);
    },
    // Hue is painted a little livelier than it is, or pale colours would show nothing.
    track: values => values.map(v => format(fromPolar({
      ...now(), ...(channel === 'h' && { c: Math.max(now().c, 0.05) }), [channel]: v,
    }))),
  });
}

/** Any plain number in the data, painted with what it does to the tone it `shows`. */
function numberSlider({ key, label, range, shows, step = 0.05 }, target, neutral) {
  const moment = day.moments[tab];
  // The slider runs past red, where hues start again from 0.
  const isTint = key === 'hue';
  const get = () => isTint && target[key] < range[0] ? target[key] + 360 : target[key];
  return slider({
    label, neutral, range: () => range, get,
    step: step / (range[1] - range[0]),
    show: v => isTint ? `${Math.round(v % 360)}°` : v.toFixed(2),
    set(v) {
      const snapped = Number((Math.round(v / step) * step).toFixed(2));
      target[key] = isTint ? snapped % 360 : snapped;
    },
    track: shows && (values => {
      const was = target[key];
      const painted = values.map(v => {
        target[key] = v;
        return format(colorsOf(day.base, moment)[shows]);
      });
      target[key] = was;
      return painted;
    }),
  });
}

/** Everything adjustable about one section of the current tab. */
function controlsFor(name) {
  const moment = day.moments[tab];
  if (name === 'time') return [startSlider(tab)];
  if (skyControls[name]) return skyControls[name].map(c => numberSlider(c, day[name]));
  if (name === 'light') {
    return lightControls.map(c => numberSlider(c, moment.light,
      ['brightness', 'depth', 'vividness'].includes(c.key) ? 1 : undefined));
  }
  const amounts = (amountControls[name] ?? []).map(c => numberSlider(c, moment));
  if (tab === BASE && baseControls[name]) {
    const colors = baseControls[name];
    return [...colors.map(c => c.channel
      ? colorSlider(c, colors.find(other => other.key === c.key && other.channel === 'h').range)
      : numberSlider(c, day.base)), ...amounts];
  }
  return amounts;
}

// ── Time ───────────────────────────────────────────────────────────────────

const nextOf = name => day.moments[names[(names.indexOf(name) + 1) % names.length]];
/** Hours a moment lasts before it starts turning into the next one. */
const lasts = name => wrap(nextOf(name).from - day.moments[name].from) - 1;
/**
 * A good hour to judge a moment: early on, as shadows vanish in the middle of the day and
 * night. Stars take a while to come out.
 */
const sample = name => wrap(day.moments[name].from
  + Math.min(name === 'night' && section === 'stars' ? 2.5 : 0.5, lasts(name) / 2));

function nearestMoment(hour) {
  const [from, to, share] = momentsAt(day, hour);
  return share < 0.5 ? from : to;
}

/** Makes sure the moment being edited is the one on screen, unblended. */
function settle() {
  clock.running = false;
  if (wrap(clock.hour - day.moments[tab].from) > lasts(tab)) clock.hour = sample(tab);
}

function startSlider(name) {
  const moment = day.moments[name], next = nextOf(name);
  const back = day.moments[names.at(names.indexOf(name) - 1)];
  const at = hour => {
    const minutes = Math.round(wrap(hour) * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  };
  // Unwrapped hours counted from the moment before, so night can pass midnight.
  return slider({
    label: 'Starts', show: at, get: () => back.from + wrap(moment.from - back.from),
    range: () => [back.from + 1, back.from + wrap(next.from - back.from) - 1],
    set(v) { moment.from = wrap(Math.round(v * 4) / 4); clock.hour = moment.from; },
  });
}

// ── Panel ──────────────────────────────────────────────────────────────────

/** A tiny scene in the colours of a template. */
function thumbnail(base, moment) {
  const tones = colorsOf(base, moment);
  const c = name => format(tones[name]);
  const veil = `fill="${c('shadow')}" opacity="${moment.shadowOpacity}"`;
  const reach = 4;
  const dots = tab === 'night' ? [[8, 9], [60, 7], [66, 30], [5, 33], [50, 5], [19, 5]]
    .map(([x, y]) => `<path d="m${x} ${y - 1.3} 1.3 1.3-1.3 1.3-1.3-1.3z" fill="${c('star')}"/>`).join('') : '';
  return `<svg viewBox="0 0 72 48" aria-hidden="true"><rect width="72" height="48" fill="${c('water')}"/>${dots}
    <path d="M44 38h5l2-3h9l3 3h9v10H42v-7z" fill="${c('cloudBottom')}"/><path d="M42 41h5l2-3h7l3 4v6H42z" fill="${c('cloudTop')}"/>
    <path d="m32 4 20 20-20 20-20-20z" ${veil} transform="translate(${reach} 0)"/>
    <path d="m32 4 20 20-20 20-20-20z" fill="${c('marble')}"/><path d="m32 13 11 11-11 11-11-11z" fill="${c('grass')}"/>
    <path d="m32 18 6 6-6 6-6-6z" ${veil} transform="translate(${reach / 2} 0)"/>
    <path d="m32 18 6 6-6 6-6-6z" fill="${c('marble')}"/><path d="m32 21 3 3-3 3-3-3z" fill="${c('water')}"/></svg>`;
}

const play = button('▶', 'Play the day', () => { clock.running = !clock.running; refresh(); });
const time = el('time');
const undo = button('Undo', 'Undo the last change', () => {
  const now = JSON.stringify(day);
  while (history.at(-1) === now) history.pop();
  if (history.length) load(history.pop());
  save();
  render();
});
const compare = button('Compare', 'Hold to see the saved version', () => {});
let edited = null;
const peek = on => {
  if (on === (edited !== null)) return;
  if (on) { edited = JSON.stringify(day); load(original); } else { load(edited); edited = null; }
  compare.classList.toggle('chosen', on);
  refresh();
};
compare.addEventListener('pointerdown', e => { compare.setPointerCapture(e.pointerId); peek(true); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) compare.addEventListener(type, () => peek(false));

const copy = button('Copy', 'Copy the changes, to paste to Claude', async () => {
  const found = changes();
  let said = 'No changes';
  if (Object.keys(found).length) {
    const text = `Write these values into marble/world/day.js:\n${JSON.stringify(found, null, 1)}`;
    try {
      await navigator.clipboard.writeText(text);
      said = 'Copied';
    } catch {
      prompt('Copy this:', text);
      said = 'Copy';
    }
  }
  copy.textContent = said;
  setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
});
const fold = button('⌄', 'Fold the panel', () => {
  const folded = panel.classList.toggle('folded');
  fold.textContent = folded ? '⌃' : '⌄';
  fold.title = fold.ariaLabel = folded ? 'Unfold the panel' : 'Fold the panel';
});

const needle = el('i');
const strip = el('div', { className: 'strip', role: 'slider', tabIndex: 0, ariaLabel: 'Time of day' }, needle);
const scrub = hour => {
  clock.running = false;
  clock.hour = wrap(hour);
  play.textContent = '▶';
  follow();
  showTime();
  invalidate();
};
draggable(strip, {
  start: e => scrub(clamp((e.clientX - strip.getBoundingClientRect().left) / strip.clientWidth, 0, 0.9999) * 24),
  move: (_, e) => scrub(clamp((e.clientX - strip.getBoundingClientRect().left) / strip.clientWidth, 0, 0.9999) * 24),
});
strip.addEventListener('keydown', e => {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (direction) { e.preventDefault(); scrub(clock.hour + direction / 4); }
});

const tabs = el('nav', { className: 'tabs' }, ...[BASE, ...names.filter(name => name !== BASE)].map(name => {
  const node = button(titles[name] ?? name, titles[name] ?? name, () => {
    tab = name;
    clock.running = false;
    clock.hour = sample(name);
    render();
  });
  node.dataset.name = name;
  return node;
}));
const looks = el('div', { className: 'looks' });
const sections = el('nav', { className: 'sections' });
const sliders = el('div', { className: 'sliders' });
const panel = el('section', { id: 'studio', ariaLabel: 'Studio' },
  el('header', {}, play, time, compare, undo, copy, fold), strip, tabs, looks, sections, sliders);

/** Selects the moment around the current hour. */
function follow() {
  const name = nearestMoment(clock.hour);
  if (tab === name) return;
  tab = name;
  render();
}

/** Rebuilds what depends on the chosen tab. */
function render() {
  const isBase = tab === BASE;
  const coded = JSON.parse(original);
  const moment = day.moments[tab];

  const offered = isBase ? templates.bases : templates.moments[tab] ?? [];
  const target = isBase ? day.base : moment;
  const own = isBase ? coded.base : coded.moments[tab];
  const matches = (values, to) => Object.entries(values).every(([key, value]) =>
    typeof value === 'object' ? matches(value, to[key]) : to[key] === value);
  const { from, ...rest } = own;
  const all = [...offered];
  // The code's own version comes first, unless it is one of the templates.
  if (!all.some(({ values }) => matches(values, own))) all.unshift({ name: 'Saved', values: rest });
  looks.replaceChildren(...all.map(({ name, values }) => {
    const node = el('button', { type: 'button', on: { click() {
      remember();
      settle();
      assign(target, values);
      save();
      refresh();
    } } });
    node.refresh = () => {
      node.innerHTML = isBase ? thumbnail({ ...day.base, ...values }, moment) : thumbnail(day.base, { ...moment, ...values });
      node.append(el('span', { textContent: name }));
      node.classList.toggle('chosen', matches(values, target));
    };
    return node;
  }));

  const choices = isBase ? ['ripples', ...Object.keys(baseControls), 'clouds', 'shadow', 'time']
    : ['light', ...(tab === 'night' ? ['stars'] : []), 'clouds', 'shadow', 'time'];
  const current = choices.includes(section) ? section : choices[0];
  sections.replaceChildren(...choices.map(name => {
    const node = button(name, name, () => {
      section = name;
      if (name === 'stars') { clock.running = false; clock.hour = sample(tab); }
      render();
    });
    node.classList.toggle('chosen', name === current);
    return node;
  }));
  sliders.replaceChildren(...controlsFor(current));
  sliders.scrollTop = 0;
  for (const node of tabs.children) node.classList.toggle('chosen', node.dataset.name === tab);
  for (const nav of [tabs, sections]) nav.querySelector('.chosen').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  refresh();
}

function showTime() {
  const minutes = Math.floor(clock.hour * 60);
  time.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  strip.ariaValueText = time.textContent;
  needle.style.left = `${clock.hour / 24 * 100}%`;
}

/** Brings the panel and the world up to date with the data. */
function refresh() {
  showTime();
  play.textContent = clock.running ? '❚❚' : '▶';
  play.title = play.ariaLabel = clock.running ? 'Pause the day' : 'Play the day';
  // The day at a glance: marble above, water below.
  const hours = Array.from({ length: 49 }, (_, i) => lighting(day, i / 2).tones);
  const across = tone => hours.map(tones => format(tones[tone])).join();
  strip.style.backgroundImage = `linear-gradient(90deg, ${across('marble')}), linear-gradient(90deg, ${across('water')})`;
  for (const node of [...sliders.children, ...looks.children]) node.refresh();
  if (clock.running) requestAnimationFrame(tick);
  invalidate();
}

let ticking = false;
function tick() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    if (!clock.running) return;
    showTime();
    follow();
    tick();
  });
}

// ── Start ──────────────────────────────────────────────────────────────────

restore();

/** On a narrow screen, moves the first island into the space above the panel. */
function frame() {
  const free = camera.height - panel.offsetHeight;
  if (panel.offsetWidth < camera.width || free < 100) return;
  const [x0, y0, x1, y1] = world.view.focus;
  camera.scale = 0.96 * Math.min(camera.width / (x1 - x0), free / (y1 - y0));
  camera.center = [(x0 + x1) / 2, (y0 + y1) / 2 + panel.offsetHeight / 2 / camera.scale];
  camera.touched = true; // Or resizing would frame it again.
  invalidate();
}

document.head.append(el('link', {
  rel: 'stylesheet', href: new URL('studio.css', import.meta.url).href, on: { load: frame },
}));
document.body.append(panel);
clock.running = false;
tab = nearestMoment(clock.hour);
render();
