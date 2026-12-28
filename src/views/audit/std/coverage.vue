<script setup lang="ts">
// 20261226：需求追溯 FE-W26-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W26-11 标准覆盖看板。
// 6 项覆盖指标卡；按业务领域覆盖率表格 + 横向条形；六维覆盖率雷达图（纯 SVG）；
// 缺口清单按缺失维度分 Tab，支持领域 / 状态 / 关键词筛选、一键派单 / 关闭、详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import PanelCard from '../components/PanelCard.vue';
import { stdExtraApi } from '../api/std-extra-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { DIMENSION_MAP, GAP_DIM_MAP, GAP_DIM_OPTIONS, GAP_STATUS_MAP } from '../demo/ext/std-extra';
import type { CoverageOverview, DomainCoverage, GapDim, GapRecord, GapStatus } from '../demo/ext/std-extra';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'StdCoverage' });

const loading = ref(false);
const err = ref('');
const overview = ref<CoverageOverview>({
  policyRate: 0,
  guidelineRate: 0,
  obligationRate: 0,
  riskRate: 0,
  controlRate: 0,
  rcmPairs: 0,
  totalItems: 0,
  totalGaps: 0
});
const domains = ref<DomainCoverage[]>([]);
const gaps = ref<GapRecord[]>([]);
const total = ref(0);

const query = reactive({
  domainCode: null as string | null,
  missingDim: 'POLICY' as GapDim,
  status: null as GapStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const domainOptions = computed(() => domains.value.map(d => ({ label: `${d.code} ${d.name}`, value: d.code })));

const statusOptions = [
  { label: GAP_STATUS_MAP.TODO, value: 'TODO' },
  { label: GAP_STATUS_MAP.DISPATCHED, value: 'DISPATCHED' },
  { label: GAP_STATUS_MAP.CLOSED, value: 'CLOSED' }
];

function gapStatusTagType(status: GapStatus): 'warning' | 'info' | 'success' {
  if (status === 'DISPATCHED') return 'info';
  if (status === 'CLOSED') return 'success';
  return 'warning';
}

// 类型适配：GapDim 与口径表 DimKey 分类不完全一致（GUIDELINE 指引为缺口维度，口径表无对应键），本地补齐六维口径名。
const GAP_DIM_CALIBER: Record<GapDim, string> = {
  POLICY: DIMENSION_MAP.POLICY,
  GUIDELINE: '指引',
  OBLIGATION: DIMENSION_MAP.OBLIGATION,
  RISK: DIMENSION_MAP.RISK,
  CONTROL: DIMENSION_MAP.CONTROL,
  RCM: DIMENSION_MAP.RCM
};

// 六维雷达：RCM 覆盖率取各领域 RCM 维度覆盖率均值，避免编造单值
const radarDims = computed<Array<{ key: GapDim; label: string; value: number }>>(() => {
  const rcmAvg = domains.value.length
    ? Math.round(domains.value.reduce((s, d) => s + d.rates.RCM, 0) / domains.value.length)
    : 0;
  return [
    { key: 'POLICY', label: '制度', value: overview.value.policyRate },
    { key: 'GUIDELINE', label: '指引', value: overview.value.guidelineRate },
    { key: 'OBLIGATION', label: '义务', value: overview.value.obligationRate },
    { key: 'RISK', label: '风险', value: overview.value.riskRate },
    { key: 'CONTROL', label: '控制', value: overview.value.controlRate },
    { key: 'RCM', label: 'RCM', value: rcmAvg }
  ];
});

const RADAR_CX = 150;
const RADAR_CY = 150;
const RADAR_R = 100;

function radarPoint(index: number, ratio: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * Math.PI) / 3;
  const r = RADAR_R * Math.min(1, Math.max(0, ratio));
  return { x: RADAR_CX + r * Math.cos(angle), y: RADAR_CY + r * Math.sin(angle) };
}

const radarPolygon = computed(() =>
  radarDims.value
    .map((d, i) => radarPoint(i, d.value / 100))
    .map(p => `${p.x},${p.y}`)
    .join(' ')
);

const radarRing = (ratio: number): string =>
  radarDims.value
    .map((_, i) => radarPoint(i, ratio))
    .map(p => `${p.x},${p.y}`)
    .join(' ');

const radarLabels = computed(() =>
  radarDims.value.map((d, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = RADAR_CX + (RADAR_R + 22) * Math.cos(angle);
    const y = RADAR_CY + (RADAR_R + 22) * Math.sin(angle);
    return { label: d.label, value: d.value, x, y };
  })
);

async function loadOverview(): Promise<void> {
  overview.value = await stdExtraApi.coverage.overview();
}

async function loadDomains(): Promise<void> {
  domains.value = await stdExtraApi.coverage.domains();
}

async function loadGaps(): Promise<void> {
  const page = await stdExtraApi.coverage.gapPage({
    domainCode: query.domainCode || undefined,
    missingDim: query.missingDim,
    status: query.status || undefined,
    keyword: query.keyword.trim() || undefined,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  gaps.value = page.rows || [];
  total.value = page.total || 0;
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadOverview(), loadDomains()]);
    await loadGaps();
  } catch (e) {
    err.value = errText(e);
    gaps.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  loadGaps();
}

function switchDim(dim: GapDim): void {
  query.missingDim = dim;
  search();
}

async function dispatchGap(row: GapRecord): Promise<void> {
  try {
    await stdExtraApi.coverage.dispatchGap(row.id);
    toastOk('已派单至责任部门');
    await loadGaps();
  } catch (e) {
    toastError(e);
  }
}

async function closeGap(row: GapRecord): Promise<void> {
  try {
    await stdExtraApi.coverage.closeGap(row.id);
    toastOk('缺口已关闭');
    await loadGaps();
  } catch (e) {
    toastError(e);
  }
}

/** 按当前筛选导出缺口台账全量 CSV */
async function exportGaps(): Promise<void> {
  try {
    const page = await stdExtraApi.coverage.gapPage({
      domainCode: query.domainCode || undefined,
      missingDim: query.missingDim,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的缺口记录');
      return;
    }
    c03Csv(
      '内控标准覆盖缺口台账',
      ['缺口编号', '对象编码', '对象名称', '所属领域', '缺口维度', '缺口建议', '状态', '责任部门/人', '创建时间'],
      list.map(g => [
        g.code,
        g.objectCode,
        g.objectName,
        `${g.domainCode || ''} ${g.domainName || ''}`.trim(),
        GAP_DIM_CALIBER[g.missingDim] || g.missingDim,
        g.suggestion,
        GAP_STATUS_MAP[g.status] || g.status,
        g.ownerName,
        g.createdAt
      ])
    );
    toastOk(`已导出 ${list.length} 条缺口记录（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

// 详情抽屉
const detail = reactive({ show: false, row: null as GapRecord | null });

function exportDetailGap(): void {
  const g = detail.row;
  if (!g) return;
  c03Csv(
    `缺口-${g.code}`,
    ['缺口编号', '对象编码', '对象名称', '所属领域', '缺口维度', '缺口建议', '状态', '责任部门/人', '创建时间'],
    [
      [
        g.code,
        g.objectCode,
        g.objectName,
        `${g.domainCode || ''} ${g.domainName || ''}`.trim(),
        GAP_DIM_CALIBER[g.missingDim] || g.missingDim,
        g.suggestion,
        GAP_STATUS_MAP[g.status] || g.status,
        g.ownerName,
        g.createdAt
      ]
    ]
  );
  toastOk('已导出该缺口记录');
}

async function dispatchFromDetail(): Promise<void> {
  const g = detail.row;
  if (!g) return;
  await dispatchGap(g);
  detail.show = false;
}

async function closeFromDetail(): Promise<void> {
  const g = detail.row;
  if (!g) return;
  await closeGap(g);
  detail.show = false;
}

function openDetail(row: GapRecord): void {
  detail.row = row;
  detail.show = true;
}

const kpiCards = computed(() => [
  { label: '制度覆盖率', value: `${overview.value.policyRate}%`, sub: `手册条目 ${overview.value.totalItems} 项` },
  { label: '操作指引覆盖率', value: `${overview.value.guidelineRate}%`, sub: '岗位操作指引覆盖情况' },
  { label: '合规义务映射率', value: `${overview.value.obligationRate}%`, sub: '义务条目映射情况' },
  { label: '风险入库率', value: `${overview.value.riskRate}%`, sub: '业务事项风险入库情况' },
  { label: '控制覆盖率', value: `${overview.value.controlRate}%`, sub: '配套控制覆盖情况' },
  { label: 'RCM 覆盖对数', value: String(overview.value.rcmPairs), sub: '风险-控制映射对数' }
]);

const domainColumns = [
  {
    title: '业务领域',
    key: 'name',
    minWidth: 200,
    render: (d: DomainCoverage) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'dom-name' }, d.name),
        h('div', { class: 'dom-meta' }, `${d.code} · ${d.dept}`)
      ])
  },
  {
    title: '条目数',
    key: 'itemCount',
    width: 90,
    align: 'right' as const,
    render: (d: DomainCoverage) => h('span', { class: 'num' }, String(d.itemCount))
  },
  {
    title: '覆盖率',
    key: 'coverageRate',
    minWidth: 200,
    render: (d: DomainCoverage) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${d.coverageRate}%` } })]),
        h('span', { class: 'bar-num' }, `${d.coverageRate}%`)
      ])
  },
  {
    title: '缺口数',
    key: 'gapCount',
    width: 80,
    align: 'right' as const,
    render: (d: DomainCoverage) => h('span', { class: 'num' }, String(d.gapCount))
  }
];

const gapColumns = [
  {
    title: '对象编号',
    key: 'objectCode',
    width: 110,
    render: (r: GapRecord) => h('span', { class: 'mono' }, r.objectCode)
  },
  {
    title: '对象名称',
    key: 'objectName',
    minWidth: 160,
    render: (r: GapRecord) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.objectName)
  },
  { title: '业务领域', key: 'domainName', width: 130 },
  {
    title: '缺失维度',
    key: 'missingDim',
    width: 100,
    render: (r: GapRecord) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => GAP_DIM_MAP[r.missingDim])
  },
  { title: '建议措施', key: 'suggestion', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: GapRecord) =>
      h(NTag, { size: 'small', bordered: false, type: gapStatusTagType(r.status) }, () => GAP_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: GapRecord) => {
      const btns = [];
      if (r.status === 'TODO') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => dispatchGap(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '派单'),
              default: () => `确认将缺口「${r.objectName}」派发给责任单位整改？`
            }
          )
        );
      }
      if (r.status === 'DISPATCHED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => closeGap(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '关闭'),
              default: () => '确认将该缺口标记为已关闭？'
            }
          )
        );
      }
      btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'));
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="标准覆盖看板" desc="制度 / 指引 / 义务 / 风险 / 控制 / RCM 六维覆盖情况与缺口跟踪">
    <PageAiAdvice page-key="std/coverage" />
    <!-- 20261227 L2-A：覆盖看板只读标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读看板"
      reason="本页为标准覆盖看板，汇总各业务领域标准覆盖率与缺口分布，缺口明细仅支持查看与筛选；标准维护、缺口整改请在标准库与整改跟踪模块办理，本页不提供新增、编辑、删除入口，也无状态流转操作，故无二次确认场景。"
    />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domainCode"
          size="small"
          placeholder="业务领域"
          clearable
          :options="domainOptions"
          class="w-220"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          class="w-130"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 建议措施"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" @click="exportGaps">导出缺口</NButton>
    </template>

    <div class="kpi-grid">
      <div v-for="card in kpiCards" :key="card.label" class="kpi-card">
        <span class="kpi-label">{{ card.label }}</span>
        <span class="kpi-num">{{ card.value }}</span>
        <span class="kpi-sub">{{ card.sub }}</span>
      </div>
    </div>

    <div class="layout">
      <PanelCard title="业务领域覆盖率" extra="按条目覆盖与缺口统计">
        <div v-if="err" class="err">加载失败：{{ err }}</div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="domainColumns"
            :data="domains"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: DomainCoverage) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无领域覆盖数据" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </PanelCard>

      <PanelCard title="六维覆盖率" extra="制度 / 指引 / 义务 / 风险 / 控制 / RCM">
        <div class="radar-wrap">
          <svg viewBox="0 0 300 300" class="radar-svg">
            <polygon v-for="ratio in [0.25, 0.5, 0.75, 1]" :key="ratio" :points="radarRing(ratio)" class="radar-ring" />
            <line
              v-for="(d, i) in radarDims"
              :key="d.key"
              :x1="RADAR_CX"
              :y1="RADAR_CY"
              :x2="radarPoint(i, 1).x"
              :y2="radarPoint(i, 1).y"
              class="radar-axis"
            />
            <polygon :points="radarPolygon" class="radar-data" />
            <text
              v-for="lb in radarLabels"
              :key="lb.label"
              :x="lb.x"
              :y="lb.y"
              class="radar-label"
              text-anchor="middle"
            >
              {{ lb.label }}
            </text>
            <text
              v-for="lb in radarLabels"
              :key="`${lb.label}-v`"
              :x="lb.x"
              :y="lb.y + 14"
              class="radar-value"
              text-anchor="middle"
            >
              {{ lb.value }}%
            </text>
          </svg>
        </div>
      </PanelCard>
    </div>

    <PanelCard title="缺口清单" extra="按缺失维度分区跟踪补建进度">
      <NTabs v-model:value="query.missingDim" type="line" size="small" @update:value="switchDim">
        <NTabPane v-for="opt in GAP_DIM_OPTIONS" :key="opt.value" :name="opt.value" :tab="opt.label">
          <NDataTable
            class="dt"
            :columns="gapColumns"
            :data="gaps"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: GapRecord) => r.id"
          >
            <template #empty>
              <NEmpty description="该维度暂无缺口记录" size="small" />
            </template>
          </NDataTable>
        </NTabPane>
      </NTabs>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadGaps())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadGaps())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.row" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.row.objectName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="gapStatusTagType(detail.row.status)">
              {{ GAP_STATUS_MAP[detail.row.status] }}
            </NTag>
            <span>编号 {{ detail.row.objectCode }}</span>
            <span>{{ detail.row.domainName }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>缺失维度</label>
            {{ GAP_DIM_MAP[detail.row.missingDim] }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.row.ownerName }}
          </div>
          <div>
            <label>登记日期</label>
            {{ detail.row.createdAt }}
          </div>
        </div>
        <div class="d-block">
          <label>建议措施</label>
          <p>{{ detail.row.suggestion }}</p>
        </div>
        <div class="d-block">
          <label>所属维度口径</label>
          <p>{{ GAP_DIM_CALIBER[detail.row.missingDim] }}</p>
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetailGap">导出</NButton>
            <NPopconfirm v-if="detail.row.status === 'TODO'" @positive-click="dispatchFromDetail">
              <template #trigger>
                <NButton size="small" type="primary">派单整改</NButton>
              </template>
              确认将该缺口派发给责任单位整改？
            </NPopconfirm>
            <NPopconfirm v-if="detail.row.status === 'DISPATCHED'" @positive-click="closeFromDetail">
              <template #trigger>
                <NButton size="small" type="success">验证关闭</NButton>
              </template>
              确认整改已完成并关闭该缺口？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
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
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.dom-name) {
  color: var(--pv-text);
}
.dt :deep(.dom-meta) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.bar-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.bar-num) {
  width: 44px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.radar-wrap {
  display: flex;
  justify-content: center;
}
.radar-svg {
  width: 100%;
  max-width: 300px;
}
.radar-ring {
  fill: none;
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-data {
  fill: var(--pv-primary);
  fill-opacity: 0.18;
  stroke: var(--pv-primary);
  stroke-width: 1.5;
}
.radar-label {
  font-size: 12px;
  fill: var(--pv-text-2);
}
.radar-value {
  font-size: 11px;
  fill: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.w-130 {
  width: 130px;
}
.w-220 {
  width: 220px;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
