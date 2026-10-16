<script setup lang="tsx">
/**
 * 部门管理表格（RevoGrid 版）
 *
 * 背景：/svc/dept 原来用 naive-ui 的 NDataTable 渲染部门树。现在改用 RevoGrid
 * （https://github.com/revolist/revogrid）以获得更好的大数据量虚拟滚动性能。
 *
 * 本组件的硬性约束（保持与 NDataTable 时代行为完全一致）：
 * 1. 数据来源、树形结构、展开/收起（expandedRowKeys）全部沿用父组件 useNaiveTreeTable 的结果，
 *    本组件只负责“把树摊平成可见行 + 用 RevoGrid 画出来”，不复制任何业务数据；
 * 2. 列定义直接复用父组件的 naive 列配置（key/title/width/minWidth/render），
 *    因此筛选、列显隐（columnChecks）、按钮权限（hasAuth）、状态标签（DictTag）、
 *    国际化（$t）等逻辑都不用改，改的只是渲染引擎；
 * 3. 模块加载（rg prop）由父组件异步注入：加载失败/未完成时父组件走 NDataTable 降级路径，
 *    所以本组件挂载即代表 RevoGrid 一定可用，内部不再做判空。
 *
 * RevoGrid 集成中几个容易踩的坑（已在下面代码中逐一处理，注释均有说明）：
 * - 列的表头文案字段是 `name`（不是 label），列宽字段是 `size`（不是 width）；
 * - RevoGrid 是 Stencil 自定义元素 + 轻 DOM（encapsulation: none），全局样式用标签选择器，
 *   因此本组件的 scoped 样式必须通过 :deep() 命中 revo-grid 内部元素；
 * - 在 Vue 单元格模板里渲染 naive 组件时，Stencil 会把 Vue 子应用挂到脱离主组件树的 DOM 元素上，
 *   此时拿不到 App.vue 模板层 NConfigProvider 的 provide 链（脱离主树只剩 app 级 provides），
 *   所以每个 naive 单元格都要自带一个 abstract 的 NConfigProvider（主题/语言跟随全局）；
 * - RevoGrid 只有“行高×行数 + 表头”超过视口时才出竖向滚动条，竖向滚动条会吃掉列宽，
 *   列宽必须自己按容器实际可用宽度分摊，否则会出现横向抖动或右侧留白。
 */
import { computed, defineComponent, getCurrentInstance, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NConfigProvider, darkTheme } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import type { RevoGridModule } from '@/utils/revogrid';
import { naiveDateLocales, naiveLocales } from '@/locales/naive';

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:expandedRowKeys': [keys: (string | number)[]];
}>();

defineOptions({
  name: 'DeptRevoTable'
});

/** 树节点：Api.System.Dept 经 treeTransform(handleTree) 原地挂载 children 后的形态。 */
type DeptNode = Api.System.Dept & { children?: DeptNode[] };

/** 摊平后的可见行：附带树深度、是否有子级、是否展开三个渲染辅助字段。 */
type DeptRow = DeptNode & {
  rgDepth: number;
  rgHasChildren: boolean;
  rgExpanded: boolean;
};

/**
 * 父组件传入的列配置的“最小可用形状”。
 * naive 的 TableColumn 是判别联合类型，直接取字段会让 TS 陷入联合收窄；
 * 本组件只依赖下面这几个字段（渲染时只传 render/纯文本两种单元格），故做一次整体断言。
 */
interface SourceColumn {
  key: string;
  title: unknown;
  width?: number;
  minWidth?: number;
  render?: (row: DeptRow) => unknown;
}

interface Props {
  /** 动态 import 得到的 @revolist/vue3-datagrid 模块（由父组件保证非空后才渲染本组件）。 */
  rg: RevoGridModule;
  /** 原 naive 列配置（含 render），列显隐/权限/i18n 逻辑都已在父组件完成。 */
  columns: NaiveUI.TableColumn<Api.System.Dept>[];
  /** 树形数据（treeTransform 的 tree 结果）。 */
  data: DeptNode[];
  loading: boolean;
  /** 展开行的 key 集合，与父组件 useNaiveTreeTable 双向绑定，展开/收起按钮行为不变。 */
  expandedRowKeys: (string | number)[];
}

const appStore = useAppStore();
const themeStore = useThemeStore();

/** 行高/表头高/树缩进（px）。行高 36 与操作列 ButtonIcon 的 h-[36px] 对齐，避免按钮溢出。 */
const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 40;
const INDENT = 16;

// ---------------------------------------------------------------------------
// 1) 树 → 可见行摊平
// ---------------------------------------------------------------------------

/**
 * 数据版本号：RevoGrid 的单元格用 Stencil 虚拟 DOM 复用（按 key 判定）。
 * 把 dataRev 编入单元格 key，可在“数据变化但行 id/层级不变”时强制重建 naive 子应用，
 * 从根上杜绝单元格内容残留旧值的可能（代价仅是可见单元格重建，量级为几十）。
 */
const dataRev = ref(0);
watch(
  () => props.data,
  () => {
    dataRev.value += 1;
  },
  // 同步 flush：保证 visibleRows 与 dataRev 在同一次更新中一致，避免中间帧渲染错乱
  { flush: 'sync' }
);

/**
 * 按 expandedRowKeys 把树摊平成 RevoGrid 需要的“可见行”一维数组。
 * 注意：RevoGrid 会把行对象里的 `children` 字段误判为分组行，所以浅拷贝后必须删除。
 */
const visibleRows = computed<DeptRow[]>(() => {
  const expanded = new Set(props.expandedRowKeys);
  const out: DeptRow[] = [];

  const walk = (nodes: DeptNode[], depth: number) => {
    for (const node of nodes) {
      const children = node.children;
      const hasChildren = Boolean(children?.length);
      const isOpen = hasChildren && expanded.has(node.deptId);
      const flat = { ...node, rgDepth: depth, rgHasChildren: hasChildren, rgExpanded: isOpen } as DeptRow;
      delete flat.children;
      out.push(flat);
      if (isOpen) walk(children, depth + 1);
    }
  };

  walk(props.data, 0);
  return out;
});

/** 展开/收起某一行（与 naive 时代点击箭头图标的行为一致）。 */
function toggleRow(deptId: string | number) {
  const keys = props.expandedRowKeys;
  emit('update:expandedRowKeys', keys.includes(deptId) ? keys.filter(k => k !== deptId) : [...keys, deptId]);
}

// ---------------------------------------------------------------------------
// 2) 容器测量：ResizeObserver + 竖向滚动条预留
// ---------------------------------------------------------------------------

const wrapEl = ref<HTMLElement | null>(null);
/** 容器内容区尺寸（列宽分摊、竖向滚动条预判都靠它）。 */
const metrics = ref({ width: 0, height: 0 });

let resizeObserver: ResizeObserver | null = null;

/** 经典滚动条宽度缓存（RevoGrid 用虚拟滚动条，但占位需按真实滚动条宽度预留）。 */
let cachedScrollbar: number | null = null;
function scrollbarSize(): number {
  if (cachedScrollbar === null) {
    const outer = document.createElement('div');
    outer.style.cssText = 'overflow:scroll;visibility:hidden;position:absolute;top:-9999px;width:50px;height:50px';
    document.body.appendChild(outer);
    cachedScrollbar = outer.offsetWidth - outer.clientWidth;
    outer.remove();
  }
  return cachedScrollbar;
}

/** 网格宿主（Stencil 自定义元素 revo-grid）：导出插件挂载在它上，beforeexport 事件也从它派发。 */
let gridHost: HTMLElement | null = null;

/**
 * 导出前置钩子（RevoGrid 官方扩展点）：插件在生成 CSV 前派发 beforeexport，
 * detail 结构为 { data: { data, headers, props } }（外层多包一层，见库源码
 * ExportFilePlugin.beforeexport -> emit('beforeexport', { data: getData() })），
 * 改写内层对象即可定制导出内容。这里做两处修正：
 * 1. 去掉“操作”列——纯 UI 列（新增/编辑/删除按钮），行数据里没有 operate 字段，
 *    留在 CSV 里只会得到一列表头 + 全空值；
 * 2. 行数据换成全量树摊平结果——插件默认取 getVisibleSource，折叠的子孙部门会丢
 *    （极端情况只剩根部门一行）；导出面向数据留档，应覆盖全部部门，与界面展开态无关。
 */
function onBeforeExport(e: Event) {
  const payload = (e as CustomEvent).detail.data;
  const i = payload.props.indexOf('operate');
  if (i !== -1) {
    payload.props.splice(i, 1);
    payload.headers.forEach((row: string[]) => row.splice(i, 1));
  }
  const all: DeptNode[] = [];
  const walk = (nodes: DeptNode[]) => {
    for (const node of nodes) {
      all.push(node);
      if (node.children) walk(node.children);
    }
  };
  walk(props.data);
  payload.data = all;
}

onMounted(() => {
  if (!wrapEl.value) return;
  metrics.value = { width: wrapEl.value.clientWidth, height: wrapEl.value.clientHeight };
  resizeObserver = new ResizeObserver(entries => {
    const rect = entries[0].contentRect;
    metrics.value = { width: rect.width, height: rect.height };
  });
  resizeObserver.observe(wrapEl.value);
});

/**
 * 惰性解析网格宿主并挂上导出前置监听。
 * 为什么不能在 onMounted 里 querySelector：VGrid 是 defineAsyncComponent 包装的
 * Vue 异步组件（vue3-datagrid dist：`S(async () => (await defineCustomElements(), U))`），
 * 父组件 mounted 时 Stencil 加载器还没 resolve，DOM 里尚不存在 <revo-grid> 元素。
 * 到用户真正触发导出时网格必然已渲染完毕，此刻查询一次即可（结果缓存，只挂一个监听）。
 *（注意：Vue 包装层注册的主标签是 revo-grid，revogr-* 只是其内部子组件）
 */
function ensureGridHost(): HTMLElement | null {
  if (!gridHost) {
    gridHost = wrapEl.value?.querySelector<HTMLElement>('revo-grid') ?? null;
    gridHost?.addEventListener('beforeexport', onBeforeExport);
  }
  return gridHost;
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  gridHost?.removeEventListener('beforeexport', onBeforeExport);
  gridHost = null;
});

/**
 * 导出部门 CSV 文件（调用 RevoGrid 核心内置的 ExportFilePlugin，非自研下载逻辑）。
 * - 行=全量部门树（见上方 onBeforeExport，与界面展开态无关）；列=当前 columnChecks 显隐结果。
 * - 值为行对象原始数据（如 status 是 0/1、createTime 是后端原始时间串），
 *   导出面向数据留档而非界面文案的转译，保持内置插件零改动语义。
 * - 需要 exporting:true 已开启插件（见 gridProps），文件由浏览器直接触发下载，
 *   默认带 BOM（utf-8），Excel 打开中文不乱码。
 */
async function exportCsv(filename: string) {
  const host = ensureGridHost();
  if (!host) return;
  const plugins: unknown[] = await (host as any).getPlugins();
  for (const p of plugins) {
    if (p && typeof (p as any).exportFile === 'function') {
      await (p as any).exportFile({ filename });
      return;
    }
  }
}

defineExpose({ exportCsv });

// ---------------------------------------------------------------------------
// 3) naive 单元格 → RevoGrid 单元格桥接
// ---------------------------------------------------------------------------

/** VGridVueTemplateConstructor 的返回句柄（只需 destroy 与 el 两个成员即可自洽）。 */
interface VueCellHandle {
  destroy: () => void;
  [key: string]: unknown;
}

/**
 * Stencil 渲染函数类型（官方模板里叫 createElement/HyperFunc），这里用宽松签名即可。
 */
type HyperH = (tag: string, attrs: Record<string, unknown>) => unknown;

/**
 * 生成 RevoGrid 的 cellTemplate：在 Stencil 虚拟 DOM 里放一个 span，
 * 用官方 VGridVueTemplateConstructor 在 ref 回调里把 Vue 子应用挂载/更新/销毁到该 span 上。
 *
 * 与官方 VGridVueTemplate 的差异只在 key：官方按 `prop-rowIndex` 生成 key，
 * 我们把 `deptId/rgDepth/rgExpanded/dataRev` 编入 key——
 * - 虚拟滚动换行时同一部门行的单元格保持复用（不重建 Vue 实例）；
 * - 折叠/展开、层级变化、数据刷新时强制重建，杜绝任何陈旧渲染。
 */
// 主组件实例：VGridVueTemplateConstructor 需要它来给 Vue 子应用继承 appContext。
// 必须在 setup 顶层取（computed 延迟求值时 currentInstance 可能为 null）。
const inst = getCurrentInstance()!;

function createCell(
  component: unknown,
  buildProps: (row: DeptRow) => Record<string, unknown>
): (hEl: HyperH, schemaModel: { model: DeptRow; prop: string }) => unknown {
  return (hEl, schemaModel) => {
    const model = schemaModel.model;
    let prev: VueCellHandle | null = null;
    return hEl('span', {
      class: 'rg-vue-cell',
      key: `${schemaModel.prop}-${model.deptId}-${model.rgDepth}-${model.rgExpanded ? 1 : 0}-${dataRev.value}`,
      ref: (el: any) => {
        prev = props.rg.VGridVueTemplateConstructor(component as any, el, buildProps(model), inst, prev as any) as any;
      }
    });
  };
}

/**
 * naive 单元格包装：直接执行父组件列配置里的 render(row) 并把结果渲染出来。
 * - render 返回纯字符串/数字时走无 naive 组件的快速路径（省一层 Provider）；
 * - 否则套一个 abstract 的 NConfigProvider（不产生额外 DOM），
 *   保证脱离主树的子应用仍能拿到与全局一致的主题/语言环境。
 */
const NaiveCell = defineComponent({
  name: 'NaiveCell',
  inheritAttrs: false,
  props: {
    model: { type: Object, required: true },
    cellRender: { type: Function, required: true }
  },
  setup(cellProps) {
    return () => {
      const content = (cellProps.cellRender as (row: DeptRow) => unknown)(cellProps.model as DeptRow);
      if (typeof content === 'string' || typeof content === 'number') {
        return <span class="rg-plain-cell">{String(content)}</span>;
      }
      return h(
        NConfigProvider,
        {
          abstract: true,
          theme: themeStore.darkMode ? darkTheme : undefined,
          themeOverrides: themeStore.naiveTheme,
          locale: naiveLocales[appStore.locale],
          dateLocale: naiveDateLocales[appStore.locale]
        },
        { default: () => content }
      );
    };
  }
});

/**
 * 部门名称单元格：树形缩进 + 展开/收起箭头 + 文本省略。
 * 箭头用内联 SVG（Material 的 expand_more），不依赖 iconify 图标集合的可用性；
 * 无子级时箭头仅隐藏（visibility:hidden）以保留缩进对齐。
 */
const DeptNameCell = defineComponent({
  name: 'DeptNameCell',
  inheritAttrs: false,
  props: {
    model: { type: Object, required: true },
    // 命名为 toggle 而非 onToggle：避免 Vue 把函数 prop 解释成事件监听器
    toggle: { type: Function, required: true }
  },
  setup(cellProps) {
    return () => {
      const row = cellProps.model as DeptRow;
      return (
        <span class="rg-dept-name" style={{ paddingLeft: `${row.rgDepth * INDENT}px` }}>
          <span
            class={['rg-dept-caret', row.rgExpanded ? 'is-expanded' : '', row.rgHasChildren ? '' : 'is-leaf']}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              (cellProps.toggle as (id: string | number) => void)(row.deptId);
            }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M7 10l5 5 5-5z" fill="currentColor" />
            </svg>
          </span>
          <span class="rg-dept-text">{String(row.deptName ?? '')}</span>
        </span>
      );
    };
  }
});

// ---------------------------------------------------------------------------
// 4) 列定义（RevoGrid 格式）与主题
// ---------------------------------------------------------------------------

const srcColumns = computed(() => props.columns as unknown as SourceColumn[]);

/**
 * naive 列 → RevoGrid 列。
 *
 * 列宽策略：RevoGrid 没有“剩余空间均分”能力（stretch 只会拉伸最后一列），
 * 所以这里用 ResizeObserver 拿到的容器宽度，把“超出总基础宽度的富余”按比例分摊给
 * 只有 minWidth（未定宽）的列：
 * - 定宽列（naive 配置了 width，如 deptName/operate）保持不动；
 * - 富余 = 可用宽 - Σ基础宽；可用宽需先扣除竖向滚动条占位（行数超出可视高度时才有）；
 * - 分摊取整后的误差归到最后一个弹性列，保证总宽恰好等于可用宽（右侧不留白）。
 */
const rgColumns = computed(() => {
  const cols = srcColumns.value;
  const bases = cols.map(col => Number(col.width ?? col.minWidth ?? 120));
  const flexIdx: number[] = [];
  cols.forEach((col, i) => {
    // naive 列未显式定宽（width 非数字，含 undefined/null）即为可伸缩列
    if (typeof col.width !== 'number') flexIdx.push(i);
  });

  const sizes = bases.slice();
  const flexSum = flexIdx.reduce((s, i) => s + bases[i], 0);
  // 竖向滚动条预判：总内容高（表头 + 行）超过容器可视高度才会出现滚动条
  const needVScroll = HEADER_HEIGHT + visibleRows.value.length * ROW_HEIGHT > metrics.value.height;
  const available = Math.max(0, metrics.value.width - (needVScroll ? scrollbarSize() : 0));
  const extra = Math.max(0, available - bases.reduce((s, b) => s + b, 0));
  if (extra > 0 && flexIdx.length && flexSum > 0) {
    let acc = 0;
    flexIdx.forEach((idx, k) => {
      if (k === flexIdx.length - 1) return;
      const w = Math.floor((bases[idx] / flexSum) * extra);
      sizes[idx] += w;
      acc += w;
    });
    sizes[flexIdx[flexIdx.length - 1]] += extra - acc;
  }

  /**
   * 为列选择单元格模板：
   * - 树形名称列 → 自绘缩进 + 展开箭头；
   * - 有自定义 render 的列（status/createTime/operate 等）→ 原样桥接 naive 渲染结果；
   * - 纯文本列（deptCategory/orderNum）→ 交给 RevoGrid 内置文本渲染，性能最好。
   */
  const pickCell = (col: SourceColumn) => {
    if (col.key === 'deptName') return createCell(DeptNameCell, row => ({ model: row, toggle: toggleRow }));
    if (col.render) return createCell(NaiveCell, row => ({ model: row, cellRender: col.render! }));
    return undefined;
  };

  return cols.map((col, i) => {
    const cell = pickCell(col);
    return {
      prop: col.key,
      // 表头文案字段是 name（RevoGrid 约定，不是 naive 的 title/label）
      name: col.title,
      // 列宽字段是 size（不是 width）
      size: sizes[i],
      readonly: true,
      ...(cell ? { cellTemplate: cell } : null)
    };
  });
});

/**
 * 自定义主题 “oa”：把 RevoGrid 的 theme token 指到项目全局 CSS 变量上，
 * 明暗切换（themeStore.darkMode）时返回新数组身份，触发 grid 重建样式。
 * 注意：token 会写成宿主 inline 的 --revo-grid-* CSS 变量（优先级必胜），
 * 但行分隔线在该库版本里只有左竖线没有底线，需要下方 scoped 样式 !important 补。
 */
const themeDefinitions = computed(() => [
  {
    name: 'oa',
    colorScheme: themeStore.darkMode ? 'dark' : 'light',
    defaultRowSize: ROW_HEIGHT,
    tokens: {
      // 网格根底=卡片面（浅色白/暗色深灰）：之前是 transparent 会透出页面灰底，
      // 数据行少于视口高度时下方空区也保持与卡片一致的干净底色
      background: 'var(--surface-bg-color)',
      text: 'var(--text-1)',
      // 表头与参考稿一致：纯底（surface）+ 深色粗字，不再用灰色 fill-2 填充
      headerBg: 'var(--surface-bg-color)',
      headerColor: 'var(--text-1)',
      headerBorder: 'var(--line-color)',
      cellBorder: 'var(--line-color)',
      cellVerticalBorder: 'transparent',
      // “行全灰”根因：readonly 网格下每个 .rgCell 都带 disabled 类，
      // 库规则 `.rgCell.disabled{background-color:var(--rg-theme-cell-disabled-bg)}`
      // 默认 rgba(0,0,0,.07) 半透明灰，叠在白卡片上整表发灰——这里抹平为透明，
      // 斑马纹/hover 改由下方 scoped 样式基于主题变量实现（行底本身全透明）。
      cellDisabledBg: 'transparent',
      rowHover: 'var(--hover-bg-color)',
      fontFamily: 'inherit',
      fontSize: '14px',
      headerFontSize: '14px',
      headerFontWeight: '600',
      headerHeight: `${HEADER_HEIGHT}px`,
      headerPadding: '0 12px',
      cellPadding: '0 12px',
      headerTextAlign: 'center',
      cellTextAlign: 'center',
      headerTextTransform: 'none'
    }
  }
]);

/**
 * 传给 <revogr-grid>（VGrid）的全部属性。
 * 关闭全部与“只读展示表格”无关的交互能力（聚焦、编辑、拖拽、剪贴板、行头、角标），
 * 既减少监听器/渲染分支，也严格保持与只读 NDataTable 相同的交互面。
 */
const gridProps = computed(() => ({
  columns: rgColumns.value,
  source: visibleRows.value,
  theme: 'oa',
  themeDefinitions: themeDefinitions.value,
  rowSize: ROW_HEIGHT,
  readonly: true,
  canFocus: false,
  rowHeaders: false,
  useClipboard: false,
  canDrag: false,
  hideAttribution: true,
  // 开启核心内置 CSV 导出插件（ExportFilePlugin）：置 true 后插件服务会注册插件，
  // 由上方 exportCsv() 通过宿主 getPlugins() 取实例触发下载。注意 RevoGrid 的
  // 自带能力仅 CSV 导出（Excel 为 Pro 付费、PDF 需另装官方插件），文件导入核心无内置，
  // 页面仍走自建 DeptImportModal（后端接口）。
  exporting: true
}));
</script>

<template>
  <div ref="wrapEl" class="dept-revo-wrap relative h-500px sm:h-full">
    <!-- 表体 -->
    <component :is="rg.VGrid" v-bind="gridProps" class="dept-revo-grid" />

    <!--
 空数据：与原 NDataTable 的 empty 表现一致（naive 表格空态内部也是 NEmpty size=small）；
         从表头下方开始，不遮挡表头 
-->
    <div v-if="!loading && !visibleRows.length" class="dept-revo-empty absolute inset-x-0 bottom-0 flex-center">
      <NEmpty size="small" />
    </div>

    <!-- 加载态：mask 与 spinner 分层，mask 半透明不遮挡不住图标本身 -->
    <div v-if="loading" class="absolute inset-0 z-10">
      <div class="dept-revo-loading-mask absolute inset-0"></div>
      <div class="relative h-full flex-center">
        <NSpin />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* RevoGrid 是轻 DOM（encapsulation: none），内部元素可被 :deep() 直接命中；
   但库自带规则的选择器权重较高（属性选择器 + 标签链），覆盖分隔线处使用 !important。 */

.dept-revo-wrap {
  overflow: hidden;
}

.dept-revo-grid {
  width: 100%;
  height: 100%;
}

/* 行分隔线：该库自定义主题只画列竖线（cellVerticalBorder 已设为 transparent），
   这里补成 naive 风格的“仅行底线、无竖线”。
   行间线只保留常规 --line-color 的 25%（color-mix 掺 75% 透明），明暗主题都自动适配，
   让斑马纹成为主要的行区分手段，分隔线只做轻微收边。 */
.dept-revo-wrap :deep(revogr-data .rgCell) {
  box-shadow: 0 -1px 0 0 color-mix(in srgb, var(--line-color) 25%, transparent) inset !important;
  line-height: 36px;
}

/*
 * 斑马纹 + 行 hover（对齐参考稿：白底、偶数行极淡灰、hover 加深一档）：
 * 单元格底色已被 token cellDisabledBg 抹平为透明，因此条纹只需画在行容器上；
 * 每个列视口（revogr-viewport-scroll）内的行索引一致，nth-child(2n) 天然跨视口对齐；
 * hover 用半透明 --hover-bg-color 叠加，无论落在白行还是条纹行上观感一致。
 */
.dept-revo-wrap :deep(revogr-data .rgRow:nth-child(2n)) {
  background-color: var(--fill-2);
}

.dept-revo-wrap :deep(revogr-data .rgRow:hover) {
  background-color: var(--hover-bg-color);
}

/* 表头底边线（同上原因需要 !important） */
.dept-revo-wrap :deep(revogr-header .rgHeaderCell) {
  box-shadow: 0 -1px 0 0 var(--line-color) inset !important;
}

/* Vue 子应用挂载点：撑满单元格高度，内容垂直居中 */
.dept-revo-wrap :deep(.rg-vue-cell) {
  display: flex;
  align-items: center;
  height: 100%;
  line-height: normal;
  overflow: hidden;
}

/* 纯文本快速路径单元格（render 返回 string/number 时） */
.dept-revo-wrap :deep(.rg-plain-cell) {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 树形名称单元格：inline-flex 使整块内容仍受单元格 text-align:center 支配，
   与 naive 时代“缩进 + 居中”的表现保持一致 */
.dept-revo-wrap :deep(.rg-dept-name) {
  display: inline-flex;
  max-width: 100%;
  box-sizing: border-box;
  align-items: center;
  vertical-align: middle;
}

.dept-revo-wrap :deep(.rg-dept-caret) {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-right: 2px;
  color: var(--text-2);
  cursor: pointer;
  transition: transform 0.2s ease;
}

.dept-revo-wrap :deep(.rg-dept-caret:not(.is-expanded)) {
  transform: rotate(-90deg);
}

.dept-revo-wrap :deep(.rg-dept-caret.is-leaf) {
  visibility: hidden;
  cursor: default;
}

.dept-revo-wrap :deep(.rg-dept-text) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-revo-empty {
  top: 40px;
}

.dept-revo-loading-mask {
  background-color: var(--surface-bg-color);
  opacity: 0.4;
}
</style>
