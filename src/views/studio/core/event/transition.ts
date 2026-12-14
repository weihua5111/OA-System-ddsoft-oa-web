/**
 * 过渡动画引擎（文档 34 §5.2 / 二期）。
 *
 * 意图：导航/浮层/同 id smartAnimate 共用缓动；spring 采样成 0–1 曲线。
 * smartAnimate = 同 node.id 几何/透明度插值（非 Figma 按名匹配）。
 * 20260923-chenweihua
 *
 * @author chenweihua
 */

import type { EventEasing, EventTransition } from '../../types/event';
import type { NodeRuntimeOverride } from './actions';

const DEFAULT_DURATION = 300;
const SPRING_STIFFNESS = 180;
const SPRING_DAMPING = 18;
const SPRING_MASS = 1;

/** 默认过渡 */
export function defaultTransition(partial?: Partial<EventTransition> | null): EventTransition {
  return {
    type: partial?.type ?? 'instant',
    durationMs: clampDuration(partial?.durationMs ?? DEFAULT_DURATION),
    easing: partial?.easing ?? 'ease-out',
    direction: partial?.direction,
    scaleFrom: partial?.scaleFrom
  };
}

function clampDuration(ms: number): number {
  if (!Number.isFinite(ms)) return DEFAULT_DURATION;
  return Math.min(5000, Math.max(0, Math.round(ms)));
}

/**
 * 缓动：t∈[0,1] → [0,1]。
 * spring：欠阻尼弹簧位移归一化到稳态。
 */
export function easingAt(easing: EventEasing | undefined, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x;
    case 'ease-in-out':
      return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
    case 'spring':
      return springEase(x);
    case 'ease-out':
    default:
      return 1 - (1 - x) * (1 - x);
  }
}

/** 预计算弹簧：从 0 到 1 的归一化位移（按时间比例） */
function springEase(t: number): number {
  // 解析欠阻尼：x(t)=1 - e^(-ζωt) * (cos ωd t + (ζω/ωd) sin ωd t)，归一到约稳态
  const omega = Math.sqrt(SPRING_STIFFNESS / SPRING_MASS);
  const zeta = SPRING_DAMPING / (2 * Math.sqrt(SPRING_STIFFNESS * SPRING_MASS));
  if (zeta >= 1) {
    // 过阻尼退化为 ease-out
    return 1 - (1 - t) * (1 - t);
  }
  const omegaD = omega * Math.sqrt(1 - zeta * zeta);
  // 把 t∈[0,1] 映射到约 4τ 时间窗，保证末尾贴近 1
  const time = t * 4.5;
  const envelope = Math.exp(-zeta * omega * time);
  const osc = Math.cos(omegaD * time) + ((zeta * omega) / omegaD) * Math.sin(omegaD * time);
  const raw = 1 - envelope * osc;
  return Math.min(1, Math.max(0, raw));
}

export type SmartSnap = Record<string, Partial<NodeRuntimeOverride>>;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pickNum(a: number | undefined, b: number | undefined, t: number, fallback: number): number {
  const from = a ?? b ?? fallback;
  const to = b ?? a ?? fallback;
  return lerp(from, to, t);
}

/**
 * 同 id 插值一帧。from/to 缺字段用对方或 fallback。
 */
export function interpolateSmartFrame(from: SmartSnap, to: SmartSnap, t: number): SmartSnap {
  const ids = new Set([...Object.keys(from), ...Object.keys(to)]);
  const out: SmartSnap = {};
  for (const id of ids) {
    const a = from[id] ?? {};
    const b = to[id] ?? {};
    const frame: Partial<NodeRuntimeOverride> = {};
    if (a.x != null || b.x != null) frame.x = pickNum(a.x, b.x, t, 0);
    if (a.y != null || b.y != null) frame.y = pickNum(a.y, b.y, t, 0);
    if (a.width != null || b.width != null) frame.width = pickNum(a.width, b.width, t, 0);
    if (a.height != null || b.height != null) frame.height = pickNum(a.height, b.height, t, 0);
    if (a.rotate != null || b.rotate != null) frame.rotate = pickNum(a.rotate, b.rotate, t, 0);
    if (a.opacity != null || b.opacity != null) frame.opacity = pickNum(a.opacity, b.opacity, t, 1);
    if (b.hidden != null && t >= 1) frame.hidden = b.hidden;
    else if (a.hidden != null && t < 1) frame.hidden = a.hidden;
    if (b.variant != null && t >= 1) frame.variant = b.variant;
    else if (a.variant != null) frame.variant = a.variant;
    if (b.text != null && t >= 1) frame.text = b.text;
    else if (a.text != null) frame.text = a.text;
    out[id] = frame;
  }
  return out;
}

export interface RunTweenOptions {
  transition: EventTransition;
  /** 返回 false 可中止；其余返回值（含 undefined / 无返回）继续 */
  onFrame: (easedT: number) => unknown;
  /** 测试注入假时钟 */
  now?: () => number;
  raf?: (cb: FrameRequestCallback) => number;
}

/**
 * rAF 时间轴 tween；duration=0 或 instant 立即一帧。
 */
export function runTween(options: RunTweenOptions): Promise<void> {
  const tr = defaultTransition(options.transition);
  const now = options.now ?? (() => performance.now());
  const raf =
    options.raf ??
    ((cb: FrameRequestCallback) =>
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(cb)
        : (setTimeout(() => cb(now()), 16) as unknown as number));

  if (tr.type === 'instant' || tr.durationMs <= 0) {
    options.onFrame(1);
    return Promise.resolve();
  }

  return new Promise(resolve => {
    const start = now();
    const tick = () => {
      const elapsed = now() - start;
      const raw = Math.min(1, elapsed / tr.durationMs);
      const eased = easingAt(tr.easing, raw);
      const cont = options.onFrame(eased);
      if (cont === false || raw >= 1) {
        if (raw < 1) options.onFrame(1);
        resolve();
        return;
      }
      raf(tick);
    };
    raf(tick);
  });
}

/**
 * 同 id smartAnimate：对 before→after 插值并 apply。
 */
export async function runSmartAnimate(
  before: SmartSnap,
  after: SmartSnap,
  transition: EventTransition | null | undefined,
  apply: (frame: SmartSnap) => void
): Promise<void> {
  const tr = defaultTransition({
    ...transition,
    type: transition?.type === 'instant' ? 'instant' : 'smartAnimate',
    durationMs: transition?.durationMs ?? DEFAULT_DURATION,
    easing: transition?.easing ?? 'ease-out'
  });
  await runTween({
    transition: tr,
    onFrame(eased) {
      apply(interpolateSmartFrame(before, after, eased));
    }
  });
}

/** CSS easing 名（页切换 DOM 动画用） */
export function cssEasing(easing: EventEasing | undefined): string {
  switch (easing) {
    case 'linear':
      return 'linear';
    case 'ease-in':
      return 'ease-in';
    case 'ease-in-out':
      return 'ease-in-out';
    case 'spring':
      // 近似弹簧的 cubic-bezier
      return 'cubic-bezier(0.22, 1.2, 0.36, 1)';
    case 'ease-out':
    default:
      return 'ease-out';
  }
}

/**
 * 页切换层样式：dissolve / slide / scale / instant。
 * 调用方把 from/to 两层叠在同一容器。
 */
export function pageTransitionStyles(
  transition: EventTransition | null | undefined,
  phase: 'from' | 'to',
  progress: number
): Record<string, string> {
  const tr = defaultTransition(transition);
  const t = easingAt(tr.easing, progress);
  if (tr.type === 'instant') {
    return phase === 'to' ? { opacity: '1' } : { opacity: '0', pointerEvents: 'none' };
  }
  if (tr.type === 'dissolve' || tr.type === 'smartAnimate') {
    return phase === 'to'
      ? { opacity: String(t), transition: 'none' }
      : { opacity: String(1 - t), transition: 'none', pointerEvents: 'none' };
  }
  if (tr.type === 'slide') {
    const dir = tr.direction ?? 'left';
    const dist = 40;
    let fromX = 0;
    let fromY = 0;
    let toX = 0;
    let toY = 0;
    if (dir === 'left') {
      toX = dist * (1 - t);
      fromX = -dist * t;
    } else if (dir === 'right') {
      toX = -dist * (1 - t);
      fromX = dist * t;
    } else if (dir === 'top') {
      toY = dist * (1 - t);
      fromY = -dist * t;
    } else {
      toY = -dist * (1 - t);
      fromY = dist * t;
    }
    if (phase === 'to') {
      return {
        opacity: String(Math.min(1, 0.4 + 0.6 * t)),
        transform: `translate(${toX}px, ${toY}px)`,
        transition: 'none'
      };
    }
    return {
      opacity: String(Math.max(0, 1 - t)),
      transform: `translate(${fromX}px, ${fromY}px)`,
      transition: 'none',
      pointerEvents: 'none'
    };
  }
  if (tr.type === 'scale') {
    const from = tr.scaleFrom ?? 0.92;
    const scale = phase === 'to' ? from + (1 - from) * t : 1 - (1 - from) * t * 0.5;
    return {
      opacity: phase === 'to' ? String(t) : String(1 - t),
      transform: `scale(${scale})`,
      transition: 'none',
      ...(phase === 'from' ? { pointerEvents: 'none' } : {})
    };
  }
  return {};
}

export { DEFAULT_DURATION, SPRING_STIFFNESS, SPRING_DAMPING };
