/**
 * 统一快捷键表（文档 16 ② / 文档 11 §6.2）。
 *
 * 依赖：无
 * 被依赖：composables/useShortcuts.ts、components/ShortcutCheatSheet.vue、core/commands.ts
 * 约束：
 *   1. 匹配一律用 event.code（物理键），禁止 event.key（Shift 会把 [ 变成 {）。
 *   2. 本表是元数据 + 冲突检测的唯一真源；执行仍由 useShortcuts 注入的 handler 完成。
 *   3. 只登记已落地动作，不登记未实现的绘制工具键以外的空壳。
 *
 * 20260918-chenweihua
 */

export type ShortcutWhen = 'global' | 'canvas';
export type ShortcutGroup = 'edit' | 'view' | 'arrange' | 'selection' | 'tool' | 'panel' | 'help';

export interface ShortcutDef {
  id: string;
  label: string;
  group: ShortcutGroup;
  /** 物理键 codes（KeyboardEvent.code） */
  codes: string[];
  /** Ctrl 或 Meta（Mac ⌘） */
  ctrlOrMeta?: boolean;
  shift?: boolean;
  /**
   * Shift 位不作要求（有也无所谓）。
   * 专治「+ / _ / = 这类要借 Shift 才打得出的符号键」：US 键盘上 + 就是 Shift+=，
   * 严格匹配会漏掉半数人的按法（改用 Shift 变体就成第二条记录，总览表也跟着变吵）。
   * 与 shift 互斥使用。20261002-chenweihua
   */
  anyShift?: boolean;
  alt?: boolean;
  /** 要求无任何修饰（工具字母） */
  bare?: boolean;
  when: ShortcutWhen;
  /** 展示用和弦，如 Ctrl+Z */
  chord: string;
  /**
   * 是否参与自动分发。false = 仅出现在总览表，由调用方手工处理
   * （如方向键微移允许 Shift/Alt 可选修饰，表驱动严格匹配放不下）。
   */
  dispatch?: boolean;
}

export const SHORTCUT_GROUP_LABELS: Record<ShortcutGroup, string> = {
  edit: '编辑',
  view: '视图',
  arrange: '排列',
  selection: '选择',
  tool: '工具',
  panel: '面板',
  help: '帮助'
};

/** 已落地快捷键登记表 */
export const SHORTCUTS: ShortcutDef[] = [
  // —— 编辑 ——
  { id: 'undo', label: '撤销', group: 'edit', codes: ['KeyZ'], ctrlOrMeta: true, when: 'global', chord: 'Ctrl+Z' },
  {
    id: 'redo',
    label: '重做',
    group: 'edit',
    codes: ['KeyZ'],
    ctrlOrMeta: true,
    shift: true,
    when: 'global',
    chord: 'Ctrl+Shift+Z'
  },
  { id: 'redo-y', label: '重做', group: 'edit', codes: ['KeyY'], ctrlOrMeta: true, when: 'global', chord: 'Ctrl+Y' },
  // 文档 35 §5.5.2 承诺的 Ctrl+S；此前表里没有这条，按键只被浏览器截走去「保存网页」。
  // 20260930-chenweihua
  { id: 'save', label: '保存', group: 'edit', codes: ['KeyS'], ctrlOrMeta: true, when: 'global', chord: 'Ctrl+S' },
  {
    id: 'delete',
    label: '删除',
    group: 'edit',
    codes: ['Delete', 'Backspace'],
    bare: true,
    when: 'canvas',
    chord: 'Delete'
  },
  {
    id: 'copy',
    label: '复制',
    group: 'edit',
    codes: ['KeyC'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+C'
  },
  {
    id: 'cut',
    label: '剪切',
    group: 'edit',
    codes: ['KeyX'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+X'
  },
  {
    id: 'paste',
    label: '粘贴',
    group: 'edit',
    codes: ['KeyV'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+V'
  },
  {
    id: 'duplicate',
    label: '创建副本',
    group: 'edit',
    codes: ['KeyD'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+D'
  },
  {
    id: 'transform-again',
    label: '重复上次变换',
    group: 'edit',
    codes: ['KeyD'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+D'
  },
  {
    id: 'copy-attributes',
    label: '复制属性',
    group: 'edit',
    codes: ['KeyC'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+C'
  },
  {
    id: 'paste-attributes',
    label: '粘贴属性',
    group: 'edit',
    codes: ['KeyV'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+V'
  },
  { id: 'group', label: '编组', group: 'edit', codes: ['KeyG'], ctrlOrMeta: true, when: 'canvas', chord: 'Ctrl+G' },
  {
    id: 'wrap-in-frame',
    label: '容器化（包进画框）',
    group: 'edit',
    codes: ['KeyG'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+G'
  },
  {
    id: 'ungroup',
    label: '解组',
    group: 'edit',
    codes: ['KeyG'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+G'
  },
  {
    id: 'create-component',
    label: '创建组件',
    group: 'edit',
    codes: ['KeyK'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+K'
  },
  {
    id: 'detach-instance',
    label: '解除实例',
    group: 'edit',
    codes: ['KeyB'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+B'
  },
  {
    id: 'lock',
    label: '锁定/解锁',
    group: 'edit',
    codes: ['KeyL'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+L'
  },
  {
    id: 'hide',
    label: '隐藏/显示',
    group: 'edit',
    codes: ['KeyH'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+H'
  },
  {
    id: 'rename-layer',
    label: '重命名图层',
    group: 'edit',
    codes: ['F2'],
    bare: true,
    when: 'global',
    chord: 'F2'
  },

  // —— 视图 ——
  {
    id: 'toggle-ruler',
    label: '显示/隐藏标尺',
    group: 'view',
    codes: ['KeyR'],
    shift: true,
    when: 'global',
    chord: 'Shift+R'
  },
  {
    id: 'toggle-guides',
    label: '显示/隐藏参考线',
    group: 'view',
    codes: ['Semicolon'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+;'
  },
  {
    // 文档 11 §4.10 / P1-T22-08：全页参考线锁定。20260923-chenweihua
    id: 'lock-guides',
    label: '锁定/解锁全部参考线',
    group: 'view',
    codes: ['Semicolon'],
    ctrlOrMeta: true,
    alt: true,
    when: 'global',
    chord: 'Ctrl+Alt+;'
  },
  {
    // 文档 11 §4.10 / P1-T22-08：清除当前页全部参考线（执行侧二次确认）。20260923-chenweihua
    id: 'guide-clear-all',
    label: '清除全部参考线',
    group: 'view',
    codes: ['Semicolon'],
    ctrlOrMeta: true,
    shift: true,
    when: 'global',
    chord: 'Ctrl+Shift+;'
  },
  {
    id: 'toggle-layout-grids',
    label: '显示/隐藏布局网格',
    group: 'view',
    codes: ['Digit4'],
    ctrlOrMeta: true,
    shift: true,
    when: 'global',
    chord: 'Ctrl+Shift+4'
  },
  {
    // 文档 11 §4.10 / P1-T22-08：像素网格显隐（prefs.showGrid）。20260923-chenweihua
    id: 'toggle-grid',
    label: '显示/隐藏像素网格',
    group: 'view',
    codes: ['Quote'],
    ctrlOrMeta: true,
    when: 'global',
    chord: "Ctrl+'"
  },
  {
    id: 'command-palette',
    label: '命令面板',
    group: 'view',
    codes: ['KeyK'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+K'
  },
  {
    // 放大 / 缩小：文档 04 §8.1 承诺的 Ctrl+= / Ctrl+-（含小键盘）。
    // 用 anyShift 是因为 + 与 = 同键 —— US 键盘的加号必须借 Shift，
    // 严格匹配会漏掉一半按法；不登记则落到浏览器「页面缩放」，把整个应用 UI 放大。
    // 20261002-chenweihua
    id: 'zoom-in',
    label: '放大',
    group: 'view',
    codes: ['Equal', 'NumpadAdd'],
    ctrlOrMeta: true,
    anyShift: true,
    when: 'global',
    chord: 'Ctrl+='
  },
  {
    id: 'zoom-out',
    label: '缩小',
    group: 'view',
    codes: ['Minus', 'NumpadSubtract'],
    ctrlOrMeta: true,
    anyShift: true,
    when: 'global',
    chord: 'Ctrl+-'
  },
  {
    // 与底栏/顶栏「恢复视图」按钮、双击缩放输入框同一动作：100% + 画布居中。
    // 沿用 Figma / 站内 BPMN 设计器的口径取 Ctrl+0；浏览器默认用它做「页面缩放复位」，
    // 由 handler 的 preventDefault 拦掉。20261002-chenweihua
    id: 'zoom-reset',
    label: '恢复视图 100%',
    group: 'view',
    codes: ['Digit0'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+0'
  },
  {
    // 适应画布。文档 04 §8.1 原写 Ctrl+1，但 Ctrl+1 是浏览器「切到第 1 个标签页」的
    // 保留键，页面未必收得到 keydown，不值得赌；改用 Figma 同款的 Shift+1，
    // 也与下一条「缩放到选区 Shift+2」凑成一对。20261002-chenweihua
    id: 'zoom-fit-canvas',
    label: '适应画布',
    group: 'view',
    codes: ['Digit1'],
    shift: true,
    when: 'global',
    chord: 'Shift+1'
  },
  {
    // 缩放到选区：文档 04 §8.1 / §10.3 原定键位即为 Shift+2。空选区时不动视口。
    // 20261002-chenweihua
    id: 'zoom-fit-selection',
    label: '缩放到选区',
    group: 'view',
    codes: ['Digit2'],
    shift: true,
    when: 'global',
    chord: 'Shift+2'
  },
  {
    id: 'shortcut-sheet',
    label: '快捷键总览',
    group: 'help',
    codes: ['Slash'],
    shift: true,
    when: 'global',
    chord: '?'
  },

  // —— 面板 ——
  {
    id: 'toggle-left',
    label: '左面板显隐',
    group: 'panel',
    codes: ['BracketLeft'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+['
  },
  {
    id: 'toggle-right',
    label: '右面板显隐',
    group: 'panel',
    codes: ['BracketRight'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+]'
  },
  {
    id: 'open-assets',
    label: '资产面板',
    group: 'panel',
    codes: ['KeyE'],
    shift: true,
    when: 'global',
    chord: 'Shift+E'
  },
  {
    id: 'toggle-focus',
    label: '专注模式',
    group: 'view',
    codes: ['Backslash'],
    ctrlOrMeta: true,
    when: 'global',
    chord: 'Ctrl+\\'
  },
  {
    id: 'toggle-perf',
    label: '性能面板',
    group: 'view',
    codes: ['Digit3'],
    shift: true,
    when: 'global',
    chord: 'Shift+3'
  },

  // —— 选择 ——
  { id: 'escape', label: '取消选中', group: 'selection', codes: ['Escape'], bare: true, when: 'global', chord: 'Esc' },
  {
    id: 'bring-front',
    label: '置于顶层',
    group: 'selection',
    codes: ['ArrowUp'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Shift+Ctrl+↑'
  },
  {
    id: 'send-back',
    label: '置于底层',
    group: 'selection',
    codes: ['ArrowDown'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Shift+Ctrl+↓'
  },
  {
    id: 'selection-history-back',
    label: '上一次选区',
    group: 'selection',
    codes: ['ArrowLeft'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+←'
  },
  {
    id: 'selection-history-forward',
    label: '下一次选区',
    group: 'selection',
    codes: ['ArrowRight'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+→'
  },
  {
    id: 'nudge',
    label: '微移（Shift 大步 / Alt 关吸附）',
    group: 'selection',
    codes: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    when: 'canvas',
    chord: '方向键',
    dispatch: false
  },
  {
    id: 'mindmap-child',
    label: '思维导图子级',
    group: 'selection',
    codes: ['Tab'],
    bare: true,
    when: 'canvas',
    chord: 'Tab'
  },
  {
    id: 'mindmap-sibling',
    label: '思维导图同级',
    group: 'selection',
    codes: ['Enter'],
    bare: true,
    when: 'canvas',
    chord: 'Enter'
  },
  {
    id: 'select-all',
    label: '全选',
    group: 'selection',
    codes: ['KeyA'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+A'
  },
  {
    id: 'invert-selection',
    label: '反选',
    group: 'selection',
    codes: ['KeyU'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+U'
  },
  {
    id: 'select-parent',
    label: '选择父级',
    group: 'selection',
    codes: ['Enter'],
    ctrlOrMeta: true,
    when: 'canvas',
    chord: 'Ctrl+Enter'
  },
  {
    id: 'select-siblings',
    label: '选择同父',
    group: 'selection',
    codes: ['KeyB'],
    ctrlOrMeta: true,
    shift: true,
    when: 'canvas',
    chord: 'Ctrl+Shift+B'
  },
  {
    id: 'select-same-type',
    label: '选择同类型',
    group: 'selection',
    codes: ['KeyA'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+A'
  },

  // —— 排列（Alt+字母）——
  { id: 'align-left', label: '左对齐', group: 'arrange', codes: ['KeyA'], alt: true, when: 'canvas', chord: 'Alt+A' },
  { id: 'align-right', label: '右对齐', group: 'arrange', codes: ['KeyD'], alt: true, when: 'canvas', chord: 'Alt+D' },
  { id: 'align-top', label: '顶对齐', group: 'arrange', codes: ['KeyW'], alt: true, when: 'canvas', chord: 'Alt+W' },
  {
    id: 'align-bottom',
    label: '底对齐',
    group: 'arrange',
    codes: ['KeyS'],
    alt: true,
    when: 'canvas',
    chord: 'Alt+S'
  },
  {
    id: 'align-hcenter',
    label: '水平居中',
    group: 'arrange',
    codes: ['KeyH'],
    alt: true,
    when: 'canvas',
    chord: 'Alt+H'
  },
  {
    id: 'align-vcenter',
    label: '垂直居中',
    group: 'arrange',
    codes: ['KeyV'],
    alt: true,
    when: 'canvas',
    chord: 'Alt+V'
  },
  {
    id: 'distribute-h',
    label: '水平分布',
    group: 'arrange',
    codes: ['KeyH'],
    alt: true,
    shift: true,
    when: 'canvas',
    chord: 'Alt+Shift+H'
  },
  {
    id: 'distribute-v',
    label: '垂直分布',
    group: 'arrange',
    codes: ['KeyV'],
    alt: true,
    shift: true,
    when: 'canvas',
    chord: 'Alt+Shift+V'
  },

  // —— 工具字母 ——
  { id: 'tool-select', label: '选择工具', group: 'tool', codes: ['KeyV'], bare: true, when: 'canvas', chord: 'V' },
  { id: 'tool-hand', label: '手型工具', group: 'tool', codes: ['KeyH'], bare: true, when: 'canvas', chord: 'H' },
  { id: 'tool-sticky', label: '便签', group: 'tool', codes: ['KeyN'], bare: true, when: 'canvas', chord: 'N' },
  { id: 'tool-text', label: '文本', group: 'tool', codes: ['KeyT'], bare: true, when: 'canvas', chord: 'T' },
  { id: 'tool-shape', label: '图形', group: 'tool', codes: ['KeyR'], bare: true, when: 'canvas', chord: 'R' },
  { id: 'tool-pen', label: '画笔', group: 'tool', codes: ['KeyP'], bare: true, when: 'canvas', chord: 'P' },
  {
    id: 'cycle-anchor-kind',
    label: '切换端点类型',
    group: 'arrange',
    codes: ['KeyM'],
    ctrlOrMeta: true,
    alt: true,
    when: 'canvas',
    chord: 'Ctrl+Alt+M'
  },
  { id: 'tool-eraser', label: '橡皮', group: 'tool', codes: ['KeyE'], bare: true, when: 'canvas', chord: 'E' },
  { id: 'tool-connector', label: '连线', group: 'tool', codes: ['KeyL'], bare: true, when: 'canvas', chord: 'L' },
  { id: 'tool-frame', label: '画框', group: 'tool', codes: ['KeyF'], bare: true, when: 'canvas', chord: 'F' },
  { id: 'tool-image', label: '图片', group: 'tool', codes: ['KeyI'], bare: true, when: 'canvas', chord: 'I' },
  {
    id: 'eyedropper',
    label: '吸管取色',
    group: 'tool',
    codes: ['KeyI'],
    shift: true,
    when: 'canvas',
    chord: 'Shift+I'
  },
  { id: 'tool-scale', label: '比例缩放', group: 'tool', codes: ['KeyK'], bare: true, when: 'canvas', chord: 'K' },
  {
    id: 'tool-laser',
    label: '激光笔',
    group: 'tool',
    codes: ['KeyK'],
    shift: true,
    when: 'canvas',
    chord: 'Shift+K'
  },
  // 评论入口已注释关闭：工具条按钮、裸键 C、右键菜单三处入口一起撤掉，
  // 留着这条定义只会在「快捷键」设置里挂一个点了没反应的「评论」动作。
  // { id: 'tool-comment', label: '评论', group: 'tool', codes: ['KeyC'], bare: true, when: 'canvas', chord: 'C' },
  { id: 'tool-table', label: '表格', group: 'tool', codes: ['KeyB'], bare: true, when: 'canvas', chord: 'B' }
];

/** 修饰符签名：用于冲突检测与匹配 */
function modKey(def: ShortcutDef): string {
  const parts: string[] = [];
  if (def.ctrlOrMeta) parts.push('ctrl');
  if (def.shift) parts.push('shift');
  if (def.anyShift) parts.push('any-shift');
  if (def.alt) parts.push('alt');
  if (def.bare) parts.push('bare');
  return parts.join('+') || 'none';
}

/**
 * 事件是否命中某条快捷键定义。
 * bare：要求四个修饰全无；anyShift：Shift 位不参与比对；否则逐项比对
 * （未声明的修饰必须为 false）。
 */
export function matchShortcut(event: KeyboardEvent, def: ShortcutDef): boolean {
  if (!def.codes.includes(event.code)) return false;
  const ctrl = event.ctrlKey || event.metaKey;
  if (def.bare) {
    return !ctrl && !event.shiftKey && !event.altKey;
  }
  if (Boolean(def.ctrlOrMeta) !== ctrl) return false;
  if (!def.anyShift && Boolean(def.shift) !== event.shiftKey) return false;
  if (Boolean(def.alt) !== event.altKey) return false;
  return true;
}

/**
 * 冲突检测：同一 code + 同一修饰签名出现两次即冲突。
 * redo / redo-y 同动作不同键，不算冲突。
 */
export function findShortcutConflicts(defs: ShortcutDef[] = SHORTCUTS): string[] {
  const seen = new Map<string, string>();
  const conflicts: string[] = [];
  for (const def of defs) {
    for (const code of def.codes) {
      const key = `${code}|${modKey(def)}`;
      const prev = seen.get(key);
      if (prev && prev !== def.id) {
        conflicts.push(`${prev} ↔ ${def.id} (${key})`);
      } else {
        seen.set(key, def.id);
      }
    }
  }
  return conflicts;
}

/** 按 id 查找 */
export function shortcutById(id: string): ShortcutDef | undefined {
  return SHORTCUTS.find(s => s.id === id);
}
