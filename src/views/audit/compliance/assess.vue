<script setup lang="ts">
// 20261225-chenweihua：FE-W16-07 合规风险评估（评估单元、年度、风险域、可能性 × 影响、风险等级、控制措施、剩余风险与复核状态）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import HeatmapMatrix from '../components/HeatmapMatrix.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AssessLevel, AssessQuery, AssessStatus, ComplianceAssess } from '../demo/ext/compliance-ops';
import type { HeatmapCell } from '../types';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceAssess' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceAssess[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, high: 0, assessing: 0, done: 0 });

const query = reactive<AssessQuery & { keyword: string; pageNum: number; pageSize: number }>({
  status: undefined,
  level: undefined,
  year: '2026',
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const LEVEL_MAP: Record<AssessLevel, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高', type: 'error' },
  MEDIUM: { label: '中', type: 'warning' },
  LOW: { label: '低', type: 'success' }
};
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as AssessLevel[]).map(v => ({ label: LEVEL_MAP[v].label, value: v }));

const STATUS_MAP: Record<AssessStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  PENDING: { label: '待评估', type: 'default' },
  ASSESSING: { label: '评估中', type: 'info' },
  REVIEWED: { label: '已复核', type: 'warning' },
  DONE: { label: '已完成', type: 'success' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as AssessStatus[]).map(v => ({ label: STATUS_MAP[v].label, value: v }));

const SCORE_OPTIONS = [1, 2, 3, 4, 5].map(v => ({ label: `${v} 分`, value: v }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const heatCells = computed<HeatmapCell[]>(() => {
  const map = new Map<string, number>();
  rows.value.forEach(r => {
    const key = `${r.likelihood}-${r.impact}`;
    map.set(key, (map.get(key) || 0) + 1);
  });
  const cells: HeatmapCell[] = [];
  map.forEach((cnt, key) => {
    const [l, i] = key.split('-').map(Number);
    cells.push({ likelihood: l, impact: i, cnt });
  });
  return cells;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.assess.page({
      status: query.status,
      level: query.level,
      year: query.year,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStats(): Promise<void> {
  try {
    const p = await complianceOpsApi.assess.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.high = p.rows.filter(r => r.level === 'HIGH').length;
    stats.assessing = p.rows.filter(r => r.status === 'PENDING' || r.status === 'ASSESSING').length;
    stats.done = p.rows.filter(r => r.status === 'DONE').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = undefined;
  query.level = undefined;
  query.year = '2026';
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 发起评估 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { unit: '', year: 2026, riskDomain: '', controls: '', ownerName: '' }
});

function openCreate(): void {
  modal.form = { unit: '', year: new Date().getFullYear(), riskDomain: '', controls: '', ownerName: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.unit.trim()) {
    toastError('请填写评估单元 / 机构');
    return;
  }
  if (!modal.form.riskDomain.trim()) {
    toastError('请填写一级合规风险域');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.assess.create(modal.form);
    toastOk('评估任务已发起');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情与评分 ----------------

const detail = reactive({ show: false, item: null as ComplianceAssess | null });

async function openDetail(row: ComplianceAssess): Promise<void> {
  try {
    detail.item = await complianceOpsApi.assess.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const scoreModal = reactive({
  show: false,
  saving: false,
  currentId: '',
  form: { likelihood: 3, impact: 3, residualLevel: 'MEDIUM' as AssessLevel, conclusion: '' }
});

function openScore(row: ComplianceAssess): void {
  scoreModal.currentId = row.id;
  scoreModal.form = {
    likelihood: row.likelihood,
    impact: row.impact,
    residualLevel: row.residualLevel,
    conclusion: row.conclusion
  };
  scoreModal.show = true;
}

async function submitScore(): Promise<void> {
  scoreModal.saving = true;
  try {
    await complianceOpsApi.assess.saveScore(scoreModal.currentId, scoreModal.form);
    addTrace(
      traceKey('compliance-assess', scoreModal.currentId),
      '录入风险评分',
      `可能性 ${scoreModal.form.likelihood} × 影响 ${scoreModal.form.impact}，剩余风险 ${LEVEL_MAP[scoreModal.form.residualLevel].label}`
    );
    toastOk('评分已录入');
    scoreModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    scoreModal.saving = false;
  }
}

async function review(row: ComplianceAssess): Promise<void> {
  try {
    await complianceOpsApi.assess.review(row.id);
    addTrace(traceKey('compliance-assess', row.id), '复核通过', '评估结论经合规负责人复核');
    toastOk('评估已复核通过');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function complete(row: ComplianceAssess): Promise<void> {
  try {
    await complianceOpsApi.assess.complete(row.id);
    addTrace(traceKey('compliance-assess', row.id), '评估完成', '评估结论归档');
    toastOk('评估已完成');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

function goComplianceRisk(): void {
  router.push('/audit/compliance/risk');
}

function goRiskList(): void {
  router.push('/audit/risk/list');
}

// ---------------- C02 深度：编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '评估单元', key: 'unit' },
  { title: '年度', key: 'year' },
  { title: '一级风险域', key: 'riskDomain' },
  { title: '可能性', key: 'likelihood' },
  { title: '影响', key: 'impact' },
  { title: '风险等级', format: (r: ComplianceAssess) => LEVEL_MAP[r.level].label },
  { title: '剩余风险', format: (r: ComplianceAssess) => LEVEL_MAP[r.residualLevel].label },
  { title: '状态', format: (r: ComplianceAssess) => STATUS_MAP[r.status].label },
  { title: '责任人', key: 'ownerName' },
  { title: '控制措施', key: 'controls' },
  { title: '评估结论', key: 'conclusion' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeAssess,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceAssess>({
  entity: 'compliance-assess',
  label: '合规风险评估',
  stateList: complianceOpsState.assesses,
  baseName: '合规风险评估台账',
  wordTitle: '合规风险评估台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.assess.page({
      status: query.status,
      level: query.level,
      year: query.year,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'unit', label: '评估单元/机构', required: true },
  { key: 'year', label: '评估年度', type: 'number', min: 2000, max: 2099 },
  { key: 'riskDomain', label: '一级风险域', required: true },
  { key: 'ownerName', label: '责任人' },
  { key: 'likelihood', label: '可能性(1-5)', type: 'number', min: 1, max: 5 },
  { key: 'impact', label: '影响(1-5)', type: 'number', min: 1, max: 5 },
  {
    key: 'residualLevel',
    label: '剩余风险等级',
    type: 'select',
    options: LEVEL_OPTIONS
  },
  { key: 'controls', label: '现有控制措施', type: 'textarea', full: true },
  { key: 'conclusion', label: '评估结论', type: 'textarea', full: true }
];

function saveAssessEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.unit = String(form.unit || row.unit);
  row.year = Number(form.year || row.year);
  row.riskDomain = String(form.riskDomain || row.riskDomain);
  row.ownerName = String(form.ownerName || '');
  if (form.likelihood !== undefined && form.likelihood !== null && form.likelihood !== '') {
    row.likelihood = Number(form.likelihood);
  }
  if (form.impact !== undefined && form.impact !== null && form.impact !== '') row.impact = Number(form.impact);
  row.residualLevel = (form.residualLevel as AssessLevel) || row.residualLevel;
  row.controls = String(form.controls || '');
  row.conclusion = String(form.conclusion || '');
  addTrace(traceKey('compliance-assess', row.id), '编辑评估记录', `更新「${row.unit}」评估信息`);
  toastOk('评估记录已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceAssess) => h('span', { class: 'mono' }, r.code) },
  {
    title: '评估单元',
    key: 'unit',
    minWidth: 160,
    render: (r: ComplianceAssess) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.unit)
  },
  { title: '一级风险域', key: 'riskDomain', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '可能性×影响',
    key: 'score',
    width: 110,
    render: (r: ComplianceAssess) => h('span', { class: 'num' }, `${r.likelihood} × ${r.impact}`)
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (r: ComplianceAssess) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_MAP[r.level].type }, () => LEVEL_MAP[r.level].label)
  },
  {
    title: '剩余风险',
    key: 'residualLevel',
    width: 90,
    render: (r: ComplianceAssess) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: LEVEL_MAP[r.residualLevel].type },
        () => LEVEL_MAP[r.residualLevel].label
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ComplianceAssess) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 340,
    fixed: 'right' as const,
    render: (r: ComplianceAssess) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.status !== 'DONE') {
        ops.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(r) }, () => '录入评分')
        );
      }
      if (r.status === 'ASSESSING' || r.status === 'REVIEWED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => review(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '复核通过'),
              default: () => `确认复核通过评估「${r.code}」？通过后进入待完成状态。`
            }
          )
        );
      }
      if (r.status === 'REVIEWED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => complete(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '完成'),
              default: () => `确认完成评估「${r.code}」并归档评估结论？`
            }
          )
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAssess(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除评估记录「${r.code}」？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="合规风险评估"
    desc="按评估单元 / 机构开展年度合规风险评估：可能性 × 影响评分、风险等级、现有控制措施、剩余风险与复核闭环"
  >
    <PageAiAdvice page-key="compliance/assess" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="评估状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVEL_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="单元 / 风险域 / 责任人"
          clearable
          style="width: 210px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起评估</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">评估单元总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.high }}</span>
        <span class="stat-label">高风险单元</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.assessing }}</span>
        <span class="stat-label">待评 / 评估中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.done }}</span>
        <span class="stat-label">已完成评估</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="评估清单">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ComplianceAssess) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无评估记录，可发起年度合规风险评估" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openCreate">发起评估</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>

          <div class="pager">
            <span class="pager-text">{{ rangeText }}</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </PanelCard>

        <PanelCard title="可能性 × 影响热力分布" extra="格内为落在该格的评估单元数">
          <HeatmapMatrix :cells="heatCells" />
          <div class="side-links">
            <NButton text type="primary" size="small" @click="goComplianceRisk">查看合规风险点库</NButton>
            <NButton text type="primary" size="small" @click="goRiskList">进入风险清单</NButton>
          </div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 发起评估 -->
    <NModal v-model:show="modal.show" preset="card" title="发起合规风险评估" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            评估单元 / 机构
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.unit" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>评估年度</label>
          <NInputNumber v-model:value="modal.form.year" size="small" :min="2000" :max="2099" :precision="0" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="姓名" />
        </div>
        <div class="f-row span2">
          <label>
            一级合规风险域
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.riskDomain" size="small" placeholder="如：市场交易合规 / 劳动用工合规" />
        </div>
        <div class="f-row span2">
          <label>现有控制措施</label>
          <NInput v-model:value="modal.form.controls" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">发起评估</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入评分 -->
    <NModal v-model:show="scoreModal.show" preset="card" title="录入风险评分" style="width: 600px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            可能性(1-5)
            <i>*</i>
          </label>
          <NSelect v-model:value="scoreModal.form.likelihood" size="small" :options="SCORE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            影响(1-5)
            <i>*</i>
          </label>
          <NSelect v-model:value="scoreModal.form.impact" size="small" :options="SCORE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>剩余风险等级</label>
          <NSelect v-model:value="scoreModal.form.residualLevel" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>评估结论</label>
          <NInput v-model:value="scoreModal.form.conclusion" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="scoreModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="scoreModal.saving" @click="submitScore">保存评分</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.unit }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>风险域</label>
            {{ detail.item.riskDomain }}
          </div>
          <div>
            <label>可能性 × 影响</label>
            {{ detail.item.likelihood }} × {{ detail.item.impact }}
          </div>
          <div>
            <label>风险等级</label>
            {{ LEVEL_MAP[detail.item.level].label }}
          </div>
        </div>

        <div class="d-block">
          <label>现有控制措施</label>
          <p>{{ detail.item.controls || '-' }}</p>
        </div>
        <div class="d-block">
          <label>评估结论</label>
          <p>{{ detail.item.conclusion || '待补充' }}</p>
        </div>
        <div class="d-grid">
          <div>
            <label>剩余风险</label>
            {{ LEVEL_MAP[detail.item.residualLevel].label }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>关联跳转</label>
            <div class="rel-links">
              <NButton text type="primary" size="tiny" @click="goComplianceRisk">风险点库</NButton>
              <NButton text type="primary" size="tiny" @click="goRiskList">风险清单</NButton>
            </div>
          </div>
        </div>

        <div class="d-actions">
          <NButton
            size="small"
            type="primary"
            :disabled="detail.item.status === 'DONE'"
            @click="openScore(detail.item)"
          >
            录入评分
          </NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeAssess(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除评估</NButton>
            </template>
            确认删除该评估记录？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑评估记录"
      :fields="editFields"
      :row="editing"
      @save="saveAssessEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规风险评估操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
  flex-wrap: wrap;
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
.side-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
