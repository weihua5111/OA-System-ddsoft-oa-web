<script setup lang="ts">
/**
 * 消息面板配置组件
 * 消息通知面板
 */
import { onMounted, ref } from 'vue';
import { NButton, NCheckbox, NFormItem, NGi, NGrid, NInput, NSelect, useMessage } from 'naive-ui';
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
const classifyList = ref([
  { id: 'c1', name: '系统通知' },
  { id: 'c2', name: '流程通知' },
  { id: 'c3', name: '任务通知' },
  { id: 'c4', name: '会议通知' }
]);

// 数据来源选项
const dataSourceOptions = [
  { label: '全部', value: '1' },
  { label: '指定流程（可多选）', value: '2' },
  { label: '指定分类（可多选）', value: '3' },
  { label: '任务', value: '4' },
  { label: '项目', value: '5' },
  { label: '会议', value: '6' }
];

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
        <NFormItem label="消息类型">
          <NSelect
            v-model:value="formData.dataSource"
            :options="dataSourceOptions"
            placeholder="请选择"
            @update:value="handleChangeDataSource"
          />
        </NFormItem>
      </NGi>

      <!-- 选择流程（当选择了"指定流程"时显示） -->
      <NGi v-if="formData.dataSource === '2'">
        <NFormItem label="选择流程">
          <NInput :value="formData.processName" placeholder="选择流程（可多选）" readonly @click="handleSelectFlow" />
        </NFormItem>
      </NGi>

      <!-- 指定分类（当选择了"指定分类"时显示） -->
      <NGi v-if="formData.dataSource === '3'">
        <NFormItem label="选择分类">
          <NSelect
            v-model:value="formData.classId"
            :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
            multiple
            placeholder="选择分类"
            filterable
          />
        </NFormItem>
      </NGi>
    </NGrid>

    <!-- 消息类型说明 -->
    <div class="type-description">
      <div class="desc-title">说明</div>
      <ul class="desc-list">
        <li>
          <strong>全部</strong>
          ：显示所有类型的消息通知
        </li>
        <li>
          <strong>指定流程</strong>
          ：只显示指定流程的消息
        </li>
        <li>
          <strong>指定分类</strong>
          ：只显示指定分类的消息
        </li>
        <li>
          <strong>任务/项目/会议</strong>
          ：只显示相关类型的消息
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
  color: #333;
  margin-bottom: 8px;
}

.desc-list {
  margin: 0;
  padding-left: 20px;
  font-size: 12px;
  color: #666;
  line-height: 1.8;
}

.desc-list li {
  margin-bottom: 4px;
}

.desc-list strong {
  color: #333;
}
</style>
