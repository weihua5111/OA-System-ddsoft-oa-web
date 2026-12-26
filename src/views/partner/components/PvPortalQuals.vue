<script setup lang="ts">
// 20261114-chenweihua：门户资质提交——名称/编号/附件必填且有效期晚于今天；同名审核中拦截重复提交，驳回件可重提回到审核中。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type PortalQual,
  QUAL_EXPIRING_DAYS,
  checkQual,
  isQualExpiringSoon,
  ptdb,
  qualDaysToExpiry,
  qualStatusLabel,
  qualStatusTagType,
  qualsOf,
  resubmitQual,
  submitQual
} from '../demo/portal';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const modalStyle = { width: '520px' };
const pid = computed(() => ptdb.partnerId);

// 资质列表
const statusFilter = ref<string | null>(null);
const statusOptions = [
  ...Object.entries(qualStatusLabel).map(([value, label]) => ({ label, value })),
  { label: '临期（60 天内）', value: 'expiring' }
];
const filtered = computed(() =>
  qualsOf(pid.value).filter(q => {
    if (statusFilter.value === 'expiring') return isQualExpiringSoon(q);
    if (statusFilter.value && q.status !== statusFilter.value) return false;
    return true;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function statusCell(q: PortalQual) {
  const tags = [
    h(NTag, { size: 'small', type: qualStatusTagType[q.status], bordered: false }, () => qualStatusLabel[q.status])
  ];
  if (isQualExpiringSoon(q)) {
    tags.push(h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '临期'));
  }
  return h('div', { class: 'tag-cell' }, tags);
}
function daysCell(q: PortalQual) {
  const d = qualDaysToExpiry(q);
  if (d < 0) return h('span', { class: 'num danger' }, `已过期 ${-d} 天`);
  const cls = isQualExpiringSoon(q) ? 'num warn' : 'num';
  return h('span', { class: cls }, `${d} 天`);
}
function qualActions(q: PortalQual) {
  if (q.status === 'rejected') {
    return h(
      NButton,
      { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openResubmit(q) },
      { default: () => '重新提交' }
    );
  }
  if (q.status === 'expired' || isQualExpiringSoon(q)) {
    return h(
      NButton,
      { size: 'tiny', type: 'warning', quaternary: true, onClick: () => openSubmit(q.name) },
      { default: () => '续交' }
    );
  }
  return h('span', { class: 'muted' }, '—');
}

const columns: DataTableColumns<PortalQual> = [
  {
    title: '资质 / 证照编号',
    key: 'name',
    minWidth: 190,
    render: q => h('div', { class: 'p-name' }, [h('div', q.name), h('div', { class: 'p-sub' }, q.qualNo)])
  },
  { title: '有效期至', key: 'validTo', width: 105, render: q => h('span', { class: 'num' }, q.validTo) },
  { title: '状态', key: 'status', width: 130, render: q => statusCell(q) },
  { title: '剩余有效期', key: 'days', width: 110, render: q => daysCell(q) },
  {
    title: '审核意见',
    key: 'reviewNote',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: q => h('span', { class: 'muted', title: q.reviewNote }, q.reviewNote ?? '—')
  },
  {
    title: '附件',
    key: 'fileName',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: q => h('span', { class: 'muted', title: q.fileName }, q.fileName)
  },
  { title: '提交时间', key: 'submittedAt', width: 105, render: q => h('span', { class: 'num' }, q.submittedAt) },
  { title: '操作', key: 'op', width: 90, render: q => qualActions(q) }
];

// 提交资质（实时预检）
const submitShow = ref(false);
const form = reactive({ name: '', qualNo: '', validTo: '', fileName: '' });
const submitIssues = computed(() => checkQual(form));
function openSubmit(name?: string): void {
  submitShow.value = true;
  Object.assign(form, { name: name ?? '', qualNo: '', validTo: '', fileName: '' });
}
async function doSubmit(): Promise<void> {
  const ok = await submitQual({ name: form.name, qualNo: form.qualNo, validTo: form.validTo, fileName: form.fileName });
  if (ok) submitShow.value = false;
}

// 驳回重提
const resubTarget = ref<PortalQual | null>(null);
const resubForm = reactive({ qualNo: '', validTo: '', fileName: '' });
const resubIssues = computed(() =>
  resubTarget.value
    ? checkQual({
        name: resubTarget.value.name,
        qualNo: resubForm.qualNo,
        validTo: resubForm.validTo,
        fileName: resubForm.fileName
      })
    : []
);
function openResubmit(q: PortalQual): void {
  resubTarget.value = q;
  Object.assign(resubForm, { qualNo: q.qualNo, validTo: q.validTo, fileName: q.fileName });
}
async function doResubmit(): Promise<void> {
  if (!resubTarget.value) return;
  const ok = await resubmitQual(resubTarget.value.id, {
    qualNo: resubForm.qualNo,
    validTo: resubForm.validTo,
    fileName: resubForm.fileName
  });
  if (ok) resubTarget.value = null;
}

function showExpired(): void {
  statusFilter.value = 'expired';
}
function showExpiring(): void {
  statusFilter.value = 'expiring';
}
defineExpose({ showExpired, showExpiring });
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">资质提交（{{ filtered.length }} / {{ qualsOf(pid).length }} 件）</h3>
      <PvHelpTip>
        资质名称 / 证照编号 / 附件必填，有效期必须晚于今天；同名资质已有审核中的提交会被拦截。 有效期
        {{ QUAL_EXPIRING_DAYS }} 天内到期即「临期」，请提前续交；驳回件按审核意见修改后重新提交。
      </PvHelpTip>
    </div>
    <div class="toolbar">
      <NSelect
        :value="statusFilter"
        :options="statusOptions"
        placeholder="状态"
        clearable
        class="sel"
        @update:value="(v: string | null) => (statusFilter = v)"
      />
      <NButton size="small" quaternary type="warning" @click="showExpiring">只看临期</NButton>
      <NButton size="small" type="primary" @click="openSubmit()">＋ 提交资质</NButton>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(q: PortalQual) => q.id"
      :pagination="pagination"
      :scroll-x="1050"
      :max-height="400"
    />

    <NModal
      :show="submitShow"
      preset="card"
      title="提交资质"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) submitShow = false;
        }
      "
    >
      <p class="modal-info">演示层以文件名模拟附件上传；提交后进入审核，审核通过才生效，过期证照不能提交。</p>
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="资质名称">
          <NInput :value="form.name" placeholder="如：营业执照" @update:value="(v: string) => (form.name = v)" />
        </NFormItem>
        <NFormItem label="证照编号">
          <NInput :value="form.qualNo" placeholder="必填" @update:value="(v: string) => (form.qualNo = v)" />
        </NFormItem>
        <NFormItem label="有效期至">
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            class="num-input"
            :formatted-value="form.validTo || null"
            @update:formatted-value="(v: number | string | null) => (form.validTo = v ? String(v) : '')"
          />
        </NFormItem>
        <NFormItem label="资质附件">
          <NInput
            :value="form.fileName"
            placeholder="附件文件名，如：营业执照_公司.pdf"
            @update:value="(v: string) => (form.fileName = v)"
          />
        </NFormItem>
      </NForm>
      <NAlert v-if="submitIssues.length" type="warning" title="资质实时预检" class="issue-alert">
        {{ submitIssues.join('；') }}
      </NAlert>
      <NAlert v-else type="success" title="预检通过" class="issue-alert">可提交审核。</NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="submitShow = false">取消</NButton>
          <NButton type="primary" @click="doSubmit">提交审核</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!resubTarget"
      preset="card"
      title="驳回重提"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) resubTarget = null;
        }
      "
    >
      <template v-if="resubTarget">
        <p class="modal-info">
          「{{ resubTarget.name }}」被驳回：{{ resubTarget.reviewNote ?? '无意见' }}。
          修改后重新提交将回到审核中，原驳回意见清除。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="证照编号">
            <NInput
              :value="resubForm.qualNo"
              placeholder="必填"
              @update:value="(v: string) => (resubForm.qualNo = v)"
            />
          </NFormItem>
          <NFormItem label="有效期至">
            <NDatePicker
              type="date"
              value-format="yyyy-MM-dd"
              class="num-input"
              :formatted-value="resubForm.validTo || null"
              @update:formatted-value="(v: number | string | null) => (resubForm.validTo = v ? String(v) : '')"
            />
          </NFormItem>
          <NFormItem label="资质附件">
            <NInput
              :value="resubForm.fileName"
              placeholder="重新上传清晰版本"
              @update:value="(v: string) => (resubForm.fileName = v)"
            />
          </NFormItem>
        </NForm>
        <NAlert v-if="resubIssues.length" type="warning" title="重提实时预检" class="issue-alert">
          {{ resubIssues.join('；') }}
        </NAlert>
        <NAlert v-else type="success" title="预检通过" class="issue-alert">可重新提交审核。</NAlert>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="resubTarget = null">取消</NButton>
          <NButton type="primary" @click="doResubmit">重新提交</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.sel {
  width: 170px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
.issue-alert {
  margin-top: 4px;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.danger) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.warn) {
  color: var(--pv-warning);
  font-weight: 600;
}
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.tag-cell) {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
</style>
