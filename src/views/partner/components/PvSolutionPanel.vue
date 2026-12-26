<script setup lang="ts">
// 20261114-chenweihua：联合方案分成审批面板——分成合计 100%、伙伴分成不超上限、复核人≠提交人、通过前重跑校验；历史超限留痕整改。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import {
  type JointSolution,
  SHARE_CAP,
  odb,
  oppOf,
  overCapSolutions,
  partnerName,
  reviewSolution,
  solutionIssuesOf,
  solutionStatusLabel,
  solutionStatusTagType,
  submitSolution
} from '../demo/opportunity';
import { useFitPageSize } from './useFitPageSize';

const statusFilter = ref<string | null>(null);
const overCapOnly = ref(false);
const statusOptions = Object.entries(solutionStatusLabel).map(([value, label]) => ({ label, value }));

const filtered = computed(() =>
  odb.solutions.filter(s => {
    if (statusFilter.value && s.status !== statusFilter.value) return false;
    if (overCapOnly.value && s.partnerShare <= SHARE_CAP) return false;
    return true;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const reviewTarget = ref<JointSolution | null>(null);
const reviewForm = reactive({ reviewer: '', note: '' });
const reviewIssues = computed(() => (reviewTarget.value ? solutionIssuesOf(reviewTarget.value) : []));

function openReview(s: JointSolution): void {
  reviewTarget.value = s;
  reviewForm.reviewer = '';
  reviewForm.note = '';
}
async function doReview(approve: boolean): Promise<void> {
  if (!reviewTarget.value) return;
  const ok = await reviewSolution({
    id: reviewTarget.value.id,
    approve,
    reviewer: reviewForm.reviewer,
    note: reviewForm.note
  });
  if (ok) reviewTarget.value = null;
}

function showOverCap(): void {
  overCapOnly.value = true;
  statusFilter.value = null;
}
function showReviewing(): void {
  overCapOnly.value = false;
  statusFilter.value = 'reviewing';
}
defineExpose({ showOverCap, showReviewing });

function pct(v: number): string {
  return `${(v * 100).toFixed(0)}%`;
}

const columns: DataTableColumns<JointSolution> = [
  {
    title: '方案 / 编号',
    key: 'title',
    minWidth: 200,
    render: s =>
      h('div', { class: 'p-name' }, [h('div', s.title), h('div', { class: 'p-sub' }, `${s.solNo} · v${s.version}`)])
  },
  { title: '商机', key: 'oppId', minWidth: 160, render: s => oppOf(s.oppId)?.title ?? '—' },
  { title: '伙伴', key: 'partnerId', width: 110, render: s => partnerName(s.partnerId) },
  {
    title: '分成（我 / 伙）',
    key: 'share',
    width: 150,
    render: s =>
      h('div', { class: 'share-cell' }, [
        h('span', { class: 'num' }, `${pct(s.ourShare)} / ${pct(s.partnerShare)}`),
        s.partnerShare > SHARE_CAP ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => '超限') : null
      ])
  },
  { title: '金额(万)', key: 'amount', width: 90, render: s => h('span', { class: 'num' }, s.amount) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: s =>
      h(
        NTag,
        { size: 'small', type: solutionStatusTagType[s.status], bordered: false },
        () => solutionStatusLabel[s.status]
      )
  },
  {
    title: '提交 / 复核',
    key: 'submittedBy',
    minWidth: 160,
    render: s =>
      h('div', { class: 'p-name' }, [
        h('div', s.submittedBy),
        s.reviewedBy ? h('div', { class: 'p-sub', title: s.reviewNote ?? '' }, `复核：${s.reviewedBy}`) : null
      ])
  },
  {
    title: '操作',
    key: 'op',
    width: 110,
    render: s => {
      if (s.status === 'reviewing') {
        return h(
          NButton,
          { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openReview(s) },
          { default: () => '审批' }
        );
      }
      if (s.status === 'draft') {
        return h(
          NButton,
          { size: 'tiny', type: 'primary', quaternary: true, onClick: () => submitSolution(s.id) },
          { default: () => '提交审批' }
        );
      }
      return h('span', { class: 'muted' }, s.status === 'approved' ? '已生效' : '已驳回');
    }
  }
];

const modalStyle = { width: '520px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收成标题后的疑问号（与页头 desc 同款），筛选与标题同排靠右 -->
    <div class="p-head">
      <h3 class="p-title">联合方案分成审批（{{ filtered.length }} / {{ odb.solutions.length }} 个）</h3>
      <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="p-help" :size="15" :component="HelpCircleOutline" />
        </template>
        双方分成合计必须为 100%，伙伴分成不得超过 {{ SHARE_CAP * 100 }}%；复核人不得与提交人相同，通过前重跑分成校验，
        审批通过才生效。历史超限方案保留留痕作整改对象，新方案在入口拦截。
      </NTooltip>
      <div class="toolbar">
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="状态"
          clearable
          class="sel"
          @update:value="(v: string | null) => (statusFilter = v)"
        />
        <NButton
          size="small"
          quaternary
          :type="overCapOnly ? 'primary' : 'default'"
          @click="overCapOnly = !overCapOnly"
        >
          只看分成超限（{{ overCapSolutions().length }}）
        </NButton>
      </div>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(s: JointSolution) => s.id"
      :pagination="pagination"
      :scroll-x="1100"
      :max-height="420"
    />

    <NModal
      :show="!!reviewTarget"
      preset="card"
      title="联合方案审批"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) reviewTarget = null;
        }
      "
    >
      <template v-if="reviewTarget">
        <p class="modal-info">
          {{ reviewTarget.title }}（{{ reviewTarget.solNo }}）· 商机 {{ oppOf(reviewTarget.oppId)?.title ?? '—' }} ·
          分成 我 {{ pct(reviewTarget.ourShare) }} / 伙 {{ pct(reviewTarget.partnerShare) }} · 金额
          {{ reviewTarget.amount }} 万 · 提交人 {{ reviewTarget.submittedBy }}
        </p>
        <NAlert v-if="reviewIssues.length" type="error" title="分成校验未通过，不能批准" class="issue-alert">
          {{ reviewIssues.join('；') }}
        </NAlert>
        <NForm label-placement="left" label-width="80" size="small">
          <NFormItem label="复核人">
            <NInput
              :value="reviewForm.reviewer"
              placeholder="不得与提交人相同"
              @update:value="(v: string) => (reviewForm.reviewer = v)"
            />
          </NFormItem>
          <NFormItem label="审批意见">
            <NInput
              :value="reviewForm.note"
              type="textarea"
              :rows="3"
              placeholder="必填，写明分成与交付边界的判断依据"
              @update:value="(v: string) => (reviewForm.note = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewTarget = null">取消</NButton>
          <NButton type="error" @click="doReview(false)">驳回</NButton>
          <NButton type="primary" @click="doReview(true)">通过</NButton>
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
/* 20261226-chenweihua：标题行——标题 + 疑问号口径说明 + 筛选同排靠右；窄屏放不下时折行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.p-help:hover {
  color: var(--pv-primary);
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.sel {
  width: 150px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.issue-alert {
  margin-bottom: 12px;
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
:deep(.share-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>
