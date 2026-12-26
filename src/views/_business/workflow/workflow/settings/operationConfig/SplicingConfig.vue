/** * SplicingConfig - 拼接配置主组件 * @description 工作流拼接配置入口 */
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NCard, useMessage } from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import SplicingItem from './components/SplicingItem.vue';

const props = defineProps<{
  /** 步骤列表 */
  stepList: Array<{ key: string; label: string }>;
  /** 所有流程节点数据 */
  allFlowNodeData: Record<string, FlowNodeData>;
  /** 拼接配置数据 */
  splicingSet: SplicingItemConfig[];
}>();

const emit = defineEmits<{
  (e: 'update:splicingSet', value: SplicingItemConfig[]): void;
}>();

defineOptions({ name: 'SplicingConfig' });

/** 拼接配置项接口 */
export interface SplicingItemConfig {
  tableName?: string;
  direction?: string;
  effective?: string;
  dataName?: string;
  dataId?: string;
  scope?: string;
  scopeName?: string;
  scopeId?: string;
  timeRange?: unknown;
  stepId?: string;
  formId?: string;
  formFieldId?: string;
  formList?: unknown[];
  formFieldList?: unknown[];
  operator?: unknown;
  type?: string;
  processId?: string;
  processName?: string;
  stepIdOne?: string;
  formIdOne?: string;
  formFieldIdOne?: string;
  stepOneList?: unknown[];
  formOneList?: unknown[];
  formFieldOneList?: unknown[];
  valType?: string;
  splicingList?: Array<{
    stepId?: string;
    formId?: string;
    formFieldId?: string;
    formList?: unknown[];
    formFieldList?: unknown[];
  }>;
}

/** 流程节点数据 */
interface FlowNodeData {
  [key: string]: unknown;
}

const message = useMessage();

/** 获取默认拼接配置项 */
function getDefaultSplicingItem(): SplicingItemConfig {
  return {
    tableName: '',
    direction: '1',
    effective: '1',
    dataName: '',
    dataId: '',
    scope: '1',
    scopeName: '',
    scopeId: '',
    timeRange: undefined,
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: [],
    operator: undefined,
    type: '1',
    processId: '',
    processName: '',
    stepIdOne: undefined,
    formIdOne: undefined,
    formFieldIdOne: undefined,
    stepOneList: [],
    formOneList: [],
    formFieldOneList: [],
    valType: '1',
    splicingList: [
      {
        stepId: undefined,
        formId: undefined,
        formFieldId: undefined,
        formList: [],
        formFieldList: []
      }
    ]
  };
}

/** 初始化数据 */
function initData() {
  if (!props.splicingSet || props.splicingSet.length === 0) {
    addSplicing();
  }
}

/** 添加拼接规则 */
function addSplicing() {
  if (!props.splicingSet) {
    emit('update:splicingSet', []);
  }
  props.splicingSet.push(getDefaultSplicingItem());
  emit('update:splicingSet', props.splicingSet);
}

/** 删除拼接规则 */
function deleteSplicing(index: number) {
  props.splicingSet.splice(index, 1);
  emit('update:splicingSet', props.splicingSet);
}

/** 更新拼接项 */
function updateSplicingItem(index: number, item: SplicingItemConfig) {
  props.splicingSet[index] = item;
  emit('update:splicingSet', props.splicingSet);
}

/** 添加拼接字段 */
function addSplicingField(index: number) {
  props.splicingSet[index].splicingList!.push({
    stepId: undefined,
    formId: undefined,
    formFieldId: undefined,
    formList: [],
    formFieldList: []
  });
  emit('update:splicingSet', props.splicingSet);
}

/** 删除拼接字段 */
function deleteSplicingField(itemIndex: number, fieldIndex: number) {
  props.splicingSet[itemIndex].splicingList!.splice(fieldIndex, 1);
  emit('update:splicingSet', props.splicingSet);
}

// 监听属性变化
watch(
  () => props.splicingSet,
  () => {
    initData();
  },
  { immediate: true, deep: true }
);
</script>

<template>
  <NCard title="拼接配置" :bordered="false" class="splicing-config">
    <div class="config-container">
      <SplicingItem
        v-for="(item, index) in splicingSet"
        :key="index"
        :item="item"
        :index="index"
        :total="splicingSet?.length || 0"
        :step-list="stepList"
        :all-flow-node-data="allFlowNodeData"
        @update:item="(newItem: SplicingItemConfig) => updateSplicingItem(index, newItem)"
        @delete="deleteSplicing(index)"
        @add-field="addSplicingField(index)"
        @delete-field="(fieldIndex: number) => deleteSplicingField(index, fieldIndex)"
      />

      <!-- 添加按钮 -->
      <div class="add-button">
        <NButton type="primary" @click="addSplicing">
          <template #icon>
            <Icon icon="material-symbols:add" aria-hidden="true" />
          </template>
          添加拼接规则
        </NButton>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.splicing-config {
  margin-bottom: 16px;
}

.config-container {
  max-height: 70vh;
  overflow-y: auto;
  padding: 8px;
}

.add-button {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}
</style>
