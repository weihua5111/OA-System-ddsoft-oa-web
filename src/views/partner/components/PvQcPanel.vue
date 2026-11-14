<script setup lang="ts">
// 20261114-chenweihua：订单质检结论面板（结论清单 + 让步接收留痕 + 质检登记表单）。
// 依赖：naive-ui、demo/fulfillment（字典与标签）。被依赖：PvOrderDetail。
// 约束：让步接收必须填理由，校验失败由页面 pushToast 点名缺失字段（组件只负责收集与上报）。
import { computed, reactive, watch } from 'vue';
import { NForm, NFormItem, NInput, NInputNumber, NSelect, NSwitch, NTag } from 'naive-ui';
import { type Asn, type QcInput, type QualityCheck, asnStatusLabel, qcResultLabel } from '../demo/fulfillment';

const props = withDefaults(
  defineProps<{
    checks: QualityCheck[];
    asns?: Asn[];
    /** 是否展示质检登记表单 */
    editable?: boolean;
    /** 默认选中的 ASN */
    asnId?: string;
  }>(),
  { asns: () => [], editable: false, asnId: '' }
);

const emit = defineEmits<{ (e: 'submit', payload: QcInput): void }>();

const form = reactive<QcInput>({
  asnId: '',
  checkType: '外观',
  result: 'pass',
  inspectedQty: 0,
  defectQty: 0,
  conclusion: '',
  inspector: '',
  concession: false,
  concessionReason: ''
});

/**
 * 默认选中的 ASN 随 props 变化：抽屉与弹窗复用本组件，
 * 打开另一个订单时表单要跟着换单，否则会把质检结论挂到上一张单上。
 */
watch(
  () => [props.asnId, props.asns.map(a => a.id).join(',')],
  () => {
    form.asnId = props.asnId || props.asns[0]?.id || '';
  },
  { immediate: true }
);

const asnOptions = computed(() =>
  props.asns.map(a => ({ label: `${a.asnNo}（${asnStatusLabel[a.status]}）`, value: a.id }))
);

const resultOptions = [
  { label: '合格', value: 'pass' },
  { label: '有条件合格', value: 'conditional' },
  { label: '不合格', value: 'fail' }
];

const checkTypeOptions = ['外观', '尺寸', '性能', '功能', '时效', '复检'].map(v => ({ label: v, value: v }));

/** 结果标签色：不合格即红色，让步接收再额外提示代价 */
function resultTagType(r: QualityCheck['result']): 'success' | 'warning' | 'error' {
  if (r === 'pass') return 'success';
  if (r === 'conditional') return 'warning';
  return 'error';
}

function submit(): void {
  emit('submit', { ...form });
}
</script>

<template>
  <div class="qc">
    <div class="qc-head">
      <span class="qc-title">质检结论</span>
      <NTag size="small" type="default" :bordered="false">{{ checks.length }} 条检验记录</NTag>
    </div>

    <div v-if="checks.length" class="qc-list">
      <div v-for="c in checks" :key="c.id" class="qc-item">
        <div class="qc-row">
          <NTag size="small" :type="resultTagType(c.result)" :bordered="false">{{ qcResultLabel[c.result] }}</NTag>
          <span class="qc-type">{{ c.checkType }}</span>
          <span class="qc-qty">检验 {{ c.inspectedQty }} / 不合格 {{ c.defectQty }}</span>
          <span class="qc-time">{{ c.checkedAt }}</span>
        </div>
        <p class="qc-conclusion">{{ c.conclusion }}</p>
        <p class="qc-meta">{{ c.inspector }}</p>
        <NAlert v-if="c.concession" type="warning" class="qc-concession">
          让步接收：不合格但仍收货，代价是把缺陷风险转嫁给产线与客户 —— {{ c.concessionReason }}
        </NAlert>
      </div>
    </div>
    <p v-else class="qc-empty">该订单尚无质检记录。</p>

    <NForm v-if="editable" label-placement="left" label-width="82" size="small" class="qc-form">
      <NFormItem label="ASN">
        <NSelect
          :value="form.asnId"
          :options="asnOptions"
          placeholder="选择到货单"
          @update:value="(v: string | number | null) => (form.asnId = String(v ?? ''))"
        />
      </NFormItem>
      <NFormItem label="检验类型">
        <NSelect
          :value="form.checkType"
          :options="checkTypeOptions"
          @update:value="(v: string | number | null) => (form.checkType = String(v ?? ''))"
        />
      </NFormItem>
      <NFormItem label="检验结论">
        <NSelect
          :value="form.result"
          :options="resultOptions"
          @update:value="(v: string | number | null) => (form.result = String(v) as QualityCheck['result'])"
        />
      </NFormItem>
      <NFormItem label="检验数量">
        <NInputNumber
          :value="form.inspectedQty"
          :min="0"
          @update:value="(v: number | null) => (form.inspectedQty = v ?? 0)"
        />
      </NFormItem>
      <NFormItem label="不合格数">
        <NInputNumber
          :value="form.defectQty"
          :min="0"
          @update:value="(v: number | null) => (form.defectQty = v ?? 0)"
        />
      </NFormItem>
      <NFormItem label="检验员">
        <NInput
          :value="form.inspector"
          placeholder="如：质量部·徐岚"
          @update:value="(v: string | null) => (form.inspector = v ?? '')"
        />
      </NFormItem>
      <NFormItem label="结论说明">
        <NInput
          :value="form.conclusion"
          type="textarea"
          :rows="2"
          placeholder="如：关键尺寸全检合格"
          @update:value="(v: string | null) => (form.conclusion = v ?? '')"
        />
      </NFormItem>
      <NFormItem label="让步接收">
        <NSwitch :value="form.concession" @update:value="(v: boolean) => (form.concession = v)" />
      </NFormItem>
      <NFormItem v-if="form.concession" label="让步理由">
        <NInput
          :value="form.concessionReason"
          type="textarea"
          :rows="2"
          placeholder="让步接收必须说明代价与补救措施，否则无法留痕"
          @update:value="(v: string | null) => (form.concessionReason = v ?? '')"
        />
      </NFormItem>
      <NSpace justify="end">
        <NButton type="primary" size="small" @click="submit">登记质检结论</NButton>
      </NSpace>
    </NForm>
  </div>
</template>

<style scoped>
.qc {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qc-head {
  display: flex;
  gap: 8px;
  align-items: center;
}
.qc-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.qc-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.qc-item {
  padding: 10px 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.qc-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.qc-type {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.qc-qty,
.qc-time {
  font-size: 12px;
  color: var(--pv-muted);
}
.qc-conclusion {
  margin: 6px 0 2px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text);
}
.qc-meta {
  margin: 0;
  font-size: 12px;
  color: var(--pv-faint);
}
.qc-concession {
  margin-top: 8px;
}
.qc-empty {
  margin: 0;
  font-size: 12px;
  color: var(--pv-faint);
}
.qc-form {
  padding-top: 6px;
  border-top: 1px dashed var(--pv-border);
}
</style>
