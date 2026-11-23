<script setup lang="ts">
/**
 * 快捷应用面板组件 - QuickApplication
 * j前端参考: 旧tr/src/views/project/QuickApplication.vue
 *
 * 功能说明：
 * 1. 展示用户快捷应用图标网格
 * 2. 支持应用角标数字显示
 * 3. 点击打开应用
 * 4. 跳转到应用中心页面
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NBadge, NCard, NEmpty, NGi, NGrid, NIcon, NSpace, NSpin, useMessage } from 'naive-ui';
import { AppsOutline, EllipsisHorizontalOutline } from '@vicons/ionicons5';
import { getUserApp } from '@/service/api/application';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const appList = ref<AppItem[]>([]);
const imageUrl = '/api';

interface AppItem {
  id: string | number;
  appName: string;
  name?: string;
  webIcon: string;
  appIcon?: string;
  num?: number;
  url?: string;
  appUrl?: string;
}

/**
 * 获取用户快捷应用列表
 */
async function loadUserApps() {
  loading.value = true;
  try {
    const res = await getUserApp({ type: 1 });
    if (res.code === 0 && res.data) {
      appList.value = res.data;
    }
  } catch (error) {
    message.error('加载应用失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 跳转到应用中心
 */
function gotoApplication() {
  router.push({ name: 'ApplicationPage' });
}

/**
 * 打开应用
 */
function openApp(item: AppItem) {
  const url = item.url || item.appUrl;
  if (url) {
    window.open(url, '_blank');
  } else {
    message.info(`打开应用: ${item.appName || item.name}`);
  }
}

/**
 * 图片加载失败处理
 */
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.style.display = 'none';
}

/**
 * 获取应用图标
 */
function getAppIcon(item: AppItem) {
  const icon = item.webIcon || item.appIcon;
  if (icon?.startsWith('http') || icon?.startsWith('/')) {
    return imageUrl + icon;
  }
  return icon;
}

onMounted(() => {
  loadUserApps();
});
</script>

<template>
  <div class="quick-application-panel">
    <NCard
      :bordered="false"
      :body-style="{ padding: '0', height: '381px', overflow: 'auto' }"
      style="border-radius: 8px"
    >
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <span class="title-wire"></span>
            快捷应用
          </span>
        </div>
      </template>

      <template #header-extra>
        <NIcon
          :component="EllipsisHorizontalOutline"
          :size="26"
          class="more-icon"
          aria-hidden="true"
          @click="gotoApplication"
        />
      </template>

      <NSpin :show="loading">
        <div class="app-grid">
          <NEmpty v-if="appList.length === 0" description="暂无应用" />

          <template v-else>
            <div
              v-for="item in appList"
              :key="item.id"
              class="app-item"
              role="button"
              tabindex="0"
              @click="openApp(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NBadge :value="item.num" :max="99" :show="!!item.num && item.num > 0">
                <div class="app-icon-wrapper">
                  <img v-if="getAppIcon(item)" :src="getAppIcon(item)" class="app-icon" alt="" @error="onAvatarError" />
                  <div v-else class="app-icon default-icon">
                    <NIcon :component="AppsOutline" :size="24" aria-hidden="true" />
                  </div>
                </div>
              </NBadge>
              <span class="app-name">{{ item.appName || item.name }}</span>
            </div>
          </template>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.quick-application-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0;
  min-height: auto;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
}

.title-wire {
  width: 4px;
  height: 20px;
  background: #0376f5;
  display: inline-block;
  margin-right: 8px;
  border-radius: 5px;
}

.more-icon {
  cursor: pointer;
  color: var(--text-3);
  transition: color 0.2s;
}

.more-icon:hover {
  color: var(--text-1);
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0;
  padding: 16px 20px;
  margin-top: 8px;
}

.app-item {
  width: 100%;
  text-align: center;
  display: inline-block;
  padding: 16px 8px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-radius: 8px;
}

.app-item:hover {
  background-color: var(--hover-bg-color);
}

.app-icon-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
}

.app-icon {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  object-fit: cover;
}

.default-icon {
  width: 48px;
  height: 48px;
  background: var(--fill-3);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.app-name {
  display: block;
  text-align: center;
  padding-top: 8px;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 768px) {
  .app-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
