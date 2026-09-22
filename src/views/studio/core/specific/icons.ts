/**
 * 内置图标清单。类名必须是字面量，UnoCSS 才会扫到。
 * 20260920-chenweihua
 * 20260922-chenweihua：扩到 ≥48，覆盖常用业务图标
 */

export interface IconItem {
  id: string;
  label: string;
  /** 完整 UnoCSS 类名，禁止拼接 */
  className: string;
}

export const ICON_CATALOG: readonly IconItem[] = [
  { id: 'smile', label: '笑脸', className: 'i-lucide-smile' },
  { id: 'user', label: '用户', className: 'i-lucide-user' },
  { id: 'users', label: '多人', className: 'i-lucide-users' },
  { id: 'home', label: '首页', className: 'i-lucide-home' },
  { id: 'settings', label: '设置', className: 'i-lucide-settings' },
  { id: 'search', label: '搜索', className: 'i-lucide-search' },
  { id: 'bell', label: '通知', className: 'i-lucide-bell' },
  { id: 'mail', label: '邮件', className: 'i-lucide-mail' },
  { id: 'heart', label: '喜欢', className: 'i-lucide-heart' },
  { id: 'star', label: '星标', className: 'i-lucide-star' },
  { id: 'check', label: '勾选', className: 'i-lucide-check' },
  { id: 'x', label: '关闭', className: 'i-lucide-x' },
  { id: 'plus', label: '加号', className: 'i-lucide-plus' },
  { id: 'minus', label: '减号', className: 'i-lucide-minus' },
  { id: 'edit', label: '编辑', className: 'i-lucide-pencil' },
  { id: 'trash', label: '删除', className: 'i-lucide-trash-2' },
  { id: 'download', label: '下载', className: 'i-lucide-download' },
  { id: 'upload', label: '上传', className: 'i-lucide-upload' },
  { id: 'link', label: '链接', className: 'i-lucide-link' },
  { id: 'image', label: '图片', className: 'i-lucide-image' },
  { id: 'file', label: '文件', className: 'i-lucide-file' },
  { id: 'folder', label: '文件夹', className: 'i-lucide-folder' },
  { id: 'calendar', label: '日历', className: 'i-lucide-calendar' },
  { id: 'clock', label: '时钟', className: 'i-lucide-clock' },
  { id: 'phone', label: '电话', className: 'i-lucide-phone' },
  { id: 'message', label: '消息', className: 'i-lucide-message-square' },
  { id: 'send', label: '发送', className: 'i-lucide-send' },
  { id: 'share', label: '分享', className: 'i-lucide-share-2' },
  { id: 'copy', label: '复制', className: 'i-lucide-copy' },
  { id: 'clipboard', label: '剪贴板', className: 'i-lucide-clipboard' },
  { id: 'filter', label: '筛选', className: 'i-lucide-filter' },
  { id: 'sort', label: '排序', className: 'i-lucide-arrow-up-down' },
  { id: 'list', label: '列表', className: 'i-lucide-list' },
  { id: 'grid', label: '宫格', className: 'i-lucide-layout-grid' },
  { id: 'menu', label: '菜单', className: 'i-lucide-menu' },
  { id: 'more', label: '更多', className: 'i-lucide-ellipsis' },
  { id: 'info', label: '信息', className: 'i-lucide-info' },
  { id: 'help', label: '帮助', className: 'i-lucide-circle-help' },
  { id: 'alert', label: '警告', className: 'i-lucide-triangle-alert' },
  { id: 'lock', label: '锁定', className: 'i-lucide-lock' },
  { id: 'unlock', label: '解锁', className: 'i-lucide-lock-open' },
  { id: 'eye', label: '可见', className: 'i-lucide-eye' },
  { id: 'eyeOff', label: '隐藏', className: 'i-lucide-eye-off' },
  { id: 'refresh', label: '刷新', className: 'i-lucide-refresh-cw' },
  { id: 'save', label: '保存', className: 'i-lucide-save' },
  { id: 'print', label: '打印', className: 'i-lucide-printer' },
  { id: 'camera', label: '相机', className: 'i-lucide-camera' },
  { id: 'map', label: '地图', className: 'i-lucide-map' },
  { id: 'pin', label: '定位', className: 'i-lucide-map-pin' },
  { id: 'globe', label: '全球', className: 'i-lucide-globe' },
  { id: 'building', label: '组织', className: 'i-lucide-building-2' },
  { id: 'briefcase', label: '公文包', className: 'i-lucide-briefcase' },
  { id: 'chart', label: '图表', className: 'i-lucide-chart-column' },
  { id: 'wallet', label: '钱包', className: 'i-lucide-wallet' },
  { id: 'cart', label: '购物车', className: 'i-lucide-shopping-cart' },
  { id: 'tag', label: '标签', className: 'i-lucide-tag' },
  { id: 'flag', label: '旗帜', className: 'i-lucide-flag' },
  { id: 'bookmark', label: '书签', className: 'i-lucide-bookmark' },
  { id: 'inbox', label: '收件箱', className: 'i-lucide-inbox' },
  { id: 'database', label: '数据库', className: 'i-lucide-database' },
  { id: 'server', label: '服务器', className: 'i-lucide-server' },
  { id: 'cloud', label: '云', className: 'i-lucide-cloud' },
  { id: 'wifi', label: '网络', className: 'i-lucide-wifi' },
  { id: 'battery', label: '电量', className: 'i-lucide-battery' },
  { id: 'power', label: '电源', className: 'i-lucide-power' },
  { id: 'zap', label: '闪电', className: 'i-lucide-zap' },
  { id: 'sun', label: '白天', className: 'i-lucide-sun' },
  { id: 'moon', label: '夜晚', className: 'i-lucide-moon' },
  { id: 'arrowLeft', label: '左箭头', className: 'i-lucide-arrow-left' },
  { id: 'arrowRight', label: '右箭头', className: 'i-lucide-arrow-right' },
  { id: 'arrowUp', label: '上箭头', className: 'i-lucide-arrow-up' },
  { id: 'arrowDown', label: '下箭头', className: 'i-lucide-arrow-down' },
  { id: 'chevronLeft', label: '左折', className: 'i-lucide-chevron-left' },
  { id: 'chevronRight', label: '右折', className: 'i-lucide-chevron-right' },
  { id: 'external', label: '外链', className: 'i-lucide-external-link' },
  { id: 'paperclip', label: '附件', className: 'i-lucide-paperclip' },
  { id: 'hash', label: '井号', className: 'i-lucide-hash' },
  { id: 'atSign', label: '艾特', className: 'i-lucide-at-sign' }
];

const BY_ID = new Map(ICON_CATALOG.map(item => [item.id, item]));

export function findIcon(id: string | undefined | null): IconItem | undefined {
  if (!id) return undefined;
  return BY_ID.get(id);
}
