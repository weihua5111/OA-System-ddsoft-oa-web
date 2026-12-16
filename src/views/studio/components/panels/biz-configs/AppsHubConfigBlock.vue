<!--
  20261214-chenweihua
  AppsHubConfigBlock — 设计器素材「综合应用」（appsHub）专属设置块
  对齐 /svc/basic?menu=workbench 里同类绑定项的做法，提供两项绑定：
    1) 顶部宣传图 —— 单选后台轮播图，生效后替换 wecom-apps.vue 内置的 4 张办公场景图；
    2) 应用分类   —— 树形多选 /app-admin 的应用分类（独立表 sys_app_admin_classify），
                     生效后只显示所选分类下的应用。
  两项都留空即维持 /wecom/apps-standalone 的原样（内置宣传图 + 按分类「应用页面显示」开关取全部分类）。

  20261216-chenweihua：按用户要求，在两行下拉的左侧各加一个显隐开关
    3) 顶部宣传图行 → config.showBanners   → 控制 `.apps-banners`（宣传图区）是否渲染；
    4) 应用分类行   → config.showAppsHeader → 控制 `.apps-header`（用户口径的「分类标题」顶部栏）是否渲染。
  开关只管显隐、不清绑定值，缺省一律按显示处理（存量文档没这两个键）。

  两项的落地方式不同，原因写在各自的函数注释里：
    · 轮播图取到的是静态地址，直接快照进 config.bannerImages，Viewer 不请求接口，
      离线导出 / 快照回放都还能出图（同 NoticePanel2ConfigBlock）；
    · 应用分类只存 id（config.appCategoryIds），分类下的应用仍由 wecom-apps 现取现归组 ——
      把应用快照进文档会让文档体积失控，而且后台新增应用后画布就再也看不到了。

  分类数据源与 /app-admin 右上角完全一致：POST /sys/appAdminClassify/getTree（后端已组装 children）。
  注意这里的下拉不按 showInApps 过滤：管理页要看到全部分类，用户既然明确挑了某个分类，
  即使它没开「应用页面显示」也应当在设计器里显示出来（过滤分支见 wecom-apps.vue 的 picked）。
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { type CarouselDetail, fetchCarouselById } from '@/service/api/carousel';
import type { BusinessComponentConfig } from '../../../types/business';
// 20261214-chenweihua：应用分类树下拉与素材「系统应用」共用一份实现
import { useAppClassifyOptions } from './useAppClassifyOptions';
import { useCarouselOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const { options: carouselOptions, loading: carouselLoading, load: loadCarousels } = useCarouselOptions();

const {
  options: categoryOptions,
  loading: categoryLoading,
  load: loadCategories
} = useAppClassifyOptions('AppsHubConfig');
const syncing = ref(false);

const cfg = () => props.config as Record<string, unknown>;

/** 已绑定的轮播图（无绑定返回 null，NSelect 显示 placeholder） */
const carouselId = computed(() => {
  const id = cfg().bannerCarouselId;
  return id === null || id === undefined || id === '' ? null : (id as string | number);
});

/** 已选分类：雪花 ID 按字符串存，Number() 会丢精度导致归组匹配不上 */
const categoryIds = computed<string[]>(() => {
  const raw = cfg().appCategoryIds;
  return Array.isArray(raw) ? raw.map(String) : [];
});

/** 已写回文档的宣传图地址（只用于判断存量文档要不要补取，渲染由 Viewer 负责） */
const bannerImages = computed<string[]>(() => {
  const raw = cfg().bannerImages;
  return Array.isArray(raw) ? raw.map(String) : [];
});

/**
 * 20261216-chenweihua：显隐开关读值。
 * 只认「显式存了 false」，缺键（改版前拖入的节点）一律按显示处理 ——
 * 与 Viewer / 组件三处的 `?? true` 兜底同一口径，避免打开面板就出现状态翻转。
 */
function readSwitch(key: 'showBanners' | 'showAppsHeader'): boolean {
  return (cfg()[key] as boolean | undefined) !== false;
}

/** 顶部宣传图区（wecom-apps.vue 的 `.apps-banners`）是否显示 */
const showBanners = computed(() => readSwitch('showBanners'));

/** 顶部栏（wecom-apps.vue 的 `.apps-header`：全部应用 + 分类标签 + 搜索）是否显示 */
const showAppsHeader = computed(() => readSwitch('showAppsHeader'));

onMounted(() => {
  loadCarousels();
  loadCategories();
  // 改版前拖入的节点只可能存了 bannerCarouselId 却没存 bannerImages（当时还没有这两项），
  // 打开面板时补取一次，避免「看着已绑定却是内置宣传图」
  const id = carouselId.value;
  if (id !== null && !bannerImages.value.length) syncBanners(id);
});

/** 轮播明细 → 宣传图地址：只收有图的帧，顺序沿用后台配置，跳转链接不带（内置宣传图本来也不可点） */
function toBannerImages(detail?: CarouselDetail) {
  return (detail?.images ?? []).map(img => img?.imageUrl || '').filter(Boolean);
}

/** 拉轮播明细并写回 config.bannerImages（carousel.ts 的 unwrap 在接口失败时会抛错） */
async function syncBanners(id: string | number) {
  syncing.value = true;
  try {
    emit('commit', { bannerImages: toBannerImages(await fetchCarouselById(id)) });
  } catch (e) {
    // eslint-disable-next-line no-console -- 同上，失败保留原图，不清空
    console.error('[AppsHubConfig] 同步轮播图失败', e);
  } finally {
    syncing.value = false;
  }
}

function onCarousel(val: string | number | null) {
  if (val === null || val === undefined || val === '') {
    // 清空绑定：宣传图一并清空，组件会回落内置 4 图（留着旧图就成甩不掉的绑定了）
    emit('commit', { bannerCarouselId: null, bannerImages: [] });
    return;
  }
  emit('commit', { bannerCarouselId: val });
  syncBanners(val);
}

function onCategories(values: Array<string | number> | null) {
  emit('commit', { appCategoryIds: (values ?? []).map(String) });
}

/**
 * 20261216-chenweihua：两个显隐开关各自独立写回，不清绑定值。
 * 关掉宣传图时保留 bannerCarouselId / bannerImages，再打开就还是原来那组图
 * （若顺手清空，用户调一下显隐就丢了绑定，得重选一次）。
 */
function onShowBanners(val: boolean) {
  emit('commit', { showBanners: val });
}

function onShowAppsHeader(val: boolean) {
  emit('commit', { showAppsHeader: val });
}

/** 刷新：重载两个下拉的数据，并按当前绑定重新同步一次轮播图（未绑定则不动文档） */
async function refresh() {
  await Promise.all([loadCarousels(), loadCategories()]);
  const id = carouselId.value;
  if (id !== null) syncBanners(id);
}

/** 是否已绑定后台数据（刷新按钮旁的状态提示） */
const hasBinding = computed(() => carouselId.value !== null || categoryIds.value.length > 0);
</script>

<template>
  <div class="config-panel">
    <div class="config-row wide">
      <span class="config-label">顶部宣传图：</span>
      <!--
        20261216-chenweihua：用户要求开关放在下拉的左边，控制 wecom-apps.vue 的 `.apps-banners`
        是否渲染。关掉只藏不清绑定（bannerCarouselId / bannerImages 原样留着），再开即恢复。
      -->
      <NSwitch size="small" :value="showBanners" title="是否显示顶部宣传图" @update:value="onShowBanners" />
      <NSelect
        class="aph-ctl flex-1"
        :value="carouselId"
        :options="carouselOptions"
        :loading="carouselLoading"
        clearable
        filterable
        placeholder="选择后台轮播图（不选则用内置 4 张宣传图）"
        @update:value="onCarousel"
      />
    </div>
    <div class="config-row wide">
      <span class="config-label">应用分类：</span>
      <!-- 20261216-chenweihua：同上，这个开关控制顶部栏 `.apps-header`（全部应用 + 分类标签 + 搜索框） -->
      <NSwitch
        size="small"
        :value="showAppsHeader"
        title="是否显示分类标题（顶部栏：全部应用 / 分类标签 / 搜索框）"
        @update:value="onShowAppsHeader"
      />
      <!-- 20261214-chenweihua：NTreeSelect 的选项入参是 options（写成 data 会被当透传属性、下拉恒为「无数据」） -->
      <NTreeSelect
        class="aph-ctl flex-1"
        :value="categoryIds"
        :options="categoryOptions"
        :loading="categoryLoading"
        multiple
        checkable
        :cascade="false"
        filterable
        clearable
        :max-tag-count="3"
        placeholder="选择要展示的应用分类（可多选，不选则显示全部启用的分类）"
        @update:value="onCategories"
      />
    </div>
    <div class="config-row wide">
      <span class="config-label"></span>
      <NButton size="small" :loading="syncing" @click="refresh">刷新数据</NButton>
      <span class="config-hint">{{ hasBinding ? '重新拉取轮播图与分类列表' : '当前未绑定任何后台数据' }}</span>
    </div>
    <p class="config-tip">
      两行下拉左侧的开关分别控制顶部宣传图区与顶部栏（分类标题）是否显示，关掉不清已选的绑定。
      宣传图生效在素材顶部的图卡区（仍按 4 列铺满，不足 4 张留空位），应用分类生效在下方应用列表。
      分类选项取自【应用管理】的应用分类，不按「应用页面显示」开关过滤 —— 选中即显示； 不选分类即与
      /wecom/apps-standalone 一致，展示全部已启用的分类。
    </p>
  </div>
</template>

<style scoped>
/* 布局统一走全局 config-block.css（两列网格 / .config-tip 整行），本处不覆盖。
 * 独立前缀类（铁律：不得在 scoped 里重定义 .config-* 全局类）只补一件事 —— 给两个下拉封顶宽度。
 * 不设上限时控件会撑满弹窗剩余宽，而 naive-ui 的下拉面板宽度跟随触发器，
 * 展开时会顶到甚至越过弹窗右边界；420px 与其余设置块的控件比例一致。 */
.aph-ctl {
  max-width: 420px;
}
</style>
