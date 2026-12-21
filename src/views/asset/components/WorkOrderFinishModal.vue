<script setup lang="ts">
// 20261220-chenweihua：工单完工弹框，录入故障原因/处理措施/停机时长/人工与委外费用。
// 依赖：naive-ui、../demo、../demo/source、../demo/types、WorkOrderSparePicker.vue。被依赖：work-order.vue。
// 约束：原因与措施各 ≥10 字；标记停机必填停机时间；备件费用由领用自动累计；后台态提示待接入。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fmtMoney } from '../demo';
import { isBackendMode } from '../demo/source';
import type { WorkOrder } from '../demo/types';
import WorkOrderSparePicker from './WorkOrderSparePicker.vue';

const props = defineProps<{ show: boolean; workOrder: WorkOrder | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submitted'): void;
}>();
defineOptions({ name: 'WorkOrderFinishModal' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const modalStyle = { width: '640px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  cause: '',
  action: '',
  markDowntime: false,
  downtimeHours: null as number | null,
  laborCost: 0,
  outsourceCost: 0
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      cause: '',
      action: '',
      markDowntime: false,
      downtimeHours: null,
      laborCost: 0,
      outsourceCost: 0
    });
  }
);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function submit(): void {
  if (isBackendMode()) {
    message.warning(BACKEND_PENDING_MSG);
    return;
  }
  const w = props.workOrder;
  if (!w) return;
  const cause = form.cause.trim();
  const action = form.action.trim();
  if (cause.length < 10) {
    message.warning(`故障原因不少于 10 字（当前 ${cause.length} 字）`);
    return;
  }
  if (action.length < 10) {
    message.warning(`处理措施不少于 10 字（当前 ${action.length} 字）`);
    return;
  }
  if (form.markDowntime && (!Number.isFinite(form.downtimeHours) || Number(form.downtimeHours) < 0)) {
    message.warning('标记停机时必须填写停机时间（小时）');
    return;
  }
  const laborCost = Number.isFinite(form.laborCost) ? Number(form.laborCost) : 0;
  const outsourceCost = Number.isFinite(form.outsourceCost) ? Number(form.outsourceCost) : 0;
  if (laborCost < 0 || outsourceCost < 0) {
    message.warning('人工费用与委外费用不得为负');
    return;
  }
  w.cause = cause;
  w.action = action;
  w.downtimeHours = form.markDowntime ? Number(form.downtimeHours) : undefined;
  w.laborCost = laborCost;
  w.outsourceCost = outsourceCost;
  w.finishTime = fmtDateTime(new Date());
  w.status = '待验收';
  emit('submitted');
  showProxy.value = false;
  message.success(`工单 ${w.orderNo} 已完工，等待验收`);
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="工单完工" :style="modalStyle" :mask-closable="false">
    <NForm v-if="workOrder" label-placement="left" label-width="96" size="small">
      <NFormItem label="工单">{{ workOrder.orderNo }} · {{ workOrder.faultName }}</NFormItem>
      <NFormItem label="故障原因">
        <NInput
          v-model:value="form.cause"
          type="textarea"
          :rows="2"
          placeholder="不少于 10 字，如：3 号站真空发生器密封圈老化"
        />
      </NFormItem>
      <NFormItem label="处理措施">
        <NInput
          v-model:value="form.action"
          type="textarea"
          :rows="2"
          placeholder="不少于 10 字，如：更换密封圈并重新标定吸嘴高度"
        />
      </NFormItem>
      <NFormItem label="停机">
        <NSpace align="center" :size="12">
          <NCheckbox v-model:checked="form.markDowntime">标记停机</NCheckbox>
          <NInputNumber
            v-model:value="form.downtimeHours"
            :min="0"
            :step="0.5"
            :disabled="!form.markDowntime"
            placeholder="停机时长（小时）"
          />
        </NSpace>
      </NFormItem>
      <div class="cost-row">
        <NFormItem label="人工费" class="cost-col">
          <NInputNumber v-model:value="form.laborCost" :min="0" :precision="2" />
        </NFormItem>
        <NFormItem label="委外费" class="cost-col">
          <NInputNumber v-model:value="form.outsourceCost" :min="0" :precision="2" />
        </NFormItem>
        <NFormItem label="备件费" class="cost-col">
          <span class="spare-cost">{{ fmtMoney(workOrder.spareCost) }}（领用自动累计）</span>
        </NFormItem>
      </div>
      <div class="block-title">备件领用</div>
      <WorkOrderSparePicker :work-order="workOrder" />
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">提交完工</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.cost-row {
  display: flex;
  gap: 12px;
}

.cost-col {
  flex: 1 1 0;
  min-width: 0;
}

.spare-cost {
  font-size: 13px;
  color: var(--text-2);
}

.block-title {
  margin: 4px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
</style>
