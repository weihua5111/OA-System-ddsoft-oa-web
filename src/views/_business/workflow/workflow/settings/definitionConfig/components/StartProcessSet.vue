<script setup lang="ts">
/**
 * StartProcessSet - 启动流程设置组件
 * @description 用于选择启动业务并配置传值关系
 */
import { ref } from 'vue';
import FlowModal from './flowModal.vue';

// Emits
const emit = defineEmits<{
  (e: 'ok', value: any): void;
}>();

defineOptions({ name: 'StartProcessSet' });

// Refs
const flowModalRef = ref();

// 当前配置数据
const currentConfig = ref<{
  processId: string;
  flowName: string;
  flowParams: any[];
  fieldArr: any[];
  resultType: string;
  funCode: string;
}>({
  processId: '',
  flowName: '',
  flowParams: [],
  fieldArr: [],
  resultType: '',
  funCode: ''
});

/**
 * 打开流程选择弹窗
 */
function add(
  _processId: string,
  _processName: string,
  _processParams: any[],
  _fields: any[],
  _resultType: string,
  _funCode: string
) {
  currentConfig.value = {
    processId: _processId || '',
    flowName: _processName || '',
    flowParams: _processParams || [],
    fieldArr: _fields || [],
    resultType: _resultType,
    funCode: _funCode
  };
  flowModalRef.value?.show();
}

/**
 * 处理流程选择确认
 */
function handleFlowConfirm(flows: any[]) {
  if (flows && flows.length > 0) {
    const flow = flows[0];
    const result = {
      funCode: currentConfig.value.funCode,
      resultType: currentConfig.value.resultType,
      processId: flow.id || flow.flowId,
      processName: flow.name || flow.flowName,
      processParams: currentConfig.value.flowParams
    };
    emit('ok', result);
  }
}

// 暴露方法给父组件
defineExpose({ add });
</script>

<template>
  <div class="start-process-set">
    <FlowModal ref="flowModalRef" @confirm="handleFlowConfirm" />
  </div>
</template>

<style scoped>
.start-process-set {
  display: none;
}
</style>
