<script setup lang="ts">
// 20261220-chenweihua：工单验收弹框，通过关闭工单，不通过回退处理中并计返修次数。
// 依赖：naive-ui、../demo/source、../demo/types。被依赖：work-order.vue。
// 约束：验收结论与满意度必填；后台态提示待后端批次 2 接入，不改本地数据。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { isBackendMode } from '../demo/source';
import type { WorkOrder } from '../demo/types';

const props = defineProps<{ show: boolean; workOrder: WorkOrder | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'submitted'): void;
}>();
defineOptions({ name: 'WorkOrderAcceptanceModal' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const modalStyle = { width: '520px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  result: '通过' as '通过' | '不通过',
  satisfaction: 5
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { result: '通过', satisfaction: 5 });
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
  if (form.result !== '通过' && form.result !== '不通过') {
    message.warning('请选择验收结论');
    return;
  }
  if (!Number.isInteger(form.satisfaction) || form.satisfaction < 1 || form.satisfaction > 5) {
    message.warning('满意度需为 1-5 的整数');
    return;
  }
  w.acceptance = form.result;
  w.satisfaction = form.satisfaction;
  if (form.result === '通过') {
    w.status = '已关闭';
    w.finishTime ??= fmtDateTime(new Date());
  } else {
    w.status = '处理中';
    w.reworkCount += 1;
  }
  emit('submitted');
  showProxy.value = false;
  if (form.result === '通过') {
    message.success(`工单 ${w.orderNo} 验收通过，已关闭`);
  } else {
    message.success(`工单 ${w.orderNo} 验收不通过，已回到处理中，返修次数 +1（当前 ${w.reworkCount}）`);
  }
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="工单验收" :style="modalStyle" :mask-closable="false">
    <NForm v-if="workOrder" label-placement="left" label-width="88" size="small">
      <NFormItem label="工单">{{ workOrder.orderNo }} · {{ workOrder.faultName }}</NFormItem>
      <NFormItem label="验收结论">
        <NRadioGroup v-model:value="form.result">
          <NRadioButton value="通过">通过</NRadioButton>
          <NRadioButton value="不通过">不通过</NRadioButton>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="满意度">
        <NInputNumber v-model:value="form.satisfaction" :min="1" :max="5" :precision="0" />
      </NFormItem>
      <div v-if="form.result === '不通过'" class="acceptance-hint">
        验收不通过将回到「处理中」并累加返修次数（当前 {{ workOrder.reworkCount }} 次）。
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">提交验收</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.acceptance-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
</style>
