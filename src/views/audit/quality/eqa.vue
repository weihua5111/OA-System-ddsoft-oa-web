<script setup lang="ts">
// 20261225-chenweihua：FE-W21-08 外部质量评估：评估任务列表（筛选分页）+ 发现与整改清单 + 详情抽屉 + 登记外部评估 / 录入结论。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBRowOps from '../components/gap/gapB-RowOps.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { qmsReviewApi } from '../api/qms-review-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import {
  EQA_FINDING_LEVEL_MAP,
  EQA_FINDING_STATUS_MAP,
  EQA_STATUS_MAP,
  EQA_STATUS_OPTIONS
} from '../demo/ext/qms-review';
import type { QmsEqa } from '../demo/ext/qms-review';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditQmsEqa' });

const loading = ref(false);
const err = ref('');
const rows = ref<QmsEqa[]>([]);
const total = ref(0);
const detail = ref<QmsEqa | null>(null);
// B 批：行内编辑/删除宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const query = reactive({ keyword: '', status: null as string | null, pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => `共 ${total.value} 条`);

function statusType(s: QmsEqa['status']): 'success' | 'warning' | 'default' {
  if (s === 'DONE') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}
function levelType(l: QmsEqa['findings'][number]['level']): 'error' | 'warning' | 'default' {
  if (l === 'HIGH') return 'error';
  if (l === 'MEDIUM') return 'warning';
  return 'default';
}
function findingStatusType(s: QmsEqa['findings'][number]['status']): 'success' | 'warning' | 'default' {
  if (s === 'CLOSED') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  return 'default';
}

type EqaFinding = QmsEqa['findings'][number];

const taskColumns = [
  { title: '编号', key: 'code', width: 120, render: (row: QmsEqa) => h('span', { class: 'mono' }, row.code) },
  { title: '评估机构', key: 'firm', width: 140, render: (row: QmsEqa) => h('span', { class: 'nowrap' }, row.firm) },
  { title: '评估范围', key: 'scope', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '外部评估人',
    key: 'assessor',
    width: 110,
    render: (row: QmsEqa) => h('span', { class: 'nowrap' }, row.assessor)
  },
  { title: '评估期间', key: 'period', width: 150, render: (row: QmsEqa) => h('span', { class: 'nowrap' }, row.period) },
  { title: '得分', key: 'score', width: 70, render: (row: QmsEqa) => h('span', { class: 'num' }, row.score || '-') },
  { title: '等级', key: 'grade', width: 70, render: (row: QmsEqa) => h('span', { class: 'nowrap' }, row.grade || '-') },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row: QmsEqa) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusType(row.status) }, () => EQA_STATUS_MAP[row.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 252,
    render: (row: QmsEqa) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情')
      ];
      if (row.status !== 'DONE') {
        ops.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openResult(row) }, () => '录入结论')
        );
      }
      ops.push(
        h(GapBRowOps, {
          row,
          editText: '编辑',
          deleteText: '删除',
          confirmTitle: `确认删除外部评估记录「${row.code}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onEdit: (r: QmsEqa) => gapBHost.value?.openEdit(r),
          onDelete: (r: QmsEqa) => gapBHost.value?.remove(r)
        })
      );
      return h('div', { class: 'ops gapb-ops-cell' }, ops);
    }
  }
];

const findingColumns = [
  { title: '编号', key: 'code', width: 110, render: (f: EqaFinding) => h('span', { class: 'mono' }, f.code) },
  { title: '发现事项', key: 'description', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '等级',
    key: 'level',
    width: 90,
    render: (f: EqaFinding) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelType(f.level) }, () => EQA_FINDING_LEVEL_MAP[f.level])
  },
  { title: '责任岗位', key: 'owner', width: 110, render: (f: EqaFinding) => h('span', { class: 'nowrap' }, f.owner) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (f: EqaFinding) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: findingStatusType(f.status) },
        () => EQA_FINDING_STATUS_MAP[f.status]
      )
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await qmsReviewApi.eqa.list({ ...query });
    rows.value = page.rows;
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

async function openDetail(row: QmsEqa): Promise<void> {
  try {
    detail.value = await qmsReviewApi.eqa.get(row.id);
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

// ---------------- 登记外部评估 ----------------

const createModal = reactive({ show: false, saving: false, form: { firm: '', scope: '', assessor: '', period: '' } });

function openCreate(): void {
  createModal.form = { firm: '', scope: '', assessor: '', period: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.firm.trim()) {
    toastError('请填写评估机构');
    return;
  }
  if (!createModal.form.scope.trim()) {
    toastError('请填写评估范围');
    return;
  }
  if (!createModal.form.assessor.trim()) {
    toastError('请填写外部评估负责人');
    return;
  }
  createModal.saving = true;
  try {
    await qmsReviewApi.eqa.create(createModal.form);
    toastOk('外部评估任务已登记');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 录入评估结论 ----------------

const resultModal = reactive({ show: false, id: '', score: 0, grade: '', summary: '' });

function openResult(row: QmsEqa): void {
  resultModal.id = row.id;
  resultModal.score = row.score;
  resultModal.grade = row.grade;
  resultModal.summary = '';
  resultModal.show = true;
}

async function submitResult(): Promise<void> {
  try {
    await qmsReviewApi.eqa.complete({
      id: resultModal.id,
      score: resultModal.score,
      grade: resultModal.grade,
      summary: resultModal.summary
    });
    toastOk('评估结论已录入');
    resultModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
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

// ---------------- B 批：外部评估记录内存态编辑 / 删除（刷新复位） ----------------

const gapBFields: GapBField[] = [
  { key: 'code', label: '评估编号', required: true, placeholder: '请输入编号' },
  { key: 'firm', label: '评估机构', required: true, span: 2 },
  { key: 'scope', label: '评估范围', type: 'textarea', span: 2 },
  { key: 'assessor', label: '外部评估人' },
  { key: 'period', label: '评估期间', placeholder: '2027-01-01 ~ 2027-02-28' },
  { key: 'score', label: '得分', type: 'number', min: 0, max: 100 },
  { key: 'grade', label: '等级', placeholder: '如 A- / B+' }
];

async function c11ExportCsv(): Promise<void> {
  try {
    const data = await qmsReviewApi.eqa.list({ ...query, pageNum: 1, pageSize: 5000 });
    const list = Array.isArray(data) ? data : data.rows || [];
    exportRowsAuto({
      fileBase: '外部质量评估',
      title: '外部质量评估记录',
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
  <AuditPage title="外部质量评估" desc="外部独立机构对审计职能开展同行评估，跟踪外部发现与整改闭环情况">
    <PageAiAdvice page-key="quality/eqa" />
    <template #actions>
      <NButton size="small" @click="c11ExportCsv">导出 CSV</NButton>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构 / 范围 / 评估人"
          clearable
          class="filter-input"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="EQA_STATUS_OPTIONS"
          class="filter-select"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记外部评估</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="外部评估任务" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QmsEqa) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无外部评估任务" size="small" />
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
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="640" placement="right">
      <NDrawerContent v-if="detail" :title="detail.firm" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="statusType(detail.status)">
            {{ EQA_STATUS_MAP[detail.status] }}
          </NTag>
          <span class="mono">{{ detail.code }}</span>
          <span>得分 {{ detail.score || '-' }} · 等级 {{ detail.grade || '-' }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>评估期间</label>
            {{ detail.period }}
          </div>
          <div>
            <label>外部评估人</label>
            {{ detail.assessor }}
          </div>
          <div>
            <label>评估日期</label>
            {{ detail.date }}
          </div>
        </div>
        <div class="d-block">
          <label>评估范围</label>
          <p>{{ detail.scope }}</p>
        </div>
        <div class="d-block">
          <label>发现与整改清单（{{ detail.findings.length }}）</label>
          <NDataTable
            v-if="detail.findings.length"
            class="dt"
            :columns="findingColumns"
            :data="detail.findings"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: EqaFinding) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无发现事项" size="small" />
            </template>
          </NDataTable>
          <NEmpty v-else description="暂无发现事项" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记外部评估 -->
    <NModal v-model:show="createModal.show" preset="card" :style="{ width: '560px' }" title="登记外部评估">
      <div class="form-grid">
        <div class="f-row span2">
          <label>评估机构</label>
          <NInput v-model:value="createModal.form.firm" size="small" maxlength="60" />
        </div>
        <div class="f-row span2">
          <label>评估范围</label>
          <NInput v-model:value="createModal.form.scope" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
        <div class="f-row">
          <label>外部评估人</label>
          <NInput v-model:value="createModal.form.assessor" size="small" maxlength="30" />
        </div>
        <div class="f-row">
          <label>评估期间</label>
          <NInput v-model:value="createModal.form.period" size="small" placeholder="2027-01-01 ~ 2027-02-28" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 录入结论 -->
    <NModal v-model:show="resultModal.show" preset="card" :style="{ width: '520px' }" title="录入外部评估结论">
      <div class="form-grid">
        <div class="f-row">
          <label>得分</label>
          <NInput
            :value="inputText(resultModal.score)"
            :type="numberInputType"
            size="small"
            :min="0"
            :max="100"
            @update:value="(v: string) => setInputValue(resultModal, 'score', v)"
          />
        </div>
        <div class="f-row">
          <label>等级</label>
          <NInput v-model:value="resultModal.grade" size="small" maxlength="10" placeholder="如 A- / B+" />
        </div>
        <div class="f-row span2">
          <label>评估摘要</label>
          <NInput v-model:value="resultModal.summary" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="resultModal.show = false">取消</NButton>
          <GapBConfirmButton
            size="small"
            type="primary"
            text="提交结论"
            title="确认提交外部评估结论？提交后评估状态将流转（演示内存态，刷新后复位）。"
            @confirm="submitResult"
          />
        </div>
      </template>
    </NModal>

    <!-- B 批：编辑 / 删除外部评估记录（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      v-model:total="total"
      :fields="gapBFields"
      id-prefix="EQA"
      title="外部评估记录"
      edit-title="编辑外部评估记录（演示）"
    />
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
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
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
