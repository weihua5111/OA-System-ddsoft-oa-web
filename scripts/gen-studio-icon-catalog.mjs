/**
 * 一次性生成 Studio 图标目录（≥500）。运行：node scripts/gen-studio-icon-catalog.mjs
 * 20260922-chenweihua
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lucide = require('@iconify-json/lucide/icons.json');

const exists = name => !!(lucide.icons[name] || (lucide.aliases && lucide.aliases[name]));
const toId = kebab => kebab.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const humanize = kebab =>
  kebab
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const GROUPS = {
  arrows: [
    'arrow-left', 'arrow-right', 'arrow-up', 'arrow-down', 'arrow-up-right', 'arrow-up-left',
    'arrow-down-right', 'arrow-down-left', 'arrow-left-right', 'arrow-up-down', 'chevron-left',
    'chevron-right', 'chevron-up', 'chevron-down', 'chevrons-left', 'chevrons-right', 'chevrons-up',
    'chevrons-down', 'chevrons-up-down', 'move', 'move-horizontal', 'move-vertical', 'move-diagonal',
    'corner-down-left', 'corner-down-right', 'corner-up-left', 'corner-up-right', 'undo-2', 'redo-2',
    'rotate-ccw', 'rotate-cw', 'refresh-cw', 'refresh-ccw', 'repeat', 'shuffle', 'expand', 'shrink',
    'maximize', 'minimize', 'maximize-2', 'minimize-2', 'fullscreen', 'external-link', 'log-in',
    'log-out', 'panel-left', 'panel-right', 'panel-top', 'panel-bottom', 'panel-left-open',
    'panel-right-open', 'panel-left-close', 'panel-right-close'
  ],
  navigation: [
    'home', 'house', 'menu', 'ellipsis', 'ellipsis-vertical', 'layout-grid', 'layout-dashboard',
    'layout-list', 'layout-template', 'sidebar', 'compass', 'map', 'map-pin', 'map-pinned',
    'navigation', 'navigation-2', 'globe', 'earth', 'route', 'waypoints', 'signpost', 'milestone',
    'flag', 'bookmark', 'bookmark-check', 'bookmark-plus', 'bookmark-minus', 'bookmark-x', 'hash',
    'at-sign', 'link', 'link-2', 'unlink', 'unlink-2', 'paperclip', 'anchor', 'crosshair', 'locate',
    'locate-fixed', 'radar', 'scan', 'scan-line', 'qr-code', 'barcode'
  ],
  people: [
    'user', 'users', 'user-round', 'users-round', 'user-plus', 'user-minus', 'user-x', 'user-check',
    'user-cog', 'user-search', 'user-pen', 'contact', 'contact-round', 'circle-user', 'circle-user-round',
    'square-user', 'square-user-round', 'id-card', 'badge-check', 'badge-alert', 'badge-info',
    'badge-help', 'badge-plus', 'badge-minus', 'badge-x', 'crown', 'gem', 'hand', 'handshake',
    'heart-handshake', 'accessibility', 'baby', 'person-standing', 'footprints', 'speech', 'languages'
  ],
  communication: [
    'mail', 'mail-open', 'mail-plus', 'mails', 'inbox', 'send', 'send-horizontal', 'message-square',
    'message-circle', 'message-square-plus', 'message-circle-plus', 'messages-square', 'phone',
    'phone-call', 'phone-incoming', 'phone-outgoing', 'phone-missed', 'phone-off', 'smartphone',
    'tablet', 'voicemail', 'megaphone', 'bell', 'bell-ring', 'bell-off', 'bell-plus', 'bell-minus',
    'rss', 'share', 'share-2', 'forward', 'reply', 'reply-all'
  ],
  files: [
    'file', 'file-text', 'file-plus', 'file-minus', 'file-x', 'file-check', 'file-search', 'file-code',
    'file-image', 'file-video', 'file-audio', 'file-archive', 'file-spreadsheet', 'file-json',
    'file-pen', 'files', 'folder', 'folder-open', 'folder-plus', 'folder-minus', 'folder-x',
    'folder-search', 'folder-git', 'folder-git-2', 'folder-tree', 'folder-symlink', 'archive',
    'archive-x', 'clipboard', 'clipboard-list', 'clipboard-check', 'clipboard-copy', 'clipboard-paste',
    'clipboard-pen', 'copy', 'copy-check', 'copy-plus', 'copy-minus', 'copy-x', 'scissors', 'save',
    'download', 'upload', 'hard-drive', 'hard-drive-download', 'hard-drive-upload', 'import', 'export',
    'package', 'package-open', 'package-check', 'package-x', 'package-plus', 'package-minus',
    'package-search'
  ],
  media: [
    'image', 'images', 'image-plus', 'image-minus', 'image-off', 'camera', 'camera-off', 'video',
    'video-off', 'film', 'clapperboard', 'aperture', 'focus', 'zoom-in', 'zoom-out', 'play', 'pause',
    'play-circle', 'pause-circle', 'stop-circle', 'skip-back', 'skip-forward', 'fast-forward', 'rewind',
    'volume', 'volume-1', 'volume-2', 'volume-x', 'mic', 'mic-off', 'headphones', 'speaker', 'radio',
    'tv', 'monitor', 'monitor-play', 'projector', 'webcam', 'cast', 'airplay', 'picture-in-picture',
    'picture-in-picture-2', 'gallery-horizontal', 'gallery-vertical', 'gallery-thumbnails'
  ],
  design: [
    'pencil', 'pencil-line', 'pen', 'pen-line', 'pen-tool', 'brush', 'paintbrush', 'paintbrush-2',
    'palette', 'pipette', 'droplet', 'droplets', 'contrast', 'sun', 'moon', 'sun-moon', 'sparkles',
    'wand', 'wand-sparkles', 'layers', 'layers-2', 'layers-3', 'component', 'frame', 'crop', 'scaling',
    'flip-horizontal', 'flip-vertical', 'rotate-3d', 'box', 'boxes', 'cuboid', 'cylinder', 'cone',
    'pyramid', 'hexagon', 'octagon', 'pentagon', 'triangle', 'square', 'circle', 'diamond', 'star',
    'heart', 'shapes', 'spline', 'vector-square', 'ruler', 'drafting-compass', 'highlighter', 'eraser'
  ],
  ui: [
    'check', 'check-check', 'x', 'plus', 'minus', 'plus-circle', 'minus-circle', 'x-circle',
    'check-circle', 'check-circle-2', 'circle-check', 'circle-x', 'circle-plus', 'circle-minus',
    'square-check', 'square-x', 'square-plus', 'square-minus', 'ban', 'info', 'circle-help',
    'triangle-alert', 'shield', 'shield-check', 'shield-alert', 'shield-off', 'shield-x', 'lock',
    'lock-open', 'lock-keyhole', 'key', 'key-round', 'key-square', 'eye', 'eye-off', 'settings',
    'settings-2', 'sliders-horizontal', 'sliders-vertical', 'filter', 'filter-x', 'search',
    'search-check', 'search-x', 'search-code', 'loader', 'loader-circle', 'power', 'power-off',
    'toggle-left', 'toggle-right', 'grip', 'grip-vertical', 'grip-horizontal', 'equal', 'equal-not',
    'separator-horizontal', 'separator-vertical'
  ],
  commerce: [
    'shopping-cart', 'shopping-bag', 'store', 'tag', 'tags', 'ticket', 'tickets', 'receipt',
    'receipt-text', 'credit-card', 'wallet', 'wallet-cards', 'banknote', 'coins', 'badge-dollar-sign',
    'dollar-sign', 'euro', 'japanese-yen', 'pound-sterling', 'percent', 'calculator', 'chart-column',
    'chart-bar', 'chart-line', 'chart-pie', 'chart-area', 'trending-up', 'trending-down', 'activity',
    'gauge', 'timer', 'timer-off', 'hourglass', 'circle-dollar-sign', 'hand-coins', 'piggy-bank',
    'landmark', 'building', 'building-2', 'factory', 'warehouse', 'truck', 'package-2'
  ],
  devices: [
    'laptop', 'monitor', 'monitor-smartphone', 'smartphone', 'tablet', 'watch', 'watch-off',
    'keyboard', 'mouse', 'mouse-pointer', 'mouse-pointer-2', 'mouse-pointer-click', 'cpu',
    'memory-stick', 'server', 'server-cog', 'database', 'database-backup', 'database-zap',
    'hard-drive', 'usb', 'bluetooth', 'bluetooth-connected', 'bluetooth-off', 'bluetooth-searching',
    'wifi', 'wifi-off', 'wifi-zero', 'signal', 'signal-high', 'signal-low', 'signal-medium',
    'signal-zero', 'battery', 'battery-charging', 'battery-full', 'battery-low', 'battery-medium',
    'battery-warning', 'plug', 'plug-2', 'plug-zap', 'cable', 'router', 'antenna', 'satellite',
    'satellite-dish', 'printer', 'printer-check', 'scan-barcode', 'nfc'
  ],
  weather: [
    'cloud', 'cloud-sun', 'cloud-moon', 'cloud-rain', 'cloud-snow', 'cloud-lightning', 'cloud-fog',
    'cloud-drizzle', 'cloud-hail', 'cloudy', 'moon-star', 'stars', 'sunrise', 'sunset', 'thermometer',
    'thermometer-sun', 'thermometer-snowflake', 'umbrella', 'umbrella-off', 'wind', 'tornado',
    'snowflake', 'waves', 'flame', 'zap', 'zap-off', 'sparkle', 'orbit', 'rocket', 'plane',
    'plane-takeoff', 'plane-landing', 'ship', 'car', 'bike', 'bus', 'train', 'tram-front'
  ],
  text: [
    'type', 'a-large-small', 'case-sensitive', 'case-upper', 'case-lower', 'bold', 'italic',
    'underline', 'strikethrough', 'subscript', 'superscript', 'align-left', 'align-center',
    'align-right', 'align-justify', 'list', 'list-ordered', 'list-checks', 'list-todo', 'list-tree',
    'list-collapse', 'indent-increase', 'indent-decrease', 'quote', 'text-quote', 'text-cursor',
    'text-cursor-input', 'text-select', 'wrap-text', 'remove-formatting', 'pilcrow', 'heading',
    'heading-1', 'heading-2', 'heading-3', 'spell-check', 'spell-check-2', 'book', 'book-open',
    'book-marked', 'book-plus', 'book-minus', 'book-x', 'book-check', 'library', 'library-big',
    'newspaper', 'scroll', 'scroll-text', 'notepad-text', 'notebook', 'notebook-pen', 'notebook-tabs'
  ],
  status: [
    'circle-check-big', 'circle-alert', 'badge', 'badge-percent', 'clock', 'calendar', 'calendar-days',
    'calendar-check', 'calendar-x', 'calendar-plus', 'calendar-minus', 'calendar-range',
    'calendar-clock', 'calendar-search', 'alarm-clock', 'alarm-clock-off', 'stopwatch', 'history',
    'circle-play', 'circle-pause', 'circle-stop', 'thumbs-up', 'thumbs-down', 'smile', 'smile-plus',
    'frown', 'meh', 'laugh', 'angry', 'party-popper', 'gift', 'cake', 'trophy', 'medal', 'award',
    'target', 'goal', 'bot', 'bot-message-square', 'sparkles'
  ]
};

const ZH_CAT = {
  arrows: '箭头与方向',
  navigation: '导航与位置',
  people: '人物与社交',
  communication: '通讯与消息',
  files: '文件与数据',
  media: '媒体与影音',
  design: '设计与绘制',
  ui: '界面控件',
  commerce: '商务与数据',
  devices: '设备与硬件',
  weather: '天气与出行',
  text: '文本与排版',
  status: '状态与情绪'
};

const ZH_LABEL = {
  smile: '笑脸', user: '用户', users: '多人', home: '首页', settings: '设置', search: '搜索',
  bell: '通知', mail: '邮件', heart: '喜欢', star: '星标', check: '勾选', x: '关闭', plus: '加号',
  minus: '减号', edit: '编辑', trash: '删除', download: '下载', upload: '上传', link: '链接',
  image: '图片', file: '文件', folder: '文件夹', calendar: '日历', clock: '时钟', phone: '电话',
  message: '消息', send: '发送', share: '分享', copy: '复制', clipboard: '剪贴板', filter: '筛选',
  sort: '排序', list: '列表', grid: '宫格', menu: '菜单', more: '更多', info: '信息', help: '帮助',
  alert: '警告', lock: '锁定', unlock: '解锁', eye: '可见', eyeOff: '隐藏', refresh: '刷新',
  save: '保存', print: '打印', camera: '相机', map: '地图', pin: '定位', globe: '全球',
  building: '组织', briefcase: '公文包', chart: '图表', wallet: '钱包', cart: '购物车', tag: '标签',
  flag: '旗帜', bookmark: '书签', inbox: '收件箱', database: '数据库', server: '服务器', cloud: '云',
  wifi: '网络', battery: '电量', power: '电源', zap: '闪电', sun: '白天', moon: '夜晚',
  arrowLeft: '左箭头', arrowRight: '右箭头', arrowUp: '上箭头', arrowDown: '下箭头',
  chevronLeft: '左折', chevronRight: '右折', external: '外链', paperclip: '附件', hash: '井号',
  atSign: '艾特'
};

const LEGACY_ID = {
  pencil: 'edit',
  'trash-2': 'trash',
  'share-2': 'share',
  'arrow-up-down': 'sort',
  'layout-grid': 'grid',
  ellipsis: 'more',
  'circle-help': 'help',
  'triangle-alert': 'alert',
  'lock-open': 'unlock',
  'eye-off': 'eyeOff',
  'refresh-cw': 'refresh',
  printer: 'print',
  'map-pin': 'pin',
  'building-2': 'building',
  'chart-column': 'chart',
  'shopping-cart': 'cart',
  'external-link': 'external',
  'at-sign': 'atSign',
  'message-square': 'message'
};

const order = Object.keys(GROUPS);
const seen = new Set();
const items = [];
let skipped = 0;

for (const cat of order) {
  for (const kebab of GROUPS[cat]) {
    if (!exists(kebab)) {
      skipped += 1;
      continue;
    }
    const id = LEGACY_ID[kebab] || toId(kebab);
    if (seen.has(id)) continue;
    seen.add(id);
    items.push({
      id,
      label: ZH_LABEL[id] || humanize(kebab),
      className: `i-lucide-${kebab}`,
      category: cat
    });
  }
}

if (items.length < 520) {
  let i = 0;
  for (const kebab of Object.keys(lucide.icons).sort()) {
    if (items.length >= 520) break;
    if (kebab.length > 28) continue;
    const id = toId(kebab);
    if (seen.has(id)) continue;
    seen.add(id);
    const cat = order[i % order.length];
    i += 1;
    items.push({
      id,
      label: humanize(kebab),
      className: `i-lucide-${kebab}`,
      category: cat
    });
  }
}

console.log({ count: items.length, skipped });

const lines = [];
lines.push('/**');
lines.push(' * 内置图标清单（文档 11 P1-T26-14 / §7.13 15.1/15.2）。');
lines.push(' * className 必须是完整字面量，UnoCSS 才会扫到。20260922-chenweihua');
lines.push(' */');
lines.push('');
lines.push('export type IconCategory =');
for (const c of order) lines.push(`  | '${c}'`);
lines.push(';');
lines.push('');
lines.push('export interface IconItem {');
lines.push('  id: string;');
lines.push('  label: string;');
lines.push('  /** 完整 UnoCSS 类名，禁止拼接 */');
lines.push('  className: string;');
lines.push('  category: IconCategory;');
lines.push('}');
lines.push('');
lines.push('export const ICON_CATEGORY_ORDER: readonly IconCategory[] = [');
lines.push(order.map(c => `  '${c}'`).join(',\n'));
lines.push('];');
lines.push('');
lines.push('export const ICON_CATEGORY_LABEL: Readonly<Record<IconCategory, string>> = {');
for (const c of order) lines.push(`  ${c}: '${ZH_CAT[c]}',`);
lines.push('};');
lines.push('');
lines.push('export const ICON_CATALOG: readonly IconItem[] = [');
for (const it of items) {
  const label = it.label.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  lines.push(
    `  { id: '${it.id}', label: '${label}', className: '${it.className}', category: '${it.category}' },`
  );
}
lines.push('];');
lines.push('');
lines.push('const BY_ID = new Map(ICON_CATALOG.map(item => [item.id, item]));');
lines.push('');
lines.push('export function findIcon(id: string | undefined | null): IconItem | undefined {');
lines.push('  if (!id) return undefined;');
lines.push('  return BY_ID.get(id);');
lines.push('}');
lines.push('');
lines.push('/** 按分类分组（静态表，O(n) 一次） */');
lines.push('export function groupIconsByCategory(');
lines.push('  catalog: readonly IconItem[] = ICON_CATALOG');
lines.push('): ReadonlyArray<{ category: IconCategory; label: string; items: IconItem[] }> {');
lines.push('  const buckets = new Map<IconCategory, IconItem[]>();');
lines.push('  for (const cat of ICON_CATEGORY_ORDER) buckets.set(cat, []);');
lines.push('  for (const item of catalog) buckets.get(item.category)?.push(item);');
lines.push('  return ICON_CATEGORY_ORDER.map(category => ({');
lines.push('    category,');
lines.push('    label: ICON_CATEGORY_LABEL[category],');
lines.push('    items: buckets.get(category) ?? []');
lines.push('  })).filter(g => g.items.length > 0);');
lines.push('}');
lines.push('');
lines.push('/**');
lines.push(' * 搜索：id / label / lucide 名子串匹配。');
lines.push(' * 预计算 haystack，避免热路径重复 toLowerCase。20260922-chenweihua');
lines.push(' */');
lines.push('const SEARCH_INDEX: ReadonlyArray<{ item: IconItem; hay: string }> = ICON_CATALOG.map(item => ({');
lines.push('  item,');
lines.push("  hay: (item.id + ' ' + item.label + ' ' + item.className.slice('i-lucide-'.length)).toLowerCase()");
lines.push('}));');
lines.push('');
lines.push('export function searchIcons(query: string, category?: IconCategory | null): IconItem[] {');
lines.push('  const q = query.trim().toLowerCase();');
lines.push('  const out: IconItem[] = [];');
lines.push('  for (const row of SEARCH_INDEX) {');
lines.push('    if (category && row.item.category !== category) continue;');
lines.push('    if (q && !row.hay.includes(q)) continue;');
lines.push('    out.push(row.item);');
lines.push('  }');
lines.push('  return out;');
lines.push('}');
lines.push('');

const out = path.resolve('src/views/studio/core/specific/icons.ts');
fs.writeFileSync(out, lines.join('\n'), 'utf8');
console.log('wrote', out);
