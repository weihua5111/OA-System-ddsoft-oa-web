<script setup lang="ts">
// 20261225-chenweihua：FE-W21-07 质量 KPI：指标卡列表（类别筛选分页）+ 达成率条 + 纯 SVG 趋势迷你图 + 详情抽屉 + 新增指标。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { qmsReviewApi } from '../api/qms-review-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { applyOverlay, exportRowsAuto, overlayRemove, overlayUpdate } from '../demo/ext/depth-C11';
import { KPI_CATEGORY_MAP, KPI_CATEGORY_OPTIONS, KPI_STATUS_MAP } from '../demo/ext/qms-review';
import type { KpiCategory, QmsKpi } from '../demo/ext/qms-review';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditQmsKpi' });

const OV_KEY = 'c11-qms-kpi';

const loading = ref(false);
const err = ref('');
const rows = ref<QmsKpi[]>([]);
const total = ref(0);
const detail = ref<QmsKpi | null>(null);

const query = reactive({ keyword: '', category: null as string | null, pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);

function statusType(s: QmsKpi['status']): 'success' | 'warning' | 'default' {
  if (s === 'NORMAL') return 'success';
  if (s === 'WARNING') return 'warning';
  return 'default';
}

function sparkPoints(trend: number[]): string {
  const w = 120;
  const h = 36;
  const pad = 4;
  const safe = trend.length ? trend : [0];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const range = max - min || 1;
  return safe
    .map((v, i) => {
      const x = pad + (i * (w - pad * 2)) / Math.max(1, safe.length - 1);
      const y = h - pad - ((v - min) / range) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function sparkPath(trend: number[]): string {
  return sparkPoints(trend);
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsReviewApi.kpi.list({ ...query });
    rows.value = applyOverlay(OV_KEY, page.rows);
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

async function openDetail(row: QmsKpi): Promise<void> {
  try {
    detail.value = await qmsReviewApi.kpi.get(row.id);
  } catch (e) {
    toastError(e);
  }
}

const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

// ---------------- 新增指标 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: { name: '', category: 'PROCESS' as KpiCategory, target: 0, actual: 0, unit: '%', owner: '' }
});

function openCreate(): void {
  createModal.mode = 'create';
  createModal.id = '';
  createModal.form = { name: '', category: 'PROCESS', target: 0, actual: 0, unit: '%', owner: '' };
  createModal.show = true;
}

function openEdit(row: QmsKpi): void {
  createModal.mode = 'edit';
  createModal.id = row.id;
  createModal.form = {
    name: row.name,
    category: row.category,
    target: row.target,
    actual: row.actual,
    unit: row.unit,
    owner: row.owner
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写指标名称');
    return;
  }
  if (!createModal.form.owner.trim()) {
    toastError('请填写责任岗位');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.mode === 'create') {
      await qmsReviewApi.kpi.create(createModal.form);
      toastOk('指标已新增');
    } else {
      overlayUpdate(OV_KEY, createModal.id, {
        patch: { ...createModal.form },
        action: '编辑质量KPI',
        detail: createModal.form.name
      });
      toastOk('指标已保存（演示内存态）');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

function removeRow(row: QmsKpi): void {
  overlayRemove(OV_KEY, row.id, { action: '删除质量KPI', detail: row.name });
  toastOk('已删除（演示内存态，刷新还原）');
  if (detail.value?.id === row.id) detail.value = null;
  load();
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '编号',
  name: '名称',
  title: '标题',
  status: '状态',
  keyword: '关键词',
  createdAt: '创建时间',
  updatedAt: '更新时间',
  createTime: '创建时间',
  ownerName: '负责人',
  owner: '责任部门',
  ownerDept: '归口部门',
  desc: '说明',
  description: '描述',
  level: '等级',
  type: '类型',
  result: '结果',
  action: '动作',
  remark: '备注',
  opinion: '意见',
  conclusion: '结论',
  score: '得分',
  total: '综合得分',
  year: '年度',
  category: '分类',
  dimension: '维度',
  domainName: '所属领域',
  method: '方法',
  frequency: '频率',
  dueDate: '截止日期',
  finishedAt: '完成时间',
  operator: '操作人',
  reason: '原因',
  measure: '整改措施',
  deadline: '整改期限',
  progress: '进度',
  grade: '评级',
  version: '版本',
  publisher: '发布人',
  publishedAt: '发布时间',
  deptName: '部门',
  projectName: '项目名称',
  auditPeriod: '审计期间',
  scope: '范围',
  objective: '目标',
  content: '内容',
  detail: '详情',
  sampleSize: '样本量',
  findingCount: '发现数',
  riskLevel: '风险等级',
  closeOpinion: '闭环意见',
  summary: '总结',
  note: '备注说明',
  value: '数值',
  unit: '单位',
  target: '目标值',
  actual: '实际值',
  trend: '趋势',
  classify: '密级',
  contacts: '联系方式',
  amount: '金额'
};

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsReviewApi.kpi.list({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '质量KPI',
      title: '质量KPI指标',
      rows: list as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);
</script>

<template>
  <AuditPage title="质量 KPI" desc="交付质量、过程质量、响应时效与合规性指标的目标值、实际值、达成率与趋势">
    <PageAiAdvice page-key="quality/kpi" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标 / 责任岗位"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="指标类别"
          clearable
          :options="KPI_CATEGORY_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="kpi-grid">
        <div v-for="row in rows" :key="row.id" class="kpi-card kpi-def-card" @click="openDetail(row)">
          <div class="card-head">
            <span class="card-name" :title="row.name">{{ row.name }}</span>
            <NTag size="tiny" :bordered="false">{{ KPI_CATEGORY_MAP[row.category] }}</NTag>
          </div>
          <div class="card-values">
            <span class="num-actual">{{ row.actual }}</span>
            <span class="num-target">目标 {{ row.target }}{{ row.unit }}</span>
          </div>
          <div class="rate-row">
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: `${Math.min(100, row.achieveRate)}%` }"></div>
            </div>
            <span class="rate-num">{{ row.achieveRate }}%</span>
          </div>
          <div class="card-foot">
            <span class="yoy" :class="row.yoy >= 0 ? 'up' : 'down'">
              {{ row.yoy >= 0 ? '▲' : '▼' }} {{ Math.abs(row.yoy) }}% 同比
            </span>
            <svg viewBox="0 0 120 36" class="spark" aria-label="趋势迷你图">
              <polygon :points="`${sparkPoints(row.trend)} 120,36 4,36`" class="spark-area" />
              <polyline :points="sparkPath(row.trend)" class="spark-line" />
            </svg>
          </div>
          <div class="card-ops" @click.stop>
            <NButton text type="primary" size="tiny" @click="openDetail(row)">详情</NButton>
            <NButton text type="primary" size="tiny" @click="openEdit(row)">编辑</NButton>
            <NPopconfirm @positive-click="removeRow(row)">
              <template #trigger>
                <NButton text type="error" size="tiny">删除</NButton>
              </template>
              确认删除指标「{{ row.name }}」？演示态刷新后还原。
            </NPopconfirm>
          </div>
        </div>
      </div>

      <div v-if="!rows.length"><NEmpty description="暂无质量指标" size="small" /></div>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="detail" :title="detail.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false">{{ KPI_CATEGORY_MAP[detail.category] }}</NTag>
          <NTag size="small" :bordered="false" :type="statusType(detail.status)">
            {{ KPI_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="mono">{{ detail.code }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>目标值</label>
            {{ detail.target }}{{ detail.unit }}
          </div>
          <div>
            <label>实际值</label>
            {{ detail.actual }}{{ detail.unit }}
          </div>
          <div>
            <label>达成率</label>
            {{ detail.achieveRate }}%
          </div>
        </div>
        <div class="d-block">
          <label>近六期趋势</label>
          <svg viewBox="0 0 120 36" class="spark-lg">
            <polygon :points="`${sparkPoints(detail.trend)} 120,36 4,36`" class="spark-area" />
            <polyline :points="sparkPath(detail.trend)" class="spark-line" />
          </svg>
        </div>
        <div class="d-grid">
          <div>
            <label>同比</label>
            {{ detail.yoy }}%
          </div>
          <div>
            <label>责任岗位</label>
            {{ detail.owner }}
          </div>
          <div>
            <label>计量单位</label>
            {{ detail.unit }}
          </div>
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail!)">编辑指标</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="createModal.show"
      preset="card"
      :style="{ width: '560px' }"
      :title="createModal.mode === 'create' ? '新增质量指标' : '编辑质量指标'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>指标名称</label>
          <NInput v-model:value="createModal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>指标类别</label>
          <NSelect v-model:value="createModal.form.category" size="small" :options="KPI_CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>计量单位</label>
          <NInput v-model:value="createModal.form.unit" size="small" maxlength="10" />
        </div>
        <div class="f-row">
          <label>目标值</label>
          <NInput
            :value="inputText(createModal.form.target)"
            :type="numberInputType"
            size="small"
            :min="0"
            @update:value="(v: string) => setInputValue(createModal.form, 'target', v)"
          />
        </div>
        <div class="f-row">
          <label>实际值</label>
          <NInput
            :value="inputText(createModal.form.actual)"
            :type="numberInputType"
            size="small"
            :min="0"
            @update:value="(v: string) => setInputValue(createModal.form, 'actual', v)"
          />
        </div>
        <div class="f-row span2">
          <label>责任岗位</label>
          <NInput v-model:value="createModal.form.owner" size="small" maxlength="30" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.filter-input {
  width: 220px;
}
.filter-select {
  width: 130px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.kpi-card:hover {
  border-color: var(--pv-primary);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.card-ops {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.card-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-values {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.num-actual {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.num-target {
  font-size: 12px;
  color: var(--pv-muted);
}
.rate-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.bar-track {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.rate-num {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.yoy {
  font-size: 12px;
  white-space: nowrap;
}
.yoy.up {
  color: var(--pv-success);
}
.yoy.down {
  color: var(--pv-error);
}
.spark {
  width: 120px;
  height: 36px;
}
.spark-lg {
  width: 100%;
  max-width: 240px;
  height: 48px;
}
.spark-line {
  fill: none;
  stroke: var(--pv-primary);
  stroke-width: 1.5;
}
.spark-area {
  fill: var(--pv-primary-soft);
  fill-opacity: 0.5;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
