<script setup lang="ts">
/**
 * 应用面板组件
 * 应用快捷入口
 * j前端参考: carouselApp.vue
 */
import { computed, onMounted, ref } from 'vue';
import { NBadge, NCard, NEmpty, NGi, NGrid, NIcon } from 'naive-ui';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({ columns: 4 }),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);

// 应用数据
const apps = ref([
  { id: 1, name: '工作流', icon: 'i-carbon-idea', url: '/workflow', badge: 5 },
  { id: 2, name: '任务中心', icon: 'i-carbon-task', url: '/oa/task', badge: 3 },
  { id: 3, name: '会议管理', icon: 'i-carbon-video', url: '/meeting-center/dashboard', badge: 0 },
  { id: 4, name: '考勤打卡', icon: 'i-carbon-time', url: '/checkin', badge: 0 },
  { id: 5, name: '文件管理', icon: 'i-carbon-folder', url: '/filemanager', badge: 2 },
  { id: 6, name: '通知公告', icon: 'i-carbon-notification', url: '/notice', badge: 8 },
  { id: 7, name: '日程安排', icon: 'i-carbon-calendar', url: '/schedule', badge: 0 },
  { id: 8, name: '通讯录', icon: 'i-carbon-user-multiple', url: '/contacts', badge: 0 }
]);

// 计算列数
const cols = computed(() => props.config?.columns || 4);

// 打开应用
function openApp(app: (typeof apps.value)[0]) {
  window.location.href = app.url;
}

// 刷新
function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  // 加载应用数据
});
</script>

<template>
  <PanelContainer title="快捷应用" icon="i-carbon-apps" :loading="loading" @refresh="handleRefresh">
    <div class="app-panel">
      <NEmpty v-if="apps.length === 0" description="暂无应用" />

      <NGrid v-else :cols="cols" :x-gap="12" :y-gap="12">
        <NGi v-for="app in apps" :key="app.id">
          <div
            class="app-item"
            role="button"
            tabindex="0"
            @click="openApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NBadge :value="app.badge" :max="99" :show="app.badge > 0">
              <div class="app-icon">
                <NIcon :size="28" :depth="2" aria-hidden="true">
                  <span :class="app.icon || 'i-carbon-app'" />
                </NIcon>
              </div>
            </NBadge>
            <span class="app-name">{{ app.name }}</span>
          </div>
        </NGi>
      </NGrid>
    </div>
  </PanelContainer>
</template>

<style scoped>
.app-panel {
  padding: 4px 0;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 8px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.app-item:hover {
  background: linear-gradient(135deg, rgba(0, 136, 254, 0.08) 0%, rgba(0, 136, 254, 0.04) 100%);
  transform: translateY(-2px);
}

.app-item:hover .app-icon {
  background: rgb(var(--primary-color));
  color: #fff;
}

.app-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eff6fe;
  border-radius: 12px;
  color: rgb(var(--primary-color));
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.app-name {
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
