<script setup lang="ts">
/**
 * FlowEngine IM 右侧应用面板组件
 * 对齐j前端 rightSider.vue 的 rightTop/rightCenter/rightBottom 三个区域
 * @author chenweihua
 */
import { computed } from 'vue';
import { NBadge, NImage } from 'naive-ui';
import { request } from '@/service/request';
import { isOk } from '@/utils/response';
import { resolveImStaticUrl } from '../utils/media-url';

interface AppItem {
  id?: string;
  appId?: string;
  name?: string;
  appName?: string;
  webIcon?: string;
  webUrl?: string;
  num?: number;
  appNoun?: string;
}

interface Props {
  /** 应用列表（从 Vuex imAppList 获取） */
  appList?: any[];
  /** 高度 */
  height?: string;
}

const props = withDefaults(defineProps<Props>(), {
  appList: () => [],
  height: '100%'
});

// ========== 计算属性：按区域过滤应用 ==========

/** 顶部应用区 */
const topApps = computed(() => {
  const item = props.appList.find((i: any) => i.content === 'rightTop');
  return item?.appList || [];
});

/** 中间应用区 */
const centerApps = computed(() => {
  const item = props.appList.find((i: any) => i.content === 'rightCenter');
  return item?.appList || [];
});

/** 底部应用区 */
const bottomApps = computed(() => {
  const item = props.appList.find((i: any) => i.content === 'rightBottom');
  return item?.appList || [];
});

// ========== 方法 ==========

/** 获取图标URL */
function getIconUrl(icon: string): string {
  if (!icon) return '/image/default-app.png';
  return resolveImStaticUrl(icon);
}

/** 获取应用名称 */
function getAppName(app: AppItem): string {
  return app.appName || app.name || '';
}

/** 获取应用ID */
function getAppId(app: AppItem): string {
  return app.appId || app.id || '';
}

/** 打开应用 */
async function openApp(app: AppItem) {
  const id = getAppId(app);
  if (!id) return;

  try {
    const res = await request({
      url: '/bazaar/app/findOne',
      method: 'get',
      params: { id }
    });

    if (isOk(res)) {
      const data = res;
      if (data?.webUrl) {
        window.open(data.webUrl, '_blank');
      }
    }
  } catch (err) {
    console.error('打开应用失败', err);
  }
}
</script>

<template>
  <div class="right-app-panel" :style="{ height }">
    <!-- 顶部应用区 -->
    <div v-if="topApps.length" class="app-section top-app">
      <div class="section-title">{{ appList.find((i: any) => i.content === 'rightTop')?.name || '应用' }}</div>
      <div class="app-grid">
        <div
          v-for="app in topApps"
          :key="getAppId(app)"
          class="app-item"
          role="button"
          tabindex="0"
          @click="openApp(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NBadge :value="app.num" :max="99" :hidden="!app.num">
            <NImage
              :src="getIconUrl(app.webIcon)"
              :width="36"
              :height="36"
              :img-props="{ style: 'border-radius: 6px;' }"
            />
          </NBadge>
          <div class="appName">{{ getAppName(app) }}</div>
        </div>
      </div>
    </div>

    <!-- 中间应用区 -->
    <div v-if="centerApps.length" class="app-section center-app">
      <div class="section-title">{{ appList.find((i: any) => i.content === 'rightCenter')?.name || '应用' }}</div>
      <div class="app-grid">
        <div
          v-for="app in centerApps"
          :key="getAppId(app)"
          class="app-item"
          role="button"
          tabindex="0"
          @click="openApp(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NBadge :value="app.num" :max="99" :hidden="!app.num">
            <NImage
              :src="getIconUrl(app.webIcon)"
              :width="36"
              :height="36"
              :img-props="{ style: 'border-radius: 6px;' }"
            />
          </NBadge>
          <div class="appName">{{ getAppName(app) }}</div>
        </div>
      </div>
    </div>

    <!-- 底部应用区（卡片样式） -->
    <div v-if="bottomApps.length" class="app-section bottom-app">
      <div class="section-title">{{ appList.find((i: any) => i.content === 'rightBottom')?.name || '应用' }}</div>
      <div class="app-cards">
        <div
          v-for="app in bottomApps"
          :key="getAppId(app)"
          class="app-card"
          role="button"
          tabindex="0"
          @click="openApp(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NImage
            :src="getIconUrl(app.webIcon)"
            :width="40"
            :height="40"
            :img-props="{ style: 'border-radius: 6px;' }"
          />
          <div class="app-card-content">
            <div class="app-card-name">{{ getAppName(app) }}</div>
            <div v-if="app.appNoun" class="app-card-desc">{{ app.appNoun }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.right-app-panel {
  padding: 12px 16px;
  overflow-y: auto;
}

.app-section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 12px;
  font-weight: bold;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-left: 4px;
}

/* 顶部/中间应用区之间分隔线 */
.top-app {
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 16px;
}

.center-app {
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 16px;
}

/* 3列网格布局 */
.app-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 20px 10px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  padding: 8px 4px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.app-item:hover {
  background: var(--fill-2);
}

.appName {
  font-size: 12px;
  color: var(--text-2);
  line-height: 14px;
  padding-top: 4px;
  text-align: center;
  max-width: 70px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 底部卡片样式 */
.app-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.app-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  border-color: #4a90e2;
  box-shadow: 0 2px 8px rgba(74, 144, 226, 0.15);
}

.app-card-content {
  flex: 1;
  min-width: 0;
}

.app-card-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 2px;
}

.app-card-desc {
  font-size: 11px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
