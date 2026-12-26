<script setup lang="tsx">
/**
 * 网格设计器主页面
 * GridDesign 模块入口
 *
 * 功能说明：
 * 1. 网格布局设计
 * 2. 组件拖拽和调整大小
 * 3. 布局保存和加载
 * 4. 预览模式
 */
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDropdown,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useLoadingBar,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  ChevronDownOutline,
  CloseOutline,
  CopyOutline,
  EyeOutline,
  GridOutline,
  SaveOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { AddGridModal, GridDesignBody } from './components';
import {
  copyGridLayout,
  deleteGridPanel,
  deserializeLayout,
  fetchGridPanelData,
  fetchPanelList,
  renameGridPanel,
  saveGridLayout,
  serializeLayout
} from './api';
import type { GridComponentOption, GridItemConfig, PanelSaveRequest } from './types';

// 说明：本文件此前被误拆成 <script setup> + 普通 <script> 两块，业务逻辑全部落在
// 普通块里。普通 <script> 不具备 setup 作用域，其中的 ref/useRoute/useMessage 既不会
// 自动暴露给模板，也不是编译宏的生效位置，属于结构性错误，故合并回单一 setup 块。

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const loadingBar = useLoadingBar();

/** 布局数据 */
const layout = ref<GridItemConfig[]>([]);

/** 弹窗控制 */
const addGridModalVisible = ref(false);

/** 预览模式 */
const previewMode = ref(false);

/** 加载状态 */
const loading = ref(false);
const saving = ref(false);

/** 面板信息 */
const panelId = ref<string | null>(null);
const panelName = ref('我的工作台');
const panelList = ref<Array<{ panelId: string; panelName: string }>>([]);

/** 未保存更改标识 */
const isDirty = ref(false);

/** 撤销栈 */
const undoStack = ref<string[]>([]);
/** 重做栈 */
const redoStack = ref<string[]>([]);

/** 可用组件列表 */
const components: GridComponentOption[] = [
  // 原有组件
  { label: '首页面板', value: 'HomePanel', group: '原有组件', description: '数据概览面板', defaultW: 6, defaultH: 4 },
  { label: '任务面板', value: 'TaskPanel', group: '原有组件', description: '任务列表展示', defaultW: 4, defaultH: 5 },
  { label: '项目面板', value: 'ProjectPanel', group: '原有组件', description: '项目卡片列表', defaultW: 4, defaultH: 5 }
  // 可以继续添加更多组件映射
];

/** 布局配置 */
const layoutConfig = reactive({
  colNum: 12,
  rowHeight: 30,
  draggable: true,
  resizable: true
});

/** 是否可撤销/重做 */
const canUndo = computed(() => undoStack.value.length > 0);
const canRedo = computed(() => redoStack.value.length > 0);

/** 保存当前状态到撤销栈 */
function saveToUndoStack() {
  undoStack.value.push(serializeLayout(layout.value));
  redoStack.value = [];
  isDirty.value = true;
}

/** 撤销 */
function handleUndo() {
  if (!canUndo.value) return;
  const current = serializeLayout(layout.value);
  redoStack.value.push(current);
  const previous = undoStack.value.pop();
  if (previous) {
    layout.value = deserializeLayout(previous);
    message.success('已撤销');
  }
}

/** 重做 */
function handleRedo() {
  if (!canRedo.value) return;
  const current = serializeLayout(layout.value);
  undoStack.value.push(current);
  const next = redoStack.value.pop();
  if (next) {
    layout.value = deserializeLayout(next);
    message.success('已重做');
  }
}

/** 添加网格组件 */
function handleAddGrid(componentName: string) {
  saveToUndoStack();

  const component = components.find(c => c.value === componentName);
  const lastItem = layout.value[layout.value.length - 1];

  const newItem: GridItemConfig = {
    i: String(Date.now()),
    x: lastItem ? (lastItem.x + lastItem.w) % 12 : 0,
    y: lastItem ? Math.floor((lastItem.x + lastItem.w) / 12) * 5 + lastItem.y + lastItem.h : 0,
    w: component?.defaultW || 2,
    h: component?.defaultH || 2,
    component: componentName,
    static: false,
    locked: false
  };

  layout.value.push(newItem);
  message.success(`已添加 ${component?.label || componentName}`);
}

/** 移除网格组件 */
function handleRemoveItem(index: number) {
  saveToUndoStack();
  layout.value.splice(index, 1);
  message.success('已移除组件');
}

/** 更新布局 */
function handleLayoutUpdate(newLayout: GridItemConfig[]) {
  layout.value = newLayout;
}

/** 保存布局 */
async function handleSave() {
  if (saving.value) return;

  saving.value = true;
  loadingBar.start();

  try {
    const data: PanelSaveRequest = {
      panelId: panelId.value || undefined,
      panelName: panelName.value,
      panelData: serializeLayout(layout.value),
      layoutType: 'home'
    };

    const res = await saveGridLayout(data);

    if (res.code === '0' || res.code === 0) {
      isDirty.value = false;
      message.success('保存成功');

      // 如果是新面板，刷新面板列表
      if (!panelId.value && res.data) {
        await loadPanelList();
      }
    } else {
      message.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败，请重试');
  } finally {
    saving.value = false;
    loadingBar.finish();
  }
}

/** 加载面板列表 */
async function loadPanelList() {
  try {
    const res = await fetchPanelList();
    if (res.data) {
      panelList.value = res.data;
    }
  } catch (error) {
    console.error('加载面板列表失败:', error);
  }
}

/** 加载布局数据 */
async function loadLayout(panelIdToLoad?: string) {
  loading.value = true;
  loadingBar.start();

  try {
    const id = panelIdToLoad || (route.query.panelId as string);
    let res;

    if (id) {
      res = await fetchGridPanelData(id);
      panelId.value = id;
    } else {
      res = await fetchGridPanelData();
    }

    if (res.data?.panelData) {
      layout.value = res.data.panelData;
    } else if (res.data?.panelId) {
      panelId.value = res.data.panelId;
      panelName.value = res.data.panelName || '我的工作台';
      layout.value = deserializeLayout(res.data.panelData as unknown as string);
    }

    // 保存初始状态
    saveToUndoStack();
    undoStack.value = [];
  } catch (error) {
    console.error('加载布局失败:', error);
    message.error('加载布局失败');
  } finally {
    loading.value = false;
    loadingBar.finish();
  }
}

/** 切换预览模式 */
function togglePreview() {
  previewMode.value = !previewMode.value;
  if (previewMode.value) {
    message.info('预览模式：点击"退出预览"返回编辑');
  }
}

/** 退出预览 */
function exitPreview() {
  previewMode.value = false;
}

/** 创建新面板 */
function createNewPanel() {
  // naive-ui 的 useDialog 无 confirm 方法，确认类弹窗统一用 warning 预设（支持 positive/negative 回调）
  dialog.warning({
    title: '新建面板',
    content: () => (
      <div style={{ padding: '16px' }}>
        <NInput v-model:value={panelName.value} placeholder="请输入面板名称" style={{ marginBottom: '8px' }} />
      </div>
    ),
    positiveText: '创建',
    negativeText: '取消',
    onPositiveClick: () => {
      panelId.value = null;
      layout.value = [];
      undoStack.value = [];
      redoStack.value = [];
      isDirty.value = false;
      message.success('已创建新面板');
    }
  });
}

/** 删除面板确认 */
function confirmDeletePanel() {
  if (!panelId.value) {
    message.warning('请先选择要删除的面板');
    return;
  }

  dialog.warning({
    title: '删除面板',
    content: '确定要删除当前面板吗？此操作不可恢复。',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteGridPanel(panelId.value!);
        message.success('删除成功');
        panelId.value = null;
        layout.value = [];
        await loadPanelList();
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

/** 复制面板 */
async function handleCopyPanel() {
  if (!panelId.value) {
    message.warning('请先保存当前面板');
    return;
  }

  dialog.info({
    title: '复制面板',
    content: '将创建一个与当前面板配置相同的副本',
    positiveText: '复制',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const newName = `${panelName.value} (副本)`;
        const res = await copyGridLayout(panelId.value!, newName);
        if (res.data) {
          panelId.value = res.data;
          message.success('复制成功');
          await loadPanelList();
        }
      } catch (error) {
        message.error('复制失败');
      }
    }
  });
}

/** 选择面板 */
function selectPanel(panelItem: { panelId: string; panelName: string }) {
  if (isDirty.value) {
    dialog.warning({
      title: '切换面板',
      content: '当前有未保存的更改，是否保存？',
      positiveText: '保存',
      negativeText: '不保存',
      onPositiveClick: async () => {
        await handleSave();
        loadLayout(panelItem.panelId);
        panelName.value = panelItem.panelName;
      },
      onNegativeClick: () => {
        loadLayout(panelItem.panelId);
        panelName.value = panelItem.panelName;
      }
    });
  } else {
    loadLayout(panelItem.panelId);
    panelName.value = panelItem.panelName;
  }
}

/** 初始化 */
onMounted(async () => {
  await Promise.all([loadPanelList(), loadLayout()]);
});

/** 监听布局变化 */
watch(
  layout,
  () => {
    if (undoStack.value.length > 0) {
      isDirty.value = true;
    }
  },
  { deep: true }
);

/** 路由变化 */
watch(
  () => route.query,
  query => {
    if (query.panelId) {
      loadLayout(query.panelId as string);
    }
  }
);
</script>

<template>
  <div class="grid-design-page" :class="{ 'preview-mode': previewMode }">
    <!-- 工具栏 -->
    <NCard v-if="!previewMode" :bordered="false" class="toolbar-card">
      <div class="toolbar">
        <!-- 左侧：面板选择 -->
        <div class="toolbar-left">
          <NIcon :component="GridOutline" :size="20" class="toolbar-icon" aria-hidden="true" />
          <NSelect
            v-model:value="panelId"
            :options="panelList.map(p => ({ label: p.panelName, value: p.panelId }))"
            placeholder="选择面板"
            size="small"
            clearable
            style="width: 160px"
            @update:value="
              val =>
                selectPanel({
                  panelId: val,
                  panelName: val ? panelList.find(p => p.panelId === val)?.panelName || '' : ''
                })
            "
          />
          <NInput v-model:value="panelName" placeholder="面板名称" size="small" style="width: 140px" />
          <NTag v-if="isDirty" type="warning" size="small">未保存</NTag>
        </div>

        <!-- 中间：操作按钮 -->
        <div class="toolbar-center">
          <NSpace>
            <NButton size="small" @click="createNewPanel">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              新建
            </NButton>
            <NButton size="small" @click="addGridModalVisible = true">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加组件
            </NButton>
            <NButton size="small" :loading="saving" @click="handleSave">
              <template #icon>
                <NIcon :component="SaveOutline" aria-hidden="true" />
              </template>
              保存
            </NButton>
            <NButton size="small" @click="togglePreview">
              <template #icon>
                <NIcon :component="EyeOutline" aria-hidden="true" />
              </template>
              预览
            </NButton>
          </NSpace>
        </div>

        <!-- 右侧：其他操作 -->
        <div class="toolbar-right">
          <NSpace>
            <NButton size="small" quaternary :disabled="!canUndo" @click="handleUndo">撤销</NButton>
            <NButton size="small" quaternary :disabled="!canRedo" @click="handleRedo">重做</NButton>
            <NDropdown
              :options="[
                { label: '复制面板', key: 'copy', icon: () => h(NIcon, null, { component: CopyOutline }) },
                { type: 'divider', key: 'd1' },
                { label: '删除面板', key: 'delete', icon: () => h(NIcon, null, { component: TrashOutline }) }
              ]"
              @select="
                key => {
                  if (key === 'copy') handleCopyPanel();
                  if (key === 'delete') confirmDeletePanel();
                }
              "
            >
              <NButton size="small" quaternary>
                更多
                <template #icon>
                  <NIcon :component="ChevronDownOutline" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 预览模式头部 -->
    <div v-if="previewMode" class="preview-header">
      <span>预览模式</span>
      <NButton size="small" type="primary" @click="exitPreview">
        <template #icon>
          <NIcon :component="CloseOutline" aria-hidden="true" />
        </template>
        退出预览
      </NButton>
    </div>

    <!-- 网格内容区 -->
    <div class="content-area">
      <GridDesignBody
        :layout="layout"
        :col-num="layoutConfig.colNum"
        :row-height="layoutConfig.rowHeight"
        :draggable="layoutConfig.draggable"
        :resizable="layoutConfig.resizable"
        :loading="loading"
        @update:layout="handleLayoutUpdate"
        @remove="handleRemoveItem"
      />
    </div>

    <!-- 添加组件弹窗 -->
    <AddGridModal v-model:visible="addGridModalVisible" :components="components" @add-grid="handleAddGrid" />
  </div>
</template>

<style scoped>
.grid-design-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px;
}

.grid-design-page.preview-mode {
  padding: 0;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.toolbar-left,
.toolbar-center,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-icon {
  color: rgb(var(--primary-color));
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}

.content-area {
  flex: 1;
  min-height: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-button) {
  border-radius: 6px;
}
</style>
