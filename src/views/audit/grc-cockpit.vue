<script setup lang="ts">
// 20261225-chenweihua：GRC 一体化驾驶舱（W31 GRC + 穿透式监管 + 指标×风险联动 的统一入口）。
// 依赖：api-grc.ts（indicator/penetration/intel/platform 四个域）；被依赖：导航「GRC 一体化」。
// 约束：行动优先——右栏只放可点进去处理的事项（提示函/巡检单据/待核实情报），图表区最多 3 块。
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import GapAReadonlyBadge from './components/gap/GapAReadonlyBadge.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadWord, escapeHtml, fileStamp } from './demo/ext/depth-C06';
import type {
  AiAdviceData,
  IndicatorRiskLink,
  IntelEvent,
  LetterRow,
  PatrolTicket,
  PenetrationNode
} from './types-grc';

const router = useRouter();
const loading = ref(false);
const err = ref('');
const links = ref<IndicatorRiskLink[]>([]);
const tree = ref<PenetrationNode | null>(null);
const intel = ref<IntelEvent[]>([]);
const letters = ref<LetterRow[]>([]);
const tickets = ref<PatrolTicket[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [l, t, i, le, tk] = await Promise.all([
      grcApi.linkage.list(),
      grcApi.penetration.tree(),
      grcApi.intel.events(),
      grcApi.platform.letters(),
      grcApi.platform.tickets()
    ]);
    links.value = l;
    tree.value = t;
    intel.value = i;
    letters.value = le;
    tickets.value = tk;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

interface FlatNode {
  node: PenetrationNode;
  depth: number;
}
function walk(n: PenetrationNode, depth: number, out: FlatNode[]): FlatNode[] {
  out.push({ node: n, depth });
  n.children.forEach(c => walk(c, depth + 1, out));
  return out;
}
const nodes = computed<FlatNode[]>(() => (tree.value ? walk(tree.value, 0, []) : []));

const kpi = computed(() => {
  const l = links.value;
  const issues = nodes.value.flatMap(n => n.node.issues);
  const openIssues = issues.filter(i => i.status !== '已整改' && i.status !== '已关闭');
  return {
    lights: {
      red: l.filter(x => x.light === 'RED').length,
      yellow: l.filter(x => x.light === 'YELLOW').length,
      green: l.filter(x => x.light === 'GREEN').length
    },
    warn: l.filter(x => Boolean(x.warnTicketNo)).length,
    pendingIntel: intel.value.filter(e => e.verifyStatus === 'PENDING').length,
    openLetters: letters.value.filter(x => x.status !== 'CLOSED' && x.status !== 'DRAFT').length,
    openTickets: tickets.value.filter(t => t.status !== 'CLOSED').length,
    openIssues: openIssues.length,
    highIssues: openIssues.filter(i => i.severity === 'HIGH').length
  };
});

const topNodes = computed(() =>
  nodes.value
    .filter(n => n.node.level !== '板块')
    .slice()
    .sort((a, b) => b.node.riskScore - a.node.riskScore)
    .slice(0, 5)
);

const lightTotal = computed(() => Math.max(1, kpi.value.lights.red + kpi.value.lights.yellow + kpi.value.lights.green));
function pct(v: number): number {
  return Math.round((v / lightTotal.value) * 100);
}

// C06：驾驶舱快照导出（导航型看板，写操作均在各业务页维护；本页仅导出当前聚合结果）
function exportSnapshotWord(): void {
  if (!links.value.length && !tree.value) {
    toastError('驾驶舱数据尚未加载完成');
    return;
  }
  const k = kpi.value;
  const linkRows = links.value
    .map(
      x =>
        `<tr><td>${escapeHtml(x.indicatorCode)}</td><td>${escapeHtml(x.indicatorName)}</td><td>${x.value}${escapeHtml(
          x.unit
        )}</td><td>${x.light}</td><td>${escapeHtml(x.linkedRiskName)}</td><td>${escapeHtml(x.orgName)}</td><td>${escapeHtml(
          x.owner
        )}</td></tr>`
    )
    .join('');
  const nodeRows = topNodes.value
    .map(n => `<tr><td>${escapeHtml(n.node.name)}</td><td>${escapeHtml(n.node.level)}</td><td>${n.node.riskScore}</td></tr>`)
    .join('');
  const body = `
    <h2>GRC 一体化驾驶舱快照</h2>
    <p>导出时间：${new Date().toLocaleString('zh-CN', { hour12: false })}；数据来源：当前 GRC 演示内存态（刷新复位）。</p>
    <h3>一、态势概览</h3>
    <p>指标亮灯：红 ${k.lights.red} / 黄 ${k.lights.yellow} / 绿 ${k.lights.green}；已转预警 ${k.warn} 项。</p>
    <p>待核实情报 ${k.pendingIntel}；在办提示函 ${k.openLetters}；在办巡检单 ${k.openTickets}；穿透问题线索 ${k.openIssues}（高风险 ${k.highIssues}）。</p>
    <h3>二、指标×风险联动（${links.value.length}）</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>指标编码</th><th>指标</th><th>当前值</th><th>亮灯</th><th>关联风险</th><th>组织</th><th>责任人</th></tr></thead><tbody>${linkRows}</tbody></table>
    <h3>三、穿透风险评分 TOP5</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>节点</th><th>层级</th><th>风险评分</th></tr></thead><tbody>${nodeRows}</tbody></table>
  `;
  downloadWord(`GRC驾驶舱快照-${fileStamp()}.doc`, 'GRC 一体化驾驶舱快照', body);
  toastOk('GRC 驾驶舱快照 Word 已导出');
}

const TODO_ITEMS = computed(() => [
  {
    key: 'letters',
    title: '提示函待反馈/签收',
    count: letters.value.filter(x => x.status === 'SENT' || x.status === 'SIGNED' || x.status === 'FEEDBACK').length,
    hint: `截止日最近：${letters.value.filter(x => x.status !== 'CLOSED' && x.status !== 'DRAFT')[0]?.deadline || '—'}`,
    to: '/audit/platform/center',
    action: '去处理'
  },
  {
    key: 'tickets',
    title: '巡检风险单待办',
    count: tickets.value.filter(t => t.status !== 'CLOSED').length,
    hint: '含自动发单与自动闭环标记',
    to: '/audit/platform/center',
    action: '去处理'
  },
  {
    key: 'intel',
    title: '外部情报待核实',
    count: kpi.value.pendingIntel,
    hint: '未核实不得转预警（R-PROF-003）',
    to: '/audit/profile/intel',
    action: '去核实'
  },
  {
    key: 'issues',
    title: '穿透监管线索待整改',
    count: kpi.value.openIssues,
    hint: `其中高风险 ${kpi.value.highIssues} 条`,
    to: '/audit/supervision/penetration',
    action: '去穿透'
  }
]);

const advice = computed<AiAdviceData>(() => ({
  title: 'GRC 一体化态势解读',
  text:
    `当前指标亮灯 ${kpi.value.lights.red} 红 / ${kpi.value.lights.yellow} 黄，已生成预警单 ${kpi.value.warn} 单；` +
    `穿透监管未闭环线索 ${kpi.value.openIssues} 条（高风险 ${kpi.value.highIssues} 条），` +
    `提示函 ${kpi.value.openLetters} 封待闭环、巡检单据 ${kpi.value.openTickets} 张待办、外部情报 ${kpi.value.pendingIntel} 条待核实。` +
    `建议先处理"高风险穿透线索 + 待核实情报"，再复核红灯指标对应控制有效性（建议，需人工确认）。`,
  basis: [
    '指标亮灯来自 W28-03 规则（不在驾驶舱重算）',
    '穿透线索来自 /supervision/penetration/tree',
    `情报待核实 ${kpi.value.pendingIntel} 条，按 R-PROF-003 未核实不得转预警`
  ],
  confidence: 0.85,
  mode: '规则聚合 + 模板生成 · 演示口径'
}));

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <AuditPage
    title="GRC 一体化驾驶舱"
    desc="治理·风险·合规·内控·审计·穿透监管 一屏总览：行动优先，先处理高风险，再看态势"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice :advice="advice" />
    <!-- 20261227 L2-A：驾驶舱只读展示标注，不做假表单；页面跳转与导出保持原逻辑 -->
    <GapAReadonlyBadge
      block
      label="只读驾驶舱"
      reason="本页为 GRC 一体化只读驾驶舱，集中展示核心体征、风险预警与穿透监管入口，数据来自各业务台账与指标聚合；本页不提供新增、编辑、删除等台账维护操作，处理动作请通过右侧事项跳转至对应业务页面完成。"
    />
    <template #actions>
      <NButton size="small" @click="exportSnapshotWord">导出快照（Word）</NButton>
      <NButton size="small" @click="go('/audit/linkage/indicator')">指标×风险联动</NButton>
      <NButton size="small" type="primary" @click="go('/audit/supervision/penetration')">穿透式监管</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !links.length">
      <PanelCard title="核心体征" extra="同一口径一次取数，口径说明见各面板右上角">
        <div class="kpis">
          <button type="button" class="kpi" @click="go('/audit/linkage/indicator')">
            <span class="kpi-k">指标红灯 / 预警单</span>
            <b class="kpi-v">{{ kpi.lights.red }} / {{ kpi.warn }}</b>
            <span class="kpi-s">黄灯 {{ kpi.lights.yellow }} · 绿灯 {{ kpi.lights.green }}</span>
          </button>
          <button type="button" class="kpi" @click="go('/audit/supervision/penetration')">
            <span class="kpi-k">穿透未闭环线索</span>
            <b class="kpi-v">{{ kpi.openIssues }}</b>
            <span class="kpi-s">高风险 {{ kpi.highIssues }} 条</span>
          </button>
          <button type="button" class="kpi" @click="go('/audit/platform/center')">
            <span class="kpi-k">提示函 / 巡检单在办</span>
            <b class="kpi-v">{{ kpi.openLetters }} / {{ kpi.openTickets }}</b>
            <span class="kpi-s">提示函闭环率按状态统计</span>
          </button>
          <button type="button" class="kpi" @click="go('/audit/profile/intel')">
            <span class="kpi-k">外部情报待核实</span>
            <b class="kpi-v">{{ kpi.pendingIntel }}</b>
            <span class="kpi-s">未核实不得转预警</span>
          </button>
        </div>
      </PanelCard>

      <div class="layout">
        <div class="col">
          <PanelCard title="指标亮灯结构" :extra="`映射指标 ${links.length} 项 · 口径 W28-03`">
            <div class="lbar">
              <span
                class="lbar-seg seg-red"
                :style="{ width: `${pct(kpi.lights.red)}%` }"
                :title="`红灯 ${kpi.lights.red}`"
              />
              <span
                class="lbar-seg seg-yellow"
                :style="{ width: `${pct(kpi.lights.yellow)}%` }"
                :title="`黄灯 ${kpi.lights.yellow}`"
              />
              <span
                class="lbar-seg seg-green"
                :style="{ width: `${pct(kpi.lights.green)}%` }"
                :title="`绿灯 ${kpi.lights.green}`"
              />
            </div>
            <div class="legend">
              <span>
                <LightTag tone="red" :text="`红灯 ${kpi.lights.red}`" />
                超红线
              </span>
              <span>
                <LightTag tone="yellow" :text="`黄灯 ${kpi.lights.yellow}`" />
                临界
              </span>
              <span>
                <LightTag tone="green" :text="`绿灯 ${kpi.lights.green}`" />
                正常
              </span>
            </div>
          </PanelCard>

          <PanelCard title="穿透重点对象 TOP 5" extra="按穿透风险分排序（规则加权）">
            <div class="rank">
              <button
                v-for="(n, idx) in topNodes"
                :key="n.node.id"
                type="button"
                class="rank-row"
                @click="go('/audit/supervision/penetration')"
              >
                <span class="rank-no">{{ idx + 1 }}</span>
                <span class="rank-main">
                  <span class="rank-name">{{ n.node.name }}</span>
                  <span class="rank-org">{{ n.node.level }} · {{ n.node.orgName }}</span>
                </span>
                <span class="rank-bar"><RiskBar :value="n.node.riskScore" /></span>
                <LightTag
                  :tone="n.node.riskLevel === '重大' ? 'red' : n.node.riskLevel === '较大' ? 'yellow' : 'green'"
                  :text="n.node.riskLevel"
                />
              </button>
              <div v-if="!topNodes.length"><NEmpty description="暂无穿透节点数据" size="small" /></div>
            </div>
          </PanelCard>
        </div>

        <div class="col">
          <PanelCard title="待处理事项" extra="右栏只放可点进去处理的事项">
            <div class="todo">
              <div v-for="t in TODO_ITEMS" :key="t.key" class="todo-row">
                <div class="todo-main">
                  <span class="todo-title">{{ t.title }}</span>
                  <span class="todo-sub">{{ t.hint }}</span>
                </div>
                <b class="todo-count">{{ t.count }}</b>
                <NButton size="tiny" secondary @click="go(t.to)">{{ t.action }}</NButton>
              </div>
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  background: var(--pv-surface);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.kpi:hover {
  border-color: var(--pv-primary);
}
.kpi-k {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col > .pc,
.col > .aa {
  flex: 1 1 0;
}
.lbar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: rgb(var(--base-text-color) / 0.1);
}
.lbar-seg {
  display: block;
  height: 100%;
}
.seg-red {
  background: rgb(var(--error-color));
}
.seg-yellow {
  background: rgb(var(--warning-color));
}
.seg-green {
  background: rgb(var(--success-color));
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.rank {
  display: flex;
  flex-direction: column;
}
.rank-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 8px;
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.rank-row:last-child {
  border-bottom: 0;
}
.rank-row:hover {
  background: var(--pv-fill);
}
.rank-no {
  flex: 0 0 18px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rank-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rank-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rank-org {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rank-bar {
  flex: 0 0 130px;
}
.todo {
  display: flex;
  flex-direction: column;
}
.todo-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo-row:last-child {
  border-bottom: 0;
}
.todo-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.todo-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.todo-sub {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.todo-count {
  flex: 0 0 auto;
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.muted-line {
  padding: 12px 0;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
