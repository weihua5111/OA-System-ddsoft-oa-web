<script setup lang="ts">
/**
 * 自定义布局面板组件
 * 支持用户自定义拖拽布局，整合多种自定义组件
 */
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  useMessage
} from 'naive-ui';
import { AddOutline, CloseOutline, MoveOutline, SettingsOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import PanelContainer from '../../components/PanelContainer.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'update:layout', layout: CustomItem[]): void;
}>();

const message = useMessage();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 自定义组件类型
interface CustomItem {
  id: string;
  type: string;
  title: string;
  content: any;
  span: number;
  x: number;
  y: number;
  config?: Record<string, any>;
}

// 可用的自定义组件类型
const componentTypes = [
  { label: '联系人', value: 'contact', icon: 'i-carbon:user' },
  { label: '新闻', value: 'news', icon: 'i-carbon:document' },
  { label: '快捷链接', value: 'quicklink', icon: 'i-carbon:link' },
  { label: '图片', value: 'image', icon: 'i-carbon:image' },
  { label: '视频', value: 'video', icon: 'i-carbon:video' },
  { label: '富文本', value: 'richtext', icon: 'i-carbon:text-font' },
  { label: '统计数字', value: 'statistic', icon: 'i-carbon:data-structured' },
  { label: '时钟', value: 'clock', icon: 'i-carbon:time' },
  { label: '天气', value: 'weather', icon: 'i-mdi-weather-partly-cloudy' },
  { label: '日历', value: 'calendar', icon: 'i-carbon:calendar' }
];

// 状态
const loading = ref(false);
const editMode = ref(false);
const customItems = ref<CustomItem[]>([]);
const showConfigModal = ref(false);
const configItem = ref<CustomItem | null>(null);
const configForm = ref({
  title: '',
  backgroundColor: '#ffffff',
  textColor: '#333333',
  showBorder: true,
  content: ''
});

// 拖拽状态
const draggingItem = ref<string | null>(null);
const dragOverItem = ref<string | null>(null);

// 模拟数据
const mockContacts = [
  { id: 1, name: '张三', phone: '13800138000', department: '技术部' },
  { id: 2, name: '李四', phone: '13800138001', department: '市场部' },
  { id: 3, name: '王五', phone: '13800138002', department: '财务部' }
];

const mockNews = [
  { id: 1, title: '公司年度会议圆满召开', date: '2026-04-01' },
  { id: 2, title: '新产品发布预告', date: '2026-03-28' },
  { id: 3, title: '员工培训计划公告', date: '2026-03-25' }
];

// 方法
function loadCustomLayout() {
  const savedLayout = props.config?.layout;
  if (savedLayout && Array.isArray(savedLayout)) {
    customItems.value = savedLayout;
  } else {
    // 默认布局
    customItems.value = [
      {
        id: 'default-1',
        type: 'clock',
        title: '时钟',
        content: null,
        span: 6,
        x: 0,
        y: 0
      },
      {
        id: 'default-2',
        type: 'contact',
        title: '常用联系人',
        content: mockContacts,
        span: 6,
        x: 6,
        y: 0
      },
      {
        id: 'default-3',
        type: 'news',
        title: '最新动态',
        content: mockNews,
        span: 12,
        x: 0,
        y: 1
      }
    ];
  }
}

function addCustomItem(type: string) {
  const componentType = componentTypes.find(c => c.value === type);
  if (!componentType) return;

  const newItem: CustomItem = {
    id: `custom-${Date.now()}`,
    type: componentType.value,
    title: componentType.label,
    content: getDefaultContent(componentType.value),
    span: 6,
    x: 0,
    y: customItems.value.length,
    config: {
      backgroundColor: '#ffffff',
      textColor: '#333333',
      showBorder: true
    }
  };

  customItems.value.push(newItem);
  handleLayoutChange();
}

function getDefaultContent(type: string): any {
  switch (type) {
    case 'clock':
      return { format: 'HH:mm:ss', showDate: true };
    case 'contact':
      return mockContacts;
    case 'news':
      return mockNews;
    case 'statistic':
      return { value: 0, label: '统计数字', unit: '' };
    case 'weather':
      return { city: '北京', temperature: '25°C', weather: '晴' };
    default:
      return null;
  }
}

function removeItem(id: string) {
  customItems.value = customItems.value.filter(item => item.id !== id);
  handleLayoutChange();
}

function openConfig(item: CustomItem) {
  configItem.value = item;
  configForm.value = {
    title: item.title,
    backgroundColor: item.config?.backgroundColor || '#ffffff',
    textColor: item.config?.textColor || '#333333',
    showBorder: item.config?.showBorder !== false,
    content: typeof item.content === 'string' ? item.content : ''
  };
  showConfigModal.value = true;
}

function saveConfig() {
  if (!configItem.value) return;

  const index = customItems.value.findIndex(item => item.id === configItem.value!.id);
  if (index !== -1) {
    customItems.value[index] = {
      ...customItems.value[index],
      title: configForm.value.title,
      config: {
        backgroundColor: configForm.value.backgroundColor,
        textColor: configForm.value.textColor,
        showBorder: configForm.value.showBorder
      }
    };
  }

  showConfigModal.value = false;
  message.success('配置保存成功');
  handleLayoutChange();
}

function handleLayoutChange() {
  emit('update:layout', customItems.value);
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
    loadCustomLayout();
    emit('refresh');
  }, 500);
}

// 拖拽相关方法
function onDragStart(e: DragEvent, item: CustomItem) {
  draggingItem.value = item.id;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.id);
  }
}

function onDragOver(e: DragEvent, item: CustomItem) {
  e.preventDefault();
  dragOverItem.value = item.id;
}

function onDragLeave() {
  dragOverItem.value = null;
}

function onDrop(e: DragEvent, targetItem: CustomItem) {
  e.preventDefault();
  if (!draggingItem.value || draggingItem.value === targetItem.id) return;

  const fromIndex = customItems.value.findIndex(item => item.id === draggingItem.value);
  const toIndex = customItems.value.findIndex(item => item.id === targetItem.id);

  if (fromIndex !== -1 && toIndex !== -1) {
    const [removed] = customItems.value.splice(fromIndex, 1);
    customItems.value.splice(toIndex, 0, removed);
    handleLayoutChange();
  }

  draggingItem.value = null;
  dragOverItem.value = null;
}

function onDragEnd() {
  draggingItem.value = null;
  dragOverItem.value = null;
}

// 获取组件样式
function getItemStyle(item: CustomItem) {
  return {
    backgroundColor: item.config?.backgroundColor || '#ffffff',
    color: item.config?.textColor || '#333333',
    border: item.config?.showBorder ? '1px solid #f0f0f0' : 'none',
    opacity: draggingItem.value === item.id ? 0.5 : 1
  };
}

onMounted(() => {
  loadCustomLayout();
});
</script>

<template>
  <PanelContainer title="自定义布局" icon="i-carbon:grid" :loading="loading" @refresh="handleRefresh">
    <template #actions>
      <NButton size="small" quaternary @click="editMode = !editMode">
        <template #icon>
          <NIcon :component="SettingsOutline" aria-hidden="true" />
        </template>
        {{ editMode ? '完成编辑' : '编辑布局' }}
      </NButton>
    </template>

    <div class="custom-layout-panel">
      <!-- 添加组件按钮 -->
      <div v-if="editMode" class="add-components">
        <NSpace>
          <NButton v-for="comp in componentTypes" :key="comp.value" size="small" @click="addCustomItem(comp.value)">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            {{ comp.label }}
          </NButton>
        </NSpace>
      </div>

      <!-- 自定义组件网格 -->
      <div class="custom-grid">
        <NGrid :cols="24" :x-gap="16" :y-gap="16">
          <NGi
            v-for="item in customItems"
            :key="item.id"
            :span="item.span * 4"
            :class="{ 'drag-over': dragOverItem === item.id }"
            draggable="true"
            @dragstart="onDragStart($event, item)"
            @dragover="onDragOver($event, item)"
            @dragleave="onDragLeave"
            @drop="onDrop($event, item)"
            @dragend="onDragEnd"
          >
            <div class="custom-item" :style="getItemStyle(item)">
              <!-- 组件头部 -->
              <div class="item-header">
                <span class="item-title">{{ item.title }}</span>
                <NSpace v-if="editMode" size="small">
                  <NButton text size="tiny" @click="openConfig(item)">
                    <template #icon>
                      <NIcon :component="SettingsOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                  <NButton text size="tiny" @click="removeItem(item.id)">
                    <template #icon>
                      <NIcon :component="CloseOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </NSpace>
              </div>

              <!-- 时钟组件 -->
              <div v-if="item.type === 'clock'" class="item-content clock-content">
                <div class="clock-time">{{ new Date().toLocaleTimeString(getLocale()) }}</div>
                <div v-if="item.content?.showDate" class="clock-date">
                  {{ new Date().toLocaleDateString(getLocale()) }}
                </div>
              </div>

              <!-- 联系人组件 -->
              <div v-else-if="item.type === 'contact'" class="item-content contact-content">
                <div v-for="contact in item.content" :key="contact.id" class="contact-item">
                  <span class="contact-name">{{ contact.name }}</span>
                  <span class="contact-dept">{{ contact.department }}</span>
                </div>
              </div>

              <!-- 新闻组件 -->
              <div v-else-if="item.type === 'news'" class="item-content news-content">
                <div v-for="news in item.content" :key="news.id" class="news-item">
                  <span class="news-title">{{ news.title }}</span>
                  <span class="news-date">{{ news.date }}</span>
                </div>
              </div>

              <!-- 统计组件 -->
              <div v-else-if="item.type === 'statistic'" class="item-content stat-content">
                <div class="stat-value">{{ item.content?.value || 0 }}</div>
                <div class="stat-label">{{ item.content?.label }}</div>
              </div>

              <!-- 天气组件 -->
              <div v-else-if="item.type === 'weather'" class="item-content weather-content">
                <div class="weather-city">{{ item.content?.city }}</div>
                <div class="weather-temp">{{ item.content?.temperature }}</div>
                <div class="weather-status">{{ item.content?.weather }}</div>
              </div>

              <!-- 其他组件 -->
              <div v-else class="item-content default-content">
                <span>组件: {{ item.title }}</span>
              </div>

              <!-- 拖拽指示器 -->
              <div v-if="editMode" class="drag-handle">
                <NIcon :component="MoveOutline" aria-hidden="true" />
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 空状态 -->
        <div v-if="customItems.length === 0" class="empty-state">
          <NButton type="primary" @click="editMode = true">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加组件
          </NButton>
          <p class="empty-hint">点击按钮开始添加自定义组件</p>
        </div>
      </div>

      <!-- 配置弹窗 -->
      <NModal v-model:show="showConfigModal" preset="card" title="组件配置" style="width: 400px">
        <NForm label-placement="left" label-width="100">
          <NFormItem label="组件标题">
            <NInput v-model:value="configForm.title" placeholder="请输入组件标题" />
          </NFormItem>
          <NFormItem label="背景颜色">
            <NColorPicker v-model:value="configForm.backgroundColor" :show-alpha="false" />
          </NFormItem>
          <NFormItem label="文字颜色">
            <NColorPicker v-model:value="configForm.textColor" :show-alpha="false" />
          </NFormItem>
          <NFormItem label="显示边框">
            <NSwitch v-model:value="configForm.showBorder" />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showConfigModal = false">取消</NButton>
            <NButton type="primary" @click="saveConfig">保存</NButton>
          </NSpace>
        </template>
      </NModal>
    </div>
  </PanelContainer>
</template>

<style scoped>
.custom-layout-panel {
  padding: 8px 0;
}

.add-components {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.custom-grid {
  min-height: 200px;
}

.custom-item {
  position: relative;
  border-radius: 12px;
  padding: 16px;
  min-height: 120px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  cursor: grab;
}

.custom-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.drag-over {
  background: #e8f4ff !important;
  border: 2px dashed rgb(var(--primary-color));
}

.item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.1);
}

.item-title {
  font-size: 14px;
  font-weight: 600;
}

.item-content {
  min-height: 60px;
}

/* 时钟样式 */
.clock-content {
  text-align: center;
}

.clock-time {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: 2px;
}

.clock-date {
  font-size: 14px;
  opacity: 0.7;
  margin-top: 4px;
}

/* 联系人样式 */
.contact-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.contact-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
}

.contact-name {
  font-weight: 500;
}

.contact-dept {
  font-size: 12px;
  opacity: 0.7;
}

/* 新闻样式 */
.news-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.news-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px dashed rgba(0, 0, 0, 0.1);
}

.news-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.news-date {
  font-size: 11px;
  opacity: 0.6;
  margin-left: 8px;
}

/* 统计样式 */
.stat-content {
  text-align: center;
}

.stat-value {
  font-size: 36px;
  font-weight: 700;
}

.stat-label {
  font-size: 14px;
  opacity: 0.7;
  margin-top: 4px;
}

/* 天气样式 */
.weather-content {
  text-align: center;
}

.weather-city {
  font-size: 16px;
  font-weight: 500;
}

.weather-temp {
  font-size: 32px;
  font-weight: 700;
  margin: 8px 0;
}

.weather-status {
  font-size: 14px;
  opacity: 0.7;
}

/* 默认样式 */
.default-content {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60px;
  opacity: 0.5;
}

/* 拖拽指示器 */
.drag-handle {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 4px;
  opacity: 0.3;
  cursor: grab;
}

.drag-handle:hover {
  opacity: 1;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  color: var(--text-3);
}

.empty-hint {
  margin-top: 12px;
  font-size: 14px;
}
</style>
