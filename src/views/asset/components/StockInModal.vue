<script setup lang="ts">
// M2：采购入库弹框（供应商 / 仓库 / 明细行：备件、数量、单价、批次、库位）。
// 依赖：demo/index（备件选项）、@/types/api/asset。被依赖：spare.vue。
// 约束：保存只生成 DRAFT 草稿，库存增加唯一入口是过账；前端先校验必填与重复明细。
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { StockInSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import type { SparePart } from '../demo/types';

// 后台态 db.spareParts 被清空，由页面把已加载的备件行传进来
const props = defineProps<{ show: boolean; parts?: SparePart[] }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: StockInSaveDTO): void;
}>();

const modalStyle = { width: '880px' };
const message = useMessage();

interface DraftItem {
  partCode: string;
  partName: string;
  spec: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  batchNo: string;
  location: string;
}

const form = reactive({
  supplierName: '',
  purchaseOrderNo: '',
  warehouse: '备件主库',
  location: '',
  remark: ''
});
const items = ref<DraftItem[]>([]);

const partSource = computed(() => props.parts ?? db.spareParts);
const partOptions = computed(() => partSource.value.map(p => ({ label: `${p.name}（${p.code}）`, value: p.code })));

function emptyItem(): DraftItem {
  return { partCode: '', partName: '', spec: '', unit: '', quantity: 1, unitPrice: 0, batchNo: '', location: '' };
}

watch(
  () => props.show,
  v => {
    if (!v) return;
    Object.assign(form, { supplierName: '', purchaseOrderNo: '', warehouse: '备件主库', location: '', remark: '' });
    items.value = [emptyItem()];
  },
  { immediate: true }
);

/** 选中备件带出规格/单位/单价与默认库位，批次仍需人工填写以便追溯 */
function onPartChange(item: DraftItem, code: string): void {
  item.partCode = code;
  const part = partSource.value.find(p => p.code === code);
  item.partName = part?.name ?? '';
  item.spec = part?.spec ?? '';
  item.unit = part?.unit ?? '';
  item.unitPrice = part?.price ?? 0;
  item.location = part?.location ?? '';
}

function addItem(): void {
  items.value.push(emptyItem());
}

function removeItem(index: number): void {
  if (items.value.length === 1) {
    message.warning('入库单至少保留一行明细');
    return;
  }
  items.value.splice(index, 1);
}

function validate(): string | null {
  if (!form.supplierName.trim() || !form.warehouse.trim()) return '供应商与仓库为必填项';
  const seen = new Set<string>();
  for (const item of items.value) {
    if (!item.partCode) return '每行明细都必须选择备件';
    if (seen.has(item.partCode)) return `备件 ${item.partCode} 在明细中重复，请合并数量`;
    seen.add(item.partCode);
    if (item.quantity <= 0) return '明细数量必须大于 0';
    if (!item.batchNo.trim()) return '批次号为必填项，用于库存追溯';
  }
  return null;
}

function submit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  emit('save', {
    supplierName: form.supplierName.trim(),
    purchaseOrderNo: form.purchaseOrderNo.trim() || undefined,
    warehouse: form.warehouse.trim(),
    location: form.location.trim() || undefined,
    remark: form.remark.trim() || undefined,
    items: items.value.map(item => ({
      partCode: item.partCode,
      partName: item.partName,
      spec: item.spec,
      unit: item.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      batchNo: item.batchNo.trim(),
      location: item.location.trim() || undefined
    }))
  });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    title="采购入库"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <div class="form-row">
        <NFormItem label="供应商" class="form-col">
          <NInput v-model:value="form.supplierName" placeholder="如：华南机电设备有限公司" />
        </NFormItem>
        <NFormItem label="采购订单" class="form-col">
          <NInput v-model:value="form.purchaseOrderNo" placeholder="可选，如 PO-20261218-003" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="仓库" class="form-col"><NInput v-model:value="form.warehouse" /></NFormItem>
        <NFormItem label="默认库位" class="form-col"><NInput v-model:value="form.location" /></NFormItem>
      </div>
      <NFormItem label="备注"><NInput v-model:value="form.remark" type="textarea" :rows="2" /></NFormItem>
    </NForm>

    <div class="items-head">
      <strong>入库明细</strong>
      <span>保存为草稿，过账后才增加库存</span>
      <NButton size="tiny" @click="addItem">＋ 增加一行</NButton>
    </div>
    <div class="items-wrap">
      <table class="items-table">
        <thead>
          <tr>
            <th>备件</th>
            <th>数量</th>
            <th>单价</th>
            <th>批次</th>
            <th>库位</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in items" :key="index">
            <td>
              <NSelect
                :value="item.partCode"
                :options="partOptions"
                size="small"
                filterable
                placeholder="选择备件"
                @update:value="onPartChange(item, $event)"
              />
            </td>
            <td><NInputNumber v-model:value="item.quantity" size="small" :min="1" /></td>
            <td><NInputNumber v-model:value="item.unitPrice" size="small" :min="0" :precision="2" /></td>
            <td><NInput v-model:value="item.batchNo" size="small" placeholder="批次号" /></td>
            <td><NInput v-model:value="item.location" size="small" placeholder="库位" /></td>
            <td><NButton size="tiny" text type="error" @click="removeItem(index)">删除</NButton></td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">保存草稿</NButton>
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

.items-head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 8px;
}

.items-head strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.items-head span {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
}

.items-wrap {
  max-height: 300px;
  overflow: auto;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.items-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.items-table th {
  padding: 8px 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
}

.items-table td {
  padding: 6px;
  border-top: 1px solid var(--line-color);
}

.items-table th:nth-child(1) {
  width: 30%;
}

.items-table th:nth-child(6) {
  width: 7%;
}
</style>
