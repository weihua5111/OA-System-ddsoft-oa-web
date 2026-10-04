/**
 * 组件 style 深拷一层：fill/stroke/shadow 不共享引用。
 * 导图生子、面板快照共用，避免改一处污染另一处。20260923-chenweihua
 */

import type { ComponentStyle, Paint } from '../../types/paint';

function clonePaint(fill: Paint): Paint {
  if (fill.type === 'solid') return { ...fill };
  if (fill.type === 'linear' || fill.type === 'radial') {
    return { ...fill, stops: fill.stops.map(s => ({ ...s })) };
  }
  return { ...fill };
}

/** style 缺省时返回空对象（面板回显）；导图请自行补默认色。 */
export function cloneComponentStyle(style: ComponentStyle | undefined): ComponentStyle {
  if (!style) return {};
  return {
    ...style,
    fill: style.fill ? clonePaint(style.fill) : style.fill,
    stroke: style.stroke
      ? {
          ...style.stroke,
          // paint 里的 stops 不共享引用，面板快照改色标不能污染节点。20261004-chenweihua
          paint: style.stroke.paint
            ? { ...style.stroke.paint, stops: style.stroke.paint.stops.map(s => ({ ...s })) }
            : style.stroke.paint
        }
      : style.stroke,
    shadow: style.shadow ? style.shadow.map(layer => ({ ...layer })) : style.shadow,
    innerShadow: style.innerShadow ? style.innerShadow.map(layer => ({ ...layer })) : style.innerShadow
  };
}
