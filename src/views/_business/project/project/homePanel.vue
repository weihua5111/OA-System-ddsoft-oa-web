<script setup lang="ts">
/**
 * 项目首页面板
 * 源文件: 旧tr/src/views/project/homePanel.vue
 *
 * 功能说明：
 * 1. 首页面板布局管理
 * 2. 动态加载面板组件
 * 3. 面板配置管理
 */
import { markRaw, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { NAlert, NButton, NEmpty, NGi, NGrid, NIcon, NSpin, useMessage } from 'naive-ui';
import {
  AddOutline,
  CheckmarkCircleOutline,
  ConstructOutline,
  DocumentTextOutline,
  FolderOutline,
  GridOutline,
  RefreshOutline,
  TimeOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 面板布局数据 */
interface PanelItem {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  name: string;
  label: string;
  config?: Record<string, any>;
}

const layout = ref<PanelItem[]>([]);

/** 面板配置列表 */
const panelTypes = ref([
  { name: 'userInfoOne', label: '个人信息1', icon: ConstructOutline, w: 3, h: 4 },
  { name: 'userInfoTwo', label: '个人信息2', icon: ConstructOutline, w: 3, h: 10 },
  { name: 'businessPanel', label: '业务流程', icon: DocumentTextOutline, w: 9, h: 11 },
  { name: 'projectPanel', label: '项目管理', icon: FolderOutline, w: 9, h: 9 },
  { name: 'taskPanel', label: '任务面板', icon: CheckmarkCircleOutline, w: 6, h: 11 },
  { name: 'calendar', label: '日程面板', icon: TimeOutline, w: 3, h: 8 },
  { name: 'newsPanel', label: '社区新闻', icon: DocumentTextOutline, w: 3, h: 11 }
]);

/** 获取面板图标 */
function getPanelIcon(name: string) {
  const panel = panelTypes.value.find(p => p.name === name);
  return panel?.icon || GridOutline;
}

/** 获取面板名称 */
function getPanelLabel(name: string) {
  const panel = panelTypes.value.find(p => p.name === name);
  return panel?.label || name;
}

/** 添加面板 */
function addPanel(panelType: (typeof panelTypes.value)[0]) {
  const newPanel: PanelItem = {
    i: `panel-${Date.now()}`,
    x: 0,
    y: Infinity, // 自动放置到最底部
    w: panelType.w,
    h: panelType.h,
    name: panelType.name,
    label: panelType.label
  };
  layout.value.push(newPanel);
  message.success(`已添加${panelType.label}`);
}

/** 删除面板 */
function removePanel(panelKey: string) {
  const index = layout.value.findIndex(p => p.i === panelKey);
  if (index > -1) {
    layout.value.splice(index, 1);
    message.success('面板已删除');
  }
}

/** 刷新面板 */
async function refreshPanels() {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 500));
    message.success('刷新成功');
  } finally {
    loading.value = false;
  }
}

/** 加载面板数据 */
async function loadPanelData() {
  loading.value = true;
  try {
    // 模拟加载默认布局
    layout.value = [
      { i: 'panel-1', x: 0, y: 0, w: 12, h: 4, name: 'userInfoOne', label: '个人信息' },
      { i: 'panel-2', x: 0, y: 4, w: 8, h: 10, name: 'businessPanel', label: '业务流程' },
      { i: 'panel-3', x: 8, y: 4, w: 4, h: 10, name: 'taskPanel', label: '任务面板' },
      { i: 'panel-4', x: 0, y: 14, w: 6, h: 8, name: 'calendar', label: '日程' },
      { i: 'panel-5', x: 6, y: 14, w: 6, h: 8, name: 'newsPanel', label: '新闻动态' }
    ];
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadPanelData();
});
</script>

<template>
  <div class="home-panel-view">
    <!-- 顶部工具栏 -->
    <div class="panel-toolbar">
      <div class="toolbar-left">
        <NButton type="primary" @click="refreshPanels">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </div>
      <div class="toolbar-right">
        <span class="toolbar-hint">点击下方卡片可添加到面板</span>
      </div>
    </div>

    <!-- 面板类型选择 -->
    <div class="panel-type-selector">
      <div class="selector-title">可用面板</div>
      <div class="panel-types">
        <div
          v-for="panel in panelTypes"
          :key="panel.name"
          class="panel-type-card"
          role="button"
          tabindex="0"
          @click="addPanel(panel)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon :component="panel.icon" :size="24" aria-hidden="true" />
          <span class="panel-type-name">{{ panel.label }}</span>
        </div>
      </div>
    </div>

    <!-- 面板布局区域 -->
    <div class="panel-layout">
      <NSpin :show="loading">
        <NEmpty v-if="layout.length === 0" description="暂无面板，点击上方添加">
          <template #icon>
            <NIcon :component="GridOutline" :size="48" aria-hidden="true" />
          </template>
        </NEmpty>

        <div v-else class="layout-grid">
          <div
            v-for="panel in layout"
            :key="panel.i"
            class="layout-item"
            :style="{
              gridColumn: `span ${panel.w}`,
              gridRow: `span ${panel.h}`
            }"
          >
            <div class="panel-card">
              <div class="panel-header">
                <div class="panel-title">
                  <NIcon :component="getPanelIcon(panel.name)" :size="18" aria-hidden="true" />
                  <span>{{ getPanelLabel(panel.name) }}</span>
                </div>
                <NButton quaternary circle size="small" @click.stop="removePanel(panel.i)">
                  <template #icon>
                    <NIcon :component="AddOutline" :size="16" style="transform: rotate(45deg)" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
              <div class="panel-content">
                <!-- 这里可以动态加载实际的组件内容 -->
                <div class="panel-placeholder">
                  <NIcon :component="getPanelIcon(panel.name)" :size="32" aria-hidden="true" />
                  <span>{{ getPanelLabel(panel.name) }}内容区域</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.home-panel-view {
  padding: 16px;
  min-height: 100%;
}

.panel-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.toolbar-left {
  display: flex;
  gap: 12px;
}

.toolbar-right {
  display: flex;
  align-items: center;
}

.toolbar-hint {
  font-size: 13px;
  color: var(--text-3);
}

.panel-type-selector {
  margin-bottom: 16px;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.selector-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.panel-types {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.panel-type-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 20px;
  background: #f7f9fc;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  min-width: 100px;
}

.panel-type-card:hover {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.panel-type-name {
  font-size: 13px;
  color: var(--text-2);
}

.panel-layout {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: 400px;
}

.layout-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 16px;
}

.layout-item {
  min-height: 120px;
}

.panel-card {
  height: 100%;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.panel-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.panel-content {
  flex: 1;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.panel-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--text-4);
  font-size: 13px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
