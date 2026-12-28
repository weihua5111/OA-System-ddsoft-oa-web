<script setup lang="ts">
// 20261227：AUDIT-TOP-TIER 3.0 L1 —— 经济责任审计差异化标杆专版主组件。
// 挂载位置：special/econ-resp.vue 的 <PageAiAdvice page-key="special/econ-resp" /> 之后（最小插入）。
// 自包含数据与子组件；全部为前端演示内存态，新 ID 使用 econb- 前缀，不改动既有台账与演示 ID。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NSelect } from 'naive-ui';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import { toastOk } from '../../../feedback';
import { exportEconReportWord } from './econ-export';
import {
  ECON_CLUES,
  ECON_DECISIONS,
  ECON_FINDINGS,
  ECON_LEADERS,
  ECON_POWER_MATRIX,
  ECON_SCORES,
  buildEconAiSnapshot,
  fmtWan,
  scoreGrade,
  validateDecisionList,
  weightedScore
} from './econ-data';
import EconAiPanel from './parts/EconAiPanel.vue';
import EconChecklist from './parts/EconChecklist.vue';
import EconDecisionModel from './parts/EconDecisionModel.vue';
import EconPowerMatrix from './parts/EconPowerMatrix.vue';
import EconResponsibility from './parts/EconResponsibility.vue';
import EconScoreProfile from './parts/EconScoreProfile.vue';

defineOptions({ name: 'EconBench' });

// W6：传统标杆页 → AI 原生工作台入口（非侵入式跳转，不改动本页既有功能与演示数据）
const router = useRouter();
const WORKSPACE_PROMPT = '给赵洪斌做经济责任审计画像，列出高风险问题和责任认定建议';

function openInWorkspace(): void {
  router.push({ path: '/audit/workspace', query: { prompt: WORKSPACE_PROMPT } });
}

const catalog = getSpecialType('special/econ-resp');

const leaderId = ref<string>(ECON_LEADERS[0].id);
const leaderOptions = ECON_LEADERS.map(l => ({
  label: `${l.name} · ${l.position}（${l.orgName}）`,
  value: l.id
}));

const leader = computed(() => ECON_LEADERS.find(l => l.id === leaderId.value) || ECON_LEADERS[0]);
const leaderDecisions = computed(() => ECON_DECISIONS.filter(d => d.leaderId === leader.value.id));
const leaderFindings = computed(() => ECON_FINDINGS.filter(f => f.leaderId === leader.value.id));
const leaderClues = computed(() => ECON_CLUES.filter(c => c.leaderId === leader.value.id));
const score = computed(() => ECON_SCORES.find(s => s.leaderId === leader.value.id) || ECON_SCORES[0]);

const hitResult = computed(() => validateDecisionList(leaderDecisions.value));
const hitIndex = computed(() => hitResult.value.byId);

const totalScore = computed(() => weightedScore(score.value.dims));
const grade = computed(() => scoreGrade(totalScore.value));

const snapshot = computed(() =>
  buildEconAiSnapshot({
    leader: leader.value,
    decisions: leaderDecisions.value,
    findings: leaderFindings.value,
    clues: leaderClues.value,
    score: score.value,
    hitIndex: hitIndex.value
  })
);

const overview = computed(() => {
  const hits = leaderDecisions.value.flatMap(d => hitIndex.value[d.id] || []);
  const sumIssue = leaderFindings.value.reduce((s, f) => s + f.issueAmountWan, 0);
  const sumProject = leaderFindings.value.reduce((s, f) => s + f.projectAmountWan, 0);
  return {
    decisionCount: leaderDecisions.value.length,
    hitCount: hits.length,
    highCount: hits.filter(h => h.level === 'HIGH').length,
    findingCount: leaderFindings.value.length,
    issueAmount: sumIssue,
    projectAmount: sumProject,
    direct: leaderFindings.value.filter(f => f.responsibility === 'DIRECT').length,
    supervisory: leaderFindings.value.filter(f => f.responsibility === 'SUPERVISORY').length,
    leader: leaderFindings.value.filter(f => f.responsibility === 'LEADER').length,
    clueCount: leaderClues.value.length,
    pendingClue: leaderClues.value.filter(c => c.status === 'PENDING').length
  };
});

function exportWord(): void {
  exportEconReportWord({
    leader: leader.value,
    decisions: leaderDecisions.value,
    findings: leaderFindings.value,
    clues: leaderClues.value,
    snapshot: snapshot.value,
    hitIndex: hitIndex.value,
    scoreText: `${totalScore.value} 分（${grade.value.grade} · ${grade.value.label}）`
  });
  toastOk('已生成并下载任期经济责任审计报告/评价结论草稿（Word .doc，真实 Blob 下载）');
}
</script>

<template>
  <div class="eb-wrap">
    <!-- 标杆专版说明条：平台口径 + 对象切换 + 真实导出 -->
    <div class="eb-banner">
      <span>
        <b>经济责任审计 · 差异化标杆专版（AUDIT-TOP-TIER 3.0 L1）</b>
        ：权力清单映射、三重一大校验模型、任期业绩画像、责任认定、廉洁线索、程序模板与本地 AI 研判。
      </span>
      <span class="eb-chip">
        方法库
        <b>{{ catalog?.code || 'ZX-ACC-01' }}</b>
        {{ catalog?.name || '经济责任审计' }}
      </span>
      <span class="eb-chip">
        依据
        <b>{{ catalog?.basis?.length ?? 0 }}</b>
        项
      </span>
      <span class="eb-chip">
        程序
        <b>{{ catalog?.programs?.length ?? 0 }}</b>
        套
      </span>
      <span class="eb-chip">
        指标
        <b>{{ catalog?.indicators?.length ?? 0 }}</b>
        项
      </span>
      <span class="eb-banner-actions">
        <NSelect v-model:value="leaderId" size="small" :options="leaderOptions" class="eb-u-291674de" />
        <NButton size="small" type="primary" @click="exportWord">导出 Word 报告/结论草稿</NButton>
        <NButton
          size="small"
          type="primary"
          class="bench-ai-entry"
          data-testid="bench-open-workspace"
          @click="openInWorkspace"
        >
          在智能工作台分析
        </NButton>
      </span>
      <span class="eb-u-c414e53d">
        当前对象：{{ leader.name }} · {{ leader.position }} · 任期 {{ leader.tenureStart }} 至
        {{ leader.tenureEnd }} （既有台账编号
        <span class="eb-mono">{{ leader.sourceRef }}</span>
        ，专版样本 ID 前缀
        <span class="eb-mono">econb-</span>
        ，只读关联不回写）； 演示数据为前端内存态，勾选与筛选刷新后复位，导出为真实文件下载。
      </span>
    </div>

    <!-- 平台方法库口径（getSpecialType 只读）：名称/依据/程序/指标，与全平台一致 -->
    <details class="eb-catalog">
      <summary>
        平台方法库口径（{{ catalog?.code || 'ZX-ACC-01' }} · {{ catalog?.name || '经济责任审计' }}）：依据
        {{ catalog?.basis?.length ?? 0 }} 项 / 程序 {{ catalog?.programs?.length ?? 0 }} 套 / 指标
        {{ catalog?.indicators?.length ?? 0 }} 项（点击展开，只读）
      </summary>
      <p class="eb-catalog-tagline">{{ catalog?.tagline }}——{{ catalog?.summary }}</p>
      <div class="eb-catalog-grid">
        <div class="eb-catalog-col">
          <h4>审计依据（{{ catalog?.basis?.length ?? 0 }}）</h4>
          <ul>
            <li v-for="b in catalog?.basis || []" :key="b.name">
              <b>{{ b.name }}</b>
              <span>{{ b.clause }}；用途：{{ b.usage }}</span>
            </li>
          </ul>
        </div>
        <div class="eb-catalog-col">
          <h4>审计程序（{{ catalog?.programs?.length ?? 0 }}）</h4>
          <ul>
            <li v-for="p in catalog?.programs || []" :key="p.code">
              <b>{{ p.code }} {{ p.name }}</b>
              <span>{{ p.method }}（数据源：{{ p.dataSource }}）</span>
            </li>
          </ul>
        </div>
      </div>
      <p class="eb-catalog-note">
        评价指标（{{ catalog?.indicators?.length ?? 0 }}
        项，含公式/目标/实际/权重/得分）见下方「任期经营业绩综合评价画像」只读指标表。
      </p>
    </details>

    <!-- 总览 KPI -->
    <div class="eb-kpi-row">
      <div class="eb-kpi is-high">
        <span class="eb-kpi-label">三重一大决策抽查 / 命中</span>
        <span class="eb-kpi-num">
          {{ overview.decisionCount }}
          <small>项 / {{ overview.hitCount }} 条</small>
        </span>
        <span class="eb-kpi-foot">其中高风险命中 {{ overview.highCount }} 条</span>
      </div>
      <div class="eb-kpi is-mid">
        <span class="eb-kpi-label">问题责任认定 / 问题金额</span>
        <span class="eb-kpi-num">
          {{ overview.findingCount }}
          <small>个 / {{ fmtWan(overview.issueAmount) }} 万元</small>
        </span>
        <span class="eb-kpi-foot">项目涉及金额 {{ fmtWan(overview.projectAmount) }} 万元（分列）</span>
      </div>
      <div class="eb-kpi">
        <span class="eb-kpi-label">责任结构（直接/主管/领导）</span>
        <span class="eb-kpi-num">
          {{ overview.direct }}
          <small>/ {{ overview.supervisory }} / {{ overview.leader }} 项</small>
        </span>
        <span class="eb-kpi-foot">按审计认定责任类型统计</span>
      </div>
      <div class="eb-kpi" :class="totalScore < 75 ? 'is-high' : totalScore < 85 ? 'is-mid' : 'is-ok'">
        <span class="eb-kpi-label">任期业绩加权综合评分</span>
        <span class="eb-kpi-num">
          {{ totalScore }}
          <small>分 · {{ grade.grade }} {{ grade.label }}</small>
        </span>
        <span class="eb-kpi-foot">六维加权，专版穿透复核口径</span>
      </div>
      <div class="eb-kpi" :class="overview.pendingClue ? 'is-mid' : 'is-ok'">
        <span class="eb-kpi-label">廉洁从业 / 信访线索</span>
        <span class="eb-kpi-num">
          {{ overview.clueCount }}
          <small>条</small>
        </span>
        <span class="eb-kpi-foot">待核实 {{ overview.pendingClue }} 条</span>
      </div>
    </div>

    <EconScoreProfile :score="score" :catalog="catalog" />
    <EconPowerMatrix
      :leader="leader"
      :powers="ECON_POWER_MATRIX"
      :decisions="leaderDecisions"
      :findings="leaderFindings"
      :hit-index="hitIndex"
    />
    <EconDecisionModel :leader="leader" :decisions="leaderDecisions" :hit-index="hitIndex" />
    <EconResponsibility
      :findings="leaderFindings"
      :clues="leaderClues"
      :powers="ECON_POWER_MATRIX"
      :decisions="leaderDecisions"
    />
    <EconChecklist />
    <EconAiPanel :snapshot="snapshot" @export-word="exportWord" />

    <p class="eb-note">
      口径与边界：本专版为 AUDIT-TOP-TIER 3.0 L1 差异化标杆演示，数据仅存于前端内存（新 ID 统一 econb- 前缀），
      不修改既有台账、种子数据与跨模块引用，不请求或重启后端服务；金额严格区分「项目涉及金额」（决策/合同/费用发生口径）
      与「问题金额」（审计认定违规/损失口径）。AI 研判为本地确定性规则，只给建议、不修改业务事实。
    </p>
  </div>
</template>

<style src="./econ-bench.css"></style>
