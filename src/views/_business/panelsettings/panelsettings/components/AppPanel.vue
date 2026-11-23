<script setup lang="ts">
/**
 * 应用面板组件
 * j前端参考: 旧tr/src/views/panelSettings/appPanel.vue
 */
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NCarousel, NEmpty, NIcon, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';

export interface AppItem {
  id: string;
  appName: string;
  webIcon?: string;
  num?: number;
}

defineProps<{
  appList?: AppItem[];
}>();

const message = useMessage();
const loading = ref(false);

const imageUrl = '/api';

function openApp(item: AppItem) {
  message.info(`打开应用: ${item.appName}`);
}

function gotoAppLication() {
  message.info('跳转到应用中心');
}
</script>

<template>
  <div class="app-panel">
    <NCard :bordered="false" class="app-card">
      <template #header>
        <div class="card-header">
          <span class="title">快捷应用</span>
          <Icon icon="ion:-ellipsis-horizontal-outline" aria-hidden="true" />
        </div>
      </template>

      <NCarousel class="app-carousel" :show-dots="true" dot-type="line" :loop="false">
        <div
          v-for="(page, index) in (appList || []).reduce((pages: AppItem[][], item, i) => {
            const pageIndex = Math.floor(i / 10);
            if (!pages[pageIndex]) pages[pageIndex] = [];
            pages[pageIndex].push(item);
            return pages;
          }, [])"
          :key="index"
          class="app-page"
        >
          <div
            v-for="item in page"
            :key="item.id"
            class="app-item"
            role="button"
            tabindex="0"
            @click="openApp(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NBadge :value="item.num" :max="99" :show="!!item.num">
              <NAvatar :size="48" :src="item.webIcon ? `${imageUrl}${item.webIcon}` : undefined" round>
                {{ item.appName?.charAt(0) || 'A' }}
              </NAvatar>
            </NBadge>
            <span class="app-name">{{ item.appName }}</span>
          </div>
        </div>
        <template v-if="!appList || appList.length === 0">
          <NEmpty description="暂无应用" />
        </template>
      </NCarousel>
    </NCard>
  </div>
</template>

<style scoped>
.app-panel {
  width: 100%;
}

.app-card {
  border-radius: 12px;
  height: 325px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  color: #878f9e;
  font-size: 14px;
}

.more-icon {
  font-size: 26px;
  cursor: pointer;
  color: var(--text-4);
  transition: color 0.3s;
}

.more-icon:hover {
  color: rgb(var(--primary-color));
}

.app-carousel {
  margin-top: 20px;
  text-align: center;
}

.app-page {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  padding: 0 20px;
}

.app-item {
  width: 20%;
  text-align: center;
  padding: 20px 0;
  cursor: pointer;
  transition: transform 0.3s;
}

.app-item:hover {
  transform: translateY(-4px);
}

.app-name {
  display: block;
  margin-top: 8px;
  font-size: 13px;
  color: #798293;
}

:deep(.n-carousel__dots) {
  bottom: -20px;
}
</style>
