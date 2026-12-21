<script setup lang="ts">
// 20261220-chenweihua：工单备件领用，演示态扣库存、写领用流水并累计工单备件费用。
// 依赖：naive-ui、../demo、../demo/source、../demo/types。被依赖：WorkOrderDetailDrawer.vue、WorkOrderFinishModal.vue。
// 约束：领用数量不得超过可用量（onHand - reserved，预留不得动用，04 册 R-SP-020）；仅处理中工单可领用；后台态提示待后端批次 2 接入。
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { db, fmtMoney } from '../demo';
import { isBackendMode } from '../demo/source';
import type { WorkOrder } from '../demo/types';

const props = defineProps<{ workOrder: WorkOrder }>();
defineOptions({ name: 'WorkOrderSparePicker' });

const BACKEND_PENDING_MSG = '工单写操作待后端批次 2 接入，暂不可用';
const message = useMessage();
const partCode = ref<string | null>(null);
const qty = ref<number | null>(1);

const partOptions = computed(() => db.spareParts.map(p => ({ label: `${p.name}（${p.code}）`, value: p.code })));
const selected = computed(() => db.spareParts.find(p => p.code === partCode.value) ?? null);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 20261220-chenweihua：批次取该备件最近一次采购入库批次，无入库记录则按当日生成。
function pickBatch(code: string): string {
  const latest = db.spareTxns
    .filter(t => t.partCode === code && t.type === '采购入库' && t.batch)
    .sort((a, b) => (a.time < b.time ? 1 : -1))[0];
  if (latest) return latest.batch;
  const now = new Date();
  return `B${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-01`;
}

function claim(): void {
  // 20261220-chenweihua：工单暂无权限码（待补权限码），领用不门控；后台端点未提供只提示待接入。
  if (isBackendMode()) {
    message.warning(BACKEND_PENDING_MSG);
    return;
  }
  const w = props.workOrder;
  if (w.status !== '处理中') {
    message.warning('仅「处理中」工单可领用备件');
    return;
  }
  const part = selected.value;
  if (!part) {
    message.warning('请选择领用备件');
    return;
  }
  const count = qty.value;
  if (count === null || !Number.isInteger(count) || count <= 0) {
    message.warning('领用数量必须为正整数');
    return;
  }
  // 20261220-chenweihua：领用上限按可用量（现有 - 预留）卡，预留库存不得被动用。
  const available = part.onHand - part.reserved;
  if (count > available) {
    message.error(
      `库存不足：「${part.name}」现有 ${part.onHand}、预留 ${part.reserved}、可用 ${available}，领用 ${count} 超出可用量（04 册 R-SP-020）`
    );
    return;
  }
  const time = fmtDateTime(new Date());
  const batch = pickBatch(part.code);
  part.onHand -= count;
  part.lastTxnDate = time.slice(0, 10);
  part.noTxnDays = 0;
  db.spareTxns.unshift({
    id: `T${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    partCode: part.code,
    partName: part.name,
    type: '工单领用',
    qty: count,
    location: part.location,
    batch,
    refNo: w.orderNo,
    operator: w.assignee ?? '管理员',
    time
  });
  w.spareCost = Number((w.spareCost + part.price * count).toFixed(2));
  w.spares.push({ partCode: part.code, partName: part.name, qty: count, batch });
  qty.value = 1;
  message.success(`已领用「${part.name}」× ${count}，备件费用累计 ${fmtMoney(w.spareCost)}，已写领用流水`);
}
</script>

<template>
  <div class="spare-picker">
    <NSpace :wrap="true" :size="8" align="center">
      <NSelect
        v-model:value="partCode"
        class="part-select"
        filterable
        :options="partOptions"
        placeholder="选择备件（按编码/名称检索）"
      />
      <NInputNumber v-model:value="qty" class="qty-input" :min="1" :precision="0" placeholder="数量" />
      <NButton size="small" type="primary" secondary @click="claim">领用</NButton>
    </NSpace>
    <div v-if="selected" class="part-meta">
      现有 {{ selected.onHand }} · 预留 {{ selected.reserved }} · 可用 {{ selected.onHand - selected.reserved }} · 库位
      {{ selected.location }} · 单价 {{ fmtMoney(selected.price) }}
    </div>
    <div v-else class="part-meta">
      库存校验：领用数量不得超过可用量（现有 − 预留），预留库存不得动用（04 册 R-SP-020）
    </div>
  </div>
</template>

<style scoped>
.spare-picker {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.part-select {
  width: 300px;
}

.qty-input {
  width: 120px;
}

.part-meta {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
</style>
