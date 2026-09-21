/**
 * 白板模板节点工厂：便签 / 文本 / 画框 / 连线 / 菱形。
 * 对齐 miro-whiteboard pro.js 的 N / T / C，输出 Studio ComponentSchema。
 * 20260919-chenweihua
 */

import { nextId } from '../core/id';
import type { ComponentSchema } from '../types/schema';
import type { ConnectorRouteKind } from '../core/connector/route';

const TEXT_MAIN = '#111827';

export function makeSticky(
  text: string,
  left: number,
  top: number,
  width: number,
  height: number,
  fill: string,
  fontSize = 16
): ComponentSchema {
  return {
    id: nextId('st'),
    type: 'sticky',
    left,
    top,
    width,
    height,
    rotate: 0,
    name: text.slice(0, 24) || '便签',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {
      fill: { type: 'solid', color: fill, opacity: 1 },
      color: TEXT_MAIN,
      fontSize
    },
    radius: 4,
    opacity: 1,
    props: { text }
  };
}

export function makeText(
  text: string,
  left: number,
  top: number,
  width: number,
  fontSize = 24,
  color = TEXT_MAIN
): ComponentSchema {
  return {
    id: nextId('tx'),
    type: 'text',
    left,
    top,
    width,
    height: Math.round(fontSize * 1.6),
    rotate: 0,
    name: text.slice(0, 24) || '文本',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { color, fontSize },
    radius: 0,
    opacity: 1,
    props: { text }
  };
}

export function makeFrame(
  title: string,
  left: number,
  top: number,
  width: number,
  height: number,
  accent = '#4c6fff'
): ComponentSchema {
  return {
    id: nextId('fr'),
    type: 'frame',
    left,
    top,
    width,
    height,
    rotate: 0,
    name: title,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {
      fill: { type: 'solid', color: '#ffffff', opacity: 1 },
      stroke: { color: accent, width: 2 }
    },
    radius: 8,
    opacity: 1,
    props: { clip: true, title }
  };
}

export function makeConnector(
  fromId: string,
  toId: string,
  route: ConnectorRouteKind = 'curve',
  stroke = '#98a1ad'
): ComponentSchema {
  return {
    id: nextId('cn'),
    type: 'connector',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: '连线',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { stroke: { color: stroke, width: 2 } },
    radius: 0,
    opacity: 1,
    props: { route },
    from: { id: fromId },
    to: { id: toId }
  };
}

export function makeDiamond(
  text: string,
  left: number,
  top: number,
  width: number,
  height: number,
  fill: string,
  stroke: string
): ComponentSchema {
  return {
    id: nextId('sh'),
    type: 'shapeDiamond',
    left,
    top,
    width,
    height,
    rotate: 0,
    name: text.slice(0, 24) || '菱形',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {
      fill: { type: 'solid', color: fill, opacity: 0.35 },
      stroke: { color: stroke, width: 2 },
      color: TEXT_MAIN,
      fontSize: 15
    },
    radius: 0,
    opacity: 1,
    props: { text }
  };
}

/** 近似 miro U.mix(color, #fff, t)：往白色拉。 */
export function mixTowardWhite(hex: string, amount: number): string {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const t = Math.min(1, Math.max(0, amount));
  const parts = [0, 2, 4].map(i => {
    const channel = Number.parseInt(raw.slice(i, i + 2), 16);
    return Math.round(channel + (255 - channel) * t)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${parts.join('')}`;
}
