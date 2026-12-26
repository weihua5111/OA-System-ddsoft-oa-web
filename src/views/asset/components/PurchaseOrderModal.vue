<script setup lang="ts">
// F0-6：新建采购订单弹框（供应商 + 明细行）。
// 依赖：@/service/api/asset、demo/index。被依赖：purchase.vue。
// 约束：供应商与至少一行明细必填；明细资产名与数量必填；只发 DTO，不在此决定后台/演示分支。
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addPurchase } from '@/service/api/asset';
import type { PurchaseItemSaveDTO, PurchaseOrderSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';

const props = defineProps<{ show: boolean }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'PurchaseOrderModal' });

const modalStyle = { width: '760px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

interface DraftItem {
  assetName: string;
  category: string;
  spec: string;
  qty: number;
  unitPrice: number;
}
const form = reactive({ supplier: '', contractNo: '', orderDate: '2026-12-20', expectedDate: '' });
const items = ref<DraftItem[]>([]);

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(form, { supplier: '', contractNo: '', orderDate: '2026-12-20', expectedDate: '' });
      items.value = [emptyItem()];
    }
  }
);

function emptyItem(): DraftItem {
  return { assetName: '', category: '', spec: '', qty: 1, unitPrice: 0 };
}
function addItem(): void {
  items.value.push(emptyItem());
}
function removeItem(index: number): void {
  if (items.value.length > 1) items.value.splice(index, 1);
}

const categoryOptions = computed(() => db.categories.map(c => ({ label: c.name, value: c.name })));

function validate(): string | null {
  if (!form.supplier.trim()) return '供应商为必填项';
  if (!items.value.length) return '至少填写一行采购明细';
  if (items.value.some(i => !i.assetName.trim() || i.qty <= 0)) return '每行明细的资产名称与数量必填';
  return null;
}

async function submit(): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const payload: PurchaseOrderSaveDTO = {
    supplier: form.supplier.trim(),
    contractNo: form.contractNo.trim() || undefined,
    orderDate: form.orderDate,
    expectedDate: form.expectedDate || undefined,
    items: items.value.map(i => ({
      assetName: i.assetName.trim(),
      category: i.category,
      spec: i.spec,
      qty: i.qty,
      unitPrice: i.unitPrice
    })) as PurchaseItemSaveDTO[]
  };
  if (isBackendMode()) {
    try {
      const vo = await addPurchase(payload);
      message.success(`采购订单已创建：${vo.orderNo ?? ''}（已同步后台）`);
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开
    }
    return;
  }
  const totalQty = items.value.reduce((s, i) => s + i.qty, 0);
  const totalAmount = items.value.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  db.purchaseOrders.unshift({
    id: `PO${Date.now()}`,
    orderNo: `PO-20261220-${String(db.purchaseOrders.length + 1).padStart(3, '0')}`,
    supplier: payload.supplier,
    contractNo: payload.contractNo ?? '',
    // 本地演示库 orderDate 必填 string，表单态可能为 undefined；仅编译期断言，运行时原样保留
    orderDate: payload.orderDate as string,
    expectedDate: payload.expectedDate ?? '',
    totalQty,
    receivedQty: 0,
    totalAmount,
    status: '在途',
    items: items.value.map(i => ({
      assetName: i.assetName,
      category: i.category,
      spec: i.spec,
      qty: i.qty,
      receivedQty: 0,
      unitPrice: i.unitPrice
    }))
  });
  showProxy.value = false;
  emit('saved');
  message.success('采购订单已创建（演示数据仅存于当前会话）');
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新建采购订单" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="88" size="small">
      <div class="form-row">
        <NFormItem label="供应商" class="form-col">
          <NInput v-model:value="form.supplier" placeholder="如：华南机电设备有限公司" />
        </NFormItem>
        <NFormItem label="合同号" class="form-col"><NInput v-model:value="form.contractNo" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="下单日期" class="form-col">
          <NInput v-model:value="form.orderDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
        <NFormItem label="预计到货" class="form-col">
          <NInput v-model:value="form.expectedDate" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
    </NForm>
    <div class="item-head">
      <span>采购明细</span>
      <NButton size="tiny" @click="addItem">＋ 添加行</NButton>
    </div>
    <div v-for="(item, index) in items" :key="index" class="item-row">
      <NInput v-model:value="item.assetName" placeholder="资产名称" class="col-name" />
      <NSelect
        v-model:value="item.category"
        clearable
        filterable
        :options="categoryOptions"
        placeholder="分类"
        class="col-cat"
      />
      <NInput v-model:value="item.spec" placeholder="规格型号" class="col-spec" />
      <NInputNumber v-model:value="item.qty" :min="1" class="col-qty" placeholder="数量" />
      <NInputNumber v-model:value="item.unitPrice" :min="0" class="col-price" placeholder="单价" />
      <NButton size="tiny" quaternary type="error" @click="removeItem(index)">删</NButton>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="submit">创建订单</NButton>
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
.item-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.item-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.col-name {
  flex: 2 1 0;
}
.col-cat {
  flex: 1 1 0;
}
.col-spec {
  flex: 1.5 1 0;
}
.col-qty {
  width: 88px;
}
.col-price {
  width: 110px;
}
</style>
