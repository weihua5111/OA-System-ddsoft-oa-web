<script setup lang="ts">
/**
 * OKR 评分结算（O10）
 *
 * 20261010-chenweihua:
 * - 🔴 两阶段定稿（v3.1 §M6）：评分引擎给suggestScore，周期末人工确认写 finalScore。
 *   页面把两者分列展示且建议分用灰色只读标签，避免「人工分被当成自动分」的误解；
 * - 🔴 目标区不奖不罚（0.7~0.9 系数 1.0）在本页显式画成规则卡 ——
 *   这是整套评分最容易被误读的一条，必须让人看得见；
 * - 定稿只改本地 state（团队决策 #4），locked 的记录连输入框都不给。
 */
import { computed, h, ref } from 'vue';
// 20261010-chenweihua:表格列用 render（h()）定义，模板自动按需导入管不到这几个组件，
// 故显式 import；模板里直接写的 N* 组件仍不手动 import。
import { NButton, NInput, NInputNumber } from 'naive-ui';
import { fetchKeyResults, fetchObjectives, fetchScoreSheet, fetchTeams } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcObjectiveScore, calcProgress } from '@/views/okr/utils/score';
import { buildMiniBars } from '@/views/okr/utils/geometry';
import { OKR_ACCENT, OKR_SEMANTIC } from '@/views/okr/tokens';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import type { OkrKeyResult, OkrObjective, OkrScoreSheetRow, OkrTeam } from '@/types/api/okr';

const store = useOkrStore();

const { data: sheet, loading } = useOkrPage(query => fetchScoreSheet({ cycleId: query.cycleId ?? store.cycleId }));
const { data: krs } = useOkrPage(fetchKeyResults);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: teams } = useOkrPage(() => fetchTeams());

/**
 * 🔴 周期名以数据层回传的 cycleName 为准，不拿 store.cycleId 自己查。
 * 评分表现在按周期过滤，store 只是「用户想看哪个」的意图；一旦筛选态与实际返回的
 * 周期不一致（比如后端把周期判定挪到了服务端），页面就会显示一个与表格内容无关的周期名，
 * 用户据此判断「这批分是哪个周期的」就会判错。
 */
const cycleName = computed(() => sheet.value?.cycleName ?? '当前周期');

/**
 * 🔴 本地定稿覆盖：keyResultId → { finalScore, adjustReason }，不改 fetch 回来的行对象。
 * sheet 行的主键是 keyResultId（后端 record 就只有这个键），不再有独立的 scoreId。
 */
const localFinal = ref<Record<string, { finalScore: number; adjustReason: string }>>({});

/** 展示用评分行：本地已定稿的优先 */
const displayRows = computed<OkrScoreSheetRow[]>(() =>
  (sheet.value?.rows ?? []).map(row => {
    const local = localFinal.value[row.keyResultId];
    if (!local) return row;
    return {
      ...row,
      finalScore: local.finalScore,
      effectiveScore: local.finalScore,
      finalized: true,
      adjustReason: local.adjustReason
    };
  })
);

/** KR ID → KR（仅为算达成度进度条，标题/权重已由 sheet 拍平） */
const krMap = computed<Record<string, OkrKeyResult>>(() => {
  const map: Record<string, OkrKeyResult> = {};
  (krs.value ?? []).forEach(kr => {
    map[kr.id] = kr;
  });
  return map;
});

/**
 * 按 id 取 KR。
 * 20261010-chenweihua:模板里用 krMap.value[id] 直接下标会让 TS 报隐式 any
 * （Record 的键虽是 string，取值结果被推断成 any），包一层给出明确的 `| null` 返回类型。
 */
function krOf(id: string): OkrKeyResult | null {
  return krMap.value[id] ?? null;
}

function percent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

/* ---------- 评分总览 ---------- */

const pendingCount = computed(() => displayRows.value.filter(s => !s.finalized).length);
const finalizedCount = computed(() => displayRows.value.filter(s => s.finalized).length);

/** 本部门平均分（0-100）：用生效分，与后端 effectiveScore 口径一致 */
function effectiveScore(row: OkrScoreSheetRow): number {
  return row.effectiveScore * 100;
}

const deptAvg = computed(() => {
  if (!displayRows.value.length) return 0;
  return displayRows.value.reduce((sum, s) => sum + effectiveScore(s), 0) / displayRows.value.length;
});

/** 建议分与最终分平均偏差（百分点），只统计已定稿的 */
const avgBias = computed(() => {
  const finalized = displayRows.value.filter(s => s.finalized);
  if (!finalized.length) return 0;
  const bias = finalized.reduce((sum, s) => sum + ((s.finalScore ?? 0) - s.suggestScore) * 100, 0) / finalized.length;
  return Math.abs(bias);
});

/**
 * 20261104-chenweihua:近 N 周期均分 —— 无历史周期数据时返回空数组，
 * 模板 v-if 隐藏迷你图，不再回推假数据。
 */
const trendSeries = computed(() => {
  // 暂无跨周期历史数据接口，等后端补 /okr/score/trend 后接入
  return [] as number[];
});

const trendBars = computed(() =>
  trendSeries.value.length ? buildMiniBars({ data: trendSeries.value, width: 120, height: 32, gap: 6 }) : []
);

/* ---------- 目标分组 ---------- */

/**
 * 🔴 输入框值单独放一份 record（key = keyResultId），不写回 displayRows ——
 * displayRows 是 computed 产物，每次重算都是新对象，写进去的值会在下次重算时丢失。
 */
const inputScores = ref<Record<string, number>>({});
const inputReasons = ref<Record<string, string>>({});

const groupedRows = computed(() => {
  const groups: { objective: OkrObjective; rows: OkrScoreSheetRow[] }[] = [];
  displayRows.value.forEach(row => {
    const objective = (objectives.value ?? []).find(o => o.id === row.objectiveId);
    if (!objective) return;
    const exist = groups.find(g => g.objective.id === objective.id);
    if (exist) exist.rows.push(row);
    else groups.push({ objective, rows: [row] });
  });
  return groups;
});

/** 某行输入框当前值：本地优先，未填则用已定稿分或空 */
function inputOf(row: OkrScoreSheetRow): number | null {
  const local = inputScores.value[row.keyResultId];
  if (local !== undefined) return local;
  return row.finalized ? (row.finalScore ?? 0) * 100 : null;
}

function reasonOf(row: OkrScoreSheetRow): string {
  return inputReasons.value[row.keyResultId] ?? row.adjustReason ?? '';
}

/** 目标级加权得分（0-100），用输入框当前值现算（不落库） */
function objectiveScore(rows: OkrScoreSheetRow[]): number {
  const scorable = rows
    .filter(row => inputOf(row) !== null)
    .map(row => ({
      weight: row.weight,
      // 评分口径下 KR 最终分即达成度×100，故用 0→100 的虚拟基线代入
      startValue: 0,
      targetValue: 100,
      currentValue: inputOf(row) ?? 0
    }));
  if (!scorable.length) return 0;
  return calcObjectiveScore(scorable) * 100;
}

/** 🔴 目标区判定（与 ScoreFinalize 的 zoneText 口径一致） */
function zoneOf(score: number): { text: string; tone: 'danger' | 'muted' | 'success' | 'deep' } {
  if (score < 70) return { text: '不足 0.7 · 需说明扣分原因', tone: 'danger' };
  if (score <= 90) return { text: '0.7 ~ 0.9 · 不奖不罚', tone: 'muted' };
  if (score <= 110) return { text: '0.9 ~ 1.1 · 超额加权', tone: 'success' };
  return { text: '> 1.1 · 需部门负责人复核', tone: 'deep' };
}

/* ---------- 部门汇总 ---------- */

const teamSummary = computed(() =>
  (teams.value ?? []).map((team: OkrTeam) => {
    const teamKrs = (krs.value ?? []).filter(kr => kr.teamId === team.id && kr.cycleId === store.cycleId);
    const teamScores = displayRows.value.filter(s => teamKrs.some(kr => kr.id === s.keyResultId));
    const avg = teamScores.length ? teamScores.reduce((sum, s) => sum + effectiveScore(s), 0) / teamScores.length : 0;
    return { team, avg, memberCount: team.memberCount, krCount: teamKrs.length };
  })
);

/* ---------- 交互（本地态） ---------- */

function updateScore(row: OkrScoreSheetRow, value: number | null): void {
  inputScores.value = { ...inputScores.value, [row.keyResultId]: value ?? 0 };
}

function updateReason(row: OkrScoreSheetRow, value: string): void {
  inputReasons.value = { ...inputReasons.value, [row.keyResultId]: value };
}

/** 该行是否已偏离建议分（偏离后必须填理由才能提交） */
function isAdjusted(row: OkrScoreSheetRow): boolean {
  const value = inputOf(row);
  if (value === null) return false;
  return Math.abs(value / 100 - row.suggestScore) > 0.001;
}

/** 🔴 调整过分值但理由为空 → 拦截（与 canSubmit 口径一致） */
function submitOne(row: OkrScoreSheetRow): void {
  const value = inputOf(row);
  if (row.locked || value === null || !isAdjusted(row)) return;
  if (!reasonOf(row).trim()) return;
  localFinal.value = {
    ...localFinal.value,
    [row.keyResultId]: { finalScore: value / 100, adjustReason: reasonOf(row).trim() }
  };
  inputScores.value = { ...inputScores.value, [row.keyResultId]: value };
}

/** 批量采用建议分：把所有未定稿行的输入框预填为建议分 */
function applySuggestAll(): void {
  const next = { ...inputScores.value };
  groupedRows.value.forEach(group => {
    group.rows.forEach(row => {
      if (row.locked || row.finalized) return;
      next[row.keyResultId] = row.suggestScore * 100;
    });
  });
  inputScores.value = next;
}

function deltaOf(row: OkrScoreSheetRow): number | null {
  const value = inputOf(row);
  if (value === null) return null;
  return value - row.suggestScore * 100;
}

/** 目标区 → 条形颜色（>1.1 用主色深一档表示需复核） */
function achievementColorOf(score: number): string {
  if (score < 70) return OKR_SEMANTIC.danger;
  if (score <= 90) return OKR_SEMANTIC.info;
  if (score <= 110) return OKR_SEMANTIC.success;
  return OKR_ACCENT.primary;
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">评分结算</h1>
        <p class="okr-page__desc">{{ cycleName }} · 待评分 {{ pendingCount }} 个 KR</p>
      </div>
      <NSpace>
        <NButton size="small" @click="applySuggestAll">批量采用建议分</NButton>
        <NButton size="small" type="primary">提交全部评分</NButton>
      </NSpace>
    </header>

    <SectionCard
      title="评分规则"
      subtitle="🔴 目标区不奖不罚：完成度合格区系数固定 1.0，不因超额被额外惩罚，也不因小幅欠账被奖励"
    >
      <div class="okr-page__rules">
        <div class="okr-page__rule okr-page__rule--danger">
          <p class="okr-page__rule-range">&lt; 0.7</p>
          <p class="okr-page__rule-text">低于 70%：需说明扣分原因，扣减部门均分</p>
        </div>
        <div class="okr-page__rule okr-page__rule--muted">
          <p class="okr-page__rule-range">0.7 ~ 0.9</p>
          <p class="okr-page__rule-text">不奖不罚：完成度合格区，系数 1.0</p>
        </div>
        <div class="okr-page__rule okr-page__rule--success">
          <p class="okr-page__rule-range">0.9 ~ 1.1</p>
          <p class="okr-page__rule-text">超出预期：按超额系数加权奖励</p>
        </div>
        <div class="okr-page__rule okr-page__rule--deep">
          <p class="okr-page__rule-range">&gt; 1.1</p>
          <p class="okr-page__rule-text">显著超额：需部门负责人复核</p>
        </div>
      </div>
      <template #footer>
        <span>KR 最终分 = clamp(建议分 × 调整系数, 0, 100)；O 最终分 = Σ(KR 最终分 × KR 权重)。</span>
      </template>
    </SectionCard>

    <section class="okr-page__stats">
      <StatCard label="待评分数" :value="String(pendingCount)" accent="var(--okr-warning)" />
      <StatCard label="已评分数" :value="String(finalizedCount)" accent="var(--okr-success)" />
      <div class="okr-page__trend">
        <StatCard label="本部门平均分" :value="deptAvg.toFixed(1)" />
        <svg v-if="trendBars.length" class="okr-page__trend-chart" viewBox="0 0 120 32" preserveAspectRatio="none">
          <rect
            v-for="(bar, index) in trendBars"
            :key="index"
            :x="bar.x"
            :y="bar.y"
            :width="bar.width"
            :height="bar.height"
            :fill="index === trendBars.length - 1 ? 'var(--okr-primary)' : 'var(--okr-border-strong)'"
          />
        </svg>
      </div>
      <StatCard label="建议分与最终分平均偏差" :value="avgBias.toFixed(1)" delta-suffix="%" hint="仅统计已定稿条目" />
    </section>

    <SectionCard title="评分表" subtitle="按目标分组折叠 · 建议分由完成率自动计算，不可编辑" :loading="loading">
      <div v-for="group in groupedRows" :key="group.objective.id" class="okr-page__group">
        <header class="okr-page__group-head">
          <OkrTitleLink :id="group.objective.id" :label="group.objective.title" link-class="okr-page__group-title" />
          <span class="okr-page__group-meta">
            负责人 {{ group.objective.ownerName }} · 权重 {{ group.objective.weight }}%
          </span>
          <span class="okr-page__group-score">O 得分 {{ objectiveScore(group.rows).toFixed(1) }}</span>
          <span
            class="okr-page__group-zone"
            :class="`okr-page__group-zone--${zoneOf(objectiveScore(group.rows)).tone}`"
          >
            {{ zoneOf(objectiveScore(group.rows)).text }}
          </span>
          <StatusBadge :status="group.objective.status" size="tiny" />
        </header>

        <NDataTable
          size="small"
          :bordered="false"
          :columns="[
            {
              title: 'KR 名称',
              key: 'title',
              minWidth: 200,
              ellipsis: { tooltip: true },
              // 20261010-chenweihua:🔴 必须显式渲染。sheet 行是扁平的标量行，
              // 但省略号截断依赖 render 产出的字符串，交给默认渲染器会退化成对象字符串化。
              render: (r: OkrScoreSheetRow) => r.title
            },
            { title: '负责人', key: 'ownerId', width: 90, render: (r: OkrScoreSheetRow) => r.ownerId || '--' },
            {
              title: '完成率',
              key: 'rate',
              width: 170,
              render: (r: OkrScoreSheetRow) => {
                const kr = krOf(r.keyResultId);
                return kr ? h(KrWeightBar, { weight: r.weight, achievement: percent(kr), compact: true }) : PLACEHOLDER;
              }
            },
            {
              title: '建议分',
              key: 'suggest',
              width: 90,
              align: 'right',
              render: (r: OkrScoreSheetRow) => (r.suggestScore * 100).toFixed(1)
            },
            {
              title: '最终分',
              key: 'final',
              width: 110,
              align: 'right',
              render: (r: OkrScoreSheetRow) =>
                r.locked || r.finalized
                  ? h('span', { class: 'okr-page__readonly' }, (inputOf(r) ?? 0).toFixed(1))
                  : h(NInputNumber, {
                      value: inputOf(r),
                      size: 'small',
                      min: 0,
                      max: 100,
                      'onUpdate:value': (v: number | null) => updateScore(r, v)
                    })
            },
            {
              title: '差异',
              key: 'delta',
              width: 80,
              align: 'right',
              render: (r: OkrScoreSheetRow) => {
                const delta = deltaOf(r);
                if (delta === null) return PLACEHOLDER;
                const text = `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`;
                return h(
                  'span',
                  { class: Math.abs(delta) < 0.001 ? '' : delta > 0 ? 'okr-page__up' : 'okr-page__down' },
                  text
                );
              }
            },
            {
              title: '评分理由',
              key: 'reason',
              width: 220,
              render: (r: OkrScoreSheetRow) =>
                r.locked || r.finalized
                  ? h('span', { class: 'okr-page__readonly' }, reasonOf(r) || PLACEHOLDER)
                  : h(NInput, {
                      size: 'small',
                      value: reasonOf(r),
                      placeholder: '调整分值时必填',
                      'onUpdate:value': (v: string) => updateReason(r, v)
                    })
            },
            {
              title: '状态',
              key: 'status',
              width: 90,
              render: (r: OkrScoreSheetRow) =>
                h(StatusBadge, { status: r.locked ? 'DONE' : r.finalized ? 'ACTIVE' : 'DRAFT', size: 'tiny' })
            },
            {
              title: '操作',
              key: 'action',
              width: 90,
              render: (r: OkrScoreSheetRow) =>
                h(
                  NButton,
                  {
                    size: 'tiny',
                    type: 'primary',
                    text: true,
                    disabled: r.locked || !isAdjusted(r) || !reasonOf(r).trim(),
                    onClick: () => submitOne(r)
                  },
                  { default: () => '提交' }
                )
            }
          ]"
          :data="group.rows"
        />
      </div>
      <NEmpty v-if="!groupedRows.length && !loading" description="当前周期暂无评分记录" size="small" />
    </SectionCard>

    <SectionCard title="部门汇总" subtitle="团队平均分横向对比，条长按分数、颜色按目标区">
      <ul class="okr-page__teams">
        <li v-for="item in teamSummary" :key="item.team.id" class="okr-page__team">
          <span class="okr-page__team-name">{{ item.team.name }}</span>
          <div class="okr-page__team-bar">
            <div
              class="okr-page__team-fill"
              :style="{ width: `${Math.min(item.avg, 100)}%`, background: achievementColorOf(item.avg) }"
            />
          </div>
          <span class="okr-page__team-score">{{ item.avg.toFixed(1) }}</span>
          <span class="okr-page__team-meta">{{ item.krCount }} 个 KR · {{ item.memberCount }} 人</span>
        </li>
      </ul>
    </SectionCard>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
