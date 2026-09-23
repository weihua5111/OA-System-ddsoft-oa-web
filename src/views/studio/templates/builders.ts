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
    props: { clip: true, title, showLabel: true }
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

// —— P1-T26-13：页面/组件预设用的设计类节点工厂。20260922-chenweihua ——

const FILL_SURFACE = '#ffffff';
const STROKE_MUTED = '#e5e7eb';
const ACCENT = '#2563eb';

function baseNode(
  type: ComponentSchema['type'],
  name: string,
  left: number,
  top: number,
  width: number,
  height: number,
  extra: Partial<ComponentSchema> = {}
): ComponentSchema {
  return {
    id: nextId(type.slice(0, 2)),
    type,
    left,
    top,
    width,
    height,
    rotate: 0,
    name,
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: {},
    radius: 0,
    opacity: 1,
    props: {},
    ...extra
  };
}

export function makeRect(
  left: number,
  top: number,
  width: number,
  height: number,
  fill = FILL_SURFACE,
  name = '矩形',
  radius = 0
): ComponentSchema {
  return baseNode('rect', name, left, top, width, height, {
    radius,
    style: {
      fill: { type: 'solid', color: fill, opacity: 1 },
      stroke: { color: STROKE_MUTED, width: 1 }
    }
  });
}

export function makeButton(
  text: string,
  left: number,
  top: number,
  width = 120,
  height = 36,
  tone: 'primary' | 'secondary' | 'ghost' = 'primary'
): ComponentSchema {
  const fill = tone === 'primary' ? ACCENT : FILL_SURFACE;
  const color = tone === 'primary' ? '#ffffff' : tone === 'ghost' ? ACCENT : TEXT_MAIN;
  const stroke = tone === 'primary' ? undefined : tone === 'ghost' ? ACCENT : STROKE_MUTED;
  return baseNode('button', text.slice(0, 24) || '按钮', left, top, width, height, {
    radius: 6,
    style: {
      fill: { type: 'solid', color: fill, opacity: tone === 'ghost' ? 0 : 1 },
      ...(stroke ? { stroke: { color: stroke, width: 1 } } : {}),
      color,
      fontSize: 14
    },
    props: { text, tone, size: 'md', icon: '', disabled: false, loading: false, href: '', openInNewTab: true }
  });
}

export function makeInput(
  placeholder: string,
  left: number,
  top: number,
  width = 280,
  height = 38,
  label = ''
): ComponentSchema {
  return baseNode('input', label || placeholder || '输入框', left, top, width, height, {
    radius: 6,
    style: {
      fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
      stroke: { color: STROKE_MUTED, width: 1 },
      color: TEXT_MAIN,
      fontSize: 14
    },
    props: {
      label,
      placeholder,
      value: '',
      size: 'md',
      disabled: false,
      status: 'default',
      maxLength: 0
    }
  });
}

export function makeCard(
  title: string,
  desc: string,
  left: number,
  top: number,
  width = 280,
  height = 160
): ComponentSchema {
  return baseNode('card', title.slice(0, 24) || '卡片', left, top, width, height, {
    radius: 8,
    style: {
      fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
      stroke: { color: STROKE_MUTED, width: 1 },
      shadow: [{ x: 0, y: 4, blur: 12, spread: 0, color: 'rgb(0 0 0 / 8%)' }]
    },
    props: { title, desc, extra: '' }
  });
}

export function makeNav(
  items: string[],
  left: number,
  top: number,
  width = 360,
  height = 48,
  active = 0
): ComponentSchema {
  return baseNode('nav', '导航', left, top, width, height, {
    style: {
      fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
      color: TEXT_MAIN,
      fontSize: 14
    },
    props: {
      items: items.map(text => ({ text })),
      active,
      itemWidth: Math.max(64, Math.floor(width / Math.max(items.length, 1))),
      optionSource: 'custom'
    }
  });
}

export function makeTabs(
  items: string[],
  left: number,
  top: number,
  width = 320,
  height = 44,
  active = 0
): ComponentSchema {
  return baseNode('tabs', '页签', left, top, width, height, {
    style: { color: TEXT_MAIN, fontSize: 14 },
    props: {
      items: items.map(text => ({ text })),
      active,
      variant: 'line',
      optionSource: 'custom'
    }
  });
}

export function makeTable(
  left: number,
  top: number,
  width = 520,
  height = 200
): ComponentSchema {
  return baseNode('table', '表格', left, top, width, height, {
    style: {
      fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
      stroke: { color: STROKE_MUTED, width: 1 },
      color: TEXT_MAIN,
      fontSize: 13
    },
    cells: [
      ['名称', '状态', '更新时间', '负责人'],
      ['项目 Alpha', '进行中', '2026-09-20', '陈'],
      ['项目 Beta', '已完成', '2026-09-18', '李'],
      ['项目 Gamma', '待启动', '2026-09-15', '王']
    ],
    props: { header: true, colWidths: [0.3, 0.2, 0.3, 0.2] }
  });
}

export function makeAvatar(left: number, top: number, size = 40): ComponentSchema {
  return baseNode('avatar', '头像', left, top, size, size, {
    radius: size / 2,
    style: { fill: { type: 'solid', color: '#c7d2fe', opacity: 1 }, color: '#3730a3', fontSize: 14 },
    props: { src: '', text: '用', status: 'none' }
  });
}

export function makeDivider(
  left: number,
  top: number,
  width = 360,
  height = 8
): ComponentSchema {
  return baseNode('divider', '分隔线', left, top, width, height, {
    style: { stroke: { color: STROKE_MUTED, width: 1 }, color: TEXT_MAIN, fontSize: 12 },
    props: { direction: 'horizontal', dash: 'solid', text: '' }
  });
}
