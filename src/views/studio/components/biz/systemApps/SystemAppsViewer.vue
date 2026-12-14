<!--
  2026-10-06 chenweihua
  SystemAppsViewer — 系统应用（业务组件 biz-systemApps）
  对应 design WorkbenchComponentConfig；分类 tabs + 应用磁贴网格。
  20261106-chenweihua（T6）：数据由组件内部直连真实接口（sys/appClassify/{id}/apps），
  config.categories 仅作兜底，无需 config 注入即可显示真实应用。
  20261214-chenweihua：改为与 /wecom/workbench 同一套观感与同一份数据口径 ——
    · 卡片样式在设置里二选一：
        rect   = 工作台「系统应用」的长方形磁贴（.app-section / .app-grid / .app-tile）
        square = 工作台「常用入口」的正方形宫格（.quick-card / .quick-grid / .quick-item）
      两套结构与样式逐条照搬 wecom-workbench.vue，工作台改版时这里要同步跟。
    · 应用来源改为 /app-admin 的应用分类（sys_app_admin_classify），与素材「综合应用」完全同一份
      取数实现（composables/use-admin-apps）：选过分类只取所选，没选按「应用页面显示」开关取全部。
      旧版这里读的是 config.categories 的静态演示目录（workbenchCatalog），后台新增应用永远看不到。
    · 一个应用可以同时挂在多个所选分类下（appGroup 多值），摊平后按 id 去重，避免网格里重复出现。
  被依赖：components/biz/businessContainer/viewerRegistry.ts（systemApps 键）
-->
<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { openAppInNewWindow } from '@/utils/app-link';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import {
  type AppView,
  flattenCategoryApps,
  isImgIcon,
  loadAdminCategories
} from '@/views/wecom/composables/use-admin-apps';
import type { BusinessComponentConfig } from '../../../types/business';

interface SystemAppsConfig extends BusinessComponentConfig {
  type: 'systemApps';
  title?: string;
  /** 卡片样式：rect=长方形磁贴（工作台「系统应用」）；square=正方形宫格（工作台「常用入口」） */
  appStyle?: 'rect' | 'square';
  /** 选定的应用分类 id（/app-admin 独立表，一律字符串）；空=按「应用页面显示」开关取全部分类 */
  appCategoryIds?: string[];
  /** 存量文档遗留的演示数据，新版不再读取（留着是为了不破坏旧文档结构） */
  categories?: unknown[];
}

const props = withDefaults(defineProps<{ config: SystemAppsConfig; interactive?: boolean }>(), {
  interactive: true
});

/** 样式缺省按长方形（工作台系统应用的观感） */
const isSquare = computed(() => props.config?.appStyle === 'square');
const title = computed(() => props.config?.title || '系统应用');

/** 所选分类 id：雪花 ID 一律按字符串传给取数层比对（Number() 会丢精度） */
const categoryIds = computed<string[]>(() => {
  const list = props.config?.appCategoryIds;
  return Array.isArray(list) ? list.map(String) : [];
});

const apps = ref<AppView[]>([]);

/**
 * 现取现归组：分类下的应用是接口数据，不快照进 config ——
 * 快照会让文档体积失控，且后台新增应用后画布永远看不到（与素材「综合应用」同一取舍）。
 */
async function reload() {
  try {
    const cats = await loadAdminCategories(categoryIds.value);
    apps.value = flattenCategoryApps(cats);
  } catch (err) {
    // eslint-disable-next-line no-console -- 画布取数失败需留痕，不弹错误打断编辑
    console.error('[SystemAppsViewer] 应用加载失败:', err);
    apps.value = [];
  }
}

onMounted(reload);

/**
 * 设置里改选分类要立刻重取。比对拼接串而不是数组引用：
 * config 每改一次都会生成新数组，直接 watch 数组会导致重复请求。
 */
watch(() => categoryIds.value.join(','), reload);

/* ── 分页：行列摆满还有剩余应用时，翻页显示，不再让网格自己横向滚动 ──
   交互与工作台「常用入口」的 .quick-pagination 完全一致（‹ n / m ›），
   差别只在：工作台是固定 2 行 × 3 列 = 每页 6 个，这里画布节点的宽高由用户拖动决定，
   每页能放几个必须按节点实测尺寸反推。 */

/** 间隙，必须与 CSS 里两个网格的 gap 严格一致，否则算出的行列数会比浏览器少一行/一列 */
const GAP = 10;
/** 网格为磁贴 hover 上浮预留的顶部内边距，算可用高度时要扣掉 */
const PAD_TOP = 3;
/** 单格尺寸下限，与 CSS 的 grid-auto-columns / grid-template-rows 一一对应 */
const TILE = { rect: { w: 240, h: 74 }, square: { w: 120, h: 100 } };

/** 当前渲染的网格元素（两种样式二选一，v-if 切换时模板 ref 会跟着换） */
const gridEl = ref<HTMLElement | null>(null);
/** 一页可容纳的应用数 = 行数 × 列数；未完成首次测量前为 0 */
const pageSize = ref(0);
/** 网格渲染的行数，写进 grid-template-rows；首帧未测量时先按 1 行 */
const gridRows = ref(1);
/** 当前页码（从 1 开始） */
const page = ref(1);

const tileSize = computed(() => (isSquare.value ? TILE.square : TILE.rect));

/**
 * 按节点实测宽高反推行列数。
 * 行数用 round 不用 floor：floor 会留下最多一整行的空白（分页上方那条空带就是这么来的），
 * round 之后行高由 minmax(0, 1fr) 等分掉整块高度 —— 既不空着，也只比 100px 上下浮动一点，
 * 不会把格子拉得很高。列数仍用 floor：列宽有下限，多塞一列应用名就挤断了。
 */
function measure() {
  const el = gridEl.value;
  if (!el) return;
  const { w, h } = tileSize.value;
  const cols = Math.max(1, Math.floor((el.clientWidth + GAP) / (w + GAP)));
  const rows = Math.max(1, Math.round((el.clientHeight - PAD_TOP + GAP) / (h + GAP)));
  gridRows.value = rows;
  pageSize.value = cols * rows;
}

/** 行高交给实测行数等分，覆盖 CSS 里按内容成行的缺省值 */
const gridRowsStyle = computed(() => ({ gridTemplateRows: `repeat(${gridRows.value}, minmax(0, 1fr))` }));

/**
 * 节点在画布上随时可被拖动缩放、两种样式又是两个不同的 DOM，
 * 所以用 ResizeObserver 盯着网格元素本身重算，并在 v-if 换元素时重新挂观察。
 */
let resizeObserver: ResizeObserver | null = null;
watch(gridEl, el => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (el && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(el);
  }
  measure();
});
onMounted(() => nextTick(measure));
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

/** 总页数（未测出每页容量时按 1 页处理，分页控件也就不显示） */
const pageCount = computed(() => (pageSize.value > 0 ? Math.max(1, Math.ceil(apps.value.length / pageSize.value)) : 1));

/** 当前页要渲染的应用；pageSize 还是 0（首帧未测量）时先全量渲染，避免画布闪一下空白 */
const shownApps = computed(() => {
  const size = pageSize.value;
  if (!size || size >= apps.value.length) return apps.value;
  const start = (page.value - 1) * size;
  return apps.value.slice(start, start + size);
});

/** 应用数超过一页才出现分页控件（同工作台的 v-if 口径） */
const showPager = computed(() => pageSize.value > 0 && apps.value.length > pageSize.value);

/** 换分类/缩节点导致页数变少时把页码夹回有效范围，否则会停在一页空白上 */
watch(pageCount, n => {
  if (page.value > n) page.value = n;
});

/** 上一页 */
function goPrev() {
  if (page.value > 1) page.value -= 1;
}
/** 下一页 */
function goNext() {
  if (page.value < pageCount.value) page.value += 1;
}

/** 点击打开应用：链接解析交给 utils/app-link，与工作台/应用页同一套规则（未配置链接就不动） */
function openApp(app: AppView) {
  if (!props.interactive) return;
  openAppInNewWindow(app.link || {});
}
</script>

<template>
  <div
    class="sys-viewer"
    :class="[isSquare ? 'sys-viewer--quick' : 'sys-viewer--section', { 'sys-viewer--interactive': interactive }]"
  >
    <div class="sys-header">
      <span class="sys-title">
        <!-- 与工作台一致：图标不传 color 即走 currentColor，跟着标题的主色一起变色 -->
        <WecomIcon :name="isSquare ? 'zap' : 'grid'" :size="14" />
        <span>{{ title }}</span>
        <span v-if="apps.length > 0" class="sys-badge">{{ apps.length }}</span>
      </span>
    </div>

    <!-- 长方形磁贴：图标 + 名称/描述 + 悬停箭头（工作台「系统应用」同款） -->
    <div v-if="!isSquare" ref="gridEl" class="app-grid" :style="gridRowsStyle">
      <div
        v-for="app in shownApps"
        :key="app.id"
        class="app-tile"
        role="button"
        tabindex="0"
        @click="openApp(app)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <!-- 图片图标铺满圆角块且不加底色；只有本地图标名才用底色衬托白色图标 -->
        <div
          class="app-tile-icon"
          :style="isImgIcon(app.icon) ? undefined : { backgroundColor: app.color || '#07c160' }"
        >
          <img v-if="isImgIcon(app.icon)" :src="app.icon" class="app-tile-img" :alt="app.name" />
          <WecomIcon v-else :name="app.iconName || 'grid'" :size="22" color="#fff" />
        </div>
        <div class="app-tile-info">
          <span class="app-tile-name">{{ app.name }}</span>
          <span v-if="app.desc" class="app-tile-desc">{{ app.desc }}</span>
        </div>
        <div class="app-tile-arrow">
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </div>
      </div>
    </div>

    <!-- 正方形宫格：竖向先摆满一列再换列，超出一页的应用翻页显示（工作台「常用入口」同款） -->
    <div v-else ref="gridEl" class="quick-grid" :style="gridRowsStyle">
      <div
        v-for="app in shownApps"
        :key="app.id"
        class="quick-item"
        role="button"
        tabindex="0"
        @click="openApp(app)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div
          class="quick-icon-wrap"
          :style="isImgIcon(app.icon) ? undefined : { backgroundColor: app.color || '#07c160' }"
        >
          <img v-if="isImgIcon(app.icon)" :src="app.icon" class="quick-icon-img" :alt="app.name" />
          <WecomIcon v-else :name="app.iconName || 'grid'" :size="18" color="#fff" />
        </div>
        <span class="quick-name" :title="app.name">{{ app.name }}</span>
      </div>
    </div>

    <!-- 分页控件：应用数超过一页容量时出现，样式与工作台「常用入口」的 .quick-pagination 一致 -->
    <div v-if="showPager" class="sys-pagination">
      <button type="button" class="sys-page-btn" :disabled="page === 1" @click="goPrev">
        <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-2))" />
      </button>
      <span class="sys-page-info">{{ page }} / {{ pageCount }}</span>
      <button type="button" class="sys-page-btn" :disabled="page === pageCount" @click="goNext">
        <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-2))" />
      </button>
    </div>

    <div v-if="apps.length === 0" class="sys-empty">
      <WecomIcon name="search" :size="32" color="#ddd" />
      <p>所选应用分类下暂无应用</p>
    </div>
  </div>
</template>

<style scoped>
.sys-viewer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  /* 编辑态不接指针（节点仍可拖拽/选中），预览态由 --interactive 打开 */
  pointer-events: none;
}
.sys-viewer--interactive {
  pointer-events: auto;
}

/* 20261214-chenweihua：卡片外壳（背景 / 圆角 / 描边 / 阴影）不在这里写死 ——
   节点的 studio-node__body 已经套用右侧【样式】面板设置的填充、圆角、描边、阴影
   （core/paint.ts 的 nodeVisualStyle），Viewer 再画一层会和用户设的圆角打架出现「双圆角」，
   且用户在面板里改背景也看不到效果。这里只保留内边距与纵向布局。 */
.sys-viewer--section,
.sys-viewer--quick {
  gap: 12px;
  padding: 16px 18px;
}

.sys-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}
/* 标题观感同工作台卡片标题：主色文字 + 行内红色角标，不加粗 */
.sys-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 400;
  color: rgb(var(--primary-color));
}
.sys-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  color: #fff;
  background: #ef4444;
  border-radius: 9px;
}

/* ═══ 长方形磁贴（照搬 wecom-workbench .app-grid / .app-tile*） ═══ */
.app-grid {
  display: grid;
  /* 竖向优先（先摆满第一列再换第二列）：
     · 行 —— 行数与行高由 measure() 按节点高度算出后用行内样式写死（基准 74px = 上下内边距 28 + 图标 44 + 边框 2），
       高度能放下几行，第一列就摆几个应用，摆满才往右换列；
     · 列 —— grid-auto-flow: column 让条目纵向流动，列最少 240px 并均分剩余宽度；
       一页摆满后余下的应用走底部分页，网格自身不再滚动。 */
  grid-auto-flow: column;
  grid-auto-columns: minmax(240px, 1fr);
  gap: 10px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  /* 磁贴 hover 上浮 3px，滚动容器按 padding box 裁切，留等量顶部内边距兜住上边框 */
  padding-top: 3px;
}
.app-tile {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 14px 14px;
  /* 白卡之内磁贴再用容器底色就是「白底白砖」，改用 --fill-2 保持层次 */
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 16px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s,
    background-color 0.25s;
}
.app-tile:hover {
  background: rgb(var(--container-bg-color));
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
.app-tile-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
  transition: transform 0.25s;
}
.app-tile:hover .app-tile-icon {
  transform: scale(1.08);
}
/* 图片图标圆角对齐容器 10px；不给容器加 overflow:hidden，角标是负偏移外挂的 */
.app-tile-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
  display: block;
}
.app-tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  justify-content: center;
}
.app-tile-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.app-tile-desc {
  font-size: 12px;
  color: var(--text-3);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.app-tile-arrow {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transform: translateX(-6px) scale(0.8);
  transition:
    transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.app-tile:hover .app-tile-arrow {
  opacity: 1;
  transform: translateX(0) scale(1);
}

/* ═══ 正方形宫格（照搬 wecom-workbench .quick-grid / .quick-item*） ═══ */
.quick-grid {
  display: grid;
  /* 竖向优先（先摆满第一列再换第二列），与长方形磁贴同一套规则：
     · 行 —— 行数与行高由 measure() 按节点高度算出后用行内样式写死
       （基准 100px = 上下内边距 8 + 图标 48 + 图标与名称间距 6 + 名称两行 36），
       节点高度能放下几行，第一列就摆几个应用，摆满才往右换列；
     · 列 —— grid-auto-flow: column 让条目纵向流动，列最少 120px（一行约 8 个字）并均分剩余宽度；
       一页摆满后余下的应用走底部分页，网格自身不再滚动。 */
  grid-auto-flow: column;
  grid-auto-columns: minmax(120px, 1fr);
  gap: 10px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding-top: 3px;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 0;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}
.quick-item:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  color: rgb(var(--primary-color));
  transform: translateY(-2px);
  box-shadow: 0 4px 10px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}
.quick-name {
  width: 100%;
  font-size: 14px;
  line-height: 1.3;
  /* 名称居中，一行显示不完自动换行；固定格高已按两行留位，超两行才省略号收尾 */
  text-align: center;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: break-word;
}
.quick-icon-wrap {
  position: relative;
  /* 图标不参与压缩：空间紧张时先保住图标尺寸，名称行才不会被顶出去 */
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.quick-icon-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
  display: block;
}

/* 分页控件：照搬工作台「常用入口」的 .quick-pagination，尺寸/配色/禁用态保持一致。
   与宫格之间的间距由 .sys-viewer 的 gap:12px 负责，这里不再叠 margin，
   整块高度就是按钮的 26px —— 宫格下方不会再多出一条空带。 */
.sys-pagination {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 10px;
  /* 只有一行 26px 的分页条，配卡片那套 12px gap + 16px 底内边距显得太松。
     gap 是整个 .sys-viewer 共用的，直接调小会把标题行也拽近，所以这里用负外边距单独收紧：
     距宫格 6px、距卡片下沿 8px；网格高度随之变大，measure() 会重算行数，不会错位。 */
  margin: -6px 0 -8px;
}
.sys-page-btn {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    opacity 0.15s ease;
}
.sys-page-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.sys-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.sys-page-info {
  font-size: 12px;
  color: var(--text-2);
}

.sys-empty {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-3);
}
.sys-empty p {
  margin: 0;
  font-size: 12px;
}
</style>
