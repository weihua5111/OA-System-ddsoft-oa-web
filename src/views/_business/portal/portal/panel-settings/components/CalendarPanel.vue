<script setup lang="ts">
/**
 * 日历面板配置组件
 * 日程日历面板
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCheckbox, NFormItem, NGi, NGrid, NInput, NSelect, NSwitch, useMessage } from 'naive-ui';
import { $t } from '@/locales';
import FlowSelector from './FlowSelector.vue';

interface Props {
  modelValue?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({})
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
}>();

const message = useMessage();

// 状态
const formData = ref({
  dataSource: ['1', '2', '3'] as string[], // 1:任务 2:项目 3:会议 4:日程 5:全部流程 6:指定流程
  processName: '',
  processList: [] as Array<{ id: string; name: string }>,
  style: '1', // 1: 左右 2: 上下
  stow: true // 日历收起
});

// 数据来源选项
const dataSourceOptions = computed(() => [
  { label: $t('portal.calendar.source.task'), value: '1' },
  { label: $t('portal.calendar.source.project'), value: '2' },
  { label: $t('portal.calendar.source.meeting'), value: '3' },
  { label: $t('portal.calendar.source.schedule'), value: '4' },
  { label: $t('portal.calendar.source.allFlows'), value: '5' },
  { label: $t('portal.calendar.source.specificFlows'), value: '6' }
]);

// 样式选项
const styleOptions = computed(() => [
  { label: $t('portal.panel.layout.leftRight'), value: '1' },
  { label: $t('portal.panel.layout.topBottom'), value: '2' }
]);

// 选择器状态
const showFlowSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function hasSpecificFlowDataSource() {
  return formData.value.dataSource.includes('6');
}

function handleChangeDataSource(values: string[]) {
  formData.value.dataSource = values;
  // 如果取消选择"指定流程"，清空流程选择
  if (!values.includes('6')) {
    formData.value.processName = '';
    formData.value.processList = [];
  }
  updateValue();
}

function handleSelectFlow() {
  showFlowSelector.value = true;
}

function handleFlowSelect(flows: Array<{ id: string; flowName: string }>) {
  formData.value.processName = flows.map(f => f.flowName).join(',');
  formData.value.processList = flows;
  updateValue();
}

onMounted(() => {
  if (props.modelValue) {
    formData.value = { ...formData.value, ...props.modelValue };
    if (typeof formData.value.dataSource === 'string') {
      // 兼容旧数据格式
      formData.value.dataSource = [formData.value.dataSource];
    }
  }
});
</script>

<template>
  <div class="calendar-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- 数据来源 -->
      <NGi :span="2">
        <NFormItem :label="$t('portal.calendar.dataSource')">
          <NCheckbox.Group
            :value="formData.dataSource"
            @update:value="handleChangeDataSource"
          >
            <NGrid :cols="3" :x-gap="12" :y-gap="8">
              <NGi v-for="opt in dataSourceOptions" :key="opt.value">
                <NCheckbox :value="opt.value" :label="opt.label" />
              </NGi>
            </NGrid>
          </NCheckbox.Group>
        </NFormItem>
      </NGi>

      <!-- 选择流程（当选择了"指定流程"时显示） -->
      <NGi v-if="hasSpecificFlowDataSource()">
        <NFormItem :label="$t('portal.panel.selectProcess')">
          <NInput
            :value="formData.processName"
            :placeholder="$t('portal.panel.selectProcessPlaceholder')"
            readonly
            @click="handleSelectFlow"
          />
        </NFormItem>
      </NGi>

      <!-- 样式选择 -->
      <NGi>
        <NFormItem :label="$t('portal.atlas.selectStyle')">
          <NSelect
            v-model:value="formData.style"
            :options="styleOptions"
            :placeholder="$t('portal.atlas.selectStylePlaceholder')"
          />
        </NFormItem>
      </NGi>

      <!-- 日历收起 -->
      <NGi>
        <NFormItem :label="$t('portal.calendar.collapse')">
          <NSwitch v-model:value="formData.stow" />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 样式预览 -->
    <div class="style-preview">
      <div class="preview-label">{{ $t('portal.calendar.layoutPreview') }}</div>
      <div class="preview-items">
        <div
          class="preview-item"
          :class="{ active: formData.style === '1' }"
          role="button"
          tabindex="0"
          @click="formData.style = '1'"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="preview-icon preview-horizontal">
            <div class="preview-calendar"></div>
            <div class="preview-list"></div>
          </div>
          <span class="preview-text">{{ $t('portal.calendar.leftRightLayout') }}</span>
        </div>
        <div
          class="preview-item"
          :class="{ active: formData.style === '2' }"
          role="button"
          tabindex="0"
          @click="formData.style = '2'"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="preview-icon preview-vertical">
            <div class="preview-calendar"></div>
            <div class="preview-list"></div>
          </div>
          <span class="preview-text">{{ $t('portal.calendar.topBottomLayout') }}</span>
        </div>
      </div>
    </div>

    <!-- 流程选择器 -->
    <FlowSelector v-model:show="showFlowSelector" :multiple="true" @confirm="handleFlowSelect" />
  </div>
</template>

<style scoped>
.calendar-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.style-preview {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.preview-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
}

.preview-items {
  display: flex;
  gap: 16px;
}

.preview-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  border: 2px solid transparent;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.preview-item:hover {
  border-color: #e0e0e0;
}

.preview-item.active {
  border-color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.preview-icon {
  display: flex;
  gap: 8px;
}

.preview-horizontal {
  flex-direction: row;
  width: 80px;
  height: 50px;
}

.preview-vertical {
  flex-direction: column;
  width: 50px;
  height: 70px;
}

.preview-calendar {
  flex: 1;
  background: #e3f2fd;
  border-radius: 4px;
  border: 1px dashed #90caf9;
}

.preview-list {
  flex: 1;
  background: #fff3e0;
  border-radius: 4px;
  border: 1px dashed #ffcc80;
}

.preview-text {
  font-size: 12px;
  color: var(--text-2);
}

.preview-item.active .preview-text {
  color: rgb(var(--primary-color));
}
</style>
