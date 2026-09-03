<script setup lang="ts">
/**
 * 组合面板配置组件
 * 多面板组合布局
 */
import { ref, onMounted } from 'vue';
import { NFormItem, NInput, NSelect, NSwitch, NGrid, NGi, NButton, NSpace, NIcon, useMessage } from 'naive-ui';
;
import AppSelector from './AppSelector.vue';
import ImageUpload from './ImageUpload.vue';

interface Props {
  modelValue?: Record<string, any>;
  panelList?: Array<{ id: string; name: string; type: string }>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  panelList: () => []
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 模拟面板列表（用于选择组合的面板）
const availablePanels = ref([
  { id: 'p1', name: '快捷应用', type: 'appPanel' },
  { id: 'p2', name: '待办任务', type: 'apptodoPanel' },
  { id: 'p3', name: '新闻动态', type: 'columnPanel' },
  { id: 'p4', name: '数据统计', type: 'dataPanel' },
  { id: 'p5', name: '用户信息', type: 'avatarPanel' },
  { id: 'p6', name: '图片相册', type: 'atlasPanel' },
  { id: 'p7', name: '日程日历', type: 'calendarPanel' },
  { id: 'p8', name: '消息通知', type: 'messagePanel' }
]);

// 状态
const formData = ref({
  selectedPanels: [] as string[],
  layout: '1', // 1: 上左 2: 左 3: 上右
  style: '1', // 样式1/样式2
  moreShow: true,
  moreName: '查看更多',
  moreType: '1',
  moreLink: '',
  moreAppName: '',
  moreAppList: {} as { id: string; name: string; webIcon?: string },
  moreIcon: [] as string[]
});

// tab布局选项
const layoutOptions = [
  { label: '上左', value: '1' },
  { label: '左', value: '2' },
  { label: '上右', value: '3' }
];

// tab样式选项
const styleOptions = [
  { label: '样式1', value: '1' },
  { label: '样式2', value: '2' }
];

// 显示更多打开方式选项
const moreTypeOptions = [
  { label: 'url/路由', value: '1' },
  { label: '应用', value: '2' }
];

// 选择器状态
const showAppSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handlePanelChange(values: string[]) {
  formData.value.selectedPanels = values;
  updateValue();
}

function handleSelectMoreApp() {
  showAppSelector.value = true;
}

function handleAppSelect(apps: Array<{ id: string; appName: string; webIcon?: string }>) {
  if (apps.length > 0) {
    formData.value.moreAppName = apps[0].appName;
    formData.value.moreAppList = apps[0];
    updateValue();
  }
}

function handleMoreIconChange(urls: string[]) {
  formData.value.moreIcon = urls;
  updateValue();
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
  }
  // 如果有传入面板列表，使用传入的
  if (props.panelList && props.panelList.length > 0) {
    availablePanels.value = [...availablePanels.value, ...props.panelList];
  }
});
</script>

<template>
  <div class="compose-panel-config">
    <!-- 选择面板 -->
    <div class="panel-section">
      <NFormItem label="选择面板">
        <NSelect
          :value="formData.selectedPanels"
          :options="availablePanels.map(p => ({ label: p.name, value: p.id }))"
          multiple
          placeholder="请选择要组合的面板"
          filterable
          @update:value="handlePanelChange"
        />
      </NFormItem>
    </div>

    <!-- 布局和样式配置 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- tab布局 -->
      <NGi>
        <NFormItem label="tab布局">
          <NSelect
            v-model:value="formData.layout"
            :options="layoutOptions"
            placeholder="选择布局"
          />
        </NFormItem>
      </NGi>

      <!-- tab样式 -->
      <NGi>
        <NFormItem label="tab样式">
          <NSelect
            v-model:value="formData.style"
            :options="styleOptions"
            placeholder="选择样式"
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 显示更多配置 -->
    <div class="more-section">
      <div class="section-title">显示更多配置</div>
      <NGrid :cols="2" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="显示更多">
            <NSwitch v-model:value="formData.moreShow" />
            <NInput
              v-model:value="formData.moreName"
              placeholder="自定义名称"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 120px"
            />
          </NFormItem>
        </NGi>

        <NGi>
          <NFormItem label="打开方式">
            <NSelect
              v-model:value="formData.moreType"
              :options="moreTypeOptions"
              :disabled="!formData.moreShow"
              style="width: 100px"
            />
            <NInput
              v-if="formData.moreType === '2'"
              :value="formData.moreAppName"
              placeholder="选择应用"
              readonly
              @click="handleSelectMoreApp"
              style="margin-left: 8px; width: 100px"
            />
            <NInput
              v-else
              v-model:value="formData.moreLink"
              placeholder="输入url/路由"
              :disabled="!formData.moreShow"
              style="margin-left: 8px; width: 100px"
            />
          </NFormItem>
        </NGi>

        <NGi :span="2">
          <NFormItem label="更多图标">
            <ImageUpload
              :model-value="formData.moreIcon"
              :limit="1"
              @change="handleMoreIconChange"
            />
          </NFormItem>
        </NGi>
      </NGrid>
    </div>

    <!-- 布局预览 -->
    <div class="layout-preview">
      <div class="preview-label">布局预览</div>
      <div class="preview-items">
        <div
          v-for="opt in layoutOptions"
          :key="opt.value"
          class="preview-item"
          :class="{ active: formData.layout === opt.value }"
          @click="formData.layout = opt.value"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <div class="preview-icon">
            <template v-if="opt.value === '1'">
              <!-- 上左布局 -->
              <div class="preview-tabs-top"></div>
              <div class="preview-content-left"></div>
            </template>
            <template v-else-if="opt.value === '2'">
              <!-- 左布局 -->
              <div class="preview-content-full"></div>
            </template>
            <template v-else>
              <!-- 上右布局 -->
              <div class="preview-tabs-top"></div>
              <div class="preview-content-right"></div>
            </template>
          </div>
          <span class="preview-text">{{ opt.label }}</span>
        </div>
      </div>
    </div>

    <!-- 已选面板预览 -->
    <div v-if="formData.selectedPanels.length > 0" class="selected-preview">
      <div class="preview-label">已选面板</div>
      <div class="selected-tags">
        <span
          v-for="panelId in formData.selectedPanels"
          :key="panelId"
          class="selected-tag"
        >
          {{ availablePanels.find(p => p.id === panelId)?.name || panelId }}
        </span>
      </div>
    </div>

    <!-- 应用选择器 -->
    <AppSelector
      v-model:show="showAppSelector"
      :multiple="false"
      @confirm="handleAppSelect"
    />
  </div>
</template>

<style scoped>
.compose-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-section {
  margin-bottom: 8px;
}

.more-section {
  padding-top: 12px;
  border-top: 1px dashed #f0f0f0;
}

.section-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.layout-preview,
.selected-preview {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.preview-label {
  font-size: 13px;
  color: #666;
  margin-bottom: 12px;
}

.preview-items {
  display: flex;
  gap: 12px;
}

.preview-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  border: 2px solid transparent;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.preview-item:hover {
  border-color: #e0e0e0;
}

.preview-item.active {
  border-color: #0088fe;
  background: #f0f7ff;
}

.preview-icon {
  display: flex;
  width: 50px;
  height: 40px;
  gap: 2px;
}

.preview-tabs-top {
  width: 100%;
  height: 10px;
  background: #e3f2fd;
  border-radius: 2px;
}

.preview-content-left,
.preview-content-right {
  width: 100%;
  height: 28px;
  background: #fff3e0;
  border-radius: 2px;
}

.preview-content-full {
  width: 100%;
  height: 100%;
  background: #fff3e0;
  border-radius: 2px;
}

.preview-text {
  font-size: 12px;
  color: #666;
}

.preview-item.active .preview-text {
  color: #0088fe;
}

.selected-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selected-tag {
  display: inline-block;
  padding: 4px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  font-size: 12px;
  color: #333;
  border: 1px solid #e0e0e0;
}
</style>
