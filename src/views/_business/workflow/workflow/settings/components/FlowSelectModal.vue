<template>
  <n-modal
    :show="show"
    preset="card"
    title="选择业务"
    style="width: 600px"
    @update:show="$emit('update:show', $event)"
  >
    <n-data-table
      :columns="columns"
      :data="flowList"
      :pagination="false"
      :row-key="rowKey"
      @update:row-key="handleSelect"
    />
  </n-modal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { NModal, NDataTable } from 'naive-ui';



interface FlowItem {
  id: string
  name: string
  formid: string
  frmver: string
}

defineProps<{
  show: boolean
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'select', flow: FlowItem): void
}>()

// Mock业务列表
const flowList = ref<FlowItem[]>([
  { id: 'p001', name: '请假申请', formid: 'f001', frmver: '1' },
  { id: 'p002', name: '费用报销', formid: 'f002', frmver: '1' },
  { id: 'p003', name: '采购申请', formid: 'f003', frmver: '1' }
])

const columns = [{ title: '业务名称', key: 'name' }]

const rowKey = (row: FlowItem) => row.id

function handleSelect(key: string) {
  const flow = flowList.value.find(f => f.id === key)
  if (flow) {
    emit('select', flow)
    emit('update:show', false)
  }
}
</script>
