<script setup lang="ts">
// 20261114-chenweihua：新建询价单弹窗（标题/品类/策略/需求量/目标价/截止日期/采购员）。
// 被依赖：寻源比价页。约束：必填校验失败点名提示并保留弹窗，不静默关闭。
import { ref } from 'vue';
import { NButton, NDatePicker, NInput, NInputNumber, NSelect } from 'naive-ui';
import type { RfqStrategy } from '../demo/sourcing';
import { categoryLabel, createRfq, rfqStrategyLabel } from '../demo/sourcing';
import { pushToast } from '../demo/store';
// 20261226-chenweihua：弹窗内规则说明收成弹窗标题旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{
  show: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

const modalStyle = { width: '560px' };

const categoryOptions = Object.keys(categoryLabel).map(c => ({ label: categoryLabel[c], value: c }));
const strategyOptions = Object.keys(rfqStrategyLabel).map(s => ({
  label: rfqStrategyLabel[s as RfqStrategy],
  value: s
}));

const form = ref({
  title: '',
  category: 'component',
  qty: 10000,
  targetPrice: 0.05,
  strategy: 'multi' as RfqStrategy,
  deadline: null as number | null,
  buyer: '采购部·周敏',
  remark: ''
});

function reset(): void {
  form.value = {
    title: '',
    category: 'component',
    qty: 10000,
    targetPrice: 0.05,
    strategy: 'multi',
    deadline: null,
    buyer: '采购部·周敏',
    remark: ''
  };
}

async function submit(): Promise<void> {
  const f = form.value;
  if (!f.title.trim()) {
    pushToast('warning', '请填写询价单标题');
    return;
  }
  if (f.deadline === null) {
    pushToast('warning', '请选择报价截止日期');
    return;
  }
  if (f.qty <= 0 || f.targetPrice <= 0) {
    pushToast('warning', '需求量与目标单价必须大于 0');
    return;
  }
  await createRfq({
    title: f.title,
    category: f.category,
    qty: f.qty,
    targetPrice: f.targetPrice,
    strategy: f.strategy,
    deadline: new Date(f.deadline).toISOString().slice(0, 10),
    buyer: f.buyer,
    remark: f.remark
  });
  emit('update:show', false);
}

/** 弹窗关闭后重置表单，下次打开是干净的 */
function onUpdateShow(value: boolean): void {
  if (!value) reset();
  emit('update:show', value);
}
</script>

<template>
  <NModal :show="props.show" title="新建询价单" preset="card" :style="modalStyle" @update:show="onUpdateShow">
    <!-- 20261226-chenweihua：规则说明由表单底部整块文字收成弹窗标题旁问号悬停提示，不再占版面 -->
    <template #header-extra>
      <PvHelpTip>新建后为草稿态，需要先邀请供应商才进入报价中；预估金额 = 需求量 × 目标单价。</PvHelpTip>
    </template>
    <div class="rf-form">
      <label class="rf-field">
        <span class="rf-label">询价标题</span>
        <NInput
          :value="form.title"
          placeholder="如：2026 Q4 精密轴承组件框架采购"
          @update:value="(v: string) => (form.title = v)"
        />
      </label>
      <div class="rf-row">
        <label class="rf-field">
          <span class="rf-label">采购品类</span>
          <NSelect
            :value="form.category"
            :options="categoryOptions"
            @update:value="(v: string) => (form.category = v)"
          />
        </label>
        <label class="rf-field">
          <span class="rf-label">寻源策略</span>
          <NSelect
            :value="form.strategy"
            :options="strategyOptions"
            @update:value="(v: RfqStrategy) => (form.strategy = v)"
          />
        </label>
      </div>
      <div class="rf-row">
        <label class="rf-field">
          <span class="rf-label">需求量</span>
          <NInputNumber
            :value="form.qty"
            :min="1"
            :show-button="false"
            @update:value="(v: number | null) => (form.qty = v ?? 0)"
          />
        </label>
        <label class="rf-field">
          <span class="rf-label">目标单价(元/件)</span>
          <NInputNumber
            :value="form.targetPrice"
            :min="0"
            :step="0.001"
            :show-button="false"
            placeholder="0.0000"
            @update:value="(v: number | null) => (form.targetPrice = v ?? 0)"
          />
        </label>
      </div>
      <div class="rf-row">
        <label class="rf-field">
          <span class="rf-label">报价截止日期</span>
          <NDatePicker
            class="rf-full"
            type="date"
            :value="form.deadline"
            @update:value="(v: number | null) => (form.deadline = v)"
          />
        </label>
        <label class="rf-field">
          <span class="rf-label">采购员</span>
          <NInput :value="form.buyer" @update:value="(v: string) => (form.buyer = v)" />
        </label>
      </div>
      <label class="rf-field">
        <span class="rf-label">备注</span>
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          @update:value="(v: string) => (form.remark = v)"
        />
      </label>
    </div>
    <template #footer>
      <div class="rf-foot">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="submit">创建询价单</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.rf-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rf-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.rf-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rf-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.rf-full {
  width: 100%;
}
.rf-foot {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
