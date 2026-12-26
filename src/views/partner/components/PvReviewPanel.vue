<script setup lang="ts">
// 20261114-chenweihua：周期性复审面板（复审计划 + 完成复审）。
// 依赖：demo/governance（gdb.reviews / completeReview）、demo/store（伙伴主档与 pushToast）、demo/finance（X4 财务健康度）。
// 被依赖：compliance.vue。约束：逾期项置顶标红；结论必须落库后由数据层滚动下次复审日期，页面不自行推算。
import { type ComponentPublicInstance, type Ref, computed, h, inject, reactive, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NTag } from 'naive-ui';
import type { ReviewPlan } from '../demo/governance';
import { completeReview, gdb, reviewStatusLabel, reviewTypeLabel } from '../demo/governance';
import { type FinanceLevel, financeHealthOf, financeLevelLabel } from '../demo/finance';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：筛选条（关键词 + 复审类型 + 口径提示）通过 Teleport 挂进 PvPage 页头的 .pv-nav，
  与页头标题同排；切换页签时 NTabPane 默认按 v-if 卸载本面板，筛选条随之消失，不会串到其他页签。
  拿不到挂载点（不在 PvPage 内）时 disabled 生效，退化为原地渲染，行为不变。
*/
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const typeFilter = ref<string | null>(null);

function setKeyword(v: string | number | null): void {
  keyword.value = v === null ? '' : String(v);
}

function setTypeFilter(v: string | number | null): void {
  typeFilter.value = v === null ? null : String(v);
}

/** 弹窗宽度写在脚本里，模板不写内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '520px' };

const resultOptions = [
  { label: '通过', value: 'pass' },
  { label: '有条件通过', value: 'conditional' },
  { label: '不通过', value: 'fail' }
];

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}

/**
 * 20261115-chenweihua：复审指标并入财务健康度（X4）——周期性复审要盯资产负债率与现金流，
 * 低价供应商爆雷往往先在这两项上露头，所以复审列表直接给一列财务等级。
 */
function financeLevelOf(partnerId: string): FinanceLevel | null {
  return financeHealthOf(partnerId)?.level ?? null;
}
const financeTagType: Record<FinanceLevel, 'success' | 'warning' | 'error'> = {
  healthy: 'success',
  warn: 'warning',
  risk: 'error'
};

/** 逾期置顶，其次按下次复审日期升序 —— 越临近越需要先处理 */
const rows = computed(() =>
  gdb.reviews
    .filter(
      r =>
        (!typeFilter.value || r.reviewType === typeFilter.value) &&
        (!keyword.value || `${pName(r.partnerId)}${r.reviewer}${r.notes}`.includes(keyword.value))
    )
    .slice()
    .sort((a, b) => {
      const w = (r: ReviewPlan) => (r.status === 'overdue' ? 0 : 1);
      return w(a) - w(b) || a.nextReviewDate.localeCompare(b.nextReviewDate);
    })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const typeOptions = Object.keys(reviewTypeLabel).map(k => ({ label: reviewTypeLabel[k], value: k }));

const target = ref<ReviewPlan | null>(null);
const form = reactive({ result: 'pass', score: 0, notes: '' });

/** 20261115-chenweihua：复审弹窗里的财务健康度实数，判定口径在 demo/finance */
const targetFinance = computed(() => (target.value ? financeHealthOf(target.value.partnerId) : undefined));

function setResult(v: string | number | null): void {
  form.result = v === null ? 'pass' : String(v);
}

function setScore(v: number | null): void {
  form.score = v === null ? 0 : v;
}

function openReview(r: ReviewPlan): void {
  Object.assign(form, { result: 'pass', score: r.score || 80, notes: '' });
  target.value = r;
}

async function submit(): Promise<void> {
  const r = target.value;
  if (!r) return;
  if (!form.notes.trim()) {
    pushToast('warning', '请填写复审说明，结论必须可追溯');
    return;
  }
  await completeReview(r.id, { result: form.result, score: Number(form.score), notes: form.notes.trim() });
  target.value = null;
}

const columns: DataTableColumns<ReviewPlan> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 120,
    render: r => h('span', { class: 'rv-partner' }, pName(r.partnerId))
  },
  { title: '复审类型', key: 'reviewType', width: 110, render: r => reviewTypeLabel[r.reviewType] ?? r.reviewType },
  { title: '上次复审', key: 'lastReviewDate', width: 110 },
  {
    title: '下次复审',
    key: 'nextReviewDate',
    width: 110,
    sorter: (a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate),
    render: r => h('span', { class: r.status === 'overdue' ? 'rv-overdue' : 'rv-date' }, r.nextReviewDate)
  },
  { title: '复核人', key: 'reviewer', width: 120 },
  {
    title: '财务健康度',
    key: 'finance',
    width: 110,
    render: r => {
      const level = financeLevelOf(r.partnerId);
      if (!level) return h('span', { class: 'rv-date' }, '—');
      return h(NTag, { size: 'small', type: financeTagType[level], bordered: false }, () => financeLevelLabel[level]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: r => h('span', { class: ['rv-status', `st-${r.status}`] }, reviewStatusLabel[r.status])
  },
  {
    title: '结论',
    key: 'result',
    width: 100,
    render: r =>
      h('span', { class: r.result === 'fail' ? 'rv-fail' : 'rv-date' }, r.result ? resultLabel(r.result) : '—')
  },
  {
    title: '得分',
    key: 'score',
    width: 80,
    sorter: (a, b) => a.score - b.score,
    render: r => h('span', { class: 'rv-date' }, r.score ? r.score : '—')
  },
  { title: '说明', key: 'notes', minWidth: 220, render: r => h('span', { class: 'rv-note' }, r.notes || '—') },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: r =>
      h(NButton, { size: 'tiny', type: 'primary', onClick: () => openReview(r) }, () =>
        r.status === 'done' ? '重新复审' : '完成复审'
      )
  }
];

function resultLabel(result: string): string {
  return resultOptions.find(o => o.value === result)?.label ?? result;
}
</script>

<template>
  <div class="rv-panel">
    <Teleport :to="navEl || 'body'" :disabled="!navEl">
      <div class="rv-bar">
        <NInput
          :value="keyword"
          size="small"
          placeholder="搜索伙伴 / 复核人 / 说明"
          clearable
          class="rv-input"
          @update:value="setKeyword"
        />
        <NSelect
          :value="typeFilter"
          size="small"
          placeholder="复审类型"
          clearable
          class="rv-select"
          :options="typeOptions"
          @update:value="setTypeFilter"
        />
        <!-- 20261226-chenweihua：复审周期口径由行内说明文字收成筛选条末尾的问号悬停提示，不再占版面 -->
        <PvHelpTip>复审周期由分层象限决定（战略 3 个月 / 优选 6 个月 / 常规 12 个月），逾期项自动置顶</PvHelpTip>
      </div>
    </Teleport>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="rows"
      :row-key="(r: ReviewPlan) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1500"
    />

    <NModal
      :show="!!target"
      preset="card"
      title="完成复审"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) target = null;
        }
      "
    >
      <p class="rv-modal-sub">
        伙伴：
        <strong>{{ target ? pName(target.partnerId) : '' }}</strong>
        （{{ target ? reviewTypeLabel[target.reviewType] : '' }}）
      </p>
      <!-- 20261115-chenweihua：复审前先给财务健康度实数（X4），复核人据此判断是否继续合作 -->
      <div v-if="targetFinance" class="rv-finance">
        <div class="rv-finance-head">
          <span>财务健康度（X4）</span>
          <NTag size="small" :type="financeTagType[targetFinance.level]" :bordered="false">
            {{ financeLevelLabel[targetFinance.level] }}
          </NTag>
        </div>
        <p class="rv-finance-line">
          资产负债率 {{ (targetFinance.debtRatio * 100).toFixed(1) }}% · 经营现金流
          {{ targetFinance.finance.operatingCashFlow }} 万元 · 净利润 {{ targetFinance.finance.netProfit }} 万元 ·
          审计意见 {{ targetFinance.finance.auditOpinion }}
        </p>
        <p class="rv-finance-advice">{{ targetFinance.advice }}</p>
        <ul v-if="targetFinance.issues.length" class="rv-finance-issues">
          <li v-for="(t, i) in targetFinance.issues" :key="i">{{ t }}</li>
        </ul>
      </div>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="复审结论">
          <NSelect :value="form.result" :options="resultOptions" @update:value="setResult" />
        </NFormItem>
        <NFormItem label="得分">
          <NInputNumber :value="form.score" :min="0" :max="100" class="rv-number" @update:value="setScore" />
        </NFormItem>
        <NFormItem label="复审说明">
          <NInput
            :value="form.notes"
            type="textarea"
            :rows="3"
            placeholder="结论依据与待改进项（必填，用于绩效与分层复核追溯）"
            @update:value="(v: string) => (form.notes = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="target = null">取消</NButton>
          <NButton type="primary" @click="submit">提交复审结论</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.rv-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rv-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.rv-input {
  width: 220px;
}
.rv-select {
  width: 140px;
}
.rv-number {
  width: 160px;
}
:deep(.rv-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.rv-date) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.rv-overdue) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
  font-variant-numeric: tabular-nums;
}
:deep(.rv-fail) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.rv-note) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.rv-status) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  color: var(--pv-text-2);
}
:deep(.st-overdue) {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 40%, transparent);
  background: color-mix(in srgb, var(--pv-error) 10%, transparent);
}
:deep(.st-in_progress) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 40%, transparent);
}
:deep(.st-done) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 40%, transparent);
}
.rv-modal-sub {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--pv-text-2);
}
/* 20261115-chenweihua：复审弹窗的财务健康度区块 */
.rv-finance {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  padding: 10px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
}
.rv-finance-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.rv-finance-line {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.rv-finance-advice {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.rv-finance-issues {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--pv-warning);
  line-height: 1.7;
}
</style>
