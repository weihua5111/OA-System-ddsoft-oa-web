<script setup lang="ts">
/**
 * 消息面板配置组件
 * 消息通知面板
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCheckbox, NFormItem, NGi, NGrid, NInput, NSelect, useMessage } from 'naive-ui';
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
  dataSource: '1', // 1:全部 2:指定流程 3:指定分类 4:任务 5:项目 6:会议
  processName: '',
  processList: [] as Array<{ id: string; name: string }>,
  classId: ''
});

// 模拟分类列表
const classifyList = computed(() => [
  { id: 'c1', name: $t('portal.message.systemNotice') },
  { id: 'c2', name: $t('portal.message.flowNotice') },
  { id: 'c3', name: $t('portal.message.taskNotice') },
  { id: 'c4', name: $t('portal.message.meetingNotice') }
]);

// 数据来源选项
const dataSourceOptions = computed(() => [
  { label: $t('common.all'), value: '1' },
  { label: $t('portal.message.type.specificFlows'), value: '2' },
  { label: $t('portal.message.type.specificCategories'), value: '3' },
  { label: $t('portal.message.type.task'), value: '4' },
  { label: $t('portal.message.type.project'), value: '5' },
  { label: $t('portal.message.type.meeting'), value: '6' }
]);

// 选择器状态
const showFlowSelector = ref(false);

// 方法
function updateValue() {
  emit('update:modelValue', { ...formData.value });
}

function handleChangeDataSource(value: string) {
  formData.value.dataSource = value;
  // 清空相关选择
  if (value !== '2') {
    formData.value.processName = '';
    formData.value.processList = [];
  }
  if (value !== '3') {
    formData.value.classId = '';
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
  }
});
</script>

<template>
  <div class="message-panel-config">
    <NGrid :cols="2" :x-gap="16" :y-gap="12">
      <!-- 消息类型 -->
      <NGi :span="2">
        <NFormItem :label="$t('portal.message.messageType')">
          <NSelect
            v-model:value="formData.dataSource"
            :options="dataSourceOptions"
            :placeholder="$t('common.selectPlaceholder')"
            @update:value="handleChangeDataSource"
          />
        </NFormItem>
      </NGi>

      <!-- 选择流程（当选择了"指定流程"时显示） -->
      <NGi v-if="formData.dataSource === '2'">
        <NFormItem :label="$t('portal.panel.selectProcess')">
          <NInput
            :value="formData.processName"
            :placeholder="$t('portal.panel.selectProcessPlaceholder')"
            readonly
            @click="handleSelectFlow"
          />
        </NFormItem>
      </NGi>

      <!-- 指定分类（当选择了"指定分类"时显示） -->
      <NGi v-if="formData.dataSource === '3'">
        <NFormItem :label="$t('portal.message.selectCategory')">
          <NSelect
            v-model:value="formData.classId"
            :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
            multiple
            :placeholder="$t('portal.message.selectCategoryPlaceholder')"
            filterable
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 消息类型说明 -->
    <div class="type-description">
      <div class="desc-title">{{ $t('portal.message.description') }}</div>
      <ul class="desc-list">
        <li>
          <strong>{{ $t('common.all') }}</strong>
          {{ $t('portal.message.desc.all') }}
        </li>
        <li>
          <strong>{{ $t('portal.message.short.specificFlows') }}</strong>
          {{ $t('portal.message.desc.specificFlows') }}
        </li>
        <li>
          <strong>{{ $t('portal.message.short.specificCategories') }}</strong>
          {{ $t('portal.message.desc.specificCategories') }}
        </li>
        <li>
          <strong>{{ $t('portal.message.short.taskProjectMeeting') }}</strong>
          {{ $t('portal.message.desc.taskProjectMeeting') }}
        </li>
      </ul>
    </div>

    <!-- 流程选择器 -->
    <FlowSelector v-model:show="showFlowSelector" :multiple="true" @confirm="handleFlowSelect" />
  </div>
</template>

<style scoped>
.message-panel-config {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.type-description {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.desc-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 8px;
}

.desc-list {
  margin: 0;
  padding-left: 20px;
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.8;
}

.desc-list li {
  margin-bottom: 4px;
}

.desc-list strong {
  color: var(--text-1);
}
</style>
