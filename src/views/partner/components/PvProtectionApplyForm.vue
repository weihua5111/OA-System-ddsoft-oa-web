<script setup lang="ts">
// 20261114-chenweihua：价格保护申请表单（伙伴 + SKU + 六要素 + 兑付方式 + 原因）。
// 依赖：demo/incentive(addProtection)、demo/store(db/pushToast)。被依赖：price-protection.vue。
// 约束：价格保护六要素（原价/现价/库存量/差额/保护期/适用库存范围）必须齐全才允许提交；差额由六要素相乘得到。
import { computed, reactive, watch } from 'vue';
import { addProtection } from '../demo/incentive';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

const form = reactive({
  partnerId: '',
  period: '2026-Q3',
  sku: '',
  product: '',
  origPrice: 0,
  newPrice: 0,
  stockQty: 0,
  protectFrom: '',
  protectTo: '',
  stockScope: 'batch',
  settleType: 'deduct',
  applicant: '',
  reason: ''
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const scopeOptions = [
  { label: '批次（batch）', value: 'batch' },
  { label: 'SKU（sku）', value: 'sku' },
  { label: '渠道（channel）', value: 'channel' }
];
const settleOptions = [
  { label: '抵扣（从后续货款扣减）', value: 'deduct' },
  { label: '付款（银行付款）', value: 'cash' }
];

/** 差额 =（原价 - 现价）× 库存量，单位与台账一致（万元） */
const diffAmount = computed(() => Number(((form.origPrice - form.newPrice) * form.stockQty).toFixed(2)));

watch(
  () => props.show,
  v => {
    if (!v) return;
    Object.assign(form, {
      partnerId: db.partners[0]?.id ?? '',
      period: '2026-Q3',
      sku: '',
      product: '',
      origPrice: 0,
      newPrice: 0,
      stockQty: 0,
      protectFrom: '',
      protectTo: '',
      stockScope: 'batch',
      settleType: 'deduct',
      applicant: '',
      reason: ''
    });
  }
);

function setText(
  field: 'period' | 'sku' | 'product' | 'protectFrom' | 'protectTo' | 'applicant' | 'reason',
  v: string | null
): void {
  form[field] = v ?? '';
}
function setNumber(field: 'origPrice' | 'newPrice' | 'stockQty', v: number | null): void {
  form[field] = v ?? 0;
}

async function submit(): Promise<void> {
  if (!form.partnerId) {
    pushToast('warning', '请选择伙伴');
    return;
  }
  if (!form.sku.trim() || !form.product.trim()) {
    pushToast('warning', '请填写 SKU 与产品名称');
    return;
  }
  if (form.origPrice <= 0 || form.newPrice <= 0 || form.stockQty <= 0) {
    pushToast('warning', '原价、现价、库存量必须大于 0');
    return;
  }
  if (form.newPrice > form.origPrice) {
    pushToast('warning', '现价高于原价不构成价格保护，请核对价格');
    return;
  }
  if (form.newPrice === form.origPrice) {
    // 差额为 0 的申请没有补偿意义，放进审批只会占用审批资源
    pushToast('warning', '现价与原价相同，差额为 0，不构成价格保护');
    return;
  }
  if (!form.protectFrom.trim() || !form.protectTo.trim()) {
    pushToast('warning', '请填写保护期起止日期');
    return;
  }
  if (!form.applicant.trim() || !form.reason.trim()) {
    pushToast('warning', '请填写申请人与申请原因');
    return;
  }
  const payload = {
    partnerId: form.partnerId,
    period: form.period.trim(),
    sku: form.sku.trim(),
    product: form.product.trim(),
    origPrice: form.origPrice,
    newPrice: form.newPrice,
    stockQty: form.stockQty,
    diffAmount: diffAmount.value,
    protectFrom: form.protectFrom.trim(),
    protectTo: form.protectTo.trim(),
    stockScope: form.stockScope,
    settleType: form.settleType as 'deduct' | 'cash',
    applicant: form.applicant.trim(),
    reason: form.reason.trim()
  };
  await addProtection(payload);
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="pv-modal-wide"
    title="提交价格保护申请"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <!-- 20261226-chenweihua：六要素口径由整块 NAlert 收成弹窗标题旁的问号悬停提示，不再占版面 -->
    <template #header-extra>
      <PvHelpTip>
        价格保护六要素缺一不可：原价、现价、库存量、差额金额、保护期、适用库存范围必须同时可见并齐全，才能进入审批；
        缺任何一项，审批人无法判断该不该补差。
      </PvHelpTip>
    </template>
    <NForm label-placement="left" label-width="104" size="small">
      <NGrid :cols="2" :x-gap="12">
        <NGi>
          <NFormItem label="伙伴">
            <NSelect
              :value="form.partnerId"
              :options="partnerOptions"
              filterable
              @update:value="(v: string | number | null) => (form.partnerId = String(v))"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="周期">
            <NInput
              :value="form.period"
              placeholder="2026-Q3"
              @update:value="(v: string | null) => setText('period', v)"
            />
          </NFormItem>
        </NGi>
      </NGrid>
      <NGrid :cols="2" :x-gap="12">
        <NGi>
          <NFormItem label="SKU">
            <NInput
              :value="form.sku"
              placeholder="SKU-BRG-2200"
              @update:value="(v: string | null) => setText('sku', v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="产品">
            <NInput
              :value="form.product"
              placeholder="精密轴承组件"
              @update:value="(v: string | null) => setText('product', v)"
            />
          </NFormItem>
        </NGi>
      </NGrid>
      <NGrid :cols="3" :x-gap="12">
        <NGi>
          <NFormItem label="原价">
            <NInputNumber
              :value="form.origPrice"
              :min="0"
              :step="0.0001"
              @update:value="(v: number | null) => setNumber('origPrice', v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="现价">
            <NInputNumber
              :value="form.newPrice"
              :min="0"
              :step="0.0001"
              @update:value="(v: number | null) => setNumber('newPrice', v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="库存量">
            <NInputNumber
              :value="form.stockQty"
              :min="0"
              @update:value="(v: number | null) => setNumber('stockQty', v)"
            />
          </NFormItem>
        </NGi>
      </NGrid>
      <NGrid :cols="3" :x-gap="12">
        <NGi>
          <NFormItem label="保护期起">
            <NInput
              :value="form.protectFrom"
              placeholder="YYYY-MM-DD"
              @update:value="(v: string | null) => setText('protectFrom', v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="保护期止">
            <NInput
              :value="form.protectTo"
              placeholder="YYYY-MM-DD"
              @update:value="(v: string | null) => setText('protectTo', v)"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="差额金额（万）">
            <NInput :value="String(diffAmount)" readonly />
          </NFormItem>
        </NGi>
      </NGrid>
      <NGrid :cols="2" :x-gap="12">
        <NGi>
          <NFormItem label="适用库存范围">
            <NSelect
              :value="form.stockScope"
              :options="scopeOptions"
              @update:value="(v: string | number | null) => (form.stockScope = String(v))"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="兑付方式">
            <NSelect
              :value="form.settleType"
              :options="settleOptions"
              @update:value="(v: string | number | null) => (form.settleType = String(v))"
            />
          </NFormItem>
        </NGi>
      </NGrid>
      <NFormItem label="申请人">
        <NInput
          :value="form.applicant"
          placeholder="采购部·周敏"
          @update:value="(v: string | null) => setText('applicant', v)"
        />
      </NFormItem>
      <NFormItem label="申请原因">
        <NInput
          :value="form.reason"
          type="textarea"
          :rows="2"
          placeholder="如：官方价下调 6%，伙伴渠道库存按原价进货，要求补差"
          @update:value="(v: string | null) => setText('reason', v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="submit">提交申请</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 弹窗宽度走类而不是内联 style：本域禁静态内联样式 */
.pv-modal-wide {
  width: 720px;
}
</style>
