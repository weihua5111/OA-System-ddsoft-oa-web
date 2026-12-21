<script setup lang="ts">
// 20261220-chenweihua：工单派工弹框，选择处理人并写入 assignee。
// 依赖：naive-ui、../demo、../demo/source、../demo/types。被依赖：work-order.vue。
// 约束：处理人必选；后台态提示待后端批次 2 接入，不改本地数据。
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { WorkOrder } from '../demo/types';

const props = defineProps<{ show: boolean; workOrder: WorkOrder | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submitted'): void;
}>();
defineOptions({ name: 'WorkOrderAssignModal' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const FALLBACK_ASSIGNEES = ['郑凯', '陈涛', '符明', '周慧'];

// 20261220-chenweihua：处理人取维保计划现成负责人（db.maintPlans），db 无数据时回落页面常量名单。
const candidates = computed(() => {
  const fromDb = [...new Set(db.maintPlans.map(p => p.assignee).filter(Boolean))];
  return fromDb.length ? fromDb : FALLBACK_ASSIGNEES;
});
const assigneeOptions = computed(() => candidates.value.map(name => ({ label: name, value: name })));
const assignee = ref('');

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    assignee.value = props.workOrder?.assignee ?? candidates.value[0] ?? '';
  }
);

function submit(): void {
  if (isBackendMode()) {
    message.warning(BACKEND_PENDING_MSG);
    return;
  }
  const w = props.workOrder;
  if (!w) return;
  if (!assignee.value) {
    message.warning('请选择处理人');
    return;
  }
  w.assignee = assignee.value;
  w.status = '已派工';
  emit('submitted');
  showProxy.value = false;
  message.success(`工单 ${w.orderNo} 已派工给「${w.assignee}」`);
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="派工" :style="modalStyle" :mask-closable="false">
    <NForm v-if="workOrder" label-placement="left" label-width="88" size="small">
      <NFormItem label="工单">{{ workOrder.orderNo }} · {{ workOrder.faultName }}</NFormItem>
      <NFormItem label="处理人">
        <NSelect v-model:value="assignee" filterable :options="assigneeOptions" placeholder="选择处理人" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">确认派工</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
