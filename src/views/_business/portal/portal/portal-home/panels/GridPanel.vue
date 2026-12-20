<script setup lang="ts">
/**
 * 网格面板组件
 * 展示网格布局内容
 */
import { onMounted, ref } from 'vue';
import { NButton, NEmpty, NGi, NGrid, NIcon } from 'naive-ui';
import PanelContainer from '../../components/PanelContainer.vue';

interface GridItem {
  id: string;
  title: string;
  icon?: string;
  iconComponent?: any;
  image?: string;
  badge?: number;
  color?: string;
  link?: string;
}

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);

// 网格数据
const gridItems = ref<GridItem[]>([
  { id: '1', title: '待办任务', icon: 'i-carbon-task', badge: 8, color: '#0088fe', link: '/todo' },
  { id: '2', title: '已办事项', icon: 'i-carbon-checkmark-outline', color: '#18a058', link: '/done' },
  { id: '3', title: '我的申请', icon: 'i-carbon-document', badge: 3, color: '#f0a020', link: '/my-application' },
  { id: '4', title: '抄送我的', icon: 'i-carbon-chat', color: '#9050d0', link: '/copy-to-me' },
  { id: '5', title: '会议管理', icon: 'i-carbon-events', color: '#d03050', link: '/meeting-center/dashboard' },
  { id: '6', title: '文件管理', icon: 'i-carbon-folder', color: '#0088fe', link: '/file' },
  { id: '7', title: '通讯录', icon: 'i-carbon-user-multiple', color: '#18a058', link: '/contacts' },
  { id: '8', title: '日程安排', icon: 'i-carbon-calendar', color: '#f0a020', link: '/schedule' }
]);

// 列数配置
const columns = ref(4);

// 方法
function handleItemClick(item: GridItem) {
  if (item.link) {
    window.open(item.link, '_blank');
  }
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  if (props.config?.items) {
    gridItems.value = props.config.items;
  }
  if (props.config?.columns) {
    columns.value = props.config.columns;
  }
});
</script>

<template>
  <PanelContainer title="快捷入口" icon="i-carbon-grid" :loading="loading" @refresh="handleRefresh">
    <div class="grid-panel">
      <NEmpty v-if="gridItems.length === 0" description="暂无数据" size="small" />

      <NGrid v-else :cols="columns" :x-gap="12" :y-gap="12" responsive="screen" :item-responsive="true">
        <NGi v-for="item in gridItems" :key="item.id" :span="Math.floor(24 / columns)" :md="Math.floor(24 / columns)">
          <div
            class="grid-item"
            :style="{ '--item-color': item.color || '#0088fe' }"
            role="button"
            tabindex="0"
            @click="handleItemClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="grid-icon">
              <span :class="item.icon" :style="{ fontSize: '28px', color: item.color || '#0088fe' }" />
            </div>
            <div class="grid-title">{{ item.title }}</div>
            <div v-if="item.badge" class="grid-badge">
              <span class="badge-count">{{ item.badge > 99 ? '99+' : item.badge }}</span>
            </div>
          </div>
        </NGi>
      </NGrid>
    </div>
  </PanelContainer>
</template>

<style scoped>
.grid-panel {
  min-height: 100px;
}

.grid-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px 12px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  overflow: hidden;
}

.grid-item::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--item-color);
  opacity: 0;
  transition: opacity 0.3s;
}

.grid-item:hover::before {
  opacity: 0.1;
}

.grid-item:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.grid-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 12px;
  transition: transform 0.3s;
}

.grid-item:hover .grid-icon {
  transform: scale(1.1);
}

.grid-title {
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.grid-badge {
  position: absolute;
  top: 8px;
  right: 8px;
}

.badge-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  font-size: 10px;
  font-weight: 600;
  color: #fff;
  background: #d03050;
  border-radius: 9px;
}
</style>
