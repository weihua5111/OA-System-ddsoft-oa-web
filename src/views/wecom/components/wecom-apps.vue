<script setup lang="ts">
/**
 * 企业微信 - 应用页面
 * 展示所有业务应用，支持分类切换和搜索
 * 20261106-T6：分类与应用全部来自后端接口，与工作台「系统应用」卡同一数据源，不再用 data.ts 演示数据。
 * 20261109-chenweihua：独立页（/wecom/apps-standalone）传 useAppAdminSource，分类与应用改用
 * /app-admin 同源数据（getTree + /sys/form/app/list + appGroup 归组），在 /app-admin 新建的
 * 分类与应用可直接呈现；壳内 /wecom/apps 不传，仍走全量分类与 /{id}/apps，展示逻辑不变。
 * 20261214-chenweihua：为设计器素材「综合应用」（biz-appsHub）加两个绑定入口（顶部宣传图、指定应用分类），
 * 默认都是空数组 —— 不传即与改版前完全一致。
 * 20261216-chenweihua：再加两个显隐开关 showBanners / showAppsHeader（默认 true），
 * 供设计器素材关闭顶部宣传图区与顶部栏；不传的两个既有页面表现不变。
 */
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
// 20261101-chenweihua：顶部 4 张宣传图卡片使用的图片资源。
// 全部复用仓库已有素材（大厅 Banner + public 下的轮播图），不新增二进制文件。
import {
  type AppClassify,
  type ClassifyAppLink,
  fetchGetAllAppClassifyList,
  fetchGetClassifyApps
} from '@/service/api/app-classify';
import { openAppInNewWindow } from '@/utils/app-link';
import promoBanner1 from '@/assets/images/office-banner-1.jpg';
import promoBanner2 from '@/assets/images/office-banner-2.jpg';
import promoBanner3 from '@/assets/images/office-banner-3.jpg';
import promoBanner4 from '@/assets/images/office-banner-4.jpg';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
import { $t } from '@/locales';
// 20261214-chenweihua：/app-admin 同源取数（分类树 + appGroup 归组）已提取到 composable，
// 与设计器素材「综合应用」「系统应用」共用一份实现，避免三处口径各写一遍。
import { type AppView, type CategoryView, isImgIcon, loadAdminCategories } from '../composables/use-admin-apps';
import WecomIcon from './WecomIcon.vue';

/**
 * 20261109-chenweihua：是否改用 /app-admin 的数据口径（分类树 + 应用 appGroup 归组）。
 * 默认 false，壳内 /wecom/apps 与画布内嵌不受影响；仅独立页显式传 true。
 */
const props = withDefaults(
  defineProps<{
    useAppAdminSource?: boolean;
    /**
     * 20261214-chenweihua：顶部宣传图地址（设计器素材绑定的后台轮播图）。
     * 非空 → 用它替换内置 4 张办公场景图；地址由设置面板调接口取好后随 config 传入，本组件不请求轮播接口。
     */
    banners?: string[];
    /**
     * 20261214-chenweihua：设计器里选定的应用分类 id（sys_app_admin_classify，一律字符串）。
     * 非空 → 只渲染这些分类，且以「设计器所选」为准，忽略分类表单的「应用页面显示」开关
     * （用户明确挑了就要显示）；空 → 仍按开关过滤，与 /wecom/apps-standalone 口径一致。
     */
    categoryIds?: string[];
    /**
     * 20261216-chenweihua：是否渲染顶部宣传图区（`.apps-banners`）。
     * 默认 true —— 壳内 /wecom/apps、独立页与设计器素材的存量节点都不传，表现与改版前一致；
     * 仅设计器素材「综合应用」的设置面板可关。
     */
    showBanners?: boolean;
    /**
     * 20261216-chenweihua：是否渲染顶部栏（`.apps-header`：全部应用标题 + 分类标签 + 搜索框），
     * 设计器里用户口径叫「分类标题」。默认 true，理由同上。
     */
    showAppsHeader?: boolean;
  }>(),
  {
    useAppAdminSource: false,
    banners: () => [],
    categoryIds: () => [],
    showBanners: true,
    showAppsHeader: true
  }
);

const emit = defineEmits<{
  (e: 'open-service', serviceKey: string): void;
}>();

/** 点击应用未配置链接时的提示（与 /app-admin「查看」一致） */
const message = useMessage();

/** 内置宣传图：固定 4 张办公场景图，一行占满（新增/替换只需改这个数组） */
const builtinPromoBanners = [promoBanner1, promoBanner2, promoBanner3, promoBanner4];

/**
 * 20261214-chenweihua：顶部宣传图取值。
 * 设计器素材绑定了后台轮播图就以所选图片为准，没绑仍用内置 4 图；
 * 模板沿用 promoBanners 这个名字，列数也仍是固定 4 列（见 .apps-banners 的注释），
 * 图片少于 4 张时后面的列自然空着，不去改栅格以免影响画布布局稳定性。
 */
const promoBanners = computed(() => (props.banners.length ? props.banners : builtinPromoBanners));

const searchQuery = ref('');
const activeCategoryId = ref<string | null>(null);

const categories = ref<CategoryView[]>([]);

/** 后端 AppEntity → 卡片展示模型 */
function toAppView(a: ClassifyAppLink, index: number): AppView {
  return {
    id: String(a.id ?? `${a.appName ?? 'app'}-${index}`),
    name: a.appName || '',
    desc: a.description || '',
    color: a.backgroundColor || '',
    icon: a.icon || a.appIcon || '',
    iconName: a.icon && !isImgIcon(a.icon) ? a.icon : 'grid'
  };
}

/** 分类集合变小时清掉已失效的选中态，否则筛选会停在一个不存在的分类上，页面看着像空数据 */
function applyCategories(cats: CategoryView[]) {
  if (activeCategoryId.value && !cats.some(c => c.id === activeCategoryId.value)) {
    activeCategoryId.value = null;
  }
  categories.value = cats;
}

/**
 * 20261109-chenweihua：独立页改用 /app-admin 同源数据 —— 分类来自
 * POST /sys/appAdminClassify/getTree，应用来自 /sys/form/app/list，按 app.appGroup 归组，
 * 不走 /{id}/apps 的 category_id 口径（该列在存量数据里全为空，应用永远取不到）。
 * 20261214-chenweihua：具体取数与归组实现移入 composables/use-admin-apps（三处共用一份口径）。
 * props.categoryIds 非空 = 设计器素材选过分类，只取所选且忽略「应用页面显示」开关；
 * 为空 = 按开关取全部启用分类，与本页改版前表现一致。
 */
async function loadCategoriesFromAppAdmin() {
  applyCategories(await loadAdminCategories(props.categoryIds));
}

async function loadCategories() {
  try {
    if (props.useAppAdminSource) {
      await loadCategoriesFromAppAdmin();
      return;
    }
    const { data, error } = await fetchGetAllAppClassifyList();
    if (error || !data) return;
    const cats: CategoryView[] = (data as AppClassify[]).map(c => ({
      id: String(c.id),
      name: c.name || String(c.id),
      icon: c.icon || '',
      apps: []
    }));
    const results = await Promise.all(
      cats.map(async c => {
        try {
          const { data: apps } = await fetchGetClassifyApps(c.id);
          return ((apps || []) as ClassifyAppLink[]).filter(a => a && a.appName).map(toAppView);
        } catch {
          return [] as AppView[];
        }
      })
    );
    applyCategories(cats.map((c, i) => ({ ...c, apps: results[i] })));
  } catch (err) {
    console.error('[WecomApps] 应用分类加载失败:', err);
  }
}

onMounted(loadCategories);

/**
 * 20261109-chenweihua：页面会被标签栏 keep-alive 缓存，在 /app-admin 新建/编辑分类、
 * 或调整分类下的应用后切回来不会重新挂载。独立页在每次激活时重新拉一次，
 * 保证「应用页面显示」开关的变更立即生效；壳内 /wecom/apps 不传 useAppAdminSource，行为不变。
 */
let activatedOnce = false;
onActivated(() => {
  // 首次激活与 onMounted 同批触发，跳过避免重复请求
  if (!activatedOnce) {
    activatedOnce = true;
    return;
  }
  if (props.useAppAdminSource) loadCategories();
});

/**
 * 20261214-chenweihua：设计器里改选应用分类要立刻重取。
 * 分类下的应用是接口数据，不能像宣传图那样整份快照进 config，只能把所选 id 传进来现取现归组。
 * 比对拼接串而不是数组引用：config 每改一次都会生成新数组，直接 watch 数组会重复发请求。
 */
watch(
  () => props.categoryIds.join(','),
  () => {
    if (props.useAppAdminSource) loadCategories();
  }
);

/**
 * 20261109-chenweihua：只保留有应用的分类（应用数 ≥ 1），
 * 0 个应用的分类在分类标签栏与应用列表区都不出现
 */
const visibleCategories = computed(() => categories.value.filter(cat => cat.apps.length > 0));

/** 20261109-chenweihua：分类标签横向滚动——溢出时在两端显示左右切换箭头 */
const catScrollRef = ref<HTMLElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
let catResizeObserver: ResizeObserver | null = null;

/** 根据滚动位置与内容宽度刷新左右箭头显隐 */
function updateCatScrollState() {
  const el = catScrollRef.value;
  if (!el) return;
  canScrollLeft.value = el.scrollLeft > 1;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
}

/** 左右箭头点击：平滑滚动一屏（约 3 个标签）的距离 */
function scrollCats(step: number) {
  catScrollRef.value?.scrollBy({ left: step, behavior: 'smooth' });
}

/**
 * 20261216-chenweihua：绑定分类标签滚动区的尺寸监听，独立成函数是因为顶部栏现在可被
 * 设计器开关关掉（props.showAppsHeader = false → `v-if` 不渲染，节点压根不存在）。
 * 原先只在 onMounted 里绑一次，开关重新打开后拿到的是新节点：
 *   ① 没有 ResizeObserver → 容器宽度变化不再重算溢出；
 *   ② canScrollLeft / canScrollRight 停在 false → 分类标签溢出时左右箭头永远不出来。
 * 先 disconnect 再重建：重复调用（多次开合）不会堆积多个 observer。
 */
function bindCatScrollObserver() {
  catResizeObserver?.disconnect();
  catResizeObserver = null;
  const el = catScrollRef.value;
  if (el && typeof ResizeObserver !== 'undefined') {
    catResizeObserver = new ResizeObserver(updateCatScrollState);
    catResizeObserver.observe(el);
  }
}

onMounted(() => {
  updateCatScrollState();
  bindCatScrollObserver();
});

/**
 * 20261216-chenweihua：顶部栏由隐藏切回显示时，等 DOM 挂好再重挂监听并刷新箭头显隐。
 * 隐藏方向不用清理（下面 onBeforeUnmount 统一释放），节点自身随 `v-if` 一起消失。
 */
watch(
  () => props.showAppsHeader,
  async visible => {
    if (!visible) return;
    await nextTick();
    bindCatScrollObserver();
    updateCatScrollState();
  }
);

onBeforeUnmount(() => {
  catResizeObserver?.disconnect();
  catResizeObserver = null;
});

// 分类数据变化（首次加载/筛选开关）后等 DOM 更新完再判断是否溢出
watch(visibleCategories, () => nextTick(updateCatScrollState));

const filteredCategories = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const base =
    activeCategoryId.value === null
      ? visibleCategories.value
      : visibleCategories.value.filter(c => c.id === activeCategoryId.value);
  if (!q) return base;
  return base
    .map(cat => ({
      ...cat,
      apps: cat.apps.filter(
        app => app.name.toLowerCase().includes(q) || (app.desc && app.desc.toLowerCase().includes(q))
      )
    }))
    .filter(cat => cat.apps.length > 0);
});

const allAppCount = computed(() => categories.value.reduce((sum, c) => sum + c.apps.length, 0));

function selectCategory(id: string | null) {
  activeCategoryId.value = activeCategoryId.value === id ? null : id;
}

/** 点击应用 → 打开应用【设置链接】配置的地址（与 /app-admin 列表「查看」按钮同一套解析规则） */
function openApp(app: AppView) {
  if (props.useAppAdminSource) {
    // 独立页与壳内应用页都用 /app-admin 同源数据，这里按真实链接打开；
    // 未配置链接时与「查看」一致给提示，不再跳演示页
    if (!openAppInNewWindow(app.link || {})) message.warning('应用未配置可访问的链接地址');
    return;
  }
  // 旧分类接口（设计器画布等）没有链接字段，保持原有切换服务 Tab 的行为
  emit('open-service', `${app.id}-${app.name}`);
}
</script>

<template>
  <div class="wecom-apps">
    <!-- 顶部宣传图：4 张卡片等宽铺满一行（不随容器宽度加减列，永远 4 列） -->
    <!-- 20261216-chenweihua：showBanners = 设计器素材「综合应用」的是否显示轮播图开关，默认 true -->
    <div v-if="showBanners" class="apps-banners">
      <div v-for="(img, index) in promoBanners" :key="index" class="banner-card">
        <img :src="img" alt="" loading="lazy" />
      </div>
    </div>

    <!-- 顶部栏：标题、分类标签、搜索框同一行 -->
    <!-- 20261216-chenweihua：showAppsHeader = 设计器素材「综合应用」的是否显示分类标题开关，默认 true -->
    <div v-if="showAppsHeader" class="apps-header">
      <div class="apps-title">
        <WecomIcon name="grid" :size="18" color="rgb(var(--primary-color))" />
        <span>{{ $t('wecom.allApps') }}</span>
        <span class="apps-count">{{ allAppCount }}</span>
      </div>
      <!--
        20261109-chenweihua：分类标签只显示有应用（应用数 ≥ 1）的分类，标签后带应用数；
        selectCategory 内部已做切换，再次点击已选中的分类即取消筛选、回到「全部应用」
      -->
      <div class="cats-scroll">
        <button v-if="canScrollLeft" class="cats-nav" type="button" aria-label="上一组分类" @click="scrollCats(-200)">
          ‹
        </button>
        <div ref="catScrollRef" class="apps-categories" @scroll="updateCatScrollState">
          <button
            v-for="cat in visibleCategories"
            :key="cat.id"
            class="cat-pill"
            :class="{ active: activeCategoryId === cat.id }"
            @click="selectCategory(cat.id)"
          >
            <!-- 20261109-chenweihua：分类标签不显示图标，图标只在下方分组标题里出现 -->
            <span>{{ cat.name }}({{ cat.apps.length }})</span>
          </button>
        </div>
        <button v-if="canScrollRight" class="cats-nav" type="button" aria-label="下一组分类" @click="scrollCats(200)">
          ›
        </button>
      </div>
      <div class="apps-header-right">
        <div class="apps-search">
          <WecomIcon name="search" :size="14" color="#bbb" />
          <input v-model="searchQuery" type="text" :placeholder="$t('wecom.searchAppName')" class="search-input" />
          <button v-if="searchQuery" class="search-clear" @click="searchQuery = ''">✕</button>
        </div>
      </div>
    </div>

    <!-- 应用列表 -->
    <div class="apps-body">
      <div v-for="cat in filteredCategories" :key="cat.id" class="apps-section">
        <div class="section-title">
          <!-- 20261109-chenweihua：分类区块标题使用分类自身配置的图标，未配置图标则不显示 -->
          <SmartIcon v-if="cat.icon" :icon="cat.icon" :size="14" inherit-color />
          <span>{{ cat.name }}</span>
          <span class="section-count">{{ $t('wecom.appCount', { n: cat.apps.length }) }}</span>
        </div>
        <div class="apps-grid">
          <div
            v-for="app in cat.apps"
            :key="app.id"
            class="app-tile"
            role="button"
            tabindex="0"
            @click="openApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <!-- 20261109-chenweihua：图片图标铺满整个圆角块且不加底色；只有本地图标名才用品牌色底衬托白色图标 -->
            <div
              class="app-tile-icon"
              :style="isImgIcon(app.icon) ? undefined : { backgroundColor: app.color || '#07c160' }"
            >
              <!-- 接口应用图标：图片地址走 <img>，否则按本地图标名渲染（与工作台同规则） -->
              <img v-if="isImgIcon(app.icon)" :src="app.icon" class="app-tile-img" :alt="app.name" />
              <WecomIcon v-else :name="app.iconName || 'grid'" :size="22" color="#fff" />
            </div>
            <div class="app-tile-info">
              <span class="app-tile-name">{{ app.name }}</span>
              <span v-if="app.desc" class="app-tile-desc">{{ app.desc }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="filteredCategories.length === 0" class="apps-empty">
        <WecomIcon name="search" :size="40" color="#ddd" />
        <p>{{ $t('wecom.noMatchingApp') }}</p>
        <button
          class="empty-btn"
          @click="
            searchQuery = '';
            activeCategoryId = null;
          "
        >
          {{ $t('wecom.clearSearch') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wecom-apps {
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ═══ 顶部宣传图（4 张卡片一行铺满） ═══ */
.apps-banners {
  /* 永远 4 列等宽：用 1fr 平分，不写 auto-fit/minmax，
     避免容器变宽变窄时列数变化（画布里节点宽度固定，布局必须恒定） */
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  /* 20261216-chenweihua：左右内边距按用户调整 20px → 12px，与顶部栏、应用区收同一节奏；
   * 上方 16px 保留（宣传图与节点顶部的呼吸位）。 */
  padding: 16px 12px 0;
  /* 页面是纵向弹性容器，Banner 区不参与压缩，滚动只发生在下方 .apps-body */
  flex-shrink: 0;
}

.banner-card {
  /* 宽高比固定，卡片高度只跟自身宽度走，图片不会被拉变形 */
  aspect-ratio: 16 / 6;
  overflow: hidden;
  border-radius: 12px;
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  transition:
    transform 0.25s ease,
    box-shadow 0.25s ease;
}

.banner-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
}

.banner-card img {
  display: block;
  width: 100%;
  height: 100%;
  /* cover：任意比例的图都填满卡片，不留白边 */
  object-fit: cover;
}

/* ═══ 顶部栏：标题 + 分类标签 + 搜索同一行 ═══ */
.apps-header {
  display: flex;
  align-items: center;
  /* 20261216-chenweihua：内边距按用户调整 —— 上下 16px → 4px、左右 20px → 12px。
   * 顶部栏本身有 22px+ 的行高与下方 .apps-body 的间距，16px 上下会让标题区偏高、
   * 画布里节点高度固定时挤压应用网格；左右与上方宣传图区、下方应用区对齐。 */
  padding: 4px 12px;
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
  gap: 16px;
}

.apps-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-1);
  white-space: nowrap;
  /* 标题不压缩，宽度不足时由分类标签区横向滚动承担 */
  flex-shrink: 0;
}

.apps-count {
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color));
  padding: 1px 8px;
  border-radius: 10px;
  line-height: 1.5;
}

/* 搜索框与标题同排，右侧对齐；窄屏时整体仍保持不换行挤压标题 */
.apps-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.apps-search {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--fill-2);
  border-radius: 8px;
  /* 20261109-chenweihua：固定 32px 高度，作为同一行内分类标签/箭头的对齐基准 */
  box-sizing: border-box;
  height: 32px;
  padding: 0 12px;
  width: 260px;
  flex-shrink: 0;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.apps-search:focus-within {
  background: #e8e9f0;
  box-shadow: 0 0 0 2px color-mix(in srgb, rgb(var(--primary-color)) 15%, transparent);
}

.search-input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  min-width: 0;
}

.search-input::placeholder {
  color: var(--text-4);
}

.search-clear {
  border: none;
  background: transparent;
  color: var(--text-4);
  cursor: pointer;
  font-size: 12px;
  padding: 0 2px;
  line-height: 1;
}

.search-clear:hover {
  color: var(--text-3);
}

/* ═══ 分类标签（与标题、搜索同排，中间区自适应并可横向滚动） ═══ */
.cats-scroll {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.apps-categories {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  /* 上下留 4px，hover 时的边框/阴影不会被滚动容器裁掉（否则看起来像边框消失了） */
  padding: 4px 0;
}

/* 左右切换箭头：分类未溢出时不渲染 */
.cats-nav {
  flex-shrink: 0;
  /* 高度与搜索框、分类标签一致（32px） */
  box-sizing: border-box;
  width: 26px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
  color: var(--text-2);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.cats-nav:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.apps-categories::-webkit-scrollbar {
  display: none;
}

.cat-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  /* 20261109-chenweihua：固定 32px 高度，与右侧搜索框保持同一高度 */
  box-sizing: border-box;
  height: 32px;
  padding: 0 14px;
  border: 1.5px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
  color: var(--text-2);
  white-space: nowrap;
  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease,
    box-shadow 0.25s ease;
  font-weight: 500;
}

.cat-pill:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.cat-pill.active {
  background: rgb(var(--primary-color));
  color: #fff;
  border-color: rgb(var(--primary-color));
}

/* ═══ 应用列表区 ═══ */
.apps-body {
  flex: 1;
  overflow-y: auto;
  /* 20261216-chenweihua：内边距按用户调整 —— 上下 16px → 8px、左右 20px → 12px，
   * 与上方宣传图区、顶部栏同一条左边缘；上下收窄后节点高度固定时能多露出一行应用。 */
  padding: 8px 12px;
}

.apps-body::-webkit-scrollbar {
  width: 5px;
}
.apps-body::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

.apps-section {
  margin-bottom: 24px;
}

.apps-section:last-child {
  margin-bottom: 0;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-color);
}

.section-count {
  font-size: 11px;
  color: var(--text-4);
  font-weight: 400;
  margin-left: 4px;
}

/* ═══ 应用网格 ═══ */
.apps-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.app-tile {
  display: flex;
  flex-direction: row;
  /* 20261109-chenweihua：图标与文字顶部对齐，应用名称相对原来居中时上移一点 */
  align-items: flex-start;
  gap: 14px;
  padding: 14px 16px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 14px;
  cursor: pointer;
  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease,
    box-shadow 0.25s ease;
  position: relative;
  min-height: 76px;
  box-shadow: 2px 0px 10px rgba(0, 0, 0, 0.06);
}

.app-tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 10px #e6f7ee;
  background: rgb(var(--container-bg-color));
  border-color: #e6f7ee;
}

.app-tile-icon {
  /* 20261109-chenweihua：高度跟随右侧信息区（名称 + 两行简介）自动撑高，
     宽度用 aspect-ratio 跟着高度走保持正方形，最小 48px 兜底 */
  align-self: stretch;
  width: 50px;
  height: 50px;
  aspect-ratio: 1;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
  /* 20261109-chenweihua：铺满的图片按 12px 圆角裁切 */
  overflow: hidden;
}

.app-tile-img {
  /* 20261109-chenweihua：图标铺满整个圆角块 */
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
  display: block;
}

.app-tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  justify-content: flex-start;
}

.app-tile-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-tile-desc {
  font-size: 12px;
  color: var(--text-3);
  text-align: left;
  line-height: 1.4;
  /* 20261109-chenweihua：应用简介最多显示两行，超出省略 */
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  word-break: break-word;
}

/* ═══ 空状态 ═══ */
.apps-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 60px 20px;
  color: var(--text-4);
}

.apps-empty p {
  font-size: 14px;
  color: var(--text-3);
  margin: 0;
}

.empty-btn {
  padding: 6px 20px;
  border: 1.5px solid rgb(var(--primary-color));
  background: transparent;
  color: rgb(var(--primary-color));
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.empty-btn:hover {
  background: rgb(var(--primary-color));
  color: #fff;
  transform: translateY(-1px);
  box-shadow: 0 3px 10px color-mix(in srgb, rgb(var(--primary-color)) 20%, transparent);
}
</style>
