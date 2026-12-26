<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  BarChart,
  ImagesOutline as Carousel,
  Code,
  ReorderTwoOutline as Footer,
  DocumentTextOutline as Form,
  SquareOutline as Frame,
  ReorderThreeOutline as Header,
  Image,
  List,
  LogoMarkdown as Markdown,
  Newspaper,
  Notifications,
  PieChart,
  Search,
  MenuOutline as Siderbar,
  GridOutline as Table,
  AlbumsOutline as Tabs,
  TrendingUpOutline as TrendCharts,
  Videocam
} from '@vicons/ionicons5';
import { fetchComponentTree, fetchPageConfigByCode, savePageComponents } from '@/service/api/onlineform/page-config';
import type { ComponentItem, PageComponentTemplate } from '@/service/api/onlineform/page-config-types';

const props = defineProps<{
  pageCode?: string;
}>();

const message = useMessage();
const saving = ref(false);

// 组件列表
const allComponents = ref<Record<string, PageComponentTemplate[]>>({});

// 画布状态
const canvasRows = ref<Array<Array<PageComponentTemplate | null>>>([[null, null, null]]);
const gridColumns = ref(3);
const gridRows = ref(1);
const gridGap = ref(16);

// 选中组件
const selectedComponent = ref<PageComponentTemplate | null>(null);
const componentConfig = ref<Record<string, unknown> | null>(null);
const componentConfigText = ref('');

// 配置弹窗
const showConfigModal = ref(false);
const tempConfigJson = ref('');

// 拖拽
const draggedComponent = ref<PageComponentTemplate | null>(null);

// 分类组件
const layoutComponents = computed(() => allComponents.value.layout || []);
const contentComponents = computed(() => allComponents.value.content || []);
const chartComponents = computed(() => allComponents.value.chart || []);
const funcComponents = computed(() => allComponents.value.func || []);
const otherComponents = computed(() => allComponents.value.other || []);

// 图标映射
const iconMap: Record<string, any> = {
  Header,
  Footer,
  Siderbar,
  Tabs,
  Carousel,
  Newspaper,
  Notifications,
  Videocam,
  Image,
  TrendCharts,
  BarChart,
  PieChart,
  Table,
  Search,
  Form,
  List,
  Code,
  Frame,
  Markdown
};

function getIcon(iconName?: string) {
  return iconMap[iconName || 'Code'] || Code;
}

// 加载组件列表
async function loadComponentTree() {
  try {
    const { data, error } = await fetchComponentTree();
    if (error) {
      message.error('加载组件失败');
      return;
    }
    allComponents.value = data ?? {};
  } catch {
    message.error('加载组件失败');
  }
}

// 加载页面配置
async function loadPageConfig() {
  if (!props.pageCode) return;
  try {
    const { data: config, error } = await fetchPageConfigByCode(props.pageCode);
    if (error || !config?.configData) return;
    const data = JSON.parse(config.configData);
    if (data.components) {
      // 还原组件布局
      rebuildCanvas(data.components);
    }
    if (data.layoutConfig) {
      gridColumns.value = data.layoutConfig.columns || 3;
      gridRows.value = data.layoutConfig.rows || 1;
      gridGap.value = data.layoutConfig.gap || 16;
    }
  } catch {
    message.error('加载页面配置失败');
  }
}

// 重建画布
function rebuildCanvas(components: ComponentItem[]) {
  const maxRow = Math.max(...components.map(c => c.position.row)) + 1;
  const maxCol = Math.max(...components.map(c => c.position.col)) + 1;
  gridRows.value = maxRow;
  gridColumns.value = maxCol;

  canvasRows.value = Array(maxRow)
    .fill(null)
    .map(() => Array(maxCol).fill(null));
  for (const comp of components) {
    const template = findTemplateByType(comp.type);
    if (template && canvasRows.value[comp.position.row]) {
      canvasRows.value[comp.position.row][comp.position.col] = {
        ...template,
        defaultConfig: JSON.stringify(comp.config)
      } as PageComponentTemplate;
    }
  }
}

// 根据类型查找模板
function findTemplateByType(type: string) {
  for (const list of Object.values(allComponents.value)) {
    const found = list.find(c => c.componentCode === type);
    if (found) return found;
  }
  return null;
}

// 添加行
function addGridRow() {
  gridRows.value++;
  canvasRows.value.push(Array(gridColumns.value).fill(null));
}

// 拖拽开始
function handleDragStart(event: DragEvent, comp: PageComponentTemplate) {
  draggedComponent.value = comp;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', comp.componentCode);
  }
}

// 拖拽悬停
function handleDragOver(event: DragEvent) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
}

// 拖放
function handleDrop(event: DragEvent) {
  event.preventDefault();
  if (!draggedComponent.value) return;

  const target = event.target as HTMLElement;
  const cell = target.closest('.canvas-cell');
  if (!cell) return;

  const rowIndex = Array.from(cell.parentElement?.parentElement?.children || []).indexOf(
    cell.parentElement as HTMLElement
  );
  const colIndex = Array.from(cell.parentElement?.children || []).indexOf(cell as HTMLElement);

  // 确保行存在
  while (canvasRows.value.length <= rowIndex) {
    canvasRows.value.push(Array(gridColumns.value).fill(null));
  }

  // 复制组件
  canvasRows.value[rowIndex][colIndex] = { ...draggedComponent.value };

  message.success(`已添加组件: ${draggedComponent.value.componentName}`);
  draggedComponent.value = null;
}

// 选择组件
function selectComponent(comp: PageComponentTemplate | null) {
  selectedComponent.value = comp;
  if (comp && comp.defaultConfig) {
    try {
      componentConfig.value = JSON.parse(comp.defaultConfig);
      componentConfigText.value = JSON.stringify(componentConfig.value, null, 2);
    } catch {
      componentConfig.value = {};
      componentConfigText.value = comp.defaultConfig;
    }
  } else {
    componentConfig.value = null;
    componentConfigText.value = '';
  }
}

// 编辑组件配置
function editComponentConfig(comp: PageComponentTemplate) {
  selectComponent(comp);
  tempConfigJson.value = comp.defaultConfig || '{}';
  showConfigModal.value = true;
}

// 保存组件配置
function saveComponentConfig() {
  if (selectedComponent.value) {
    selectedComponent.value.defaultConfig = tempConfigJson.value;
    componentConfigText.value = tempConfigJson.value;
    try {
      componentConfig.value = JSON.parse(tempConfigJson.value);
    } catch {
      message.warning('JSON格式错误');
    }
  }
  showConfigModal.value = false;
}

// 移除组件
function removeComponent(rowIndex: number, colIndex: number) {
  canvasRows.value[rowIndex][colIndex] = null;
  if (selectedComponent.value) {
    selectedComponent.value = null;
    componentConfig.value = null;
    componentConfigText.value = '';
  }
}

// 保存
async function handleSave() {
  saving.value = true;
  try {
    const components: ComponentItem[] = [];
    let rowIndex = 0;
    for (const row of canvasRows.value) {
      let colIndex = 0;
      for (const col of row) {
        if (col) {
          let config = {};
          try {
            config = JSON.parse(col.defaultConfig || '{}');
          } catch {
            /* ignore */
          }
          components.push({
            id: `comp_${rowIndex}_${colIndex}`,
            type: col.componentCode,
            position: { row: rowIndex, col: colIndex },
            config
          });
        }
        colIndex++;
      }
      rowIndex++;
    }

    const layoutData = {
      layout: 'grid',
      columns: gridColumns.value,
      rows: gridRows.value,
      gap: gridGap.value,
      components
    };

    const pageCode = props.pageCode || `page_${Date.now()}`;
    await savePageComponents(pageCode, { configData: layoutData });
    message.success('保存成功');
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 预览
function handlePreview() {
  message.info('预览功能开发中...');
}

// 重置
function handleReset() {
  canvasRows.value = [[null, null, null]];
  gridColumns.value = 3;
  gridRows.value = 1;
  gridGap.value = 16;
  selectedComponent.value = null;
  componentConfig.value = null;
  componentConfigText.value = '';
  message.success('已重置');
}

// 监听列数变化
watch(gridColumns, newVal => {
  for (const row of canvasRows.value) {
    while (row.length < newVal) {
      row.push(null);
    }
    while (row.length > newVal) {
      row.pop();
    }
  }
});

onMounted(() => {
  loadComponentTree();
  loadPageConfig();
});
</script>

<template>
  <div class="page-editor">
    <!-- 工具栏 -->
    <div class="editor-toolbar">
      <NSpace>
        <NButton type="primary" :loading="saving" @click="handleSave">
          <template #icon>
            <NIcon aria-hidden="true"><Save /></NIcon>
          </template>
          保存
        </NButton>
        <NButton @click="handlePreview">
          <template #icon>
            <NIcon aria-hidden="true"><Eye /></NIcon>
          </template>
          预览
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <NIcon aria-hidden="true"><Refresh /></NIcon>
          </template>
          重置
        </NButton>
      </NSpace>
      <NSpace>
        <NText depth="3">页面编码: {{ pageCode || '新建' }}</NText>
      </NSpace>
    </div>

    <!-- 编辑器主体 -->
    <div class="editor-body">
      <!-- 左侧组件面板 -->
      <div class="component-palette">
        <NTabs type="line" animated>
          <NTabPane name="layout" tab="布局组件">
            <div class="component-list">
              <div
                v-for="comp in layoutComponents"
                :key="comp.componentCode"
                class="component-item"
                draggable="true"
                @dragstart="handleDragStart($event, comp)"
              >
                <NIcon size="24" aria-hidden="true"><component :is="getIcon(comp.icon)" /></NIcon>
                <span>{{ comp.componentName }}</span>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="content" tab="内容组件">
            <div class="component-list">
              <div
                v-for="comp in contentComponents"
                :key="comp.componentCode"
                class="component-item"
                draggable="true"
                @dragstart="handleDragStart($event, comp)"
              >
                <NIcon size="24" aria-hidden="true"><component :is="getIcon(comp.icon)" /></NIcon>
                <span>{{ comp.componentName }}</span>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="chart" tab="图表组件">
            <div class="component-list">
              <div
                v-for="comp in chartComponents"
                :key="comp.componentCode"
                class="component-item"
                draggable="true"
                @dragstart="handleDragStart($event, comp)"
              >
                <NIcon size="24" aria-hidden="true"><component :is="getIcon(comp.icon)" /></NIcon>
                <span>{{ comp.componentName }}</span>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="func" tab="功能组件">
            <div class="component-list">
              <div
                v-for="comp in funcComponents"
                :key="comp.componentCode"
                class="component-item"
                draggable="true"
                @dragstart="handleDragStart($event, comp)"
              >
                <NIcon size="24" aria-hidden="true"><component :is="getIcon(comp.icon)" /></NIcon>
                <span>{{ comp.componentName }}</span>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="other" tab="其他组件">
            <div class="component-list">
              <div
                v-for="comp in otherComponents"
                :key="comp.componentCode"
                class="component-item"
                draggable="true"
                @dragstart="handleDragStart($event, comp)"
              >
                <NIcon size="24" aria-hidden="true"><component :is="getIcon(comp.icon)" /></NIcon>
                <span>{{ comp.componentName }}</span>
              </div>
            </div>
          </NTabPane>
        </NTabs>
      </div>

      <!-- 中间画布区域 -->
      <div class="canvas-area" @drop="handleDrop" @dragover="handleDragOver">
        <div class="canvas-header">
          <NText strong>画布区域</NText>
          <NSpace size="small">
            <NButton size="tiny" @click="addGridRow">
              <template #icon>
                <NIcon aria-hidden="true"><AddRowBottom /></NIcon>
              </template>
              添加行
            </NButton>
          </NSpace>
        </div>
        <div class="canvas-content" :style="{ gridTemplateColumns: `repeat(${gridColumns}, 1fr)` }">
          <div v-for="(row, rowIndex) in canvasRows" :key="rowIndex" class="canvas-row">
            <div
              v-for="(col, colIndex) in row"
              :key="colIndex"
              class="canvas-cell"
              :class="{ 'has-component': col }"
              role="button"
              tabindex="0"
              @click="selectComponent(col)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <template v-if="col">
                <div class="canvas-component">
                  <div class="component-header">
                    <NIcon size="16" aria-hidden="true"><component :is="getIcon(col.icon)" /></NIcon>
                    <span>{{ col.componentName }}</span>
                    <NSpace size="small" class="component-actions">
                      <NButton size="tiny" quaternary @click.stop="editComponentConfig(col)">
                        <template #icon>
                          <NIcon aria-hidden="true"><Settings /></NIcon>
                        </template>
                      </NButton>
                      <NButton size="tiny" quaternary type="error" @click.stop="removeComponent(rowIndex, colIndex)">
                        <template #icon>
                          <NIcon aria-hidden="true"><Close /></NIcon>
                        </template>
                      </NButton>
                    </NSpace>
                  </div>
                </div>
              </template>
              <template v-else>
                <NText depth="3" style="font-size: 12px">拖拽组件到此处</NText>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧属性面板 -->
      <div class="property-panel">
        <NTabs type="line">
          <NTabPane name="props" tab="属性配置">
            <div v-if="selectedComponent" class="props-content">
              <NForm label-placement="left" label-width="80" size="small">
                <NFormItem label="组件编码">
                  <NInput :value="selectedComponent.componentCode" disabled />
                </NFormItem>
                <NFormItem label="组件名称">
                  <NInput v-model:value="selectedComponent.componentName" />
                </NFormItem>
                <NFormItem label="组件类型">
                  <NInput :value="selectedComponent.componentType" disabled />
                </NFormItem>
                <NDivider>组件配置</NDivider>
                <div v-if="componentConfig" class="config-json-editor">
                  <NInput v-model:value="componentConfigText" type="textarea" :rows="15" placeholder="组件配置JSON" />
                </div>
              </NForm>
            </div>
            <div v-else class="empty-props">
              <NEmpty description="请选择组件进行配置" />
            </div>
          </NTabPane>
          <NTabPane name="layout" tab="布局设置">
            <NForm label-placement="left" label-width="80" size="small">
              <NFormItem label="列数">
                <NInputNumber v-model:value="gridColumns" :min="1" :max="12" />
              </NFormItem>
              <NFormItem label="行数">
                <NInputNumber v-model:value="gridRows" :min="1" :max="10" />
              </NFormItem>
              <NFormItem label="间距">
                <NInputNumber v-model:value="gridGap" :min="0" :max="48" />
              </NFormItem>
            </NForm>
          </NTabPane>
        </NTabs>
      </div>
    </div>

    <!-- 配置弹窗 -->
    <NModal v-model:show="showConfigModal" preset="card" title="组件配置" style="width: 500px">
      <NInput v-model:value="tempConfigJson" type="textarea" :rows="15" placeholder="请输入JSON配置" />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showConfigModal = false">取消</NButton>
          <NButton type="primary" @click="saveComponentConfig">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.page-editor {
  display: flex;
  flex-direction: column;
  height: calc(85vh - 120px);
  border: 1px solid #e0e0e0;
  border-radius: 4px;
}

.editor-toolbar {
  display: flex;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid #e0e0e0;
}

.editor-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.component-palette {
  width: 220px;
  border-right: 1px solid #e0e0e0;
  background: var(--hover-bg-color);
  overflow-y: auto;
}

.component-list {
  padding: 8px;
}

.component-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  margin-bottom: 6px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  cursor: grab;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.component-item:hover {
  border-color: #18a058;
  box-shadow: 0 2px 6px rgba(24, 160, 88, 0.2);
}

.component-item:active {
  cursor: grabbing;
}

.canvas-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 16px;
  background: var(--fill-3);
  overflow-y: auto;
}

.canvas-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.canvas-content {
  display: grid;
  gap: v-bind('gridGap + "px"');
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 4px;
  min-height: 400px;
}

.canvas-row {
  display: contents;
}

.canvas-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
  background: var(--hover-bg-color);
  border: 2px dashed #d0d0d0;
  border-radius: 4px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.canvas-cell:hover {
  border-color: #18a058;
  background: #f0fff4;
}

.canvas-cell.has-component {
  border-style: solid;
  border-color: #18a058;
  background: rgb(var(--container-bg-color));
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
}

.canvas-component {
  width: 100%;
}

.component-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: #18a058;
  color: white;
  border-radius: 4px 4px 0 0;
  font-size: 12px;
}

.component-actions {
  margin-left: auto;
}

.property-panel {
  width: 300px;
  border-left: 1px solid #e0e0e0;
  background: var(--hover-bg-color);
  overflow-y: auto;
}

.props-content {
  padding: 12px;
}

.empty-props {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
}

.config-json-editor {
  margin-top: 12px;
}
</style>
