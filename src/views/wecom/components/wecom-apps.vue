<script setup lang="ts">
/**
 * 企业微信 - 应用页面
 * 展示所有业务应用，支持分类切换和搜索
 */
import { computed, ref } from 'vue';
// 20261101-chenweihua：顶部 4 张宣传图卡片使用的图片资源。
// 全部复用仓库已有素材（大厅 Banner + public 下的轮播图），不新增二进制文件。
import { useAppStore } from '@/store/modules/app';
import promoBanner1 from '@/assets/images/hall-banner-1.jpg';
import promoBanner2 from '@/assets/images/hall-banner-2.jpg';
import promoBanner3 from '@/assets/images/hall-banner-3.jpg';
import { $t } from '@/locales';
import { type WorkbenchCategory, workbenchCategories as _workbenchCategories } from '../data';
import { localizeDeep } from '../utils/localize';
import WecomIcon from './WecomIcon.vue';

const emit = defineEmits<{
  (e: 'open-service', serviceKey: string): void;
}>();

/** 顶部宣传图：固定 4 张，一行占满（新增/替换只需改这个数组） */
const promoBanners = [promoBanner1, promoBanner2, promoBanner3, '/png/1.jpg'];

const searchQuery = ref('');
const activeCategoryId = ref<number | null>(null);

const appStore = useAppStore();
/** 当前界面语言：data.ts 的 {zh,en} 语言对按它取值，保证演示数据跟随 UI 语言 */
const lang = computed<'zh' | 'en'>(() => (appStore.locale === 'en-US' ? 'en' : 'zh'));

/** 本地化后的分类数据（语言对 → 当前语言字符串，语言切换即时生效） */
const workbenchCategories = computed(() => localizeDeep(_workbenchCategories, lang.value));

const filteredCategories = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) {
    return activeCategoryId.value === null
      ? workbenchCategories.value
      : workbenchCategories.value.filter(c => c.id === activeCategoryId.value);
  }
  return workbenchCategories.value
    .map(cat => ({
      ...cat,
      apps: cat.apps.filter(
        app => app.name.toLowerCase().includes(q) || (app.desc && app.desc.toLowerCase().includes(q))
      )
    }))
    .filter(cat => cat.apps.length > 0);
});

const allAppCount = computed(() => workbenchCategories.value.reduce((sum, c) => sum + c.apps.length, 0));

function selectCategory(id: number | null) {
  activeCategoryId.value = activeCategoryId.value === id ? null : id;
}

/** 点击应用 → 切换到服务 Tab 并打开对应服务面板 */
function openApp(app: { id: number; name: string }) {
  // 当前阶段：所有应用点开都进入"腾讯频道代理设置"演示页
  emit('open-service', `${app.id}-${app.name}`);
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
      <div class="apps-search">
        <WecomIcon name="search" :size="14" color="#bbb" />
        <input v-model="searchQuery" type="text" :placeholder="$t('wecom.searchAppName')" class="search-input" />
        <button v-if="searchQuery" class="search-clear" @click="searchQuery = ''">✕</button>
      </div>
    </div>

    <!-- 分类标签 -->
    <div class="apps-categories">
      <button class="cat-pill" :class="{ active: activeCategoryId === null }" @click="selectCategory(null)">
        {{ $t('common.all') }}
      </button>
      <button
        v-for="cat in workbenchCategories"
        :key="cat.id"
        class="cat-pill"
        :class="{ active: activeCategoryId === cat.id }"
        @click="selectCategory(cat.id)"
      >
        <WecomIcon :name="cat.iconName" :size="12" :color="activeCategoryId === cat.id ? '#fff' : '#888'" />
        <span>{{ cat.name }}</span>
      </button>
    </div>

    <!-- 应用列表 -->
    <div class="apps-body">
      <template v-for="cat in filteredCategories" :key="cat.id">
        <div class="apps-section">
          <div class="section-title">
            <WecomIcon :name="cat.iconName" :size="14" color="rgb(var(--primary-color))" />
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
              <div class="app-tile-icon" :style="{ backgroundColor: app.color }">
                <WecomIcon :name="app.iconName || 'grid'" :size="22" color="#fff" />
                <span v-if="app.isNew" class="app-tile-new">NEW</span>
                <span v-if="app.badge" class="app-tile-badge" :class="{ 'is-text': isNaN(Number(app.badge)) }">
                  {{ app.badge }}
                </span>
              </div>
              <div class="app-tile-info">
                <span class="app-tile-name">{{ app.name }}</span>
                <span v-if="app.desc" class="app-tile-desc">{{ app.desc }}</span>
              </div>
            </div>
          </div>
        </div>
      </template>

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

.app-tile-new {
  position: absolute;
  top: -4px;
  right: -6px;
  font-size: 9px;
  font-weight: 700;
  color: #ff4d4f;
  background: rgb(var(--container-bg-color));
  padding: 1px 4px;
  border-radius: 4px;
  border: 1px solid #ff4d4f;
  line-height: 1.3;
}

.app-tile-badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 1;
}

.app-tile-badge.is-text {
  background: rgb(var(--primary-color));
  padding: 0 5px;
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
