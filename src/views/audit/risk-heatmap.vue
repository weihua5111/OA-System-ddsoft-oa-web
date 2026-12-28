<script setup lang="ts">
// 20261225-chenweihua：风险热力图（W1）。5×5 矩阵 + 落格明细。
// 接口：GET /audit/v1/risk/heatmap（落格计数）与 GET /audit/v1/risk/page（明细，前端按格过滤）。
// 支持从驾驶舱/本页 URL 带入 ?l=&i= 定位到指定格。
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PageAiAdvice from './components/PageAiAdvice.vue';
import GapAReadonlyBadge from './components/gap/GapAReadonlyBadge.vue';
import './demo/ext/depth-advice-C03';
import HeatmapMatrix from './components/HeatmapMatrix.vue';
import Risk360Drawer from './components/Risk360Drawer.vue';
import { auditApi } from './api';
import { errText, toastError, toastOk } from './feedback';
import { DIMENSION_MAP, RISK_LEVEL_MAP, RISK_STATUS_MAP, calcLevel, levelTagType } from './constants';
import type { Control, HeatmapCell, RcmItem, Risk, RiskAssessment } from './types';
import { c03Csv } from './demo/ext/depth-C03';
import AuditFilterBar from './components/AuditFilterBar.vue';

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const err = ref('');
const cells = ref<HeatmapCell[]>([]);
const allRisks = ref<Risk[]>([]);
const assessments = ref<RiskAssessment[]>([]);
const rcmItems = ref<RcmItem[]>([]);
const controls = ref<Control[]>([]);
const active = ref<{ likelihood: number; impact: number } | null>(null);
const selectedRisk = ref<Risk | null>(null);
const showBreach = ref(false);
const keyOnly = ref(false);
const dimFilter = ref<string | null>(null);

const ql = Number(route.query.l);
const qi = Number(route.query.i);
if (ql >= 1 && ql <= 5 && qi >= 1 && qi <= 5) active.value = { likelihood: ql, impact: qi };
if (typeof route.query.dim === 'string' && DIMENSION_MAP[route.query.dim]) dimFilter.value = route.query.dim;

const dimOptions = Object.entries(DIMENSION_MAP).map(([value, label]) => ({ value, label }));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [hm, page] = await Promise.all([auditApi.risk.heatmap(), auditApi.risk.page({ pageNum: 1, pageSize: 500 })]);
    cells.value = hm || [];
    allRisks.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
  }
  // 360° 辅助源按需降级：缺数据时侧栏显式提示，不影响热力矩阵主视图
  const [aRes, rRes, cRes] = await Promise.allSettled([
    auditApi.risk.recentAssessments(300),
    auditApi.rcm.page({ pageNum: 1, pageSize: 100 }),
    auditApi.control.page({ pageNum: 1, pageSize: 500 })
  ]);
  assessments.value = aRes.status === 'fulfilled' ? aRes.value || [] : [];
  controls.value = cRes.status === 'fulfilled' ? cRes.value.rows || [] : [];
  if (rRes.status === 'fulfilled') {
    const published = (rRes.value.rows || []).filter(r => r.status === 'PUBLISHED');
    const details = await Promise.allSettled(published.map(r => auditApi.rcm.detail(r.id)));
    rcmItems.value = details.flatMap(d => (d.status === 'fulfilled' ? d.value.items || [] : []));
  }
  if (typeof route.query.code === 'string') {
    const hit = allRisks.value.find(r => r.code === route.query.code);
    if (hit) selectedRisk.value = hit;
  }
  loading.value = false;
}

function syncQuery(): void {
  const query: Record<string, string> = {};
  if (active.value) {
    query.l = String(active.value.likelihood);
    query.i = String(active.value.impact);
  }
  if (dimFilter.value) query.dim = dimFilter.value;
  router.replace({ query });
}

function open360(r: Risk): void {
  selectedRisk.value = r;
}

function isBreach(r: Risk): boolean {
  const level = calcLevel(r.residualScore);
  return level === 'CRITICAL' || level === 'HIGH';
}

onMounted(load);

const validRisks = computed(() => allRisks.value.filter(r => r.status !== 'CANCELLED'));

const cellRisks = computed<Risk[]>(() => {
  if (!active.value) return [];
  return validRisks.value
    .filter(r => r.residualLikelihood === active.value!.likelihood && r.residualImpact === active.value!.impact)
    .filter(r => !dimFilter.value || r.dimension === dimFilter.value)
    .filter(r => !keyOnly.value || Boolean(r.isKey))
    .sort((a, b) => b.inherentScore - a.inherentScore);
});

const breachMap = computed<Record<string, number>>(() => {
  const m: Record<string, number> = {};
  validRisks.value.filter(isBreach).forEach(r => {
    const k = `${r.residualLikelihood}-${r.residualImpact}`;
    m[k] = (m[k] || 0) + 1;
  });
  return m;
});

const summary = computed(() => {
  const list = validRisks.value;
  const cnt = (lv: string) => list.filter(r => r.riskLevel === lv).length;
  return [
    { label: '重大', value: cnt('CRITICAL'), cls: 'lv-critical' },
    { label: '较大', value: cnt('HIGH'), cls: 'lv-high' },
    { label: '一般', value: cnt('MEDIUM'), cls: 'lv-medium' },
    { label: '低', value: cnt('LOW'), cls: 'lv-low' }
  ];
});

function onCell(l: number, i: number): void {
  active.value =
    active.value && active.value.likelihood === l && active.value.impact === i ? null : { likelihood: l, impact: i };
  syncQuery();
}

function onFilterChange(): void {
  syncQuery();
}

/** 维度分布（落格内） */
const cellDim = computed(() => {
  const m = new Map<string, number>();
  cellRisks.value.forEach(r => m.set(r.dimension, (m.get(r.dimension) || 0) + 1));
  return Array.from(m.entries()).map(([code, value]) => ({ code, label: DIMENSION_MAP[code] || code, value }));
});

/** 导出热力风险明细（含剩余落格坐标）；scope=cell 时仅导出当前选中格 */
function exportRisks(scope: 'all' | 'cell' = 'all'): void {
  const list = scope === 'cell' ? cellRisks.value : validRisks.value;
  if (!list.length) {
    toastError(scope === 'cell' ? '当前格子没有可导出的风险' : '当前没有可导出的风险');
    return;
  }
  c03Csv(
    scope === 'cell'
      ? `热力图落格明细-${active.value?.likelihood || 0}x${active.value?.impact || 0}`
      : '风险热力图明细',
    [
      '风险编码',
      '风险名称',
      '风险维度',
      '风险等级',
      '固有分',
      '剩余可能性',
      '剩余影响',
      '剩余分',
      '落格(可能x影响)',
      '状态',
      '是否关键',
      '责任人'
    ],
    list.map(r => [
      r.code,
      r.name,
      DIMENSION_MAP[r.dimension] || r.dimension,
      RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel,
      r.inherentScore,
      r.residualLikelihood,
      r.residualImpact,
      r.residualScore,
      `${r.residualLikelihood}x${r.residualImpact}`,
      RISK_STATUS_MAP[r.status] || r.status,
      r.isKey ? '是' : '否',
      r.ownerName || ''
    ])
  );
  toastOk(`已导出 ${list.length} 条风险明细`);
}

const cellColumns = [
  { title: '风险编码', key: 'code', width: 128, render: (r: Risk) => h('span', { class: 'mono' }, r.code) },
  { title: '风险名称', key: 'name', minWidth: 180 },
  { title: '维度', key: 'dimension', width: 96, render: (r: Risk) => DIMENSION_MAP[r.dimension] || r.dimension },
  {
    title: '固有→剩余',
    key: 'score',
    width: 110,
    render: (r: Risk) => h('span', { class: 'num' }, [String(r.inherentScore), ' → ', h('b', String(r.residualScore))])
  },
  { title: '状态', key: 'status', width: 80, render: (r: Risk) => RISK_STATUS_MAP[r.status] || r.status },
  { title: '关键', key: 'isKey', width: 64, render: (r: Risk) => (r.isKey ? '是' : '否') },
  {
    title: '360°',
    key: 'ops',
    width: 78,
    render: (r: Risk) =>
      h(NButton, { size: 'tiny', text: true, type: 'primary', onClick: () => open360(r) }, () => '查看')
  }
];
</script>

<template>
  <AuditPage
    title="风险热力图"
    desc="按剩余风险落格：可能性（纵轴 1~5）× 影响（横轴 1~5）；点击格子查看明细，点击「360°」查看责任、偏好、控制与评估趋势"
  >
    <PageAiAdvice page-key="risk/heatmap" />
    <!-- 20261227 L2-A：只读分析视图标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读报表"
      reason="本页为风险热力图只读分析视图，按可能性×影响落格展示风险分布与明细，仅支持格子下钻、筛选与导出，不提供新增、编辑、删除等维护入口；无提交、关闭、作废等状态流转操作，故不存在二次确认场景。"
    />
    <template #actions>
      <AuditFilterBar>
        <NSelect
          v-model:value="dimFilter"
          size="small"
          clearable
          placeholder="全部维度"
          :options="dimOptions"
          class="dim-select"
          @update:value="onFilterChange"
        />
        <label class="toggle">
          <NSwitch v-model:value="keyOnly" size="small" />
          仅关键
        </label>
        <label class="toggle">
          <NSwitch v-model:value="showBreach" size="small" />
          偏好叠加
        </label>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!validRisks.length" @click="exportRisks('all')">导出明细</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !cells.length">
      <div class="layout">
        <div class="card">
          <div class="head">
            <span class="title">风险热力矩阵</span>
            <span class="hint">有效风险 {{ validRisks.length }} 项（不含已取消）</span>
          </div>
          <HeatmapMatrix
            :cells="cells"
            :active="active"
            :breach-map="breachMap"
            :show-breach="showBreach"
            @cell="onCell"
          />
          <div class="legend-row">
            <span v-for="s in summary" :key="s.label" class="lg-item">
              <i class="lg-dot" :class="s.cls" />
              {{ s.label }}
              <b>{{ s.value }}</b>
            </span>
          </div>
          <div class="scale-note">
            <div>分值 = 可能性 × 影响：≥20 重大 · ≥12 较大 · ≥6 一般 · 其余低</div>
            <div>建议：重大/较大风险应全部纳入 RCM 矩阵并由关键控制覆盖。</div>
          </div>
        </div>

        <div class="card">
          <template v-if="active">
            <div class="head">
              <span class="title">
                落格明细：可能性 {{ active.likelihood }} × 影响 {{ active.impact }} =
                {{ active.likelihood * active.impact }} 分
              </span>
              <NTag
                size="small"
                :bordered="false"
                :type="
                  levelTagType(
                    active.likelihood * active.impact >= 20
                      ? 'CRITICAL'
                      : active.likelihood * active.impact >= 12
                        ? 'HIGH'
                        : active.likelihood * active.impact >= 6
                          ? 'MEDIUM'
                          : 'LOW'
                  )
                "
              >
                {{
                  RISK_LEVEL_MAP[
                    active.likelihood * active.impact >= 20
                      ? 'CRITICAL'
                      : active.likelihood * active.impact >= 12
                        ? 'HIGH'
                        : active.likelihood * active.impact >= 6
                          ? 'MEDIUM'
                          : 'LOW'
                  ]
                }}
              </NTag>
              <NButton size="tiny" :disabled="!cellRisks.length" @click="exportRisks('cell')">导出本格</NButton>
            </div>
            <div class="dim-chips">
              <span v-for="d in cellDim" :key="d.code" class="chip">{{ d.label }} · {{ d.value }}</span>
              <div v-if="!cellDim.length" class="chip-empty">
                <NEmpty description="该格暂无风险" size="small" />
              </div>
            </div>
            <NDataTable
              class="dt"
              :columns="cellColumns"
              :data="cellRisks"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Risk) => r.id"
            >
              <template #empty>
                <NEmpty description="该格暂无风险，点击左侧其他格子查看" size="small" />
              </template>
            </NDataTable>
          </template>
          <div v-else class="empty big">
            <NEmpty description="点击左侧热力矩阵中的任意格子，查看落格风险明细" size="small" />
          </div>
        </div>
      </div>
    </NSpin>
    <Risk360Drawer
      :show="Boolean(selectedRisk)"
      :risk="selectedRisk"
      :assessments="assessments"
      :rcm-items="rcmItems"
      :controls="controls"
      @close="selectedRisk = null"
    />
  </AuditPage>
</template>

<style scoped>
.dim-select {
  width: 140px;
}
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 520px) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  min-width: 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
}
.legend-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.lg-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lg-item b {
  color: var(--pv-text);
}
.lg-dot {
  width: 10px;
  height: 10px;
  border-radius: var(--pv-radius-sm);
}
.lv-critical {
  background: #c0392b;
}
.lv-high {
  background: #d9622b;
}
.lv-medium {
  background: #d99a1c;
}
.lv-low {
  background: #2f9e6e;
}
.scale-note {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.dim-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.chip {
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  color: var(--pv-text-2);
}
.chip-empty {
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 8px 0;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.num b) {
  color: var(--pv-text);
}
.empty.big {
  display: flex;
  justify-content: center;
  padding: 32px 20px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1200px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
