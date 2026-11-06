<script setup lang="ts">
/**
 * OKR 评分结算（O10）
 *
 * 20261106-chenweihua：接线真实契约，六处纠正
 * 1. 🔴 分值一律 0-1 且只用后端档位（≥0.7 达标 / ≥0.4 基本达标 / <0.4 未达标）。
 *    旧界面按 0-100 输入再除 100，还画了「0.9~1.1 超额加权 / >1.1 需复核」两张规则卡 ——
 *    `ScoringEngine` 把分数夹在 [0,1]，那两档**永远不会命中**，等于在界面上承诺一套后端没有的规则。
 * 2. 🔴 定稿 / 锁定走真实接口，主键是**评分记录 id**：`GET /okr/score/sheet` 的行里没有 id
 *    （后端 record 只有 keyResultId），故与 `fetchScoresByCycle` 按 KR 对账；
 *    旧「本地 state 定稿」（团队决策 #4）作废 —— 后端都改成留痕了，本地定稿就是假成功。
 * 3. 🔴 以周期 KR 为基准建行：后端 `scoreSheet` 会剔除「没有评分记录」和「建议分与定稿分都为空」
 *    的 KR，旧页面直接遍历它，导致「待评分 N 个 KR」永远数不出来。
 * 4. O 得分取后端 `objectiveSummary`（Σ(生效分×权重)/Σ权重），前端不再自算第二套口径；
 *    周期加权总分取后端 sheet 的 Σ(生效分×权重占比)。
 * 5. 「提交全部评分」原本是个没接 handler 的死按钮，现在拆成两个真实动作：
 *    「批量落库建议分」（逐 KR `save`）与「全部按建议分定稿」（逐条 `finalize`，带二次确认）。
 * 6. 近 N 周期均分迷你图删掉：没有跨周期历史接口，留着就是一句 TODO 挂在页面上。
 */
import { computed, ref } from 'vue';
import {
  fetchCycles,
  fetchKeyResults,
  fetchObjectiveScoreSummary,
  fetchObjectives,
  fetchScoreSheet,
  fetchScoresByCycle,
  fetchTeams,
  finalizeScore,
  lockScore,
  saveSuggestedScore
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import ScoreSheetTable from '@/views/okr/components/ScoreSheetTable.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { PLACEHOLDER, formatScore } from '@/views/okr/utils/format';
import { notifyError } from '@/views/okr/utils/notify';
import {
  buildDeptSummary,
  buildScoreRows,
  countByState,
  cycleWeightedTotal,
  groupByObjective
} from '@/views/okr/utils/scoreSheet';

const store = useOkrStore();

const { data: krs, loading } = useOkrPage(fetchKeyResults);
const { data: scores } = useOkrPage(query => fetchScoresByCycle(query.cycleId ?? store.cycleId));
const { data: sheet } = useOkrPage(query => fetchScoreSheet(query.cycleId ?? store.cycleId));
const { data: objectiveScores } = useOkrPage(query => fetchObjectiveScoreSummary(query.cycleId ?? store.cycleId));
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: teams } = useOkrPage(() => fetchTeams());
const { data: cycles } = useOkrPage(fetchCycles);

/* ---------- 视图合成 ---------- */

/** 周期名以筛选态对应的真实周期为准；取不到就写占位，不拿「当前周期」四个字糊过去 */
const cycleName = computed(() => {
  const cycle = (cycles.value ?? []).find(c => c.id === store.cycleId);
  return cycle ? cycle.cycleName : PLACEHOLDER;
});

const rows = computed(() => buildScoreRows(krs.value ?? [], scores.value ?? [], sheet.value ?? []));
const groups = computed(() => groupByObjective(rows.value, objectives.value ?? []));
const counts = computed(() => countByState(rows.value));

/** 还没走完结算的行数（未落库 + 已落库未定稿），头部与批量动作共用一个数 */
const openCount = computed(() => counts.value.unsaved + counts.value.pending);

/** 可批量落库的行：引擎没出分的先排掉，落库只会得到一条没分数、也不能定稿的记录 */
const saveTargets = computed(() => rows.value.filter(row => row.state === 'unsaved' && row.suggest !== null));

/** 可批量定稿的行：有记录、未锁、未定稿、且建议分存在（后端对无建议分的记录直接拒） */
const finalizeTargets = computed(() =>
  rows.value.filter(row => row.scoreId !== null && !row.locked && row.final === null && row.suggest !== null)
);

const weightedTotal = computed(() => cycleWeightedTotal(sheet.value ?? []));

const deptSummary = computed(() =>
  buildDeptSummary(rows.value, new Map((teams.value ?? []).map(team => [team.id, team.name])))
);

/* ---------- 写操作 ---------- */

const submitting = ref(false);

async function runWrite(task: () => Promise<unknown>, message: string): Promise<boolean> {
  if (submitting.value) return false;
  submitting.value = true;
  try {
    await task();
    store.notifyWritten(message);
    return true;
  } catch (err) {
    notifyError(err);
    return false;
  } finally {
    submitting.value = false;
  }
}

async function handleSaveSuggest(keyResultId: string): Promise<void> {
  await runWrite(() => saveSuggestedScore(keyResultId), '建议分已落库');
}

async function handleFinalize(payload: { scoreId: string; finalScore: number; adjustReason: string }): Promise<void> {
  await runWrite(
    () => finalizeScore(payload.scoreId, payload.finalScore, payload.adjustReason || undefined),
    '定稿分已提交'
  );
}

async function handleLock(scoreId: string): Promise<void> {
  await runWrite(() => lockScore(scoreId), '评分已锁定（终态，不可解锁）');
}

/**
 * 批量写的结果口径：成功几条就报几条，失败只留第一条原因。
 *
 * 20261106-chenweihua:逐条 `await` 会被 ESLint 的 no-await-in-loop 拦下，而且串行时
 * 一条卡住后面全部白等；这里并发提交，再按结果汇总，界面上的数字与后端真实写入条数一致。
 */
async function runBatch(tasks: (() => Promise<unknown>)[], label: string): Promise<void> {
  if (!tasks.length || submitting.value) return;
  submitting.value = true;
  let firstError: unknown = null;
  try {
    const results = await Promise.all(
      tasks.map(async task => {
        try {
          await task();
          return true;
        } catch (err) {
          if (firstError === null) firstError = err;
          return false;
        }
      })
    );
    const done = results.filter(Boolean).length;
    if (done > 0) store.notifyWritten(`${label} ${done} 条`);
    if (firstError !== null) notifyError(firstError);
  } finally {
    submitting.value = false;
  }
}

function handleSaveAll(): Promise<void> {
  return runBatch(
    saveTargets.value.map(row => () => saveSuggestedScore(row.keyResultId)),
    '已落库建议分'
  );
}

/** 按建议分定稿：人工分 = 建议分，后端因此不要求填改分原因 */
function handleFinalizeAll(): Promise<void> {
  return runBatch(
    finalizeTargets.value.map(row => () => finalizeScore(row.scoreId as string, row.suggest as number, undefined)),
    '已按建议分定稿'
  );
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">评分结算</h1>
        <p class="okr-page__desc">{{ cycleName }} · 待处理 {{ openCount }} 个 KR · 已锁定 {{ counts.locked }} 个</p>
      </div>
      <NSpace>
        <NButton size="small" :loading="submitting" :disabled="!saveTargets.length" @click="handleSaveAll">
          批量落库建议分（{{ saveTargets.length }}）
        </NButton>
        <NPopconfirm @positive-click="handleFinalizeAll">
          <template #trigger>
            <NButton size="small" type="primary" :disabled="!finalizeTargets.length">
              全部按建议分定稿（{{ finalizeTargets.length }}）
            </NButton>
          </template>
          将把 {{ finalizeTargets.length }} 条已落库但未定稿的 KR 按引擎建议分定稿。定稿分每次改动都会写留痕，
          锁定后不可解锁——确认继续？
        </NPopconfirm>
      </NSpace>
    </header>

    <SectionCard title="评分规则" subtitle="🔴 档位与区间都取自后端 ScoringEngine，超额不加分、倒挂不给负分">
      <div class="okr-page__rules">
        <div class="okr-page__rule okr-page__rule--success">
          <p class="okr-page__rule-range">≥ 0.7</p>
          <p class="okr-page__rule-text">达标（excellent）：方案 §4 M6 的达标线</p>
        </div>
        <div class="okr-page__rule okr-page__rule--muted">
          <p class="okr-page__rule-range">0.4 ~ 0.7</p>
          <p class="okr-page__rule-text">基本达标（good）</p>
        </div>
        <div class="okr-page__rule okr-page__rule--danger">
          <p class="okr-page__rule-range">&lt; 0.4</p>
          <p class="okr-page__rule-text">未达标（poor）</p>
        </div>
        <div class="okr-page__rule okr-page__rule--deep">
          <p class="okr-page__rule-range">无分</p>
          <p class="okr-page__rule-text">基线==目标或还没打卡：引擎不出分，后端禁止据此定稿</p>
        </div>
      </div>
      <template #footer>
        <span>
          分数恒在 0-1（超额不给超分）；定稿分与建议分不一致时必须填改分原因；O 得分 = Σ(KR 生效分 × 权重) ÷
          Σ权重；锁定是终态，后端不提供解锁。
        </span>
      </template>
    </SectionCard>

    <section class="okr-page__stats">
      <StatCard
        label="待落库"
        :value="String(counts.unsaved)"
        hint="还没有评分记录：先落库建议分才能定稿"
        accent="var(--okr-warning)"
      />
      <StatCard label="待定稿" :value="String(counts.pending)" hint="已落库、人工尚未确认" />
      <StatCard label="已定稿" :value="String(counts.finalized + counts.locked)" hint="含已锁定的终态记录" />
      <StatCard
        label="周期加权总分"
        :value="weightedTotal === null ? PLACEHOLDER : formatScore(weightedTotal)"
        hint="Σ(生效分 × 权重占比)，仅统计后端评分表里的行"
      />
    </section>

    <SectionCard title="评分表" subtitle="按目标分组 · 建议分由引擎算出不可编辑，定稿分由人工确认" :loading="loading">
      <ScoreSheetTable
        :groups="groups"
        :objective-scores="objectiveScores ?? {}"
        :loading="loading"
        @saveSuggest="handleSaveSuggest"
        @finalize="handleFinalize"
        @lock="handleLock"
      />
    </SectionCard>

    <SectionCard title="部门汇总" subtitle="均分只统计已生效的 KR，未评分不参与平均（否则会被当 0 分拉低）">
      <ul class="okr-page__teams">
        <li v-for="item in deptSummary" :key="item.deptId ?? 'none'" class="okr-page__team">
          <span class="okr-page__team-name">{{ item.name }}</span>
          <div class="okr-page__team-bar">
            <div
              class="okr-page__team-fill"
              :style="{ width: `${item.avg === null ? 0 : Math.min(item.avg, 1) * 100}%` }"
            />
          </div>
          <span class="okr-page__team-score">{{ item.avg === null ? PLACEHOLDER : formatScore(item.avg) }}</span>
          <span class="okr-page__team-meta">{{ item.scoredCount }} / {{ item.krCount }} 个 KR 已生效</span>
        </li>
      </ul>
    </SectionCard>
  </div>
</template>

<style scoped src="./styles/index.css"></style>
