<script setup lang="ts">
// 20261225-chenweihua：内控驾驶舱（W1 核心页，数据源 GET /audit/v1/dashboard/overview）。
// 口径：风险类 KPI 排除「已取消」风险；控制类 KPI 排除「已失效」控制；
//       覆盖率取最新年度「已发布」RCM 的覆盖结果（无已发布矩阵时为 0）。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import AuditActionInbox from './components/AuditActionInbox.vue';
import DefenseLineTag from './components/DefenseLineTag.vue';
import HeatmapMatrix from './components/HeatmapMatrix.vue';
import { auditApi } from './api';
import { remediationApi } from './api/remediation-ext-api';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, downloadWord, escapeHtml, fileStamp } from './demo/ext/depth-C06';
import {
  CONTROL_MODE_MAP,
  DIMENSION_MAP,
  EFFECTIVENESS_MAP,
  LOG_MODULE_MAP,
  RISK_LEVEL_MAP,
  calcLevel,
  fmtTime,
  levelTagType
} from './constants';
import type { DashboardOverview, NameValue, Risk } from './types';
import type { Issue } from './demo/ext/remediation-ext';
import PageAiAdvice from './components/PageAiAdvice.vue';
import GapBReadonlyBadge from './components/gap/gapB-ReadonlyBadge.vue';

const router = useRouter();
const loading = ref(true);
const err = ref('');
const data = ref<DashboardOverview | null>(null);
const activeCell = ref<{ likelihood: number; impact: number } | null>(null);
const actionRisks = ref<Risk[]>([]);
const actionIssues = ref<Issue[]>([]);
const actionError = ref('');

// 行动收件箱与主看板解耦加载：待办源不可用时只标红收件箱，不遮掉只读概览。
async function loadActionSources(): Promise<void> {
  actionError.value = '';
  const [r, i] = await Promise.allSettled([
    auditApi.risk.page({ pageNum: 1, pageSize: 500 }),
    remediationApi.issue.page({ pageNum: 1, pageSize: 500 })
  ]);
  actionRisks.value = r.status === 'fulfilled' ? r.value.rows || [] : [];
  actionIssues.value = i.status === 'fulfilled' ? i.value.rows || [] : [];
  const failed = [r, i].filter(x => x.status === 'rejected') as PromiseRejectedResult[];
  actionError.value = failed.map(x => errText(x.reason)).join('；');
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    data.value = await auditApi.dashboard.overview();
    loadActionSources();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const levelTotal = computed(() => (data.value?.riskLevelDist || []).reduce((s, x) => s + x.value, 0));

/** 风险等级分布（按 重大→较大→一般→低 固定顺序） */
const levelBars = computed<NameValue[]>(() => {
  const map = new Map((data.value?.riskLevelDist || []).map(x => [x.code, x]));
  return ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(
    code => map.get(code) || { code, label: RISK_LEVEL_MAP[code], value: 0 }
  );
});

const dimBars = computed<Array<{ code: string; label: string; value: number; pct: number }>>(() => {
  const raw = data.value?.dimensionDist || [];
  const map = new Map(raw.map(x => [x.code, x.value]));
  const max = Math.max(1, ...raw.map(x => x.value));
  return Object.keys(DIMENSION_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: DIMENSION_MAP[code], value, pct: Math.round((value / max) * 100) };
  });
});

const modeBars = computed(() => {
  const map = new Map((data.value?.controlModeDist || []).map(x => [x.code, x.value]));
  const total = Math.max(1, data.value?.controlTotal || 0);
  return Object.keys(CONTROL_MODE_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: CONTROL_MODE_MAP[code], value, pct: Math.round((value / total) * 100) };
  });
});

const effBars = computed(() => {
  const map = new Map((data.value?.controlEffectivenessDist || []).map(x => [x.code, x.value]));
  const total = Math.max(1, data.value?.controlTotal || 0);
  return Object.keys(EFFECTIVENESS_MAP).map(code => {
    const value = map.get(code) || 0;
    return { code, label: EFFECTIVENESS_MAP[code], value, pct: Math.round((value / total) * 100) };
  });
});

function goRisk(level?: string): void {
  router.push({ path: '/audit/risk/list', query: level ? { riskLevel: level } : {} });
}

function onCell(l: number, i: number): void {
  activeCell.value =
    activeCell.value && activeCell.value.likelihood === l && activeCell.value.impact === i
      ? null
      : { likelihood: l, impact: i };
}

const topRisks = computed(() => data.value?.topRisks || []);

// 偏好判定只表达剩余分与容忍区间的关系，和风险等级分档分属两套口径。
function appetiteCode(score: number): 'WITHIN' | 'NEAR' | 'BREACH' {
  const level = calcLevel(score);
  if (level === 'CRITICAL' || level === 'HIGH') return 'BREACH';
  if (level === 'MEDIUM') return 'NEAR';
  return 'WITHIN';
}

// C06：驾驶舱快照真实导出（基于当前已加载全量 overview，不改变 ./api 与 C03 store）
function exportSnapshotWord(): void {
  const d = data.value;
  if (!d) {
    toastError('驾驶舱数据尚未加载完成');
    return;
  }
  const levelRows = levelBars.value.map(b => `<tr><td>${escapeHtml(b.label)}</td><td>${b.value}</td></tr>`).join('');
  const dimRows = dimBars.value.map(b => `<tr><td>${escapeHtml(b.label)}</td><td>${b.value}</td></tr>`).join('');
  const topRows = topRisks.value
    .map(
      (r, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.code)}</td><td>${escapeHtml(
          r.ownerName || '-'
        )}</td><td>${r.inherentScore}→${r.residualScore}</td><td>${escapeHtml(RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel)}</td></tr>`
    )
    .join('');
  const body = `
    <h2>内控审计驾驶舱快照</h2>
    <p>导出时间：${new Date().toLocaleString('zh-CN', { hour12: false })}；数据来源：当前驾驶舱接口/演示数据（只读快照）。</p>
    <h3>一、核心指标</h3>
    <p>风险总数 <b>${d.riskTotal}</b>（关键 ${d.keyRiskTotal} / 重大 ${d.criticalRiskCount} / 较大 ${d.highRiskCount}）；
    风险评估 ${d.assessCount}（生效 ${d.activeRiskCount} / 草稿 ${d.draftRiskCount}）。</p>
    <p>控制总数 <b>${d.controlTotal}</b>（关键 ${d.keyControlTotal} / 已测试 ${d.controlTested}）；控制测试率 ${d.controlTestRate}%；控制有效率 ${d.controlEffectiveRate}%（有效 ${d.controlEffective} 项）。</p>
    <p>RCM 覆盖率 ${d.coverageRate}%（关键风险 ${d.keyCoverageRate}%）；RCM 共 ${d.rcmTotal} 套，已发布 ${d.publishedRcmCount} 套。</p>
    <h3>二、风险等级分布</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>等级</th><th>数量</th></tr></thead><tbody>${levelRows}</tbody></table>
    <h3>三、风险维度分布</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>维度</th><th>数量</th></tr></thead><tbody>${dimRows}</tbody></table>
    <h3>四、高风险 TOP 8</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>排名</th><th>风险</th><th>编码</th><th>责任人</th><th>固有→剩余</th><th>等级</th></tr></thead><tbody>${topRows}</tbody></table>
  `;
  downloadWord(`内控驾驶舱快照-${fileStamp()}.doc`, '内控审计驾驶舱快照', body);
  toastOk('驾驶舱快照 Word 已导出（当前加载数据）');
}

function exportTopRisksCsv(): void {
  if (!topRisks.value.length) {
    toastError('当前无高风险 TOP 数据可导出');
    return;
  }
  downloadCsv(
    `驾驶舱高风险TOP-${fileStamp()}.csv`,
    ['排名', '风险编码', '风险名称', '维度', '责任人', '固有分值', '剩余分值', '等级', '是否关键'],
    topRisks.value.map((r, i) => [
      i + 1,
      r.code,
      r.name,
      DIMENSION_MAP[r.dimension] || r.dimension,
      r.ownerName || '',
      r.inherentScore,
      r.residualScore,
      RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel,
      r.isKey ? '是' : '否'
    ])
  );
  toastOk(`已导出高风险 TOP ${topRisks.value.length} 条（CSV）`);
}

const topRiskColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 64,
    render: (_r: unknown, idx: number) => h('span', { class: 'num' }, String(idx + 1))
  },
  {
    title: '风险',
    key: 'name',
    minWidth: 200,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h('div', [
        h('div', { class: 'cell-main' }, r.name),
        h('div', { class: 'cell-sub' }, `${r.code} · ${r.ownerName || '-'}`)
      ])
  },
  {
    title: '维度',
    key: 'dimension',
    width: 84,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) => DIMENSION_MAP[r.dimension] || r.dimension
  },
  {
    title: '固有 → 剩余',
    key: 'score',
    width: 120,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h('span', { class: 'num' }, [String(r.inherentScore), ' → ', h('b', String(r.residualScore))])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 72,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.riskLevel) }, () => RISK_LEVEL_MAP[r.riskLevel])
  },
  {
    title: '偏好判定',
    key: 'appetite',
    width: 96,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) =>
      h(DefenseLineTag, { kind: 'RISK_APPETITE', code: appetiteCode(r.residualScore) })
  },
  {
    title: '关键',
    key: 'isKey',
    width: 64,
    render: (r: NonNullable<DashboardOverview['topRisks']>[number]) => (r.isKey ? '是' : '否')
  }
];
</script>

<template>
  <AuditPage title="内控驾驶舱" desc="风险、控制、RCM 矩阵一屏总览：口径排除已取消风险与已失效控制">
    <PageAiAdvice page-key="dashboard" />
    <template #actions>
      <GapBReadonlyBadge
        reason="内控驾驶舱为只读分析看板，KPI、热力图与 TOP 风险均来自既有监测口径，本页仅支持查询刷新与导出，不提供新增、编辑、删除等写入操作；维护请前往风险、控制、RCM 等业务台账页。"
      />
      <NButton size="small" @click="exportTopRisksCsv">导出 TOP 风险（CSV）</NButton>
      <NButton size="small" type="primary" secondary @click="exportSnapshotWord">导出驾驶舱快照（Word）</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="panel err-panel">加载失败：{{ err }}</div>

    <NSpin :show="loading && !data">
      <div v-if="data" class="dash">
        <div class="top-layout">
          <div class="main-col">
            <!-- KPI 行 -->
            <section class="kpi-row">
              <div class="kpi kpi-link" @click="goRisk()">
                <div class="kpi-label">风险总数</div>
                <div class="kpi-value">{{ data.riskTotal }}</div>
                <div class="kpi-sub">
                  关键风险 {{ data.keyRiskTotal }} · 重大
                  <b class="c-critical">{{ data.criticalRiskCount }}</b>
                  · 较大
                  <b class="c-high">{{ data.highRiskCount }}</b>
                </div>
              </div>
              <div class="kpi kpi-link" @click="router.push('/audit/risk/list')">
                <div class="kpi-label">风险评估</div>
                <div class="kpi-value">{{ data.assessCount }}</div>
                <div class="kpi-sub">生效 {{ data.activeRiskCount }} · 草稿 {{ data.draftRiskCount }}</div>
              </div>
              <div class="kpi kpi-link" @click="router.push('/audit/control/list')">
                <div class="kpi-label">控制总数</div>
                <div class="kpi-value">{{ data.controlTotal }}</div>
                <div class="kpi-sub">关键控制 {{ data.keyControlTotal }} · 已测试 {{ data.controlTested }}</div>
              </div>
              <div class="kpi kpi-link" @click="router.push('/audit/control/list?untested=1')">
                <div class="kpi-label">控制测试率</div>
                <div class="kpi-value">
                  {{ data.controlTestRate }}
                  <small>%</small>
                </div>
                <div class="kpi-sub">已测试 / 生效控制</div>
              </div>
              <div class="kpi kpi-link" @click="router.push('/audit/control/list?effect=EFFECTIVE')">
                <div class="kpi-label">控制有效率</div>
                <div class="kpi-value">
                  {{ data.controlEffectiveRate }}
                  <small>%</small>
                </div>
                <div class="kpi-sub">运行有效 {{ data.controlEffective }} 项</div>
              </div>
              <div class="kpi kpi-link" @click="data.latestRcmId && router.push(`/audit/rcm/${data.latestRcmId}`)">
                <div class="kpi-label">RCM 风险覆盖率</div>
                <div class="kpi-value">
                  {{ data.coverageRate }}
                  <small>%</small>
                </div>
                <div class="kpi-sub">
                  关键风险覆盖 {{ data.keyCoverageRate }}%
                  <template v-if="data.latestRcmName">· {{ data.latestRcmYear }} V{{ data.latestRcmVersion }}</template>
                </div>
              </div>
            </section>

            <!-- 分布 + 热力图 -->
            <section class="grid-3">
              <div class="panel">
                <div class="panel-head">
                  <span class="panel-title">风险等级分布</span>
                  <span class="panel-hint">按剩余风险分值：≥20 重大 / ≥12 较大 / ≥6 一般</span>
                </div>
                <div v-if="levelTotal > 0" class="stack-bar">
                  <div
                    v-for="b in levelBars"
                    :key="b.code"
                    class="stack-seg"
                    :class="'seg-' + b.code.toLowerCase()"
                    :style="{ width: (b.value / levelTotal) * 100 + '%' }"
                    :title="`${b.label}：${b.value} 项`"
                  />
                </div>
                <div class="legend">
                  <button v-for="b in levelBars" :key="b.code" class="legend-item" @click="goRisk(b.code)">
                    <i class="dot" :class="'seg-' + b.code.toLowerCase()" />
                    <span>{{ b.label }}</span>
                    <b>{{ b.value }}</b>
                  </button>
                </div>

                <div class="panel-head mt">
                  <span class="panel-title">风险维度分布</span>
                  <span class="panel-hint">十类风险域</span>
                </div>
                <div class="hbar-list">
                  <div v-for="b in dimBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
              </div>

              <div class="panel">
                <div class="panel-head">
                  <span class="panel-title">风险热力图（可能性 × 影响）</span>
                  <span class="panel-hint">按剩余风险落格，点格查看</span>
                </div>
                <HeatmapMatrix :cells="data.heatmap" :active="activeCell" @cell="onCell" />
                <div class="hm-tip">
                  <template v-if="activeCell">
                    已选：可能性 {{ activeCell.likelihood }} × 影响 {{ activeCell.impact }} =
                    {{ activeCell.likelihood * activeCell.impact }} 分
                    <NButton
                      text
                      type="primary"
                      size="tiny"
                      @click="
                        router.push({
                          path: '/audit/risk/heatmap',
                          query: { l: activeCell.likelihood, i: activeCell.impact }
                        })
                      "
                    >
                      查看落格明细 →
                    </NButton>
                  </template>
                  <template v-else>共 {{ data.riskTotal }} 项风险参与落格（不含已取消）</template>
                </div>

                <div class="panel-head mt">
                  <span class="panel-title">RCM 矩阵状态</span>
                  <span class="panel-hint">共 {{ data.rcmTotal }} 套 · 已发布 {{ data.publishedRcmCount }} 套</span>
                </div>
                <div class="legend">
                  <div v-for="s in data.rcmStatusDist" :key="s.code" class="legend-item static">
                    <span>{{ s.label }}</span>
                    <b>{{ s.value }}</b>
                  </div>
                </div>
              </div>

              <div class="panel">
                <div class="panel-head">
                  <span class="panel-title">控制执行方式</span>
                  <span class="panel-hint">人工 / 自动 / 混合</span>
                </div>
                <div class="hbar-list">
                  <div v-for="b in modeBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>

                <div class="panel-head mt">
                  <span class="panel-title">控制运行有效性</span>
                  <span class="panel-hint">最近一次测试结论</span>
                </div>
                <div class="hbar-list">
                  <div v-for="b in effBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track">
                      <div class="hbar-fill" :class="'eff-' + b.code.toLowerCase()" :style="{ width: b.pct + '%' }" />
                    </div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
              </div>
            </section>

            <!-- 高风险 TOP + 动态 -->
            <section class="grid-2">
              <div class="panel">
                <div class="panel-head">
                  <span class="panel-title">高风险 TOP 8（按剩余风险分值）</span>
                  <NButton text type="primary" size="tiny" @click="goRisk()">进入风险库 →</NButton>
                </div>
                <NDataTable
                  class="dt"
                  :columns="topRiskColumns"
                  :data="topRisks"
                  :bordered="false"
                  size="small"
                  :pagination="false"
                  :row-key="(r: NonNullable<DashboardOverview['topRisks']>[number]) => r.id"
                >
                  <template #empty>
                    <NEmpty description="暂无风险" size="small" />
                  </template>
                </NDataTable>
              </div>

              <div class="panel feed-panel">
                <div class="panel-head">
                  <span class="panel-title">最近评估动态</span>
                  <NButton text type="primary" size="tiny" @click="router.push('/audit/risk/list')">查看全部 →</NButton>
                </div>
                <ul class="feed">
                  <li v-for="log in data.recentLogs || []" :key="log.id">
                    <span class="feed-mod" :class="'m-' + String(log.module || '').toLowerCase()">
                      {{ LOG_MODULE_MAP[log.module] || log.module }}
                    </span>
                    <div class="feed-body">
                      <div class="feed-text">{{ log.summary }}</div>
                      <div class="feed-meta">{{ log.operatorName || log.operator }} · {{ fmtTime(log.createdAt) }}</div>
                    </div>
                  </li>
                  <li v-if="!(data.recentLogs || []).length" class="feed-empty">
                    <NEmpty description="暂无动态" size="small" />
                  </li>
                </ul>
              </div>
            </section>
          </div>
          <aside class="side-col">
            <AuditActionInbox
              :overview="data"
              :risks="actionRisks"
              :issues="actionIssues"
              :source-error="actionError"
            />
          </aside>
        </div>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 首屏左分析右行动，避免待办被挤到下层页签 */
.top-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(320px, 1fr);
  gap: 16px;
  align-items: start;
}
.main-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.side-col {
  min-width: 0;
  position: sticky;
  top: 12px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
}
@media (max-width: 1280px) {
  .top-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .side-col {
    position: static;
  }
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition: border-color 0.15s ease;
}
.kpi-link {
  cursor: pointer;
}
.kpi-link:hover {
  border-color: var(--pv-primary);
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c-critical {
  color: #c0392b;
}
.c-high {
  color: #d9622b;
}
.grid-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.err-panel {
  color: var(--pv-error);
  border-color: var(--pv-error);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head.mt {
  margin-top: 16px;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stack-bar {
  display: flex;
  height: 12px;
  border-radius: var(--pv-radius-sm);
  overflow: hidden;
  background: var(--pv-fill);
}
.stack-seg {
  height: 100%;
}
.seg-critical {
  background: #c0392b;
}
.seg-high {
  background: #d9622b;
}
.seg-medium {
  background: #d99a1c;
}
.seg-low {
  background: #2f9e6e;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 12px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 12px;
  color: var(--pv-text-2);
  cursor: pointer;
}
.legend-item.static {
  cursor: default;
}
.legend-item b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  flex: 0 0 auto;
}
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hbar-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.hbar-label {
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: var(--pv-radius-sm);
  transition: width 0.3s ease;
}
.eff-effective {
  background: #2f9e6e;
}
.eff-partial {
  background: #d99a1c;
}
.eff-ineffective {
  background: #c0392b;
}
.eff-none {
  background: var(--pv-fill);
}
.hbar-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.hm-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
.feed-empty {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
/* 20261227-chenweihua：动态列表撑满所在卡片高度，超出时卡片内滚动，不再被 330px 截断留白 */
.feed-panel {
  display: flex;
  flex-direction: column;
}
.feed {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  /* 尺寸隔离：列表不参与卡片固有高度计算（行高由左侧表格决定），再拉伸填满剩余高度 */
  contain: size;
}
.feed li {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.feed-mod {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  color: #fff;
  background: #5b7bb5;
}
.m-risk {
  background: #c0392b;
}
.m-control {
  background: #2f9e6e;
}
.m-rcm {
  background: #5b7bb5;
}
.m-category {
  background: #8a6d3b;
}
.feed-body {
  min-width: 0;
}
.feed-text {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.45;
  word-break: break-all;
}
.feed-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .grid-3 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
