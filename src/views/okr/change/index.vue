<script setup lang="ts">
/**
 * OKR 变更记录（O11）
 *
 * 20261106-chenweihua：本页改为对接真实留痕接口，六处纠错——
 * 1. 🔴 原因字段是 `changeReason`，不是 `reason`。旧模板读 `log.reason` 恒为 undefined，
 *    「变更原因」整列显示 `--`，而这恰好是 v3.1 要求「关键字段变更必填」的那一列。
 * 2. 🔴 动作与对象类型都是后端封闭枚举的 **code**（`update` / `key_result`…），
 *    旧页面按中文文案 `action.includes('目标值')` 计数与配色：中文在 `changeReason` 里，
 *    `action` 里根本没有，于是四个统计卡恒为 0、色点全是中性灰。
 * 3. 前后值按后端的两条编码分别解析（字段级=标量 JSON，新建/删除=整对象快照），
 *    解析逻辑抽到 `utils/changeLog.ts` 单测；旧的自制正则扫不到裸标量，
 *    「改了目标值」这类最该看的记录在界面上是空的。
 * 4. `operatorName` 可空（无登录态记「系统」，历史脏行仍可能为 null），操作人下拉只列非空值。
 * 5. 去掉「导出（P2）」这个 disabled 死按钮与页脚的 `ARCHIVED` 徽章——
 *    界面承诺了后端没有的能力，比缺这个能力更糟。
 * 6. 补上加载失败提示：留痕页静默显示空列表，等于把「接口挂了」说成「这个周期没变更」。
 */
import { computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { fetchChangeLogs, fetchCycles, fetchKeyResults, fetchObjectives } from '@/service/api/okr';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import {
  buildChangeDiff,
  changeActionColor,
  changeActionLabel,
  changeEntityName,
  changeReasonText,
  changeSearchText,
  changeTargetLabel,
  countStatusChanges,
  countTargetValueChanges,
  uniqueOperators
} from '@/views/okr/utils/changeLog';
import { PLACEHOLDER, formatDateTime } from '@/views/okr/utils/format';
import { OKR_COLOR } from '@/views/okr/tokens';
import { CHANGE_ACTION_LABEL, CHANGE_TARGET_LABEL } from '@/types/api/okr';
import type { OkrChangeLog } from '@/types/api/okr';

const { data: logs, loading, error } = useOkrPage(fetchChangeLogs);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: cycles } = useOkrPage(fetchCycles);

const ALL = 'ALL';

const view = ref<'timeline' | 'table'>('timeline');
const targetType = ref<string>(ALL);
const action = ref<string>(ALL);
const operator = ref<string>(ALL);
const keyword = ref('');

/* ---------- 实体字典：id → 业务名称 ---------- */

/**
 * 目标 / KR / 周期的 id 都是雪花 ID，跨类型不会撞号，因此合成一张表查。
 * 删除类留痕的实体不在这张表里，由 `changeEntityName` 回落到快照标题与 ID。
 */
const nameById = computed(() => {
  const map = new Map<string, string>();
  (objectives.value ?? []).forEach(item => map.set(item.id, item.title));
  (krs.value ?? []).forEach(item => map.set(item.id, item.title));
  (cycles.value ?? []).forEach(item => map.set(item.id, item.cycleName));
  return map;
});

/* ---------- 筛选 ---------- */

const targetOptions = [
  { label: '全部对象', value: ALL },
  ...Object.entries(CHANGE_TARGET_LABEL).map(([value, label]) => ({ value, label }))
];

const actionOptions = [
  { label: '全部动作', value: ALL },
  ...Object.entries(CHANGE_ACTION_LABEL).map(([value, label]) => ({ value, label }))
];

const operatorOptions = computed(() => [
  { label: '全部操作人', value: ALL },
  ...uniqueOperators(logs.value ?? []).map(name => ({ label: name, value: name }))
]);

/** NSelect 抛出的 value 联合类型比这里用到的宽，统一收成字符串码 */
function pickCode(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ALL;
}

function setTargetType(value: unknown): void {
  targetType.value = pickCode(value);
}

function setAction(value: unknown): void {
  action.value = pickCode(value);
}

function setOperator(value: unknown): void {
  operator.value = pickCode(value);
}

function setKeyword(value: string): void {
  keyword.value = value;
}

function setView(value: string | number | boolean): void {
  view.value = value === 'table' ? 'table' : 'timeline';
}

function entityNameOf(log: OkrChangeLog): string {
  return changeEntityName(log, nameById.value);
}

const filteredLogs = computed(() => {
  const kw = keyword.value.trim();
  return (logs.value ?? []).filter(log => {
    if (targetType.value !== ALL && log.targetType !== targetType.value) return false;
    if (action.value !== ALL && log.action !== action.value) return false;
    if (operator.value !== ALL && log.operatorName !== operator.value) return false;
    if (!kw) return true;
    return changeSearchText(log, entityNameOf(log)).includes(kw);
  });
});

/* ---------- 统计 ---------- */

const totalCount = computed(() => filteredLogs.value.length);
const targetAdjustCount = computed(() => countTargetValueChanges(filteredLogs.value));
const statusChangeCount = computed(() => countStatusChanges(filteredLogs.value));
const operatorCount = computed(() => uniqueOperators(filteredLogs.value).length);

/* ---------- 时间线：整对象快照的展开/收起 ---------- */

/** 一条新建快照有十几个字段，默认只显示前若干项，其余靠真实按钮展开（不是「查看更多」假链接） */
const DIFF_LIMIT = 6;
const expanded = ref<Record<string, boolean>>({});

function toggleExpanded(id: string): void {
  expanded.value = { ...expanded.value, [id]: !expanded.value[id] };
}

function visibleDiffs(log: OkrChangeLog) {
  const diffs = buildChangeDiff(log);
  return expanded.value[log.id] ? diffs : diffs.slice(0, DIFF_LIMIT);
}

function hiddenDiffCount(log: OkrChangeLog): number {
  return buildChangeDiff(log).length - DIFF_LIMIT;
}

/** 该留痕的实体是否可点进详情页（周期/评分/阻塞没有对应详情页） */
function detailLinkType(log: OkrChangeLog): 'objective' | 'kr' | null {
  if (log.targetType === 'objective') return 'objective';
  if (log.targetType === 'key_result') return 'kr';
  return null;
}

/* ---------- 表格视图 ---------- */

/** 变更内容在表格里合成一列：字段级一行，整对象快照最多三行 + tooltip 全文 */
function diffLines(log: OkrChangeLog): string[] {
  return buildChangeDiff(log)
    .slice(0, 3)
    .map(diff => `${diff.label}：${diff.before} → ${diff.after}`);
}

function diffText(log: OkrChangeLog): string {
  const lines = diffLines(log);
  const rest = buildChangeDiff(log).length - lines.length;
  return rest > 0 ? `${lines.join('\n')}…（共 ${lines.length + rest} 项）` : lines.join('\n');
}

function renderEntity(row: OkrChangeLog) {
  const name = entityNameOf(row);
  const linkType = detailLinkType(row);
  if (!linkType) return name;
  return h(OkrTitleLink, { id: row.targetId, label: name, type: linkType });
}

const columns = computed(() => [
  { title: '时间', key: 'createTime', width: 140, render: (row: OkrChangeLog) => formatDateTime(row.createTime) },
  { title: '对象', key: 'targetType', width: 90, render: (row: OkrChangeLog) => changeTargetLabel(row.targetType) },
  { title: '实体', key: 'targetId', minWidth: 160, render: (row: OkrChangeLog) => renderEntity(row) },
  {
    title: '动作',
    key: 'action',
    width: 96,
    render: (row: OkrChangeLog) =>
      h(
        NTag,
        {
          size: 'tiny',
          bordered: false,
          color: { color: changeActionColor(row.action), borderColor: 'transparent', textColor: OKR_COLOR.textInverse }
        },
        changeActionLabel(row.action)
      )
  },
  {
    title: '变更内容',
    key: 'diff',
    minWidth: 240,
    render: (row: OkrChangeLog) =>
      h(
        'div',
        { class: 'okr-page__cell-diff', title: diffText(row) },
        diffLines(row).map(line => h('div', { key: line }, line))
      )
  },
  { title: '操作人', key: 'operatorName', width: 90, render: (row: OkrChangeLog) => row.operatorName ?? PLACEHOLDER },
  {
    title: '变更原因',
    key: 'changeReason',
    minWidth: 200,
    render: (row: OkrChangeLog) =>
      h('div', { class: 'okr-page__cell-reason', title: changeReasonText(row) }, changeReasonText(row))
  }
]);
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">变更记录</h1>
        <p class="okr-page__desc">目标、KR、周期、评分与阻塞的全量变更留痕，本页只读</p>
      </div>
      <NRadioGroup :value="view" size="small" @update:value="setView">
        <NRadioButton value="timeline">时间线</NRadioButton>
        <NRadioButton value="table">表格</NRadioButton>
      </NRadioGroup>
    </header>

    <NAlert v-if="error" type="error" title="留痕加载失败">{{ error }}</NAlert>

    <section class="okr-page__stats">
      <StatCard label="变更总数" :value="String(totalCount)" />
      <StatCard label="目标值调整" :value="String(targetAdjustCount)" accent="var(--okr-warning)" />
      <StatCard label="状态与退场" :value="String(statusChangeCount)" accent="var(--okr-chart-2)" />
      <StatCard label="涉及人数" :value="String(operatorCount)" />
    </section>

    <SectionCard title="筛选" subtitle="留痕只读，筛选仅影响本页视图">
      <NSpace :size="8" wrap>
        <NSelect
          :value="targetType"
          size="small"
          class="okr-page__select"
          :options="targetOptions"
          @update:value="setTargetType"
        />
        <NSelect
          :value="action"
          size="small"
          class="okr-page__select"
          :options="actionOptions"
          @update:value="setAction"
        />
        <NSelect
          :value="operator"
          size="small"
          class="okr-page__select"
          :options="operatorOptions"
          @update:value="setOperator"
        />
        <NInput
          :value="keyword"
          size="small"
          class="okr-page__search"
          placeholder="搜索实体 / 字段 / 前后值 / 原因"
          clearable
          @update:value="setKeyword"
        />
      </NSpace>
    </SectionCard>

    <SectionCard
      v-if="view === 'timeline'"
      title="变更时间线"
      :subtitle="`共 ${totalCount} 条，按发生时间倒序`"
      :loading="loading"
    >
      <ul v-if="filteredLogs.length" class="okr-page__timeline">
        <li v-for="log in filteredLogs" :key="log.id" class="okr-page__log">
          <i class="okr-page__log-dot" :style="{ background: changeActionColor(log.action) }" />
          <div class="okr-page__log-main">
            <p class="okr-page__log-head">
              <span class="okr-page__log-action">{{ changeActionLabel(log.action) }}</span>
              <NTag size="tiny" :bordered="false">{{ changeTargetLabel(log.targetType) }}</NTag>
              <OkrTitleLink
                v-if="detailLinkType(log)"
                :id="log.targetId"
                :label="entityNameOf(log)"
                :type="detailLinkType(log) || 'objective'"
                link-class="okr-page__log-entity"
              />
              <span v-else class="okr-page__log-entity">{{ entityNameOf(log) }}</span>
            </p>

            <div v-if="visibleDiffs(log).length" class="okr-page__log-diff">
              <div v-for="diff in visibleDiffs(log)" :key="diff.field" class="okr-page__log-diff-row">
                <span class="okr-page__log-key">{{ diff.label }}</span>
                <span class="okr-page__before">{{ diff.before }}</span>
                <span class="okr-page__arrow">→</span>
                <span class="okr-page__after">{{ diff.after }}</span>
              </div>
              <NButton
                v-if="hiddenDiffCount(log) > 0"
                text
                size="tiny"
                class="okr-page__log-more"
                @click="toggleExpanded(log.id)"
              >
                {{ expanded[log.id] ? '收起' : `展开其余 ${hiddenDiffCount(log)} 个字段` }}
              </NButton>
            </div>

            <p class="okr-page__log-meta">
              {{ log.operatorName ?? PLACEHOLDER }} · {{ formatDateTime(log.createTime) }}
            </p>
            <blockquote v-if="log.changeReason" class="okr-page__log-reason">{{ log.changeReason }}</blockquote>
          </div>
        </li>
      </ul>
      <EmptyState v-else-if="!loading" description="所选条件下没有变更记录" size="small" />
    </SectionCard>

    <SectionCard v-else title="变更表格" :loading="loading">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="filteredLogs"
        :pagination="{ pageSize: 10 }"
      />
    </SectionCard>

    <SectionCard title="留痕说明">
      <ul class="okr-page__notes">
        <li>变更记录一经写入不可编辑；如有异议需通过新的变更操作修正，历史留痕保留。</li>
        <li>
          一次编辑改了几个字段就记几条，所以「同时改了目标值和权重」在时间线上是相邻的两条，而不是一条整对象快照。
        </li>
        <li>
          🔴 进度（progress / currentValue）与 KR 分数不进字段级留痕 —— 它们只由打卡链路写入，逐周记录在打卡页；
          混进编辑留痕会让「有没有人手改过进度」这条红线无法自证。
        </li>
        <li>新建与删除记的是整对象快照，因此展开的是该对象当时的全部字段（两侧都为空的字段不列）。</li>
        <li>定时任务与免登写入的操作人记为「系统」，不伪造某个具体的人。</li>
      </ul>
    </SectionCard>
  </div>
</template>

<!-- 页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
