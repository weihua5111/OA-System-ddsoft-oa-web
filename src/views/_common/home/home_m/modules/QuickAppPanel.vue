<script setup lang="ts">
/**
 * 快捷应用面板组件 - Quick App Panel
 *
 * 功能：
 * 1. 首页快捷应用入口
 * 2. 搜索应用
 * 3. 直接导航到应用
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { ref, computed, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NInput,
  NButton,
  NEmpty,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  SearchOutline,
  AppsOutline
} from '@vicons/ionicons5';;
import { getQuickApps, addQuickApp, removeQuickApp } from '@/service/api/home';
import type { QuickApp } from '@/service/model/home';

defineOptions({ name: 'QuickAppPanel' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const searchQuery = ref('');
const quickApps = ref<QuickApp[]>([]);

// 过滤后的应用列表
const filteredApps = computed(() => {
  if (!searchQuery.value) return quickApps.value;
  return quickApps.value.filter(app =>
    app.name.toLowerCase().includes(searchQuery.value.toLowerCase())
  );
});

// ==================== 方法 ====================

/** 加载快捷应用 */
async function loadQuickApps() {
  loading.value = true;
  try {
    const res = await getQuickApps();
    if (res) {
      quickApps.value = Array.isArray(res) ? res : [];
    } else {
      useMockApps();
    }
  } catch (error) {
    console.error('加载快捷应用失败:', error);
    useMockApps();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟数据 */
function useMockApps() {
  quickApps.value = [
    { id: '1', name: '工作流', icon: 'ion:git-branch-outline', path: '/workflow', color: '#1890ff' },
    { id: '2', name: '审批', icon: 'ion:checkmark-done-outline', path: '/approval', color: '#52c41a' },
    { id: '3', name: '表单', icon: 'ion:document-text-outline', path: '/form', color: '#722ed1' },
    { id: '4', name: '报表', icon: 'ion:bar-chart-outline', path: '/report', color: '#faad14' },
    { id: '5', name: '通讯录', icon: 'ion:people-outline', path: '/contacts', color: '#eb2f96' },
    { id: '6', name: '日程', icon: 'ion:calendar-outline', path: '/schedule', color: '#13c2c2' }
  ];
}

/** 跳转到应用 */
function handleOpenApp(app: QuickApp) {
  message.success(`打开应用: ${app.name}`);
  // TODO: 实际路由跳转
}

/** 添加快捷应用 */
async function handleAddApp() {
  message.info('添加快捷应用');
}

/** 移除快捷应用 */
async function handleRemoveApp(app: QuickApp) {
  try {
    await removeQuickApp(app.id);
    quickApps.value = quickApps.value.filter(a => a.id !== app.id);
    message.success('已移除');
  } catch {
    message.error('移除失败');
  }
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadQuickApps();
});
</script>

<template>
  <NCard title="快捷应用" size="small">
    <template #header-extra>
      <NInput
        v-model:value="searchQuery"
        size="tiny"
        placeholder="搜索应用..."
        clearable
        style="width: 140px"
      >
        <template #prefix>
          <NIcon><SearchOutline /></NIcon>
        </template>
      </NInput>
    </template>

    <NSpin :show="loading">
      <NGrid v-if="filteredApps.length > 0" :cols="4" :x-gap="12" :y-gap="12">
        <NGi v-for="app in filteredApps" :key="app.id">
          <div
            class="app-item"
            :style="{ '--app-color': app.color }"
            @click="handleOpenApp(app)"
          >
            <div class="app-icon">
              <Icon :icon="app.icon" style="font-size: 28px" />
            </div>
            <div class="app-name">{{ app.name }}</div>
          </div>
        </NGi>
        <NGi>
          <div class="app-item add-app" @click="handleAddApp">
            <div class="app-icon">
              <NIcon><AddOutline /></NIcon>
            </div>
            <div class="app-name">添加</div>
          </div>
        </NGi>
      </NGrid>
      <NEmpty v-else description="暂无快捷应用">
        <template #icon>
          <NIcon><AppsOutline /></NIcon>
        </template>
      </NEmpty>
    </NSpin>
  </NCard>
</template>

<style scoped>
.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.3s;
  background: #fafafa;
}

.app-item:hover {
  background: #f0f0f0;
  transform: translateY(-2px);
}

.app-item.add-app {
  border: 2px dashed #ddd;
  background: transparent;
}

.app-item.add-app:hover {
  border-color: var(--app-color, #1890ff);
  background: rgba(24, 144, 255, 0.05);
}

.app-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  margin-bottom: 8px;
  color: var(--app-color, #1890ff);
  background: color-mix(in srgb, var(--app-color, #1890ff) 10%, transparent);
}

.app-name {
  font-size: 12px;
  color: #333;
  text-align: center;
}
</style>
