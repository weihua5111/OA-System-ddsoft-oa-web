<script setup lang="ts">
// 20261225-chenweihua：穿透式监管视图（集团→板块→子公司→项目 四级穿透；资金/担保/股权/投资/采购/资产六类穿透指标）。
// 依赖：api-grc.ts（/supervision/penetration/tree）；被依赖：GRC 驾驶舱（下钻入口）、导航「GRC 一体化」。
// 约束：监管口径（穿透到最终受益人/最终用途/最终项目）由数据源给出，页面只做层级展示与线索闭环登记。
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText } from './feedback';
import type { AiAdviceData, Light, PenetrationNode, Severity } from './types-grc';

const loading = ref(false);
const err = ref('');
const root = ref<PenetrationNode | null>(null);
const selectedId = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    root.value = await grcApi.penetration.tree();
    if (!selectedId.value && root.value) selectedId.value = root.value.id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const LEVEL_DEPTH: Record<PenetrationNode['level'], number> = { 集团: 0, 板块: 1, 子公司: 2, 项目: 3 };

interface FlatRow {
  node: PenetrationNode;
  depth: number;
}

function walk(node: PenetrationNode, depth: number, out: FlatRow[]): FlatRow[] {
  out.push({ node, depth });
  node.children.forEach(c => walk(c, depth + 1, out));
  return out;
}

const flat = computed<FlatRow[]>(() => (root.value ? walk(root.value, 0, []) : []));
const selected = computed(() => flat.value.find(f => f.node.id === selectedId.value)?.node || root.value);

const stats = computed(() => {
  const nodes = flat.value.map(f => f.node);
  const issues = nodes.flatMap(n => n.issues);
  const closed = issues.filter(i => i.status === '已整改' || i.status === '已关闭').length;
  return {
    nodes: nodes.length,
    metrics: nodes.reduce((sum, n) => sum + n.metrics.length, 0),
    issues: issues.length,
    high: issues.filter(i => i.severity === 'HIGH').length,
    closedRate: issues.length ? Math.round((closed / issues.length) * 100) : 100
  };
});

const RULES = [
  { name: '资金穿透', desc: '资金池/大额支付穿透至最终收款方与最终用途', hits: 2, status: '已启用' },
  { name: '担保穿透', desc: '对外担保穿透至被担保方资产负债率与代偿敞口', hits: 1, status: '已启用' },
  { name: '股权穿透', desc: '股权质押/多层持股穿透至最终受益人与平仓线', hits: 1, status: '已启用' },
  { name: '投资穿透', desc: '重大投资穿透至项目进度、超付款与投后评价', hits: 2, status: '已启用' },
  { name: '采购穿透', desc: '采购与供应商穿透至集中度与关联关系', hits: 1, status: '已启用' },
  { name: '资产穿透', desc: '重要资产穿透至权属、抵押与运营效益', hits: 0, status: '观察中' }
];

const RULE_TOTAL_HITS = RULES.reduce((s, r) => s + r.hits, 0);

const LIGHT_TONE: Record<Light, 'red' | 'yellow' | 'green'> = { RED: 'red', YELLOW: 'yellow', GREEN: 'green' };
const LIGHT_TEXT: Record<Light, string> = { RED: '红线', YELLOW: '临界', GREEN: '正常' };
const SEV_TONE: Record<Severity, 'red' | 'yellow' | 'neutral'> = { HIGH: 'red', MID: 'yellow', LOW: 'neutral' };
const SEV_TEXT: Record<Severity, string> = { HIGH: '高', MID: '中', LOW: '低' };
function lightTone(l: Light): 'red' | 'yellow' | 'green' {
  return LIGHT_TONE[l];
}
function lightText(l: Light): string {
  return LIGHT_TEXT[l];
}
function sevTone(s: Severity): 'red' | 'yellow' | 'neutral' {
  return SEV_TONE[s];
}
function sevText(s: Severity): string {
  return SEV_TEXT[s];
}
function levelTone(l: PenetrationNode['level']): 'info' | 'neutral' {
  return l === '集团' ? 'info' : 'neutral';
}
function riskTone(level: string): 'red' | 'yellow' | 'green' | 'neutral' {
  if (level === '重大') return 'red';
  if (level === '较大') return 'yellow';
  if (level === '一般' || level === '低') return 'green';
  return 'neutral';
}

const advice = computed<AiAdviceData | null>(() => {
  const s = selected.value;
  if (!s) return null;
  const nums = flat.value.filter(f => f.node.level === '子公司').map(f => f.node.riskScore);
  const worst = flat.value
    .filter(f => f.node.level !== '板块')
    .reduce((a, b) => (b.node.riskScore > a.node.riskScore ? b : a));
  return {
    title: '穿透结论解读',
    text:
      `当前穿透对象「${s.name}」（${s.level}）风险分 ${s.riskScore}（${s.riskLevel}），存量问题线索 ${s.issues.length} 条。` +
      `全集团 ${nums.length} 家子公司平均风险分 ${nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0}，` +
      `最高为「${worst.node.name}」${worst.node.riskScore} 分，建议将其列为下一轮穿透检查重点并核对资金支付与担保备案（建议，需人工确认）。`,
    basis: [
      `规则命中：${RULE_TOTAL_HITS} 条（担保/股权/投资/资金/采购穿透规则）`,
      '数据来源：穿透树节点指标与问题线索，未使用模型推断数值',
      `统计口径：剔除板块层（${flat.value.filter(f => f.node.level === '板块').length} 个板块）计算子公司均值`
    ],
    confidence: 0.84,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});
</script>

<template>
  <AuditPage
    title="穿透式监管"
    desc="集团 → 板块 → 子公司 → 项目 四级穿透；穿透到最终受益人、最终用途、最终项目，线索直连 GRC 整改闭环"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !root">
      <PanelCard title="穿透监管概览" extra="穿透层级、指标与线索统计（口径见下方说明）">
        <div class="strip">
          <div class="strip-cell">
            <b class="strip-v">{{ stats.nodes }}</b>
            <span class="strip-k">穿透节点</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.metrics }}</b>
            <span class="strip-k">穿透指标项</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.issues }}</b>
            <span class="strip-k">问题线索</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.high }}</b>
            <span class="strip-k">高风险线索</span>
          </div>
          <div class="strip-cell">
            <b class="strip-v">{{ stats.closedRate }}%</b>
            <span class="strip-k">线索闭环率</span>
          </div>
        </div>
      </PanelCard>

      <div class="layout">
        <div class="col">
          <PanelCard title="组织与项目穿透树" :extra="`${flat.length} 个穿透节点 · 点击节点查看穿透指标与线索`">
            <div class="tree" role="tree" aria-label="穿透层级树">
              <button
                v-for="f in flat"
                :key="f.node.id"
                type="button"
                role="treeitem"
                :aria-selected="selectedId === f.node.id"
                class="tree-row"
                :class="{ on: selectedId === f.node.id }"
                :style="{ paddingLeft: `${10 + (LEVEL_DEPTH[f.node.level] || 0) * 18 + f.depth * 2}px` }"
                @click="selectedId = f.node.id"
              >
                <span class="tree-line" :class="`lv-${f.node.level}`" />
                <LightTag :tone="levelTone(f.node.level)" :text="f.node.level" />
                <span class="tree-name">{{ f.node.name }}</span>
                <span class="tree-org">{{ f.node.orgName }}</span>
                <LightTag :tone="riskTone(f.node.riskLevel)" :text="f.node.riskLevel" />
                <span class="tree-score">{{ f.node.riskScore }}</span>
                <span v-if="f.node.issues.length" class="tree-issue">{{ f.node.issues.length }} 线索</span>
              </button>
            </div>
          </PanelCard>

          <PanelCard v-if="selected" :title="`${selected.name} · 穿透指标`" :extra="selected.orgName">
            <div class="metrics">
              <div v-for="m in selected.metrics" :key="m.name" class="metric">
                <span class="metric-k">{{ m.name }}</span>
                <div class="metric-row">
                  <b class="metric-v">{{ m.value }}</b>
                  <LightTag :tone="lightTone(m.light)" :text="lightText(m.light)" />
                </div>
              </div>
              <div v-if="!selected.metrics.length"><NEmpty description="该节点暂无穿透指标" size="small" /></div>
            </div>

            <div class="sub-title">风险评分（规则加权）</div>
            <RiskBar :value="selected.riskScore" />

            <div class="sub-title">问题线索（{{ selected.issues.length }}）</div>
            <div class="issue-list">
              <div v-for="i in selected.issues" :key="i.id" class="issue">
                <div class="issue-main">
                  <span class="issue-id">{{ i.id }}</span>
                  <span class="issue-title">{{ i.title }}</span>
                </div>
                <div class="issue-meta">
                  <LightTag :tone="sevTone(i.severity)" :text="`${sevText(i.severity)}风险`" />
                  <LightTag tone="info" :text="i.status" />
                  <span class="issue-owner">{{ i.owner }}</span>
                  <span class="issue-due">期限 {{ i.due }}</span>
                </div>
              </div>
              <div v-if="!selected.issues.length">
                <NEmpty description="该节点暂无问题线索，穿透检查未发现异常" size="small" />
              </div>
            </div>
          </PanelCard>
        </div>

        <div class="col">
          <PanelCard title="穿透式监督规则" extra="6 类穿透规则">
            <div v-for="r in RULES" :key="r.name" class="rule">
              <div class="rule-main">
                <span class="rule-name">{{ r.name }}</span>
                <span class="rule-desc">{{ r.desc }}</span>
              </div>
              <div class="rule-meta">
                <span class="rule-hits">命中 {{ r.hits }}</span>
                <LightTag :tone="r.status === '已启用' ? 'green' : 'neutral'" :text="r.status" />
              </div>
            </div>
            <div class="note">
              穿透式监管聚焦「上级看得到下级、看得穿层级、管得住末梢」：资金/担保/股权/投资/采购/资产六条线穿透到最终对象；
              线索按 GRC 协同规则（W31-05）生成整改与督办任务，闭环率纳入管理层考核（W36-10）。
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
.strip {
  display: flex;
  align-items: stretch;
}
.strip-cell {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border-left: 1px solid var(--pv-border-soft);
}
.strip-cell:first-child {
  padding-left: 0;
  border-left: 0;
}
.strip-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.strip-k {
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
.tree {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.tree-row:hover {
  background: var(--pv-fill);
}
.tree-row.on {
  background: var(--pv-primary-soft);
}
.tree-line {
  flex: 0 0 3px;
  width: 3px;
  height: 18px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-border);
}
.tree-line.lv-集团 {
  background: rgb(var(--primary-color));
}
.tree-line.lv-项目 {
  background: rgb(var(--warning-color));
}
.tree-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-org {
  flex: 1 1 60px;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tree-score {
  flex: 0 0 auto;
  min-width: 26px;
  font-size: 13px;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.tree-issue {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.metrics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}
.metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
}
.metric.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
.metric-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.metric-v {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.sub-title {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue:last-child {
  border-bottom: 0;
}
.issue-main {
  min-width: 0;
  display: flex;
  gap: 8px;
  align-items: baseline;
}
.issue-id {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.issue-title {
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
}
.issue-meta {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.issue-owner,
.issue-due {
  white-space: nowrap;
}
.muted-line {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 8px 0;
}
.rule {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rule:last-of-type {
  border-bottom: 0;
}
.rule-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rule-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.rule-desc {
  font-size: 12px;
  color: var(--pv-muted);
}
.rule-meta {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.rule-hits {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.note {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .strip {
    flex-wrap: wrap;
    gap: 12px 0;
  }
  .strip-cell {
    flex: 1 1 30%;
  }
}
</style>
