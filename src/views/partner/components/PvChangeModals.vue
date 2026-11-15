<script setup lang="ts">
// 20261115-chenweihua：变更管理弹窗组（提交 / 审批 / 实施），自包含表单与动作，成功才关。
// 依赖：demo/change（提交/审批/实施口径与动作）、demo/store（伙伴主档）。被依赖：change.vue。
// 约束：审批人≠提交人、审批意见必填、实施需生效日期与实施说明——校验全部在数据层，本组件只负责采集与开关。
import { computed, reactive, ref } from 'vue';
import {
  type ChangeImpact,
  type ChangeRequest,
  type ChangeType,
  categoryOptions,
  changeImpactLabel,
  changeTypeLabel,
  implementChange,
  partnerName,
  reviewChange,
  submitChange
} from '../demo/change';
import { db } from '../demo/store';

// ---------------------------------------------------------------- 提交变更
const showSubmit = ref(false);
const form = reactive({
  partnerId: null as string | null,
  type: 'info' as ChangeType,
  category: null as string | null,
  title: '',
  fieldName: '',
  oldValue: '',
  newValue: '',
  impact: 'low' as ChangeImpact,
  reason: '',
  submitter: ''
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const typeOptions = Object.entries(changeTypeLabel).map(([value, label]) => ({ label, value }));
const impactOptions = Object.entries(changeImpactLabel).map(([value, label]) => ({ label, value }));
const categoryOpts = computed(() => categoryOptions(form.type));
function onTypeChange(v: string): void {
  form.type = v as ChangeType;
  form.category = null;
}
function openSubmit(): void {
  form.partnerId = null;
  form.type = 'info';
  form.category = null;
  form.title = '';
  form.fieldName = '';
  form.oldValue = '';
  form.newValue = '';
  form.impact = 'low';
  form.reason = '';
  form.submitter = '';
  showSubmit.value = true;
}
function doSubmit(): void {
  const ok = submitChange({
    partnerId: form.partnerId ?? '',
    type: form.type,
    category: form.category ?? '',
    title: form.title,
    fieldName: form.fieldName,
    oldValue: form.oldValue,
    newValue: form.newValue,
    reason: form.reason,
    impact: form.impact,
    submitter: form.submitter
  });
  if (ok) showSubmit.value = false;
}

// ---------------------------------------------------------------- 审批变更
const reviewTarget = ref<ChangeRequest | null>(null);
const review = reactive({ decision: 'approved' as 'approved' | 'rejected', approver: '', opinion: '' });
const decisionOptions = [
  { label: '批准', value: 'approved' },
  { label: '驳回', value: 'rejected' }
];
function openReview(c: ChangeRequest): void {
  reviewTarget.value = c;
  review.decision = 'approved';
  review.approver = '';
  review.opinion = '';
}
function doReview(): void {
  if (!reviewTarget.value) return;
  const ok = reviewChange({
    id: reviewTarget.value.id,
    decision: review.decision,
    approver: review.approver,
    opinion: review.opinion
  });
  if (ok) reviewTarget.value = null;
}

// ---------------------------------------------------------------- 实施变更
const implTarget = ref<ChangeRequest | null>(null);
const impl = reactive({ effectiveDate: '', implementNote: '', operator: '' });
function openImplement(c: ChangeRequest): void {
  implTarget.value = c;
  impl.effectiveDate = '';
  impl.implementNote = '';
  impl.operator = '';
}
function doImplement(): void {
  if (!implTarget.value) return;
  const ok = implementChange({
    id: implTarget.value.id,
    effectiveDate: impl.effectiveDate,
    implementNote: impl.implementNote,
    operator: impl.operator
  });
  if (ok) implTarget.value = null;
}

defineExpose({ openSubmit, openReview, openImplement });

const submitModalStyle = { width: '600px' };
const reviewModalStyle = { width: '520px' };
const implModalStyle = { width: '520px' };
</script>

<template>
  <div>
    <NModal
      :show="showSubmit"
      preset="card"
      title="提交变更申请"
      :style="submitModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showSubmit = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            placeholder="选择伙伴"
            filterable
            @update:value="(v: string | null) => (form.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="变更类型">
          <NSelect :value="form.type" :options="typeOptions" @update:value="onTypeChange" />
        </NFormItem>
        <NFormItem label="变更分类">
          <NSelect
            :value="form.category"
            :options="categoryOpts"
            placeholder="选择分类"
            @update:value="(v: string | null) => (form.category = v)"
          />
        </NFormItem>
        <NFormItem label="变更标题">
          <NInput :value="form.title" placeholder="如：主联系人变更" @update:value="(v: string) => (form.title = v)" />
        </NFormItem>
        <NFormItem label="字段名">
          <NInput
            :value="form.fieldName"
            placeholder="选填，如：主联系人 / 热处理工艺"
            @update:value="(v: string) => (form.fieldName = v)"
          />
        </NFormItem>
        <NFormItem label="原值">
          <NInput :value="form.oldValue" placeholder="选填" @update:value="(v: string) => (form.oldValue = v)" />
        </NFormItem>
        <NFormItem label="新值">
          <NInput :value="form.newValue" placeholder="选填" @update:value="(v: string) => (form.newValue = v)" />
        </NFormItem>
        <NFormItem label="影响程度">
          <NSelect
            :value="form.impact"
            :options="impactOptions"
            @update:value="(v: ChangeImpact) => (form.impact = v)"
          />
        </NFormItem>
        <NFormItem label="变更原因">
          <NInput
            :value="form.reason"
            type="textarea"
            :rows="2"
            placeholder="必填，变更背景与依据"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
        <NFormItem label="提交人">
          <NInput
            :value="form.submitter"
            placeholder="如：采购部·周敏"
            @update:value="(v: string) => (form.submitter = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showSubmit = false">取消</NButton>
          <NButton type="primary" @click="doSubmit">提交申请</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(reviewTarget)"
      preset="card"
      title="审批变更"
      :style="reviewModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (reviewTarget = null)"
    >
      <p class="hint">
        {{ reviewTarget?.changeNo }} · {{ partnerName(reviewTarget?.partnerId ?? '') }} · {{ reviewTarget?.title }}
      </p>
      <p class="hint-sub">提交人：{{ reviewTarget?.submitter }}（审批人不得与提交人相同）</p>
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="审批结论">
          <NSelect
            :value="review.decision"
            :options="decisionOptions"
            @update:value="(v: 'approved' | 'rejected') => (review.decision = v)"
          />
        </NFormItem>
        <NFormItem label="审批人">
          <NInput
            :value="review.approver"
            placeholder="如：采购总监·何静"
            @update:value="(v: string) => (review.approver = v)"
          />
        </NFormItem>
        <NFormItem label="审批意见">
          <NInput
            :value="review.opinion"
            type="textarea"
            :rows="3"
            placeholder="必填，批准或驳回均需写明意见"
            @update:value="(v: string) => (review.opinion = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewTarget = null">返回</NButton>
          <NButton type="primary" @click="doReview">提交审批</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(implTarget)"
      preset="card"
      title="实施变更"
      :style="implModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (implTarget = null)"
    >
      <p class="hint">
        {{ implTarget?.changeNo }} · {{ partnerName(implTarget?.partnerId ?? '') }} · {{ implTarget?.title }}
      </p>
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="生效日期">
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            class="num-input"
            :formatted-value="impl.effectiveDate || null"
            @update:formatted-value="
              (v: number | string | null) => (impl.effectiveDate = typeof v === 'string' ? v : '')
            "
          />
        </NFormItem>
        <NFormItem label="实施说明">
          <NInput
            :value="impl.implementNote"
            type="textarea"
            :rows="3"
            placeholder="必填，实施动作与核验结果"
            @update:value="(v: string) => (impl.implementNote = v)"
          />
        </NFormItem>
        <NFormItem label="实施人">
          <NInput
            :value="impl.operator"
            placeholder="如：采购部·周敏"
            @update:value="(v: string) => (impl.operator = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="implTarget = null">返回</NButton>
          <NButton type="success" @click="doImplement">确认实施</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.hint {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.hint-sub {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
</style>
