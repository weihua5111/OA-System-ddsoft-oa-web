<script setup lang="ts">
/**
 * 企业微信 - 应用页面
 * 展示所有业务应用，支持分类切换和搜索
 * 20261106-T6：分类与应用全部来自后端接口，与工作台「系统应用」卡同一数据源，不再用 data.ts 演示数据。
 * 20261109-chenweihua：独立页（/wecom/apps-standalone）传 useAppAdminSource，分类与应用改用
 * /app-admin 同源数据（getTree + findSubscriptAppList + appGroup 归组），在 /app-admin 新建的
 * 分类与应用可直接呈现；壳内 /wecom/apps 不传，仍走全量分类与 /{id}/apps，展示逻辑不变。
 */
import { computed, onMounted, ref } from 'vue';
// 20261101-chenweihua：顶部 4 张宣传图卡片使用的图片资源。
// 全部复用仓库已有素材（大厅 Banner + public 下的轮播图），不新增二进制文件。
import {
  type AppClassify,
  type ClassifyAppLink,
  fetchGetAllAppClassifyList,
  fetchGetClassifyApps
} from '@/service/api/app-classify';
import {
  type App as AdminApp,
  type AppClassify as AdminAppClassify,
  fetchGetAppClassifyTree,
  fetchGetAppList
} from '@/service/api/system/app-admin';
import promoBanner1 from '@/assets/images/hall-banner-1.jpg';
import promoBanner2 from '@/assets/images/hall-banner-2.jpg';
import promoBanner3 from '@/assets/images/hall-banner-3.jpg';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
import { $t } from '@/locales';
import WecomIcon from './WecomIcon.vue';

/**
 * 20261109-chenweihua：是否改用 /app-admin 的数据口径（分类树 + 应用 appGroup 归组）。
 * 默认 false，壳内 /wecom/apps 与画布内嵌不受影响；仅独立页显式传 true。
 */
const props = withDefaults(
  defineProps<{
    useAppAdminSource?: boolean;
  }>(),
  { useAppAdminSource: false }
);

const emit = defineEmits<{
  (e: 'open-service', serviceKey: string): void;
}>();

/** 顶部宣传图：固定 4 张，一行占满（新增/替换只需改这个数组） */
const promoBanners = [promoBanner1, promoBanner2, promoBanner3, '/png/1.jpg'];

const searchQuery = ref('');
const activeCategoryId = ref<string | null>(null);

/** 应用统一展示模型（后端 AppEntity 字段 → 卡片模板字段，与工作台同一口径） */
interface AppView {
  id: string;
  name: string;
  desc: string;
  color: string;
  icon: string;
  iconName: string;
}
/** 分类视图模型（标题=分类名，icon=分类配置的图标编码） */
interface CategoryView {
  id: string;
  name: string;
  icon: string;
  apps: AppView[];
}

const categories = ref<CategoryView[]>([]);

/** 图标是否为图片地址（http(s)://、站内绝对路径、data:image）——与工作台同规则 */
function isImgIcon(icon?: string): boolean {
  return typeof icon === 'string' && /^(https?:\/\/|\/|data:image)/.test(icon);
}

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
 * 20261109-chenweihua：独立页改用 /app-admin 同源数据。
 * 分类来自 POST /sys/appAdminClassify/getTree（/app-admin 独立表 sys_app_admin_classify），
 * 应用来自 GET /sys/form/app/findSubscriptAppList，
 * 与 /app-admin 宫格视图一样按 app.appGroup（逗号分隔）归组；只展示分类表单里
 * 「应用页面显示」已开启（showInApps='1'）且下面挂了应用的分类，
 * 也不走 /{id}/apps 的 category_id 口径（该列在存量数据里全为空，应用永远取不到）。
 * 未开开关或空分类都不渲染，避免 80+ 个空分类 pill 铺满筛选栏。
 */
function flattenClassifyTree(nodes: AdminAppClassify[]): AdminAppClassify[] {
  const flat: AdminAppClassify[] = [];
  for (const node of nodes || []) {
    if (node && node.id !== undefined && node.id !== null) {
      flat.push(node);
      if (node.children?.length) flat.push(...flattenClassifyTree(node.children));
    }
  }
  return flat;
}

/** findSubscriptAppList 在不同版本返回裸数组或 { data: [] }，两种都兼容 */
function unwrapAdminApps(data: unknown): AdminApp[] {
  if (Array.isArray(data)) return data as AdminApp[];
  const inner = (data as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as AdminApp[]) : [];
}

/** /app-admin 应用模型 → 卡片模型；webIcon 是该页面实际用于卡片封面的字段 */
function toAdminAppView(a: AdminApp, index: number): AppView {
  const icon = a.webIcon || a.appIcon || '';
  return {
    id: String(a.id ?? `${a.appName ?? 'app'}-${index}`),
    name: a.appName || '',
    desc: a.appDescription || '',
    // App 模型没有背景色字段，留空让卡片用默认主色
    color: '',
    icon,
    iconName: icon && !isImgIcon(icon) ? icon : 'grid'
  };
}

async function loadCategoriesFromAppAdmin() {
  const [treeRes, appRes] = await Promise.all([fetchGetAppClassifyTree(), fetchGetAppList()]);
  const tree: AdminAppClassify[] = treeRes.error ? [] : treeRes.data || [];
  const apps = appRes.error ? [] : unwrapAdminApps(appRes.data);
  const cats: CategoryView[] = flattenClassifyTree(tree)
    // 分类表单「应用页面显示」才是展示开关；后端 getTree 不过滤，因为 /app-admin 管理页
    // 需要看到全部分类，所以只在这里按开关收口。String() 兼容历史数据里的数字 1。
    .filter(c => String(c.showInApps ?? '') === '1')
    .map(c => {
      const id = String(c.id);
      const matched = apps.filter(a =>
        String(a.appGroup || '')
          .split(',')
          .map(s => s.trim())
          .includes(id)
      );
      return {
        id,
        name: c.groupName || c.classifyName || c.classifyCode || id,
        icon: c.icon || '',
        apps: matched.filter(a => a.appName).map(toAdminAppView)
      };
    })
    .filter(c => c.apps.length > 0);
  applyCategories(cats);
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

const filteredCategories = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const base =
    activeCategoryId.value === null ? categories.value : categories.value.filter(c => c.id === activeCategoryId.value);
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

/** 点击应用 → 切换到服务 Tab 并打开对应服务面板 */
function openApp(app: AppView) {
  // 当前阶段：所有应用点开都进入"腾讯频道代理设置"演示页
  emit('open-service', `${app.id}-${app.name}`);
}

/**
 * 服务页后台配置走独立路由；用新窗口打开是为了不卸载企业微信 SPA 外壳
 * （router.push 会把 view.wecom 换掉，IM 连接与会话状态一并丢失）。
 */
function openServicesConfig() {
  window.open(`${window.location.origin}/wecom/services-config`, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="wecom-apps">
    <!-- 顶部宣传图：4 张卡片等宽铺满一行（不随容器宽度加减列，永远 4 列） -->
    <div class="apps-banners">
      <div v-for="(img, index) in promoBanners" :key="index" class="banner-card">
        <img :src="img" alt="" loading="lazy" />
      </div>
    </div>

    <!-- 顶部搜索栏 -->
    <div class="apps-header">
      <div class="apps-title">
        <WecomIcon name="grid" :size="18" color="rgb(var(--primary-color))" />
        <span>{{ $t('wecom.allApps') }}</span>
        <span class="apps-count">{{ allAppCount }}</span>
      </div>
      <div class="apps-header-right">
        <div class="apps-search">
          <WecomIcon name="search" :size="14" color="#bbb" />
          <input v-model="searchQuery" type="text" :placeholder="$t('wecom.searchAppName')" class="search-input" />
          <button v-if="searchQuery" class="search-clear" @click="searchQuery = ''">✕</button>
        </div>
        <button class="config-btn" @click="openServicesConfig">
          <WecomIcon name="settings" :size="14" color="rgb(var(--primary-color))" />
          <span>服务页配置</span>
        </button>
      </div>
    </div>

    <!-- 分类标签 -->
    <div class="apps-categories">
      <button class="cat-pill" :class="{ active: activeCategoryId === null }" @click="selectCategory(null)">
        {{ $t('common.all') }}
      </button>
      <button
        v-for="cat in categories"
        :key="cat.id"
        class="cat-pill"
        :class="{ active: activeCategoryId === cat.id }"
        @click="selectCategory(cat.id)"
      >
        <!-- 分类图标取【应用分类】配置的 icon（编码值），未配置时不渲染、不占位 -->
        <SmartIcon v-if="cat.icon" :icon="cat.icon" :size="12" inherit-color />
        <span>{{ cat.name }}</span>
      </button>
    </div>

    <!-- 应用列表 -->
    <div class="apps-body">
      <div v-for="cat in filteredCategories" :key="cat.id" class="apps-section">
        <div class="section-title">
          <SmartIcon v-if="cat.icon" :icon="cat.icon" :size="14" inherit-color />
          <WecomIcon v-else name="grid" :size="14" color="rgb(var(--primary-color))" />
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
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="app-tile-icon" :style="{ backgroundColor: app.color || '#07c160' }">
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
  padding: 16px 20px 0;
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

/* ═══ 顶部栏 ═══ */
.apps-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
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

/* 配置入口与搜索框同排，右侧对齐；窄屏时整体仍保持不换行挤压标题 */
.apps-header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.config-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color 0.2s,
    color 0.2s;
}

.config-btn:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.apps-search {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--fill-2);
  border-radius: 8px;
  padding: 6px 12px;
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

/* ═══ 分类标签 ═══ */
.apps-categories {
  display: flex;
  gap: 8px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--line-color);
  overflow-x: auto;
  flex-shrink: 0;
}

.apps-categories::-webkit-scrollbar {
  display: none;
}

.cat-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border: 1.5px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 20px;
  cursor: pointer;
  font-size: 13px;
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
  transform: translateY(-1px);
  box-shadow: 0 2px 8px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}

.cat-pill.active {
  background: rgb(var(--primary-color));
  color: #fff;
  border-color: rgb(var(--primary-color));
  box-shadow: 0 3px 10px color-mix(in srgb, rgb(var(--primary-color)) 30%, transparent);
  transform: translateY(-1px);
}

/* ═══ 应用列表区 ═══ */
.apps-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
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
  align-items: center;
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
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
}

.app-tile-img {
  width: 22px;
  height: 22px;
  object-fit: contain;
  border-radius: 4px;
}

.app-tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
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
