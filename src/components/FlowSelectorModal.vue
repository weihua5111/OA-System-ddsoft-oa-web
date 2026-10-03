<script setup lang="ts">
import { ref } from 'vue';
import { NDataTable, NModal } from 'naive-ui';

interface FlowItem {
  id: string;
  name: string;
  formid: string;
  frmver: string;
}

defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', flows: FlowItem[]): void;
}>();

// Mock业务列表 - TODO: 后续对接API获取真实业务列表
const flowList = ref<FlowItem[]>([
  { id: 'p001', name: '请假申请', formid: 'f001', frmver: '1' },
  { id: 'p002', name: '费用报销', formid: 'f002', frmver: '1' },
  { id: 'p003', name: '采购申请', formid: 'f003', frmver: '1' }
]);

const columns = [{ title: '业务名称', key: 'name' }];

const rowKey = (row: FlowItem) => row.id;

function handleSelect(key: string) {
  const flow = flowList.value.find(f => f.id === key);
  if (flow) {
    emit('confirm', [flow]);
  }
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择业务"
    style="width: 600px"
    @update:show="val => $emit('update:visible', val)"
  >
    <NDataTable
      :columns="columns"
      :data="flowList"
      :pagination="false"
      :row-key="rowKey"
      @update:row-key="handleSelect"
    />
  </NModal>
</template>
