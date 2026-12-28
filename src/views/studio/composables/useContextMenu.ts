/**
 * 画布右键菜单：开闭、锚点、命中上下文、菜单项可用性（文档 18 / P1-T26-21）。
 *
 * 依赖：core/commands|shortcuts、stores selection/document/clipboard/guides/prefs
 * 被依赖：ContextMenu.vue、CanvasDom、editor
 * 约束：打开时只扫选中集算可用性，不扫全页；菜单态为模块单例（跨 CanvasDom/编辑器共享）；
 *       条件不满足只 disabled，不隐藏（edit-table / mindmap-child / mindmap-sibling 除外，按类型条件插入）。
 * 20260918-chenweihua
 * 20260922-chenweihua：空白/节点/参考线补变换、粘贴到此处、重命名、视图开关（P1-T26-21）
 */

import { computed, ref } from 'vue';
import { findDefByMain } from '../core/component/model';
import { resolveComponentRoot } from '../core/component/ops';
import { canConvertToVector } from '../core/geom';
import { canUseAsMask } from '../core/mask';
import { canWrapInFrame } from '../core/wrapInFrame';
import { shortcutById } from '../core/shortcuts';
import { getLastTransform } from '../core/lastTransform';
import { useClipboardStore } from '../stores/clipboard';
import { useDocumentStore } from '../stores/document';
import { useGuidesStore } from '../stores/guides';
import { usePrefsStore } from '../stores/prefs';
import { useSelectionStore } from '../stores/selection';
import { useVectorEditStore } from '../stores/vectorEdit';
import { planSelectParent, planSelectSameType } from '../core/selectionOps';

export type ContextMenuKind = 'node' | 'empty' | 'guide';

export interface ContextMenuItem {
  id: string;
  /** 展示文案；锁定/隐藏随态切换 */
  label: string;
  icon?: string;
  chord?: string;
  disabled?: boolean;
  /** 分组分隔：本项前画一条线 */
  dividerBefore?: boolean;
  children?: ContextMenuItem[];
}

export interface ContextMenuState {
  open: boolean;
  kind: ContextMenuKind;
  /** 屏幕坐标（fixed 定位） */
  screenX: number;
  screenY: number;
  /** 世界坐标（粘贴锚点） */
  worldX: number;
  worldY: number;
  guideId: string | null;
}

const state = ref<ContextMenuState>({
  open: false,
  kind: 'empty',
  screenX: 0,
  screenY: 0,
  worldX: 0,
  worldY: 0,
  guideId: null
});

/**
 * 粘贴锚点必须与 state 同级（模块单例）。
 * openAt 在 CanvasDom、takePasteAnchor 在 editor，若放进 useContextMenu() 体内
 * 会各拿一份闭包，空白「粘贴到此处」永远对不上指针。
 * 20260918-chenweihua
 */
let stickyAnchor: { x: number; y: number; fromEmpty: boolean } | null = null;

function chordOf(commandId: string, fallback = ''): string {
  return shortcutById(commandId)?.chord ?? fallback;
}

/**
 * 按当前选中 / 剪贴板 / 参考线拼菜单。条件不满足只 disabled，不隐藏。
 */
export function buildContextMenuItems(kind: ContextMenuKind, guideId: string | null): ContextMenuItem[] {
  if (kind === 'guide') return buildGuideItems(guideId);
  if (kind === 'empty') return buildEmptyItems();
  return buildNodeItems();
}

function buildEmptyItems(): ContextMenuItem[] {
  const clip = useClipboardStore();
  const prefs = usePrefsStore();
  const selection = useSelectionStore();
  const empty = !clip.hasContent;
  return [
    { id: 'paste', label: '粘贴', icon: 'i-lucide-clipboard-paste', chord: chordOf('paste'), disabled: empty },
    {
      id: 'paste-here',
      label: '粘贴到此处',
      icon: 'i-lucide-crosshair',
      disabled: empty
    },
    {
      id: 'select-all',
      label: '全选',
      icon: 'i-lucide-square-dashed-mouse-pointer',
      chord: chordOf('select-all'),
      dividerBefore: true
    },
    {
      id: 'vector-pen',
      label: '钢笔',
      icon: 'i-lucide-pen-tool',
      dividerBefore: true
    },
    // 评论入口已注释关闭（检索该关键字，同批次多处）：画布空白右键的「添加评论」。
    // { id: 'add-comment', label: '添加评论', icon: 'i-lucide-message-square', dividerBefore: true },
    {
      id: 'toggle-ruler',
      label: prefs.prefs.rulerVisible ? '隐藏标尺' : '显示标尺',
      icon: 'i-lucide-ruler',
      chord: chordOf('toggle-ruler'),
      dividerBefore: true
    },
    {
      id: 'toggle-guides',
      label: prefs.prefs.guidesVisible ? '隐藏参考线' : '显示参考线',
      icon: 'i-lucide-separator-vertical',
      chord: chordOf('toggle-guides')
    },
    {
      id: 'toggle-grid',
      label: prefs.prefs.showGrid ? '隐藏网格' : '显示网格',
      icon: 'i-lucide-grid-3x3'
    },
    {
      id: 'zoom-fit-canvas',
      label: '适应画布',
      icon: 'i-lucide-expand',
      chord: chordOf('zoom-fit-canvas'),
      dividerBefore: true
    },
    {
      id: 'zoom-fit-selection',
      label: '缩放到选区',
      icon: 'i-lucide-scan',
      chord: chordOf('zoom-fit-selection'),
      disabled: selection.selectedIds.length === 0
    },
    {
      id: 'zoom-reset',
      label: '恢复视图 100%',
      icon: 'i-lucide-maximize',
      chord: chordOf('zoom-reset')
    }
  ];
}

function buildGuideItems(guideId: string | null): ContextMenuItem[] {
  const guides = useGuidesStore();
  const prefs = usePrefsStore();
  const guide = guideId ? guides.pageGuides.find(g => g.id === guideId) : undefined;
  const locked = Boolean(guide?.locked);
  const hasAny = guides.pageGuides.length > 0;
  return [
    {
      id: 'guide-delete',
      label: '删除本参考线',
      icon: 'i-lucide-trash-2',
      disabled: !guide || locked
    },
    {
      id: 'guide-clear-all',
      label: '清除本页全部参考线',
      icon: 'i-lucide-x',
      disabled: !hasAny,
      dividerBefore: true
    },
    {
      id: 'guide-toggle-lock',
      label: locked ? '解锁本参考线' : '锁定本参考线',
      icon: locked ? 'i-lucide-lock-open' : 'i-lucide-lock',
      disabled: !guide,
      dividerBefore: true
    },
    {
      id: 'toggle-guides',
      label: prefs.prefs.guidesVisible ? '隐藏全部参考线' : '显示全部参考线',
      icon: 'i-lucide-eye-off',
      chord: chordOf('toggle-guides'),
      dividerBefore: true
    }
  ];
}

/** 子菜单所有项均禁用时报灰父级 */
function allDisabled(items: ContextMenuItem[]): boolean {
  return items.every(i => i.disabled === true);
}

/** 单选节点可作为实例：自身是实例或已是主组件/组件定义 */
function canCreateInstanceOf(
  single: import('../types/schema').ComponentSchema | undefined,
  document: ReturnType<typeof useDocumentStore>
): boolean {
  if (!single) return false;
  if (single.componentId) return true;
  return (
    findDefByMain(
      {
        defs: document.doc?.componentDefs ?? [],
        sets: document.doc?.componentSets ?? [],
        tokens: document.doc?.tokenCollections ?? []
      },
      single.id
    ) !== null
  );
}

/**
 * 节点能力计算器：提取全部条件判断，降低 buildNodeItems 圈复杂度
 * 20261007-chenweihua
 */
function computeNodeCapabilities() {
  const selection = useSelectionStore();
  const document = useDocumentStore();
  const clip = useClipboardStore();
  const ids = selection.selectedIds;
  const hasSel = ids.length > 0;
  const nodes = hasSel ? document.getComponentsByIds(ids) : [];
  const pageNodes = document.orderedComponents;

  const allLocked = nodes.length > 0 && nodes.every(n => n.locked);
  const allHidden = nodes.length > 0 && nodes.every(n => n.hidden);
  const canGroup = nodes.length >= 2;
  const canWrap = canWrapInFrame(pageNodes, ids);
  const canUngroup = nodes.some(n => Boolean(n.groupId));
  const canAlign = nodes.length >= 2;
  const canDistribute = nodes.length >= 3;
  const canBool = nodes.length >= 2 && nodes.every(n => canConvertToVector(n));
  const canConvert = nodes.some(n => n.type !== 'vector' && canConvertToVector(n));
  const canRefit = nodes.some(n => n.type === 'vector');
  const canSimplify = canRefit;
  const canReverse = canRefit;
  const canClose = nodes.some(n => {
    if (n.type !== 'vector') return false;
    const subs = (n as import('../types/schema').VectorNode).subPaths;
    return subs.some(sp => !sp.closed && sp.anchors.length >= 3);
  });
  const vectorEdit = useVectorEditStore();
  const canCycleAnchor = Boolean(vectorEdit.nodeId) && vectorEdit.anchorIds.length > 0;
  const canUseMask = nodes.some(n => canUseAsMask(n) && !n.isMask);
  const canReleaseMask = nodes.some(n => Boolean(n.isMask));
  const clipEmpty = !clip.hasContent;
  const styleEmpty = !clip.hasStyleContent;
  const componentRoot = resolveComponentRoot(pageNodes, ids);
  const canCreate =
    Boolean(componentRoot) &&
    !pageNodes.find(n => n.id === componentRoot)?.componentId &&
    !findDefByMain(
      {
        defs: document.doc?.componentDefs ?? [],
        sets: document.doc?.componentSets ?? [],
        tokens: document.doc?.tokenCollections ?? []
      },
      componentRoot ?? ''
    );
  const single = ids.length === 1 ? pageNodes.find(n => n.id === ids[0]) : undefined;
  const canEditTable = single?.type === 'table';
  const canInstance = canCreateInstanceOf(single, document);
  const canDetach = nodes.some(n => Boolean(n.componentId));
  const canReset = nodes.some(n => Boolean(n.componentId && n.overrides && Object.keys(n.overrides).length > 0));
  const canRelease = nodes.some(n => document.isMainComponent(n.id));

  return {
    hasSel,
    allLocked,
    allHidden,
    canGroup,
    canWrap,
    canUngroup,
    canAlign,
    canDistribute,
    canBool,
    canConvert,
    canRefit,
    canSimplify,
    canReverse,
    canClose,
    canCycleAnchor,
    canUseMask,
    canReleaseMask,
    clipEmpty,
    styleEmpty,
    canCreate,
    canEditTable,
    canInstance,
    canDetach,
    canReset,
    canRelease,
    single
  };
}

function buildNodeItems(): ContextMenuItem[] {
  const cap = computeNodeCapabilities();
  const selection = useSelectionStore();
  const document = useDocumentStore();
  const ids = selection.selectedIds;
  const pageNodes = document.orderedComponents;
  const single = cap.single;

  const selectChildren: ContextMenuItem[] = [
    {
      id: 'select-parent',
      label: '选择父级',
      icon: 'i-lucide-corner-left-up',
      chord: chordOf('select-parent'),
      disabled: !planSelectParent(pageNodes, ids)
    },
    {
      id: 'select-siblings',
      label: '选择同父',
      icon: 'i-lucide-layout-list',
      chord: chordOf('select-siblings'),
      disabled: !cap.hasSel
    },
    {
      id: 'select-same-type',
      label: '选择同类型',
      icon: 'i-lucide-boxes',
      chord: chordOf('select-same-type'),
      disabled: !cap.hasSel || planSelectSameType(pageNodes, ids, selection.depthTop).length <= ids.length
    },
    { id: 'invert-selection', label: '反选', icon: 'i-lucide-flip-horizontal-2', chord: chordOf('invert-selection') }
  ];

  const orderChildren: ContextMenuItem[] = [
    {
      id: 'bring-front',
      label: '置于顶层',
      icon: 'i-lucide-chevrons-up',
      chord: chordOf('bring-front'),
      disabled: !cap.hasSel
    },
    { id: 'bring-forward', label: '上移一层', icon: 'i-lucide-chevron-up', disabled: !cap.hasSel },
    { id: 'send-backward', label: '下移一层', icon: 'i-lucide-chevron-down', disabled: !cap.hasSel },
    {
      id: 'send-back',
      label: '置于底层',
      icon: 'i-lucide-chevrons-down',
      chord: chordOf('send-back'),
      disabled: !cap.hasSel
    }
  ];

  const componentChildren: ContextMenuItem[] = [
    {
      id: 'create-component',
      label: '创建组件',
      icon: 'i-lucide-component',
      chord: chordOf('create-component'),
      disabled: !cap.canCreate
    },
    {
      id: 'create-instance',
      label: '创建实例',
      icon: 'i-lucide-copy-plus',
      chord: chordOf('create-instance'),
      disabled: !cap.canInstance
    },
    {
      id: 'detach-instance',
      label: '解除实例',
      icon: 'i-lucide-unlink',
      chord: chordOf('detach-instance'),
      disabled: !cap.canDetach
    },
    { id: 'reset-instance', label: '复位覆盖', icon: 'i-lucide-rotate-ccw', disabled: !cap.canReset },
    { id: 'release-component', label: '脱离组件', icon: 'i-lucide-box', disabled: !cap.canRelease }
  ];

  const pathChildren: ContextMenuItem[] = [
    { id: 'use-as-mask', label: '用作蒙版', icon: 'i-lucide-square-dashed-bottom', disabled: !cap.canUseMask },
    { id: 'release-mask', label: '释放蒙版', icon: 'i-lucide-square-dashed', disabled: !cap.canReleaseMask },
    {
      id: 'convert-vector',
      label: '转为矢量',
      icon: 'i-lucide-vector-square',
      disabled: !cap.canConvert,
      dividerBefore: true
    },
    { id: 'refit-vector', label: '平滑路径', icon: 'i-lucide-spline', disabled: !cap.canRefit },
    { id: 'simplify-vector', label: '简化路径', icon: 'i-lucide-git-commit-horizontal', disabled: !cap.canSimplify },
    { id: 'reverse-vector', label: '反转路径', icon: 'i-lucide-repeat', disabled: !cap.canReverse },
    { id: 'close-vector', label: '闭合路径', icon: 'i-lucide-circle', disabled: !cap.canClose },
    {
      id: 'cycle-anchor-kind',
      label: '切换端点类型',
      icon: 'i-lucide-circle-dot',
      chord: chordOf('cycle-anchor-kind'),
      disabled: !cap.canCycleAnchor
    },
    { id: 'vector-pen', label: '钢笔', icon: 'i-lucide-pen-tool' }
  ];

  const layerStateChildren: ContextMenuItem[] = [
    {
      id: 'rename-layer',
      label: '重命名',
      icon: 'i-lucide-pencil',
      chord: chordOf('rename-layer'),
      disabled: !cap.hasSel
    },
    {
      id: 'lock',
      label: cap.allLocked ? '解锁' : '锁定',
      icon: cap.allLocked ? 'i-lucide-lock-open' : 'i-lucide-lock',
      chord: chordOf('lock'),
      disabled: !cap.hasSel
    },
    {
      id: 'hide',
      label: cap.allHidden ? '显示' : '隐藏',
      icon: cap.allHidden ? 'i-lucide-eye' : 'i-lucide-eye-off',
      chord: chordOf('hide'),
      disabled: !cap.hasSel
    }
  ];

  const boolChildren: ContextMenuItem[] = [
    { id: 'bool-union', label: '并集', icon: 'i-lucide-squares-unite', disabled: !cap.canBool },
    { id: 'bool-subtract', label: '差集', icon: 'i-lucide-squares-subtract', disabled: !cap.canBool },
    { id: 'bool-intersect', label: '交集', icon: 'i-lucide-squares-intersect', disabled: !cap.canBool },
    { id: 'bool-exclude', label: '排除', icon: 'i-lucide-squares-exclude', disabled: !cap.canBool }
  ];

  const alignChildren: ContextMenuItem[] = [
    {
      id: 'align-left',
      label: '左对齐',
      icon: 'i-lucide-align-left',
      chord: chordOf('align-left'),
      disabled: !cap.canAlign
    },
    {
      id: 'align-right',
      label: '右对齐',
      icon: 'i-lucide-align-right',
      chord: chordOf('align-right'),
      disabled: !cap.canAlign
    },
    {
      id: 'align-top',
      label: '顶对齐',
      icon: 'i-lucide-align-vertical-justify-start',
      chord: chordOf('align-top'),
      disabled: !cap.canAlign
    },
    {
      id: 'align-bottom',
      label: '底对齐',
      icon: 'i-lucide-align-vertical-justify-end',
      chord: chordOf('align-bottom'),
      disabled: !cap.canAlign
    },
    {
      id: 'align-hcenter',
      label: '水平居中',
      icon: 'i-lucide-align-vertical-justify-center',
      chord: chordOf('align-hcenter'),
      disabled: !cap.canAlign
    },
    {
      id: 'align-vcenter',
      label: '垂直居中',
      icon: 'i-lucide-align-horizontal-justify-center',
      chord: chordOf('align-vcenter'),
      disabled: !cap.canAlign
    },
    {
      id: 'distribute-h',
      label: '水平分布',
      icon: 'i-lucide-align-horizontal-distribute-center',
      chord: chordOf('distribute-h'),
      disabled: !cap.canDistribute
    },
    {
      id: 'distribute-v',
      label: '垂直分布',
      icon: 'i-lucide-align-vertical-distribute-center',
      chord: chordOf('distribute-v'),
      disabled: !cap.canDistribute
    }
  ];

  /** 变换子菜单：每节点独立映射角度，见 document.mapNodeRotate */
  const transformChildren: ContextMenuItem[] = [
    { id: 'flip-h', label: '水平翻转', icon: 'i-lucide-flip-horizontal-2', disabled: !cap.hasSel },
    { id: 'flip-v', label: '垂直翻转', icon: 'i-lucide-flip-vertical-2', disabled: !cap.hasSel },
    {
      id: 'rotate-90-cw',
      label: '顺时针旋转 90°',
      icon: 'i-lucide-rotate-cw',
      disabled: !cap.hasSel,
      dividerBefore: true
    },
    {
      id: 'rotate-90-ccw',
      label: '逆时针旋转 90°',
      icon: 'i-lucide-rotate-ccw',
      disabled: !cap.hasSel
    }
  ];

  const items: ContextMenuItem[] = [
    {
      id: 'select-all',
      label: '全选',
      icon: 'i-lucide-square-dashed-mouse-pointer',
      chord: chordOf('select-all'),
      dividerBefore: true
    },
    {
      id: 'ai-modify-selection',
      label: '用 AI 修改',
      icon: 'i-lucide-sparkles',
      disabled: !cap.hasSel,
      dividerBefore: true
    },
    {
      id: 'select-menu',
      label: '选择',
      icon: 'i-lucide-mouse-pointer-click',
      disabled: !cap.hasSel,
      dividerBefore: true,
      children: selectChildren
    },
    {
      id: 'order-menu',
      label: '排列',
      icon: 'i-lucide-layers',
      disabled: !cap.hasSel,
      children: orderChildren
    },
    {
      id: 'group',
      label: '组合',
      icon: 'i-lucide-group',
      chord: chordOf('group'),
      disabled: !cap.canGroup,
      dividerBefore: true
    },
    {
      id: 'wrap-in-frame',
      label: '容器化',
      icon: 'i-lucide-frame',
      chord: chordOf('wrap-in-frame'),
      disabled: !cap.canWrap
    },
    {
      id: 'ungroup',
      label: '打散',
      icon: 'i-lucide-ungroup',
      chord: chordOf('ungroup'),
      disabled: !cap.canUngroup
    },
    {
      id: 'component-menu',
      label: '组件',
      icon: 'i-lucide-component',
      dividerBefore: true,
      disabled: allDisabled(componentChildren),
      children: componentChildren
    },
    {
      id: 'align-menu',
      label: '对齐与分布',
      icon: 'i-lucide-align-horizontal-space-around',
      disabled: !cap.canAlign && !cap.canDistribute,
      dividerBefore: true,
      children: alignChildren
    },
    {
      id: 'transform-menu',
      label: '变换',
      icon: 'i-lucide-rotate-cw',
      disabled: !cap.hasSel,
      dividerBefore: true,
      children: transformChildren
    },
    {
      id: 'bool-menu',
      label: '布尔运算',
      icon: 'i-lucide-venetian-mask',
      disabled: !cap.canBool,
      dividerBefore: true,
      children: boolChildren
    },
    {
      id: 'path-menu',
      label: '路径与蒙版',
      icon: 'i-lucide-spline',
      dividerBefore: true,
      disabled: allDisabled(pathChildren),
      children: pathChildren
    },
    {
      id: 'copy',
      label: '复制',
      icon: 'i-lucide-copy',
      chord: chordOf('copy'),
      disabled: !cap.hasSel,
      dividerBefore: true
    },
    {
      id: 'cut',
      label: '剪切',
      icon: 'i-lucide-scissors',
      chord: chordOf('cut'),
      disabled: !cap.hasSel
    },
    {
      id: 'paste',
      label: '粘贴',
      icon: 'i-lucide-clipboard-paste',
      chord: chordOf('paste'),
      disabled: cap.clipEmpty
    },
    {
      id: 'paste-here',
      label: '粘贴到此处',
      icon: 'i-lucide-crosshair',
      disabled: cap.clipEmpty
    },
    {
      id: 'copy-attributes',
      label: '复制属性',
      icon: 'i-lucide-paintbrush',
      chord: chordOf('copy-attributes'),
      disabled: !cap.hasSel
    },
    {
      id: 'paste-attributes',
      label: '粘贴属性',
      icon: 'i-lucide-paint-bucket',
      chord: chordOf('paste-attributes'),
      disabled: !cap.hasSel || cap.styleEmpty
    },
    {
      id: 'duplicate',
      label: '创建副本',
      icon: 'i-lucide-copy-plus',
      chord: chordOf('duplicate'),
      disabled: !cap.hasSel
    },
    {
      id: 'transform-again',
      label: '重复上次变换',
      icon: 'i-lucide-redo-2',
      chord: chordOf('transform-again'),
      disabled: !cap.hasSel || !getLastTransform()
    },
    {
      id: 'delete',
      label: '删除',
      icon: 'i-lucide-trash-2',
      chord: chordOf('delete'),
      disabled: !cap.hasSel,
      dividerBefore: true
    },
    {
      id: 'layer-state-menu',
      label: '图层',
      icon: 'i-lucide-pencil-ruler',
      disabled: !cap.hasSel,
      dividerBefore: true,
      children: layerStateChildren
    }
  ];
  if (cap.canEditTable) {
    items.unshift({
      id: 'edit-table',
      label: '编辑表格',
      icon: 'i-lucide-table',
      dividerBefore: false
    });
  }
  // 单选可编辑便签：子级 / 同级（锁定/隐藏不出现）。20260923-chenweihua
  if (single?.type === 'sticky' && !single.locked && !single.hidden) {
    items.unshift({
      id: 'mindmap-sibling',
      label: '添加同级便签',
      icon: 'i-lucide-git-commit-horizontal',
      chord: chordOf('mindmap-sibling')
    });
    items.unshift({
      id: 'mindmap-child',
      label: '添加子级便签',
      icon: 'i-lucide-git-branch',
      chord: chordOf('mindmap-child')
    });
  }
  // 评论入口已注释关闭（检索该关键字，同批次多处）：节点右键菜单首位的「添加评论」。
  // items.unshift({ id: 'add-comment', label: '添加评论', icon: 'i-lucide-message-square' });
  return items;
}

export function useContextMenu() {
  const open = computed(() => state.value.open);
  const kind = computed(() => state.value.kind);
  const screenX = computed(() => state.value.screenX);
  const screenY = computed(() => state.value.screenY);
  const worldX = computed(() => state.value.worldX);
  const worldY = computed(() => state.value.worldY);
  const guideId = computed(() => state.value.guideId);

  const items = computed(() => {
    if (!state.value.open) return [] as ContextMenuItem[];
    return buildContextMenuItems(state.value.kind, state.value.guideId);
  });

  function openAt(input: {
    kind: ContextMenuKind;
    screenX: number;
    screenY: number;
    worldX: number;
    worldY: number;
    guideId?: string | null;
  }) {
    stickyAnchor = {
      x: input.worldX,
      y: input.worldY,
      fromEmpty: input.kind === 'empty'
    };
    state.value = {
      open: true,
      kind: input.kind,
      screenX: input.screenX,
      screenY: input.screenY,
      worldX: input.worldX,
      worldY: input.worldY,
      guideId: input.guideId ?? null
    };
  }

  function close(options?: { keepEmptyAnchor?: boolean }) {
    if (!state.value.open) return;
    state.value = { ...state.value, open: false };
    if (!options?.keepEmptyAnchor && stickyAnchor?.fromEmpty) {
      stickyAnchor = null;
    }
  }

  /**
   * 取粘贴世界锚点。
   * - here：始终用上次右键世界坐标
   * - default：仅空白菜单触发的粘贴用锚点，否则 null（走 +10 偏移）
   */
  function takePasteAnchor(mode: 'default' | 'here'): { x: number; y: number } | null {
    if (!stickyAnchor) return null;
    if (mode === 'here') {
      const point = { x: stickyAnchor.x, y: stickyAnchor.y };
      stickyAnchor = null;
      return point;
    }
    if (stickyAnchor.fromEmpty) {
      const point = { x: stickyAnchor.x, y: stickyAnchor.y };
      stickyAnchor = null;
      return point;
    }
    return null;
  }

  return {
    open,
    kind,
    screenX,
    screenY,
    worldX,
    worldY,
    guideId,
    items,
    openAt,
    close,
    takePasteAnchor
  };
}
