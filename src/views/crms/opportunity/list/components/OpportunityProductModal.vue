<script setup lang="ts">
/**
 * 商机产品报价弹窗
 *
 * 20261026-chenweihua：产品报价存在商机的 products（jsonb）里，
 * 模块内没有产品主数据表，所以这里只做名称 + 单价 + 数量的行编辑，
 * 金额由单价 × 数量算出来，不让用户手填（手填必然与单价数量对不上）。
 */
import { ref, watch } from 'vue';
import type { CrmProductItem } from '@/types/api/crms';

interface Props {
  /** 商机已有报价 */
  products: CrmProductItem[];
  /** 提交中 */
  submitting: boolean;
  /**
   * 弹窗标题。
   *
   * 20261028-chenweihua：商机侧叫「添加产品报价」，订单侧叫「添加产品」——
   * 原型两处文案不同，这里由调用方给。
   */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), { title: '添加产品报价' });

const emit = defineEmits<{
  /** 提交报价 */
  submit: [products: CrmProductItem[]];
}>();

const show = defineModel<boolean>('show', { required: true });

interface ProductRow {
  productName: string;
  price: number | null;
  quantity: number | null;
}

const rows = ref<ProductRow[]>([]);

watch(show, () => {
  if (!show.value) return;
  rows.value = props.products.map(item => ({
    productName: item.productName,
    price: item.price,
    quantity: item.quantity
  }));
});

/** 追加一行空报价 */
function addRow(): void {
  rows.value.push({ productName: '', price: 0, quantity: 1 });
}

function removeRow(index: number): void {
  rows.value.splice(index, 1);
}

function handleSubmit(): void {
  const products = rows.value
    .filter(row => row.productName.trim())
    .map(row => {
      const price = row.price ?? 0;
      const quantity = row.quantity ?? 0;
      return {
        productName: row.productName.trim(),
        price,
        quantity,
        amount: price * quantity
      };
    });
  emit('submit', products);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '640px', maxHeight: '85vh' }"
    class="opportunity-product"
    :title="props.title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <div class="opportunity-product__head">
      <span class="opportunity-product__col-name">产品名称</span>
      <span class="opportunity-product__col-price">单价</span>
      <span class="opportunity-product__col-quantity">数量</span>
      <span class="opportunity-product__col-amount">金额</span>
      <span class="opportunity-product__col-action" />
    </div>
    <div v-for="(row, index) in rows" :key="index" class="opportunity-product__row">
      <NInput :value="row.productName" placeholder="产品名称" @update:value="v => (row.productName = v)" />
      <NInputNumber
        :value="row.price"
        :min="0"
        :precision="2"
        :show-button="false"
        placeholder="单价"
        @update:value="v => (row.price = v)"
      />
      <NInputNumber
        :value="row.quantity"
        :min="0"
        :show-button="false"
        placeholder="数量"
        @update:value="v => (row.quantity = v)"
      />
      <NText depth="2">{{ ((row.price ?? 0) * (row.quantity ?? 0)).toFixed(2) }}</NText>
      <NButton quaternary circle size="small" @click="removeRow(index)">删</NButton>
    </div>
    <NButton dashed block class="opportunity-product__add" @click="addRow">添加一行</NButton>
    <NText depth="3" class="opportunity-product__hint">
      当前 {{ products.length }} 条报价，保存后会整体覆盖商机里的产品报价。
    </NText>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.opportunity-product__head,
.opportunity-product__row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr 40px;
  gap: 8px;
  align-items: center;
}

.opportunity-product__head {
  margin-bottom: 6px;
  font-size: 12px;
  opacity: 0.65;
}

.opportunity-product__row {
  margin-bottom: 8px;
}

.opportunity-product__add {
  margin-top: 4px;
}

.opportunity-product__hint {
  display: block;
  margin-top: 8px;
  font-size: 12px;
}
</style>
