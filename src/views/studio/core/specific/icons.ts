/**
 * 内置图标清单。类名必须是字面量，UnoCSS 才会扫到。
 * 20260920-chenweihua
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
  { id: 'clock', label: '时钟', className: 'i-lucide-clock' }
];

const BY_ID = new Map(ICON_CATALOG.map(item => [item.id, item]));

export function findIcon(id: string | undefined | null): IconItem | undefined {
  if (!id) return undefined;
  return BY_ID.get(id);
}
