<script setup lang="ts">
/**
 * OKR 变更记录（O11）
 *
 * 20261010-chenweihua:本页是**只读**的全局留痕检索页 ——
 * beforeValue/afterValue 是 JSON 快照字符串，v3.1 明确「不做深解析」，
 * 所以这里只做「键名 + 值」的浅层展示，不 JSON.parse 成对象再回写，
 * 避免给前端一种「快照可以被程序改写」的错觉。
 */
import { computed, h, ref } from 'vue';
import { NTag } from 'naive-ui';
import { fetchChangeLogs, fetchKeyResults, fetchObjectives } from '@/service/api/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { formatDateTime } from '@/views/okr/utils/format';
import { OKR_SEMANTIC } from '@/views/okr/tokens';
import type { OkrChangeLog, OkrKeyResult, OkrObjective } from '@/types/api/okr';

const { data: logs, loading } = useOkrPage(fetchChangeLogs);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);

const view = ref<'timeline' | 'table'>('timeline');

/* ---------- 筛选 ---------- */

const TARGET_TYPE_OPTIONS = [
  { label: '目标 O', value: 'OBJECTIVE' },
  { label: 'KR', value: 'KEY_RESULT' },
  { label: '周期', value: 'CYCLE' },
  { label: '复盘', value: 'REVIEW' }
];

const targetType = ref<string>('ALL');
const operator = ref<string>('ALL');
const actionType = ref<string>('ALL');
const keyword = ref('');

/** 变更动作去重后作为筛选项（由 mock 现算，不写死） */
const actions = computed(() => Array.from(new Set((logs.value ?? []).map(l => l.action))));

const operators = computed(() => Array.from(new Set((logs.value ?? []).map(l => l.operatorName))));

const filteredLogs = computed(() => {
  const kw = keyword.value.trim();
  return (logs.value ?? []).filter(log => {
    if (targetType.value !== 'ALL' && log.targetType !== targetType.value) return false;
    if (operator.value !== 'ALL' && log.operatorName !== operator.value) return false;
    if (actionType.value !== 'ALL' && log.action !== actionType.value) return false;
    if (!kw) return true;
    return log.action.includes(kw) || entityName(log).includes(kw) || (log.reason ?? '').includes(kw);
  });
});

/* ---------- 统计 ---------- */

const totalCount = computed(() => filteredLogs.value.length);
const targetAdjustCount = computed(() => filteredLogs.value.filter(l => l.action.includes('目标值')).length);
const statusChangeCount = computed(
  () =>
    filteredLogs.value.filter(l => l.action.includes('状态') || l.action.includes('暂停') || l.action.includes('完成'))
      .length
);
const operatorCount = computed(() => new Set(filteredLogs.value.map(l => l.operatorName)).size);

/* ---------- 实体解析 ---------- */

function objectiveTitle(id: string): string {
  return (objectives.value ?? []).find((o: OkrObjective) => o.id === id)?.title ?? id;
}

function krTitle(id: string): string {
  return (krs.value ?? []).find((k: OkrKeyResult) => k.id === id)?.title ?? id;
}

/** 实体类型 → 中文名 + 跳转路径 */
const ENTITY_META: Record<string, { label: string; path: string }> = {
  OBJECTIVE: { label: '目标 O', path: '/okr/objective/detail' },
  KEY_RESULT: { label: 'KR', path: '/okr/key-result/detail' },
  CYCLE: { label: '周期', path: '/okr/cycle' },
  REVIEW: { label: '复盘', path: '/okr/review' },
  CHECKIN: { label: '打卡', path: '/okr/checkin' },
  BLOCKER: { label: '阻塞', path: '/okr/risk' },
  SCORE: { label: '评分', path: '/okr/score' }
};

function entityLabel(log: OkrChangeLog): string {
  return ENTITY_META[log.targetType]?.label ?? log.targetType;
}

function entityName(log: OkrChangeLog): string {
  if (log.targetType === 'OBJECTIVE') return objectiveTitle(log.targetId);
  if (log.targetType === 'KEY_RESULT') return krTitle(log.targetId);
  return log.targetId;
}

/* ---------- 快照浅解析（🔴 不做深解析） ---------- */

interface SnapshotPair {
  key: string;
  before: string;
  after: string;
}

/**
 * 把 '{"targetValue":350}' 拆成 [{ key, before, after }]
 * 20261010-chenweihua:只做「字符串 → 键值对」的一层拆解，
 * 不 JSON.parse 成对象参与业务计算（v3.1 要求快照仅供展示与回溯）。
 */
function parseSnapshot(log: OkrChangeLog): SnapshotPair[] {
  const before = parseFlat(log.beforeValue);
  const after = parseFlat(log.afterValue);
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]));
  return keys.map(key => ({ key, before: before[key] ?? '--', after: after[key] ?? '--' }));
}

function parseFlat(json?: string): Record<string, string> {
  if (!json) return {};
  const result: Record<string, string> = {};
  // 形如 {"k":"v","k2":123} —— 只取顶层键值，嵌套结构原样保留为字符串
  const pattern = /"([^"]+)"\s*:\s*("(?:[^"\\]|\\.)*"|[^,}]+)/g;
  let match = pattern.exec(json);
  while (match !== null) {
    result[match[1]] = match[2].replace(/^"|"$/g, '');
    match = pattern.exec(json);
  }
  return result;
}

/**
 * 动作 → 色点（PRD 的 create 绿 / target 橙 / kr 蓝 / status 紫 / close 红）
 *
 * 20261010-chenweihua:「删除」并入 close 红 ——
 * 删除与关闭/放弃在 OKR 里是同一类语义（实体退出有效集合），
 * 让它回落成中性信息色会让「谁把这条目标删了」在时间线上失去视觉重量。
 * 顺序不能调：先判「关闭/放弃/删除」再判「完成」，否则「删除后完成」类文案会被误判成紫色。
 */
function actionColor(action: string): string {
  if (action.includes('创建') || action.includes('登记')) return OKR_SEMANTIC.success;
  if (action.includes('目标值') || action.includes('权重')) return OKR_SEMANTIC.warning;
  if (action.includes('关闭') || action.includes('放弃') || action.includes('删除')) return OKR_SEMANTIC.danger;
  if (action.includes('状态') || action.includes('暂停') || action.includes('完成')) return 'var(--okr-chart-2)';
  return OKR_SEMANTIC.info;
}

/* ---------- 表格视图 ---------- */

const columns = computed(() => [
  { title: '时间', key: 'createTime', width: 150, render: (row: OkrChangeLog) => formatDateTime(row.createTime) },
  { title: '实体类型', key: 'targetType', width: 100, render: (row: OkrChangeLog) => entityLabel(row) },
  {
    title: '实体',
    key: 'targetId',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (row: OkrChangeLog) => entityName(row)
  },
  { title: '变更类型', key: 'action', width: 140 },
  {
    title: '变更前',
    key: 'before',
    minWidth: 140,
    render: (row: OkrChangeLog) => h('span', { class: 'okr-page__before' }, row.beforeValue ?? '--')
  },
  {
    title: '变更后',
    key: 'after',
    minWidth: 140,
    render: (row: OkrChangeLog) => h('span', { class: 'okr-page__after' }, row.afterValue ?? '--')
  },
  { title: '操作人', key: 'operatorName', width: 90 },
  {
    title: '原因',
    key: 'reason',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row: OkrChangeLog) => row.reason ?? '--'
  }
]);
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">变更记录</h1>
        <p class="okr-page__desc">目标与关键结果的全量变更留痕，不可编辑</p>
      </div>
      <NSpace>
        <NRadioGroup v-model:value="view" size="small">
          <NRadioButton value="timeline">时间线</NRadioButton>
          <NRadioButton value="table">表格</NRadioButton>
        </NRadioGroup>
        <NButton size="small" disabled>导出（P2）</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="变更总数" :value="String(totalCount)" />
      <StatCard label="目标值调整" :value="String(targetAdjustCount)" accent="var(--okr-warning)" />
      <StatCard label="状态变更" :value="String(statusChangeCount)" accent="var(--okr-chart-2)" />
      <StatCard label="涉及人数" :value="String(operatorCount)" />
    </section>

    <SectionCard title="筛选" subtitle="留痕只读，筛选仅影响本页视图">
      <NSpace :size="8">
        <NSelect
          v-model:value="targetType"
          size="small"
          class="okr-page__select"
          :options="[{ label: '全部实体', value: 'ALL' }, ...TARGET_TYPE_OPTIONS]"
        />
        <NSelect
          v-model:value="operator"
          size="small"
          class="okr-page__select"
          :options="[{ label: '全部操作人', value: 'ALL' }, ...operators.map(o => ({ label: o, value: o }))]"
        />
        <NSelect
          v-model:value="actionType"
          size="small"
          class="okr-page__select"
          :options="[{ label: '全部变更类型', value: 'ALL' }, ...actions.map(a => ({ label: a, value: a }))]"
        />
        <NInput
          v-model:value="keyword"
          size="small"
          class="okr-page__search"
          placeholder="搜索动作 / 实体 / 原因"
          clearable
        />
      </NSpace>
    </SectionCard>

    <SectionCard
      v-if="view === 'timeline'"
      title="变更时间线"
      :subtitle="`共 ${filteredLogs.length} 条`"
      :loading="loading"
    >
      <ul v-if="filteredLogs.length" class="okr-page__timeline">
        <li v-for="log in filteredLogs" :key="log.id" class="okr-page__log">
          <i class="okr-page__log-dot" :style="{ background: actionColor(log.action) }" />
          <div class="okr-page__log-main">
            <p class="okr-page__log-head">
              <span class="okr-page__log-action">{{ log.action }}</span>
              <NTag size="tiny" :bordered="false">{{ entityLabel(log) }}</NTag>
              <span class="okr-page__log-entity">{{ entityName(log) }}</span>
            </p>
            <div v-if="parseSnapshot(log).length" class="okr-page__log-diff">
              <div v-for="pair in parseSnapshot(log)" :key="pair.key" class="okr-page__log-diff-row">
                <span class="okr-page__log-key">{{ pair.key }}</span>
                <span class="okr-page__before">{{ pair.before }}</span>
                <span class="okr-page__arrow">→</span>
                <span class="okr-page__after">{{ pair.after }}</span>
              </div>
            </div>
            <p class="okr-page__log-meta">{{ log.operatorName }} · {{ formatDateTime(log.createTime) }}</p>
            <blockquote v-if="log.reason" class="okr-page__log-reason">{{ log.reason }}</blockquote>
          </div>
        </li>
      </ul>
      <NEmpty v-else-if="!loading" description="所选条件下没有变更记录" size="small" />
    </SectionCard>

    <SectionCard v-else title="变更表格" :loading="loading">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="filteredLogs"
        :pagination="{ pageSize: 10 }"
        :row-props="(row: OkrChangeLog) => ({ style: 'cursor: pointer' })"
      />
    </SectionCard>

    <SectionCard title="留痕说明">
      <ul class="okr-page__notes">
        <li>变更记录一经写入不可编辑；如有异议需通过新的变更操作修正，历史留痕保留。</li>
        <li>关键字段（目标值、截止日期、权重、状态）变更时必须填写变更原因。</li>
        <li>🔴 任务与项目进度变化不写入本表 —— 它们不是 OKR 目标的变更（v3.1 §1.3）。</li>
      </ul>
      <template #footer>
        <NSpace :size="8">
          <StatusBadge status="ARCHIVED" size="tiny" />
          <span class="okr-page__note-text">归档周期的目标同样保留完整留痕，不可清理。</span>
        </NSpace>
      </template>
    </SectionCard>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  background: var(--okr-bg);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-page__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-page__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__select {
  width: 180px;
}

.okr-page__search {
  width: 240px;
}

.okr-page__timeline {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-page__log {
  display: flex;
  gap: 12px;
}

.okr-page__log-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 6px;
  flex: none;
}

.okr-page__log-main {
  min-width: 0;
  flex: 1;
}

.okr-page__log-head {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  margin: 0;
}

.okr-page__log-action {
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-page__log-entity {
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__log-diff {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 6px 0;
}

.okr-page__log-diff-row {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  font-size: 13px;
}

.okr-page__log-key {
  min-width: 96px;
  color: var(--okr-text-tertiary);
  font-size: 12px;
}

.okr-page__before {
  color: var(--okr-text-tertiary);
  text-decoration: line-through;
}

.okr-page__arrow {
  color: var(--okr-text-tertiary);
}

.okr-page__after {
  color: var(--okr-text);
  font-weight: 500;
}

.okr-page__log-meta {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-page__log-reason {
  margin: 6px 0 0;
  padding: 8px 12px;
  background: var(--okr-surface-muted);
  border-radius: var(--okr-radius-control);
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-secondary);
}

.okr-page__notes {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 22px;
  color: var(--okr-text-secondary);
}

.okr-page__note-text {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
