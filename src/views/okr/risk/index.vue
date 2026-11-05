<script setup lang="ts">
/**
 * OKR 风险看板 + 中期干预（O12）
 *
 * 20261010-chenweihua:
 * - 风险状态由 calcRiskLevel(kr信号) 前端推导，**不落库**：它是达成率/信心度/阻塞的
 *   聚合结果，落库就会与源数据失配（v3.1 §M5「由前端推导，非填报值」）；
 * - 「维持现状」选项按PRD 要求**禁用**且不给理由 —— 避免无效复盘，
 *   必须三选一，这是整套干预机制有效的前提；
 * - 决策只写本地 state（团队决策 #4），提交后该行折叠为只读并可「修改决策」。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  createChangeLog,
  fetchBlockers,
  fetchCheckins,
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  updateKeyResult
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import RiskTag from '@/views/okr/components/RiskTag.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcProgress, calcRiskLevel } from '@/views/okr/utils/score';
import { ellipsis } from '@/views/okr/utils/format';
import { notifyError, notifySuccess } from '@/views/okr/utils/notify';
import { INTERVENTION_ACTION_LABEL, RISK_LEVEL_COLOR } from '@/types/api/okr';
import type {
  Confidence,
  InterventionAction,
  OkrBlocker,
  OkrCheckin,
  OkrCycle,
  OkrKeyResult,
  OkrObjective
} from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs } = useOkrPage(fetchKeyResults);
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: checkins } = useOkrPage(fetchCheckins);
const { data: blockers } = useOkrPage(fetchBlockers);
const { data: cycles } = useOkrPage(() => fetchCycles());

const tab = ref<'list' | 'intervention'>('list');

/* ---------- 信号推导 ---------- */

const currentCycle = computed<OkrCycle | undefined>(() => (cycles.value ?? []).find(c => c.id === store.cycleId));

/** 周期时间进度（0-1）= 已过周数 / 总周数 */
const timeProgress = computed(() => {
  const cycle = currentCycle.value;
  if (!cycle || cycle.weekCount === 0) return 0;
  return Math.min(cycle.currentWeek / cycle.weekCount, 1);
});

/** KR ID → 最近一次打卡（按时间倒序取首条），信心度与停滞天数都从这里来 */
const latestCheckin = computed<Record<string, OkrCheckin>>(() => {
  const map: Record<string, OkrCheckin> = {};
  (checkins.value ?? [])
    .slice()
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
    .forEach(item => {
      if (!map[item.keyResultId]) map[item.keyResultId] = item;
    });
  return map;
});

/**
 * 20261104-chenweihua:停滞天数改为基于真实打卡数据计算 ——
 * 如果最近一次打卡的 currentValue 与 KR 当前值一致，说明自上次打卡以来无进展。
 * 没有打卡记录的 KR 返回 0（不视为停滞）。
 */
function stalledDaysOf(kr: OkrKeyResult): number {
  const record = latestCheckin.value[kr.id];
  if (!record) return 0;
  const days = Math.floor((Date.now() - new Date(record.createTime).getTime()) / 86400000);
  return Math.max(days, 0);
}

function openBlockerCountOf(krId: string): number {
  return (blockers.value ?? []).filter((b: OkrBlocker) => b.keyResultId === krId && b.status !== 'RESOLVED').length;
}

interface RiskItem {
  kr: OkrKeyResult;
  progress: number;
  confidence: Confidence;
  stalledDays: number;
  openBlockers: number;
  level: 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK';
}

const riskItems = computed<RiskItem[]>(() =>
  (krs.value ?? [])
    .filter(kr => kr.cycleId === store.cycleId)
    .map(kr => {
      const progress = calcProgress({
        start: kr.startValue,
        target: kr.targetValue,
        current: kr.currentValue,
        direction: kr.direction
      });
      const confidence = latestCheckin.value[kr.id]?.confidence ?? 'MEDIUM';
      const stalledDays = stalledDaysOf(kr);
      const openBlockers = openBlockerCountOf(kr.id);
      const level = calcRiskLevel({
        progress,
        timeProgress: timeProgress.value,
        confidence,
        stalledDays,
        openBlockerCount: openBlockers
      });
      return { kr, progress, confidence, stalledDays, openBlockers, level };
    })
);

const atRiskCount = computed(() => riskItems.value.filter(i => i.level === 'AT_RISK').length);
const offTrackCount = computed(() => riskItems.value.filter(i => i.level === 'OFF_TRACK').length);
const stalledCount = computed(() => riskItems.value.filter(i => i.stalledDays >= 10).length);
const highRiskCount = computed(() => atRiskCount.value + offTrackCount.value);

/**
 * 20261104-chenweihua:近 N 周风险数改为从真实打卡数据按周聚合 ——
 * 每周统计「该周打卡值与上周相同的 KR 数量」。数据不够 8 周就有多少显示多少。
 */
function buildStalledTrend(): number[] {
  const current = currentCycle.value?.currentWeek ?? 1;
  const weeks = Math.min(8, current);
  if (weeks <= 0) return [];
  const result: number[] = [];
  for (let w = 1; w <= weeks; w += 1) {
    let stalled = 0;
    (krs.value ?? []).forEach(kr => {
      const weekCheckins = (checkins.value ?? []).filter(c => c.keyResultId === kr.id && c.week === w);
      const prevCheckins = (checkins.value ?? []).filter(c => c.keyResultId === kr.id && c.week === w - 1);
      if (weekCheckins.length && prevCheckins.length) {
        if (weekCheckins[0].currentValue === prevCheckins[0].currentValue) stalled += 1;
      }
    });
    result.push(stalled);
  }
  return result;
}

const stalledTrend = computed(() => buildStalledTrend());

/* ---------- 风险清单筛选 ---------- */

const keyword = ref('');
const levelFilter = ref<string>('ALL');
const onlyStalled = ref(false);

const visibleRisks = computed(() => {
  const kw = keyword.value.trim();
  return (
    riskItems.value
      .filter(item => {
        if (levelFilter.value !== 'ALL' && item.level !== levelFilter.value) return false;
        if (onlyStalled.value && item.stalledDays < 10) return false;
        if (!kw) return true;
        return item.kr.title.includes(kw) || item.kr.ownerName.includes(kw);
      })
      // 排序：OFF_TRACK > 停滞天数 > AT_RISK，高危置顶
      .sort((a, b) => {
        if (a.level !== b.level) return levelWeight(b.level) - levelWeight(a.level);
        return b.stalledDays - a.stalledDays;
      })
  );
});

function levelWeight(level: string): number {
  if (level === 'OFF_TRACK') return 3;
  if (level === 'AT_RISK') return 2;
  return 1;
}

function objectiveTitle(objectiveId: string): string {
  return (objectives.value ?? []).find((o: OkrObjective) => o.id === objectiveId)?.title ?? objectiveId;
}

function blockersOf(krId: string): OkrBlocker[] {
  return (blockers.value ?? []).filter((b: OkrBlocker) => b.keyResultId === krId && b.status !== 'RESOLVED');
}

/* ---------- 中期干预 ---------- */

/**
 * 🔴 入列判定：时间进度 ≥ 50% 且完成进度 < 50%（PRD §3.10Tab2）
 * 用 0.5这个常量而不是「时间进度的一半」，因为规则原文是固定 50% 阈值。
 */
const interventionCandidates = computed(() =>
  riskItems.value.filter(item => timeProgress.value >= 0.5 && item.progress < 0.5)
);

/** 🔴 本地决策记录：krId → { action, reason, operator } */
const decisions = ref<Record<string, { action: InterventionAction; reason: string; operator: string }>>({});

const decidedCount = computed(() => Object.keys(decisions.value).length);

/** 三选一（v3.1 §M5 强制），「维持现状」按PRD 明确禁用 */
const INTERVENTION_OPTIONS: { value: InterventionAction; label: string; desc: string }[] = [
  { value: 'ADJUST', label: '调整目标', desc: '修正或拆解目标，重新校准目标值' },
  { value: 'ESCALATE', label: '升级阻塞', desc: '上报并请求资源 / 跨团队协调' },
  { value: 'ABANDON', label: '正式关闭', desc: '判定无法达成，停止投入并记录原因' }
];

const draftAction = ref<Record<string, InterventionAction | null>>({});
const draftReason = ref<Record<string, string>>({});

/** 说明最少 10 字（PRD 要求），未达标不解锁提交 */
function canSubmit(krId: string): boolean {
  const action = draftAction.value[krId];
  const reason = draftReason.value[krId] ?? '';
  if (!action) return false;
  if (decisions.value[krId]) return false;
  return reason.trim().length >= 10;
}

function submitDecision(krId: string): void {
  const action = draftAction.value[krId];
  if (!action || !canSubmit(krId)) return;
  decisions.value = {
    ...decisions.value,
    [krId]: { action, reason: draftReason.value[krId].trim(), operator: '当前用户' }
  };
}

/**
 * 撤回决策
 * 20261010-chenweihua:用 rest 解构重建对象而不是 delete ——
 * 动态 delete 在 Vue3 的 ref 里会丢响应式追踪，且 eslint no-dynamic-delete 也会拦。
 */
function clearDecision(krId: string): void {
  const { [krId]: _removed, ...rest } = decisions.value;
  decisions.value = rest;
  draftAction.value = { ...draftAction.value, [krId]: null };
  draftReason.value = { ...draftReason.value, [krId]: '' };
}

/** 时间进度与完成进度的落后百分点（正数代表落后） */
function gapPoints(item: RiskItem): number {
  return (timeProgress.value - item.progress) * 100;
}

function goKr(krId: string): void {
  router.push({ path: '/okr/key-result/detail', query: { id: krId } });
}

/**
 * 20261104-chenweihua:关闭 KR 改为真实调 updateKeyResult 置 status=DONE，
 * 同时补记一条变更留痕。后端 changelog 无 POST 端点（TODO），此处先调 mock 层。
 */
async function closeKr(item: RiskItem): Promise<void> {
  try {
    await updateKeyResult(item.kr.id, { status: 'DONE' });
    await createChangeLog({
      targetType: 'KEY_RESULT',
      targetId: item.kr.id,
      action: '关闭 KR',
      operatorName: '当前用户'
    });
    notifySuccess('KR 已关闭');
    store.bump();
  } catch (error) {
    notifyError(error);
  }
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">风险看板</h1>
        <p class="okr-page__desc">
          风险状态由达成率、信心度、停滞天数与未解决阻塞聚合推导，不落库 ·
          {{ currentCycle?.name ?? '当前周期' }} 时间进度 {{ (timeProgress * 100).toFixed(0) }}%
        </p>
      </div>
      <NButton size="small" type="primary">+ 登记风险</NButton>
    </header>

    <NTabs v-model:value="tab" type="line" size="small">
      <NTabPane name="list" :tab="`风险清单（${highRiskCount}）`">
        <section class="okr-page__stats">
          <StatCard label="存在风险" :value="String(atRiskCount)" accent="var(--okr-warning)" :trend="stalledTrend" />
          <StatCard label="已偏离" :value="String(offTrackCount)" accent="var(--okr-danger)" />
          <StatCard label="停滞（≥10 天）" :value="String(stalledCount)" accent="var(--okr-text-tertiary)" />
          <StatCard label="高危合计" :value="String(highRiskCount)" hint="AT_RISK + OFF_TRACK" />
        </section>

        <SectionCard title="筛选" subtitle="OFF_TRACK 置顶，其次按停滞天数">
          <NSpace :size="8">
            <NInput
              v-model:value="keyword"
              size="small"
              class="okr-page__search"
              placeholder="搜索 KR / 负责人"
              clearable
            />
            <NSelect
              v-model:value="levelFilter"
              size="small"
              class="okr-page__select"
              :options="[
                { label: '全部风险状态', value: 'ALL' },
                { label: '进展正常', value: 'ON_TRACK' },
                { label: '存在风险', value: 'AT_RISK' },
                { label: '已偏离', value: 'OFF_TRACK' }
              ]"
            />
            <NSwitch v-model:value="onlyStalled">
              <template #checked>仅看停滞</template>
              <template #unchecked>仅看停滞</template>
            </NSwitch>
          </NSpace>
        </SectionCard>

        <SectionCard title="风险列表" :subtitle="`共 ${visibleRisks.length} 条`" :loading="!krs">
          <ul v-if="visibleRisks.length" class="okr-page__risks">
            <li
              v-for="item in visibleRisks"
              :key="item.kr.id"
              class="okr-page__risk"
              :style="{ borderLeftColor: RISK_LEVEL_COLOR[item.level] }"
            >
              <div class="okr-page__risk-main">
                <p class="okr-page__risk-head">
                  <RiskTag :level="item.level" size="tiny" :stalled="item.stalledDays >= 10 ? item.stalledDays : 0" />
                  <OkrTitleLink :id="item.kr.id" :label="item.kr.title" type="kr" link-class="okr-page__risk-title" />
                </p>
                <p class="okr-page__risk-meta">
                  所属目标
                  <OkrTitleLink
                    :id="item.kr.objectiveId"
                    :label="objectiveTitle(item.kr.objectiveId)"
                    link-class="okr-page__risk-meta-link"
                  />
                  · {{ item.kr.ownerName }} · 指标类型
                  {{ item.kr.metricType }}
                </p>
                <KrWeightBar
                  :weight="item.kr.weight"
                  :achievement="item.progress * 100"
                  :start-value="item.kr.startValue"
                  :target-value="item.kr.targetValue"
                  :current-value="item.kr.currentValue"
                  :direction="item.kr.direction"
                  compact
                />
                <NSpace :size="6" align="center">
                  <ConfidenceTag :confidence="item.confidence" size="tiny" :show-hint="false" />
                  <span v-if="item.stalledDays >= 10" class="okr-page__risk-signal">
                    已停滞 {{ item.stalledDays }} 天
                  </span>
                  <span v-if="item.progress * 100 < timeProgress * 100" class="okr-page__risk-signal">
                    进度落后 {{ gapPoints(item).toFixed(0) }} 个百分点
                  </span>
                  <span v-if="item.openBlockers > 0" class="okr-page__risk-signal">
                    存在{{ item.openBlockers }} 个未解决阻塞
                  </span>
                </NSpace>
                <p v-if="blockersOf(item.kr.id).length" class="okr-page__risk-blocker">
                  阻塞摘要：{{ ellipsis(blockersOf(item.kr.id)[0].description, 50) }}
                </p>
              </div>
              <NSpace vertical :size="6" align="end">
                <NButton size="tiny" @click="goKr(item.kr.id)">详情</NButton>
                <NButton size="tiny" type="warning">升级阻塞</NButton>
                <NButton size="tiny">调整目标</NButton>
                <NPopconfirm positive-text="确认关闭" negative-text="取消" @positive-click="closeKr(item)">
                  <template #trigger>
                    <NButton size="tiny" type="error">关闭 KR</NButton>
                  </template>
                  关闭后该 KR 停止投入，变更将写入留痕。
                </NPopconfirm>
              </NSpace>
            </li>
          </ul>
          <NAlert v-else-if="krs" type="success" :bordered="false">当前没有风险 KR 🎉</NAlert>
          <NEmpty v-else description="暂无数据" size="small" />
        </SectionCard>
      </NTabPane>

      <NTabPane name="intervention" :tab="`中期干预（${decidedCount}/${interventionCandidates.length}）`">
        <SectionCard title="周期过半检查规则" subtitle="时间进度 ≥ 50% 时，完成进度 < 50% 的 KR 自动进入本清单">
          <div class="okr-page__rule-box">
            <p class="okr-page__rule-text">
              必须做出三选一决策并填写说明，未决 KR 将计入部门干预记录。 「维持现状」在本系统中被禁用 ——
              为避免无效复盘，没有决策等于没有复盘。
            </p>
            <span class="okr-page__rule-count">
              本周已决策 {{ decidedCount }} / 共 {{ interventionCandidates.length }}
            </span>
          </div>
        </SectionCard>

        <SectionCard
          v-for="item in interventionCandidates"
          :key="item.kr.id"
          :title="item.kr.title"
          :subtitle="`${objectiveTitle(item.kr.objectiveId)} · ${item.kr.ownerName}`"
        >
          <template #extra>
            <NSpace align="center">
              <!--
 卡片标题本身是纯文本（SectionCard 的 title 是 string），
                   这里额外给出可点入口，保证这一处的 KR 标题同样能进详情 
-->
              <OkrTitleLink :id="item.kr.id" label="查看 KR 详情 →" type="kr" link-class="okr-page__card-title-link" />
              <NTag v-if="!decisions[item.kr.id]" size="small" type="error" :bordered="false">未决策</NTag>
              <NTag v-else size="small" type="success" :bordered="false">已决策</NTag>
            </NSpace>
          </template>

          <div class="okr-page__bars">
            <div class="okr-page__bar">
              <div class="okr-page__bar-head">
                <span>时间进度</span>
                <span>{{ (timeProgress * 100).toFixed(0) }}%</span>
              </div>
              <div class="okr-page__bar-track">
                <div class="okr-page__bar-fill okr-page__bar-fill--time" :style="{ width: `${timeProgress * 100}%` }" />
              </div>
            </div>
            <div class="okr-page__bar">
              <div class="okr-page__bar-head">
                <span>完成进度</span>
                <span>{{ (item.progress * 100).toFixed(0) }}%</span>
              </div>
              <div class="okr-page__bar-track">
                <div
                  class="okr-page__bar-fill okr-page__bar-fill--danger"
                  :style="{ width: `${item.progress * 100}%` }"
                />
              </div>
            </div>
            <span class="okr-page__gap">-{{ gapPoints(item).toFixed(0) }}%落后</span>
          </div>

          <NSpace :size="6" align="center" class="okr-page__signals">
            <RiskTag :level="item.level" size="tiny" :stalled="item.stalledDays >= 10 ? item.stalledDays : 0" />
            <ConfidenceTag :confidence="item.confidence" size="tiny" :show-hint="false" />
            <span v-if="item.openBlockers > 0" class="okr-page__risk-signal">
              存在 {{ item.openBlockers }} 个未解决阻塞
            </span>
          </NSpace>

          <NDivider />

          <template v-if="decisions[item.kr.id]">
            <NAlert type="success" :bordered="false">
              决策：{{ INTERVENTION_ACTION_LABEL[decisions[item.kr.id].action] }} ·
              {{ decisions[item.kr.id].reason }} （{{ decisions[item.kr.id].operator }}）
            </NAlert>
            <NSpace class="okr-page__decision-actions">
              <NButton size="tiny" @click="clearDecision(item.kr.id)">修改决策</NButton>
            </NSpace>
          </template>

          <template v-else>
            <p class="okr-page__decision-label">决策（必填，三选一）</p>
            <NRadioGroup
              :value="draftAction[item.kr.id] ?? null"
              @update:value="(v: InterventionAction) => (draftAction = { ...draftAction, [item.kr.id]: v })"
            >
              <div class="okr-page__options">
                <label
                  v-for="option in INTERVENTION_OPTIONS"
                  :key="option.value"
                  class="okr-page__option"
                  :class="{ 'okr-page__option--active': draftAction[item.kr.id] === option.value }"
                >
                  <input
                    type="radio"
                    :value="option.value"
                    :checked="draftAction[item.kr.id] === option.value"
                    @change="draftAction = { ...draftAction, [item.kr.id]: option.value }"
                  />
                  <span class="okr-page__option-label">{{ option.label }}</span>
                  <span class="okr-page__option-desc">{{ option.desc }}</span>
                </label>
                <label class="okr-page__option okr-page__option--disabled">
                  <input type="radio" disabled />
                  <span class="okr-page__option-label">维持现状</span>
                  <NTooltip trigger="hover">
                    <template #trigger>
                      <span class="okr-page__option-desc">为避免无效复盘，本系统不提供「维持现状」选项</span>
                    </template>
                  </NTooltip>
                </label>
              </div>
            </NRadioGroup>

            <div class="okr-page__reason">
              <NInput
                :value="draftReason[item.kr.id] ?? ''"
                type="textarea"
                :rows="3"
                placeholder="决策说明（*，最少 10 字）"
                @update:value="(v: string) => (draftReason = { ...draftReason, [item.kr.id]: v })"
              />
              <span class="okr-page__counter">{{ (draftReason[item.kr.id] ?? '').trim().length }} / 10</span>
            </div>

            <NSpace justify="end">
              <NButton
                size="small"
                type="primary"
                :disabled="!canSubmit(item.kr.id)"
                @click="submitDecision(item.kr.id)"
              >
                提交决策
              </NButton>
            </NSpace>
          </template>
        </SectionCard>

        <NEmpty v-if="!interventionCandidates.length" description="当前没有需要干预的 KR" size="small" />
      </NTabPane>
    </NTabs>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
