<script setup lang="ts">
/**
 * OKR · 评分表（按目标分组，从评分页抽离以守住页面 500 行）
 *
 * 20261106-chenweihua：组件只 emit 动作，不碰写接口（模块规范 #4：编排留在页面）。
 * 三处口径纠正：
 * 1. 🔴 分值一律 0-1（`ScoringEngine` 夹在 [0,1]），旧界面按 0-100 输入再 /100，
 *    还挂着「0.9~1.1 超额 / >1.1 复核」两档**后端不存在**的区间；
 *    现在档位只用后端 `scoreLevel`（≥0.7 达标 / ≥0.4 基本达标 / <0.4 未达标）。
 * 2. O 得分取后端 `objectiveSummary`（Σ(生效分×权重)/Σ权重），不在前端再算一套。
 * 3. 「未落库」的 KR 也出行并给「落库建议分」按钮 —— 后端 sheet 把它们剔除了，
 *    旧页面因此连待评分的 KR 都看不到。
 */
import { computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NInput, NInputNumber } from 'naive-ui';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import { PLACEHOLDER, formatScore, formatScoreLevel, formatWeight, scoreLevelColor } from '@/views/okr/utils/format';
import { scoreLevelOf } from '@/views/okr/utils/score';
import { canFinalizeScore, finalizeBlockReason, isAdjustedScore } from '@/views/okr/utils/scoreSheet';
import type { ScoreGroupView, ScoreRowState, ScoreRowView } from '@/views/okr/utils/scoreSheet';

const props = withDefaults(
  defineProps<{
    /** 按目标分组的评分行 */
    groups: ScoreGroupView[];
    /** 后端 `GET /okr/score/objectiveSummary`：目标 id → 加权分（0-1） */
    objectiveScores?: Record<string, number>;
    loading?: boolean;
  }>(),
  { objectiveScores: () => ({}), loading: false }
);

const emit = defineEmits<{
  (e: 'saveSuggest', keyResultId: string): void;
  (e: 'finalize', payload: { scoreId: string; finalScore: number; adjustReason: string }): void;
  (e: 'lock', scoreId: string): void;
}>();

const STATE_LABEL: Record<ScoreRowState, string> = {
  unsaved: '未落库',
  pending: '待定稿',
  finalized: '已定稿',
  locked: '已锁定'
};

/** 状态配色复用页面已有的四档 pill */
const STATE_TONE: Record<ScoreRowState, 'danger' | 'muted' | 'success' | 'deep'> = {
  unsaved: 'muted',
  pending: 'danger',
  finalized: 'success',
  locked: 'deep'
};

/**
 * 输入值单独放一份 record，不写回视图行 ——
 * 视图行是 computed 产物，每次重算都是新对象，写进去的值会在下次重算时丢失。
 */
const inputs = ref<Record<string, number | null>>({});
const reasons = ref<Record<string, string>>({});

/** 默认填当前生效值：已定稿用定稿分，否则用建议分；都没有则空着让人填 */
function valueOf(row: ScoreRowView): number | null {
  const local = inputs.value[row.keyResultId];
  if (local !== undefined) return local;
  return row.final ?? row.suggest;
}

function reasonOf(row: ScoreRowView): string {
  return reasons.value[row.keyResultId] ?? row.adjustReason ?? '';
}

function setValue(keyResultId: string, value: number | null): void {
  inputs.value = { ...inputs.value, [keyResultId]: value };
}

function setReason(keyResultId: string, value: string): void {
  reasons.value = { ...reasons.value, [keyResultId]: value };
}

/** 编辑区是否可用：锁定是终态，未落库没有主键可写 */
function editable(row: ScoreRowView): boolean {
  return !row.locked && row.scoreId !== null;
}

function submit(row: ScoreRowView): void {
  const value = valueOf(row);
  if (row.scoreId === null || !canFinalizeScore(row, value, reasonOf(row))) return;
  emit('finalize', {
    scoreId: row.scoreId,
    finalScore: value as number,
    adjustReason: isAdjustedScore(row, value) ? reasonOf(row).trim() : ''
  });
}

/** 未落库且引擎未出分 → 落库只会留下一条没分的记录，先把按钮按住并说明原因 */
function saveBlockReason(row: ScoreRowView): string {
  if (row.locked) return '评分已锁定，后端不允许重算';
  if (row.state !== 'unsaved' && row.state !== 'pending') return '';
  if (row.suggest === null) return '引擎未出分（没打卡或基线不可算），先补数据';
  return '';
}

function save(row: ScoreRowView): void {
  if (saveBlockReason(row)) return;
  emit('saveSuggest', row.keyResultId);
}

function objectiveScoreText(objectiveId: string): string {
  const value = props.objectiveScores[objectiveId];
  if (value === undefined) return PLACEHOLDER;
  return `${formatScore(value)} · ${formatScoreLevel(scoreLevelOf(value))}`;
}

const columns = computed<DataTableColumns<ScoreRowView>>(() => [
  {
    title: '关键结果',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', { class: 'okr-score-sheet__kr' }, [
        h(OkrTitleLink, { id: row.keyResultId, label: row.title, type: 'kr' }),
        row.ownerName ? h('span', { class: 'okr-score-sheet__owner' }, row.ownerName) : null
      ])
  },
  { title: '权重', key: 'weight', width: 70, render: row => formatWeight(row.weight) },
  {
    title: '达成度',
    key: 'achievement',
    width: 150,
    render: row => h(KrWeightBar, { weight: row.weight, achievement: row.achievement, compact: true })
  },
  {
    title: '建议分',
    key: 'suggest',
    width: 110,
    align: 'right',
    render: row =>
      h('span', { class: 'okr-score-sheet__suggest' }, [
        formatScore(row.suggest),
        row.stale
          ? h('em', { class: 'okr-score-sheet__stale', title: 'KR 已更新，建议分与落库值不一致' }, '过期')
          : null
      ])
  },
  {
    title: '定稿分（0-1）',
    key: 'final',
    width: 140,
    render: row =>
      editable(row)
        ? h(NInputNumber, {
            value: valueOf(row),
            size: 'small',
            min: 0,
            max: 1,
            step: 0.01,
            'onUpdate:value': (value: number | null) => setValue(row.keyResultId, value)
          })
        : h('span', { class: 'okr-page__readonly' }, formatScore(row.final))
  },
  {
    title: '生效分',
    key: 'effective',
    width: 90,
    align: 'right',
    render: row => formatScore(row.effective)
  },
  {
    title: '档位',
    key: 'level',
    width: 90,
    render: row =>
      row.level === null
        ? h('span', { class: 'okr-page__readonly' }, '未评分')
        : h('span', { style: { color: scoreLevelColor(row.level) } }, formatScoreLevel(row.level))
  },
  {
    title: '改分原因',
    key: 'reason',
    width: 200,
    render: row =>
      editable(row)
        ? h(NInput, {
            size: 'small',
            value: reasonOf(row),
            placeholder: isAdjustedScore(row, valueOf(row)) ? '与建议分不一致，必填' : '未改分可不填',
            'onUpdate:value': (value: string) => setReason(row.keyResultId, value)
          })
        : h('span', { class: 'okr-page__readonly' }, row.adjustReason || PLACEHOLDER)
  },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render: row =>
      h(
        'span',
        { class: `okr-page__group-zone okr-page__group-zone--${STATE_TONE[row.state]}` },
        STATE_LABEL[row.state]
      )
  },
  {
    title: '操作',
    key: 'action',
    width: 210,
    render: row => {
      const value = valueOf(row);
      const reason = reasonOf(row);
      const blocked = saveBlockReason(row);
      const buttons = [];
      if (row.state === 'unsaved' || (row.state === 'pending' && !row.locked)) {
        buttons.push(
          h(
            NButton,
            {
              size: 'tiny',
              text: true,
              disabled: Boolean(blocked),
              title: blocked || '按引擎口径落库建议分（已有记录则重算）',
              onClick: () => save(row)
            },
            { default: () => (row.state === 'unsaved' ? '落库建议分' : '重算建议分') }
          )
        );
      }
      if (row.scoreId !== null && !row.locked) {
        const reason2 = finalizeBlockReason(row, value, reason);
        buttons.push(
          h(
            NButton,
            {
              size: 'tiny',
              text: true,
              type: 'primary',
              disabled: !canFinalizeScore(row, value, reason),
              title: reason2,
              onClick: () => submit(row)
            },
            { default: () => (row.final === null ? '确认定稿' : '更新定稿分') }
          )
        );
      }
      if (row.state === 'finalized') {
        buttons.push(
          h(
            NButton,
            {
              size: 'tiny',
              text: true,
              title: '锁定是终态：考核结果归档，后端不提供解锁',
              onClick: () => row.scoreId !== null && emit('lock', row.scoreId)
            },
            { default: () => '锁定' }
          )
        );
      }
      if (!buttons.length) return h('span', { class: 'okr-page__readonly' }, row.locked ? '已归档' : PLACEHOLDER);
      return h('div', { class: 'okr-score-sheet__actions' }, buttons);
    }
  }
]);

/** 组内「还没走完结算」的行数：未落库 + 待定稿，页面与组头都用它催办 */
const pendingByGroup = computed(() =>
  props.groups.map(group => group.rows.filter(row => row.state === 'unsaved' || row.state === 'pending').length)
);
</script>

<template>
  <div class="okr-score-sheet">
    <div v-for="(group, index) in groups" :key="group.objectiveId" class="okr-page__group">
      <header class="okr-page__group-head">
        <OkrTitleLink
          v-if="group.matched"
          :id="group.objectiveId"
          :label="group.title"
          link-class="okr-page__group-title"
        />
        <span
          v-else
          class="okr-page__group-title okr-score-sheet__unmatched"
          :title="`目标接口没返回 id ${group.objectiveId}`"
        >
          {{ group.title }}
        </span>
        <span class="okr-page__group-meta">
          负责人 {{ group.ownerName ?? PLACEHOLDER }} · 权重
          {{ group.weight === null ? PLACEHOLDER : formatWeight(group.weight) }} · 待处理 {{ pendingByGroup[index] }} 条
        </span>
        <span class="okr-page__group-score">O 得分 {{ objectiveScoreText(group.objectiveId) }}</span>
      </header>

      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="group.rows"
        :row-key="row => row.keyResultId"
      />
    </div>
    <NEmpty v-if="!groups.length && !loading" description="当前周期没有可评分的关键结果" size="small" />
  </div>
</template>

<style scoped>
.okr-score-sheet {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-score-sheet__kr {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.okr-score-sheet__owner {
  font-size: 11px;
  color: var(--okr-text-tertiary);
}

.okr-score-sheet__suggest {
  font-variant-numeric: tabular-nums;
}

.okr-score-sheet__stale {
  margin-left: 4px;
  padding: 0 4px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-warning-subtle);
  color: var(--okr-warning);
  font-size: 11px;
  font-style: normal;
}

.okr-score-sheet__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--okr-space-inline);
}

.okr-score-sheet__unmatched {
  color: var(--okr-warning);
}
</style>
