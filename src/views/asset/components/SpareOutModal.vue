<script setup lang="ts">
// 20261220-chenweihua：备件出库弹框（工单领用 / 报废出库），演示态真实扣减库存并写流水。
// 依赖：naive-ui、demo/index、demo/types。被依赖：spare.vue。
// 约束：出库数量不得超过可用量（onHand - reserved，预留不得动用）；refNo 必填；后台态不打开本弹框（由页面拦截提示待接入）。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { db } from '../demo';
import type { SparePart, SpareTxn } from '../demo/types';

const props = defineProps<{ show: boolean; part: SparePart | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'SpareOutModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const OUT_TYPE_OPTIONS: { label: string; value: SpareTxn['type'] }[] = [
  { label: '工单领用', value: '工单领用' },
  { label: '报废出库', value: '报废出库' }
];

const form = reactive({
  type: '工单领用' as SpareTxn['type'],
  qty: 1,
  refNo: '',
  batch: '',
  operator: '管理员'
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { type: '工单领用', qty: 1, refNo: '', batch: '', operator: '管理员' });
  }
);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function submit(): void {
  const partId = props.part?.id;
  const target = partId ? db.spareParts.find(p => p.id === partId) : undefined;
  if (!target) {
    message.error('未找到对应备件档案，出库失败');
    return;
  }
  if (!Number.isInteger(form.qty) || form.qty <= 0) {
    message.warning('出库数量必须为正整数');
    return;
  }
  // 20261220-chenweihua：出库上限按可用量（现有 - 预留）卡，预留库存不得被动用。
  const available = target.onHand - target.reserved;
  if (form.qty > available) {
    message.error(
      `库存不足：「${target.name}」现有 ${target.onHand}、预留 ${target.reserved}、可用 ${available}，出库 ${form.qty} 超出可用量（04 册 R-SP-020）`
    );
    return;
  }
  if (!form.refNo.trim()) {
    message.warning('关联单据号（refNo）为必填项');
    return;
  }
  const now = new Date();
  const time = fmtDateTime(now);
  target.onHand -= form.qty;
  target.lastTxnDate = time.slice(0, 10);
  target.noTxnDays = 0;
  db.spareTxns.unshift({
    id: `T${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    partCode: target.code,
    partName: target.name,
    type: form.type,
    qty: form.qty,
    location: target.location,
    batch: form.batch.trim(),
    refNo: form.refNo.trim(),
    operator: form.operator.trim() || '管理员',
    time
  });
  emit('saved');
  showProxy.value = false;
  message.success(`已出库：${target.name} × ${form.qty}（${form.type}，单据 ${form.refNo.trim()}）`);
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="备件出库" :style="modalStyle" :mask-closable="false">
    <NForm v-if="part" label-placement="left" label-width="96" size="small">
      <NFormItem label="备件">{{ part.name }}（{{ part.code }}）</NFormItem>
      <NFormItem label="现有库存">
        {{ part.onHand }}（可用 {{ part.onHand - part.reserved }}，预留 {{ part.reserved }}）
      </NFormItem>
      <div class="form-row">
        <NFormItem label="出库类型" class="form-col">
          <NSelect v-model:value="form.type" :options="OUT_TYPE_OPTIONS" />
        </NFormItem>
        <NFormItem label="出库数量" class="form-col">
          <NInputNumber v-model:value="form.qty" :min="1" :precision="0" />
        </NFormItem>
      </div>
      <NFormItem label="关联单据号">
        <NInput
          v-model:value="form.refNo"
          :placeholder="form.type === '工单领用' ? '必填，如 WO-20261220-00089' : '必填，如 SC-20261220-001'"
        />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="批次号" class="form-col">
          <NInput v-model:value="form.batch" placeholder="可选，如 B20261220-01" />
        </NFormItem>
        <NFormItem label="操作人" class="form-col">
          <NInput v-model:value="form.operator" />
        </NFormItem>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">确认出库</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}

.form-col {
  flex: 1 1 0;
  min-width: 0;
}
</style>
