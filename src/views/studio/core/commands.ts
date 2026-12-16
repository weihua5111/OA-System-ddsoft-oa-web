/**
 * 命令面板注册表 + 模糊检索（文档 16 ③）。
 *
 * 依赖：无（run 由装配方注入，保持 core 纯数据）
 * 被依赖：components/CommandPalette.vue、composables/useCommands.ts
 * 约束：
 *   1. 本期只登记已有能力（对齐/视图/编辑/面板），不登记未实现导出类。
 *   2. 检索为子序列模糊匹配（无拼音，拼音属 P2）。
 *
 * 20260918-chenweihua
 */

export type CommandGroup = 'edit' | 'view' | 'arrange' | 'panel' | 'selection';

export interface CommandDef {
  id: string;
  title: string;
  group: CommandGroup;
  /** 关联快捷键 id（仅展示） */
  shortcutId?: string;
  keywords?: string[];
}

export const COMMAND_GROUP_LABELS: Record<CommandGroup, string> = {
  edit: '编辑',
  view: '视图',
  arrange: '排列',
  panel: '面板',
  selection: '选择'
};

/** 核心命令清单（约 30 条，可随能力增长） */
export const COMMANDS: CommandDef[] = [
  { id: 'undo', title: '撤销', group: 'edit', shortcutId: 'undo', keywords: ['undo'] },
  { id: 'redo', title: '重做', group: 'edit', shortcutId: 'redo', keywords: ['redo'] },
  { id: 'delete', title: '删除选中', group: 'edit', shortcutId: 'delete', keywords: ['delete', 'remove'] },
  { id: 'copy', title: '复制', group: 'edit', shortcutId: 'copy', keywords: ['copy'] },
  { id: 'cut', title: '剪切', group: 'edit', shortcutId: 'cut', keywords: ['cut'] },
  { id: 'paste', title: '粘贴', group: 'edit', shortcutId: 'paste', keywords: ['paste'] },
  { id: 'paste-here', title: '粘贴到此处', group: 'edit', keywords: ['paste'] },
  { id: 'duplicate', title: '创建副本', group: 'edit', shortcutId: 'duplicate', keywords: ['duplicate'] },
  {
    id: 'transform-again',
    title: '重复上次变换',
    group: 'edit',
    shortcutId: 'transform-again',
    keywords: ['transform', 'again', '重复', '变换']
  },
  {
    id: 'copy-attributes',
    title: '复制属性',
    group: 'edit',
    shortcutId: 'copy-attributes',
    keywords: ['copy', 'style', '属性']
  },
  {
    id: 'paste-attributes',
    title: '粘贴属性',
    group: 'edit',
    shortcutId: 'paste-attributes',
    keywords: ['paste', 'style', '属性']
  },
  { id: 'group', title: '编组', group: 'edit', shortcutId: 'group' },
  {
    id: 'wrap-in-frame',
    title: '容器化（包进画框）',
    group: 'edit',
    shortcutId: 'wrap-in-frame',
    keywords: ['frame', '容器', '画框', 'wrap']
  },
  { id: 'ungroup', title: '解组', group: 'edit', shortcutId: 'ungroup' },
  { id: 'create-component', title: '创建组件', group: 'edit', shortcutId: 'create-component', keywords: ['component'] },
  { id: 'create-instance', title: '创建实例', group: 'edit', keywords: ['instance'] },
  { id: 'detach-instance', title: '解除实例', group: 'edit', shortcutId: 'detach-instance', keywords: ['detach'] },
  { id: 'reset-instance', title: '复位覆盖', group: 'edit', keywords: ['reset'] },
  { id: 'release-component', title: '脱离组件', group: 'edit', keywords: ['release'] },
  { id: 'lock', title: '锁定/解锁', group: 'edit', shortcutId: 'lock' },
  { id: 'hide', title: '隐藏/显示', group: 'edit', shortcutId: 'hide' },
  {
    id: 'rename-layer',
    title: '重命名图层',
    group: 'edit',
    shortcutId: 'rename-layer',
    keywords: ['rename', '重命名', '图层']
  },
  // 评论入口已注释关闭（检索该关键字，同批次多处）：命令面板里搜不到「评论」，也就没有第三个创建评论钉的入口。
  // { id: 'add-comment', title: '添加评论', group: 'edit', keywords: ['comment', '评论'] },

  { id: 'toggle-ruler', title: '显示/隐藏标尺', group: 'view', shortcutId: 'toggle-ruler' },
  { id: 'toggle-guides', title: '显示/隐藏参考线', group: 'view', shortcutId: 'toggle-guides' },
  // 像素网格：与 shortcuts.toggle-grid / Ctrl+' 同源。20260923-chenweihua
  {
    id: 'toggle-grid',
    title: '显示/隐藏像素网格',
    group: 'view',
    shortcutId: 'toggle-grid',
    keywords: ['grid', '像素网格']
  },
  {
    id: 'toggle-layout-grids',
    title: '显示/隐藏布局网格',
    group: 'view',
    shortcutId: 'toggle-layout-grids',
    keywords: ['layout', 'grid', '布局网格', '基线']
  },
  {
    id: 'lock-guides',
    title: '锁定/解锁全部参考线',
    group: 'view',
    shortcutId: 'lock-guides',
    keywords: ['guide', 'lock', '参考线', '锁定']
  },
  {
    id: 'guide-clear-all',
    title: '清除全部参考线',
    group: 'view',
    shortcutId: 'guide-clear-all',
    keywords: ['guide', 'clear', '参考线', '清除']
  },
  { id: 'toggle-snap-guide', title: '开关参考线吸附', group: 'view' },
  { id: 'toggle-snap-grid', title: '开关网格吸附', group: 'view' },
  { id: 'zoom-in', title: '放大', group: 'view', shortcutId: 'zoom-in', keywords: ['zoom', '放大'] },
  { id: 'zoom-out', title: '缩小', group: 'view', shortcutId: 'zoom-out', keywords: ['zoom', '缩小'] },
  {
    id: 'zoom-reset',
    title: '恢复视图 100%',
    group: 'view',
    shortcutId: 'zoom-reset',
    keywords: ['zoom', 'reset', '重置']
  },
  {
    id: 'zoom-fit-canvas',
    title: '适应画布',
    group: 'view',
    shortcutId: 'zoom-fit-canvas',
    keywords: ['zoom', 'fit', 'canvas', '适应', '画布']
  },
  {
    id: 'zoom-fit-selection',
    title: '缩放到选区',
    group: 'view',
    shortcutId: 'zoom-fit-selection',
    keywords: ['zoom', 'fit', 'selection', '适应', '选中', '选区']
  },
  {
    id: 'toggle-focus',
    title: '专注模式（隐藏 UI）',
    group: 'view',
    shortcutId: 'toggle-focus',
    keywords: ['focus', 'fullscreen', 'chrome', '专注', '全屏']
  },
  {
    id: 'toggle-perf',
    title: '性能面板',
    group: 'view',
    shortcutId: 'toggle-perf',
    keywords: ['fps', 'perf', 'performance', 'memory', '性能', '帧率']
  },
  {
    id: 'eyedropper',
    title: '吸管取色',
    group: 'edit',
    shortcutId: 'eyedropper',
    keywords: ['eyedropper', 'pipette', '吸管', '取色', 'I']
  },
  {
    id: 'toggle-quality-panel',
    title: '质量检查',
    group: 'view',
    keywords: ['quality', 'lint', 'a11y', '色盲', '对比度', '质量检查', '无障碍']
  },
  {
    id: 'toggle-naming-lint',
    title: '命名规范检查',
    group: 'view',
    keywords: ['naming', 'rename', 'lint', '未命名', '默认名', '命名检查']
  },
  {
    id: 'toggle-text-overflow-lint',
    title: '文字溢出检查',
    group: 'view',
    keywords: ['overflow', 'truncate', 'ellipsis', '溢出', '截断', '文字检查']
  },
  {
    id: 'toggle-event-debug',
    title: '事件调试',
    group: 'panel',
    keywords: ['event', 'prototype', 'debug', '交互', '事件日志']
  },
  {
    id: 'toggle-event-hit-viz',
    title: '事件命中区可视化',
    group: 'panel',
    keywords: ['hit', 'interactive', '命中', '可交互']
  },
  {
    id: 'toggle-lowcode',
    title: '低代码动作',
    group: 'panel',
    keywords: ['lowcode', 'fetch', 'toast', '表单', '低代码']
  },

  { id: 'align-left', title: '左对齐', group: 'arrange', shortcutId: 'align-left' },
  { id: 'align-right', title: '右对齐', group: 'arrange', shortcutId: 'align-right' },
  { id: 'align-top', title: '顶对齐', group: 'arrange', shortcutId: 'align-top' },
  { id: 'align-bottom', title: '底对齐', group: 'arrange', shortcutId: 'align-bottom' },
  { id: 'align-hcenter', title: '水平居中', group: 'arrange', shortcutId: 'align-hcenter' },
  { id: 'align-vcenter', title: '垂直居中', group: 'arrange', shortcutId: 'align-vcenter' },
  { id: 'distribute-h', title: '水平分布', group: 'arrange', shortcutId: 'distribute-h' },
  { id: 'distribute-v', title: '垂直分布', group: 'arrange', shortcutId: 'distribute-v' },
  { id: 'bool-union', title: '布尔并集', group: 'arrange', keywords: ['union', 'boolean'] },
  { id: 'bool-subtract', title: '布尔差集', group: 'arrange', keywords: ['subtract', 'difference'] },
  { id: 'bool-intersect', title: '布尔交集', group: 'arrange', keywords: ['intersect'] },
  { id: 'bool-exclude', title: '布尔排除', group: 'arrange', keywords: ['exclude', 'xor'] },
  { id: 'use-as-mask', title: '用作蒙版', group: 'arrange', keywords: ['mask', '蒙版'] },
  { id: 'release-mask', title: '释放蒙版', group: 'arrange', keywords: ['mask', 'unmask', '蒙版'] },
  { id: 'convert-vector', title: '转为矢量', group: 'arrange', keywords: ['vector', 'outline'] },
  { id: 'vector-pen', title: '钢笔', group: 'arrange', keywords: ['pen', 'path'] },
  {
    id: 'refit-vector',
    title: '平滑路径',
    group: 'arrange',
    keywords: ['fit', 'curve', 'smooth', '平滑', '重拟合']
  },
  {
    id: 'simplify-vector',
    title: '简化路径',
    group: 'arrange',
    keywords: ['simplify', '简化', 'douglas']
  },
  {
    id: 'reverse-vector',
    title: '反转路径',
    group: 'arrange',
    keywords: ['reverse', '反转', '方向']
  },
  {
    id: 'close-vector',
    title: '闭合路径',
    group: 'arrange',
    keywords: ['close', '闭合', 'closed']
  },
  {
    id: 'cycle-anchor-kind',
    title: '切换端点类型（角点/平滑/对称）',
    group: 'arrange',
    shortcutId: 'cycle-anchor-kind',
    keywords: ['anchor', 'smooth', 'corner', '对称', '平滑']
  },
  { id: 'flip-h', title: '水平翻转', group: 'arrange', keywords: ['flip', 'horizontal', '翻转'] },
  { id: 'flip-v', title: '垂直翻转', group: 'arrange', keywords: ['flip', 'vertical', '翻转'] },
  {
    id: 'rotate-90-cw',
    title: '顺时针旋转 90°',
    group: 'arrange',
    keywords: ['rotate', '旋转', '90']
  },
  {
    id: 'rotate-90-ccw',
    title: '逆时针旋转 90°',
    group: 'arrange',
    keywords: ['rotate', '旋转', '90']
  },

  { id: 'toggle-left', title: '左面板显隐', group: 'panel', shortcutId: 'toggle-left' },
  { id: 'toggle-right', title: '右面板显隐', group: 'panel', shortcutId: 'toggle-right' },
  {
    id: 'open-assets',
    title: '打开资产面板',
    group: 'panel',
    shortcutId: 'open-assets',
    keywords: ['assets', '组件', '变量', 'shift+e']
  },

  { id: 'clear-selection', title: '取消选中', group: 'selection', shortcutId: 'escape' },
  {
    id: 'bring-front',
    title: '置于顶层',
    group: 'selection',
    shortcutId: 'bring-front',
    keywords: ['front', 'zindex']
  },
  { id: 'send-back', title: '置于底层', group: 'selection', shortcutId: 'send-back', keywords: ['back'] },
  { id: 'bring-forward', title: '上移一层', group: 'selection' },
  { id: 'send-backward', title: '下移一层', group: 'selection' },
  {
    id: 'mindmap-child',
    title: '思维导图子级',
    group: 'selection',
    shortcutId: 'mindmap-child',
    keywords: ['mindmap', 'tab', 'sticky', '便签', '子级']
  },
  {
    id: 'mindmap-sibling',
    title: '思维导图同级',
    group: 'selection',
    shortcutId: 'mindmap-sibling',
    keywords: ['mindmap', 'enter', 'sticky', '便签', '同级']
  },
  { id: 'edit-table', title: '编辑表格', group: 'selection', keywords: ['table', '表格', '单元格'] }
];

/**
 * 子序列模糊匹配：query 的每个字符按序出现在 haystack 中即可。
 * 空 query 视为全匹配。
 */
export function fuzzyMatch(haystack: string, query: string): boolean {
  if (!query) return true;
  const h = haystack.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return true;
  let i = 0;
  for (const ch of h) {
    if (ch === q[i]) {
      i += 1;
      if (i >= q.length) return true;
    }
  }
  return false;
}

export interface RankedCommand {
  command: CommandDef;
  /** 越小越靠前：最近使用优先，其次标题前缀命中 */
  score: number;
}

/**
 * 检索命令。recentIds 靠前；同组内按 title 稳定排序。
 */
export function searchCommands(options: {
  query: string;
  recentIds?: string[];
  commands?: CommandDef[];
}): RankedCommand[] {
  const list = options.commands ?? COMMANDS;
  const recent = options.recentIds ?? [];
  const recentRank = new Map(recent.map((id, i) => [id, i]));
  const out: RankedCommand[] = [];

  for (const command of list) {
    const blob = [command.title, command.id, ...(command.keywords ?? [])].join(' ');
    if (fuzzyMatch(blob, options.query)) {
      const ri = recentRank.get(command.id);
      const prefix = command.title.toLowerCase().startsWith(options.query.toLowerCase().trim()) ? 0 : 1;
      const score = (ri !== undefined ? ri : 1000) * 10 + prefix;
      out.push({ command, score });
    }
  }

  out.sort((a, b) => a.score - b.score || a.command.title.localeCompare(b.command.title, 'zh'));
  return out;
}
