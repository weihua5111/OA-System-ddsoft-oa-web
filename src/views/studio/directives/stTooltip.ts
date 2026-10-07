/**
 * 20260930-chenweihua
 * v-st-tip 自定义工具提示指令（面板UI精致化 T9）。
 *
 * 用法：
 *   v-st-tip="'返回项目列表'"                         —— 纯文本
 *   v-st-tip="{ text: '撤销', shortcut: 'Ctrl+Z' }"   —— 文本 + 快捷键（kbd 浅蓝底高亮）
 *   v-st-tip="toolTip(id)"                            —— 从现有 title 生成器迁移
 *
 * 行为：
 *   - mouseenter 后 400ms 延迟显示，mouseleave 立即隐藏（无延迟残留，防移动端卡死）；
 *   - 键盘聚焦（focus-visible）时立即显示、不走延迟；
 *   - 单例浮层挂到 .studio-app 下（继承主题变量），fixed 定位；
 *   - 优先显示在元素下方居中，空间不足自动翻到上方，水平方向钳制在视口内；
 *   - 元素本身 disabled 时浏览器不派发鼠标事件，浮层自然不出现（与原生 title 一致）。
 *
 * 约束：
 *   - 点击不处理（浮层只是提示，不该抢点击）；焦点要处理，原因见下面 syncAccessibleName。
 *   - 指令卸载时清理监听与计时器，浮层单例在应用销毁前复用。
 */
import type { Directive } from 'vue';

export interface StTipValue {
  text: string;
  shortcut?: string;
}

type StTipDirective = Directive<HTMLElement, StTipValue | string>;

interface StTipListeners {
  enter: () => void;
  leave: () => void;
  focus: () => void;
}

const DELAY_MS = 400;
const GAP = 8;

let tipEl: HTMLDivElement | null = null;
let showTimer: number | null = null;
let hostEl: HTMLElement | null = null;
let visible = false;
/** 当前正在展示的提示内容。只在真正要显示时从 valueMap 取，不跨元素复用。 */
let shownValue: StTipValue | null = null;
/** 每个宿主元素一份监听引用，卸载时可精确移除 */
const listenerMap = new WeakMap<HTMLElement, StTipListeners>();
/**
 * 每个宿主元素各自的提示内容。
 * 20261001-chenweihua：原先用一个模块级变量存 value，但 mounted/updated 是按元素先后触发的，
 * 工具条上 14 个按钮共用一个变量时，最后更新的按钮会把内容覆盖成自己的 ——
 * 悬浮 A 却显示 B 的工具名（正是「提示文字不对」的根因）。改为按元素存值，显示时取自己的。
 */
const valueMap = new WeakMap<HTMLElement, StTipValue>();

function ensureTip(app: HTMLElement | null): HTMLDivElement {
  if (tipEl && tipEl.isConnected) return tipEl;
  tipEl = window.document.createElement('div');
  tipEl.className = 'studio-tip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.style.display = 'none';
  (app ?? window.document.body).appendChild(tipEl);
  return tipEl;
}

function normalize(value: StTipValue | string): StTipValue | null {
  if (typeof value === 'string' && value.trim()) return { text: value };
  if (typeof value === 'object' && value && value.text) return value;
  return null;
}

function renderTip() {
  if (!tipEl || !shownValue) return;
  tipEl.innerHTML = '';
  const textSpan = window.document.createElement('span');
  textSpan.className = 'studio-tip__text';
  textSpan.textContent = shownValue.text;
  tipEl.appendChild(textSpan);
  if (shownValue.shortcut) {
    const kbd = window.document.createElement('kbd');
    kbd.className = 'studio-tip__kbd';
    kbd.textContent = shownValue.shortcut;
    tipEl.appendChild(kbd);
  }
}

function positionTip() {
  if (!tipEl || !hostEl) return;
  const host = hostEl.getBoundingClientRect();
  const tipW = tipEl.offsetWidth;
  const tipH = tipEl.offsetHeight;
  const vw = window.document.documentElement.clientWidth;
  const vh = window.document.documentElement.clientHeight;

  // 水平：以元素中心对齐，钳制在 [GAP, vw - tipW - GAP]
  let left = host.left + host.width / 2 - tipW / 2;
  left = Math.max(GAP, Math.min(left, vw - tipW - GAP));
  // 垂直：优先下方，空间不足翻到上方
  const below = host.bottom + GAP + tipH <= vh;
  const top = below ? host.bottom + GAP : host.top - GAP - tipH;
  tipEl.style.left = `${Math.round(left)}px`;
  tipEl.style.top = `${Math.round(top)}px`;
  // 箭头朝向：下方显示时箭头朝上（.is-below）
  tipEl.classList.toggle('is-below', below);
}

function showTip() {
  if (!tipEl || !hostEl || visible) return;
  renderTip();
  // 先显示以便测量尺寸，再定位；同帧内完成，肉眼不可见闪烁
  tipEl.style.display = 'block';
  positionTip();
  visible = true;
}

function hideTip() {
  if (showTimer !== null) {
    window.clearTimeout(showTimer);
    showTimer = null;
  }
  if (!tipEl || !visible) return;
  tipEl.style.display = 'none';
  visible = false;
}

function onEnter(host: HTMLElement, app: HTMLElement | null, immediate = false) {
  const value = valueMap.get(host);
  if (!value) return;
  hideTip();
  hostEl = host;
  // 取该元素自己的提示内容，避免显示成别的元素最后一次写入的内容
  shownValue = value;
  // 键盘聚焦不给延迟：能 Tab 到这个按钮的人已经在读它了，再等 400ms 是二次延迟
  if (immediate) {
    // 直接接返回值而不是 void ensureTip(...)：本模块的 lint 把 no-void 列为 error，
    // ensureTip 返回 HTMLDivElement，赋回 tipEl 比丢弃它更直白
    tipEl = ensureTip(app);
    showTip();
    return;
  }
  showTimer = window.setTimeout(() => {
    showTimer = null;
    void ensureTip(app);
    showTip();
  }, DELAY_MS);
}

/**
 * 把提示文案补成可访问名称（WCAG 4.1.2）。
 *
 * 工具条上十来个按钮是纯图标，可访问名称只能来自 aria-label / title，而这个指令
 * 原先只画视觉浮层 —— 屏幕阅读器读到的就是「按钮」，不知道是什么按钮。
 * 元素自身已有文字或已有标注时不动：那时的名称比提示文案更准。
 */
function syncAccessibleName(el: HTMLElement, value: StTipValue) {
  if (el.hasAttribute('aria-label') || (el.textContent ?? '').trim()) return;
  el.setAttribute('aria-label', value.text);
}

function bindListeners(el: HTMLElement, app: HTMLElement | null) {
  const enter = () => onEnter(el, app);
  const leave = () => hideTip();
  // 只在键盘聚焦时弹：鼠标点按钮同样会 focus，不加这道判断会变成点一下立刻冒提示，
  // 和悬停那套 400ms 延迟的手感打架
  const focus = () => {
    if (el.matches(':focus-visible')) onEnter(el, app, true);
  };
  el.addEventListener('mouseenter', enter);
  el.addEventListener('mouseleave', leave);
  el.addEventListener('focusin', focus);
  el.addEventListener('focusout', leave);
  listenerMap.set(el, { enter, leave, focus });
}

function unbindListeners(el: HTMLElement) {
  const stored = listenerMap.get(el);
  if (stored) {
    el.removeEventListener('mouseenter', stored.enter);
    el.removeEventListener('mouseleave', stored.leave);
    el.removeEventListener('focusin', stored.focus);
    el.removeEventListener('focusout', stored.leave);
    listenerMap.delete(el);
  }
}

const stTooltip: StTipDirective = {
  mounted(el, binding) {
    const value = normalize(binding.value);
    if (!value) return;
    valueMap.set(el, value);
    syncAccessibleName(el, value);
    bindListeners(el, el.closest('.studio-app'));
  },
  updated(el, binding) {
    const value = normalize(binding.value);
    if (!value) return;
    valueMap.set(el, value);
    syncAccessibleName(el, value);
    // app 容器在 DOM 中可能已变化（挂载晚于指令），尽量重新锚定
    if (!tipEl || !tipEl.isConnected) {
      void ensureTip(el.closest('.studio-app'));
    }
  },
  beforeUnmount(el) {
    hideTip();
    unbindListeners(el);
    valueMap.delete(el);
    if (hostEl === el) hostEl = null;
  }
};

export default stTooltip;
