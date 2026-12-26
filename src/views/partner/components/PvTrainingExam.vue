<script setup lang="ts">
// 20261115-chenweihua：考试记录面板（结业才可考 + 通过线 80 + 最多 3 次 + 通过后不可重考）。
// 依赖：demo/training（考试口径与动作）、demo/portal（结业报名，复用）。被依赖：training.vue。
import { type ComponentPublicInstance, type Ref, computed, h, inject, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { courseOf, ptdb } from '../demo/portal';
import {
  EXAM_MAX_ATTEMPTS,
  EXAM_PASS_SCORE,
  type ExamRecord,
  courseTitle,
  partnerName,
  recordExam,
  trainingMetrics,
  trdb
} from '../demo/training';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：本面板在「考试记录」页签内（show:lazy 常驻），检索条通过 Teleport 挂到 PvPage 页头行；
  active=false（切到其他页签）时 disabled 生效，检索条回到隐藏的面板里，不会在页头残留。
*/
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const resultFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ partner: null, result: null });

const partnerOptions = computed(() => {
  const ids = new Set(trdb.exams.map(e => e.partnerId));
  return [...ids].map(id => ({ label: partnerName(id), value: id }));
});
const resultOptions = [
  { label: '通过', value: 'pass' },
  { label: '未通过', value: 'fail' }
];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'result', label: '结果', options: resultOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'result') resultFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  resultFilter.value = null;
  searchValues.value = { partner: null, result: null };
}

const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return trdb.exams
    .filter(e => {
      if (partnerFilter.value && e.partnerId !== partnerFilter.value) return false;
      if (resultFilter.value === 'pass' && e.score < EXAM_PASS_SCORE) return false;
      if (resultFilter.value === 'fail' && e.score >= EXAM_PASS_SCORE) return false;
      if (!k) return true;
      return (
        partnerName(e.partnerId).toLowerCase().includes(k) ||
        courseTitle(e.courseId).toLowerCase().includes(k) ||
        e.examiner.toLowerCase().includes(k)
      );
    })
    .sort((a, b) => b.examAt.localeCompare(a.examAt) || b.attempt - a.attempt);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const metrics = computed(() => trainingMetrics());
const pct = (v: number | null): string => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);

const columns: DataTableColumns<ExamRecord> = [
  { title: '伙伴', key: 'partner', width: 130, render: e => partnerName(e.partnerId) },
  {
    title: '课程',
    key: 'course',
    minWidth: 200,
    render: e => {
      const c = courseOf(e.courseId);
      return h('div', [
        h('div', courseTitle(e.courseId)),
        h('div', { class: 't-sub' }, c ? `${c.code}${c.required ? ' · 必修' : ''}` : '')
      ]);
    }
  },
  {
    title: '分数',
    key: 'score',
    width: 90,
    render: e => h('span', { class: e.score >= EXAM_PASS_SCORE ? 'num ok' : 'num warn' }, `${e.score} 分`)
  },
  {
    title: '结果',
    key: 'result',
    width: 85,
    render: e =>
      h(NTag, { size: 'small', type: e.score >= EXAM_PASS_SCORE ? 'success' : 'error', bordered: false }, () =>
        e.score >= EXAM_PASS_SCORE ? '通过' : '未通过'
      )
  },
  { title: '次数', key: 'attempt', width: 70, render: e => h('span', { class: 'num' }, `第 ${e.attempt} 次`) },
  { title: '考试日期', key: 'examAt', width: 110, render: e => h('span', { class: 'num' }, e.examAt) },
  { title: '考官', key: 'examiner', width: 120 }
];

// 登记考试
const showRecord = ref(false);
const form = reactive({ enrollmentId: null as string | null, score: null as number | null, examiner: '' });
const completedOptions = computed(() =>
  ptdb.enrollments
    .filter(e => e.status === 'completed')
    .map(e => ({
      label: `${partnerName(e.partnerId)} · ${courseTitle(e.courseId)}（${e.certNo ?? '无证书'}）`,
      value: e.id
    }))
);
function openRecord(): void {
  form.enrollmentId = null;
  form.score = null;
  form.examiner = '';
  showRecord.value = true;
}
function submitRecord(): void {
  const ok = recordExam({ enrollmentId: form.enrollmentId ?? '', score: form.score, examiner: form.examiner });
  if (ok) showRecord.value = false;
}
const recordModalStyle = { width: '560px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明与汇总数据由整块文字收成标题后的问号悬停提示（与页头 desc 同款），不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">考试记录</h3>
      <PvHelpTip>
        结业考试是认证的事实依据：只有已结业课程可考，通过线 {{ EXAM_PASS_SCORE }} 分，最多
        {{ EXAM_MAX_ATTEMPTS }} 次，通过后不可重考。共 {{ metrics.examCount }} 条记录 · 通过率
        {{ pct(metrics.examPassRate) }} · 首考通过率
        {{ pct(metrics.firstAttemptPassRate) }}。补考记录全部留痕，不覆盖历史分数。
      </PvHelpTip>
    </div>
    <Teleport :to="navEl || 'body'" :disabled="!active || !navEl">
      <PvSearchBar
        placeholder="搜索伙伴 / 课程 / 考官"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="220px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      >
        <template #actions>
          <NButton type="primary" size="small" @click="openRecord">＋ 登记考试</NButton>
        </template>
      </PvSearchBar>
    </Teleport>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: ExamRecord) => r.id"
      :pagination="pagination"
      :scroll-x="820"
      size="small"
    />

    <NModal
      :show="showRecord"
      preset="card"
      title="登记考试"
      :style="recordModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showRecord = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="结业记录">
          <NSelect
            :value="form.enrollmentId"
            :options="completedOptions"
            placeholder="选择已结业的报名（伙伴 · 课程）"
            filterable
            @update:value="(v: string | null) => (form.enrollmentId = v)"
          />
        </NFormItem>
        <NFormItem label="分数">
          <NInputNumber
            :value="form.score"
            :min="0"
            :max="100"
            :precision="0"
            placeholder="0–100 整数"
            class="num-input"
            @update:value="(v: number | null) => (form.score = v)"
          />
        </NFormItem>
        <NFormItem label="考官">
          <NInput
            :value="form.examiner"
            placeholder="如：培训部·王芳"
            @update:value="(v: string) => (form.examiner = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRecord = false">取消</NButton>
          <NButton type="primary" @click="submitRecord">登记</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.num {
  font-variant-numeric: tabular-nums;
}
.num-input {
  width: 100%;
}
.warn {
  color: var(--pv-error);
}
.ok {
  color: var(--pv-success);
}
</style>
