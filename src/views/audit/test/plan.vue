<script setup lang="ts">
// 20261225-chenweihua：控制测试计划（FE-W01-08）。计划列表 + 新建/编辑 + 详情（样本/步骤）+ 进入执行。
// 接口：/audit/v1/test/plan/**；受测控制下拉复用既有 /audit/v1/control/options。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import { auditApi } from '../api';
import { csaTestApi } from '../api/csa-test-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  SAMPLE_RESULT_MAP,
  SAMPLING_METHOD_MAP,
  TEST_CONCLUSION_MAP,
  TEST_PLAN_STATUS_MAP,
  TEST_TYPE_MAP,
  conclusionTagType,
  planTagType,
  resultTagType
} from '../constants-csa-test';
import type {
  ControlTest,
  ControlTestCmd,
  ControlTestDetail,
  ControlTestPage,
  ControlTestQuery
} from '../types/csa-test';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<ControlTest[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  testType: null as string | null,
  conclusion: null as string | null,
  status: null as string | null,
  isKeyControl: null as string | null,
  pageNum: 1,
  pageSize: 10
});

interface ControlOption {
  id: string;
  code: string;
  name: string;
  isKey: number;
}
const controlOptions = ref<ControlOption[]>([]);

async function loadControls(): Promise<void> {
  try {
    controlOptions.value = await auditApi.control.options();
  } catch {
    controlOptions.value = [];
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const q: ControlTestQuery = {
      keyword: query.keyword.trim() || undefined,
      testType: query.testType || undefined,
      conclusion: query.conclusion || undefined,
      status: query.status || undefined,
      isKeyControl: query.isKeyControl === null || query.isKeyControl === '' ? null : Number(query.isKeyControl),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    };
    const res: ControlTestPage = await csaTestApi.test.planPage(q);
    rows.value = res.rows || [];
    total.value = res.total || 0;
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

/** 按当前筛选导出控制测试计划台账全量 CSV */
async function exportPlans(): Promise<void> {
  try {
    const res: ControlTestPage = await csaTestApi.test.planPage({
      keyword: query.keyword.trim() || undefined,
      testType: query.testType || undefined,
      conclusion: query.conclusion || undefined,
      status: query.status || undefined,
      isKeyControl: query.isKeyControl === null || query.isKeyControl === '' ? null : Number(query.isKeyControl),
      pageNum: 1,
      pageSize: 1000
    });
    const list = res.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的测试计划');
      return;
    }
    c03Csv(
      '控制测试计划台账',
      [
        '测试编号',
        '组织',
        '控制编码',
        '控制名称',
        '测试期间起',
        '测试期间止',
        '测试类型',
        '抽样方法',
        '总体量',
        '样本量',
        '置信水平',
        '结论',
        '状态',
        '关键控制',
        '偏差数',
        '缺陷候选',
        '测试人',
        '复核人',
        '下次测试日'
      ],
      list.map(t => [
        t.code,
        t.orgName || '',
        t.controlCode || '',
        t.controlName || '',
        t.periodStart,
        t.periodEnd,
        TEST_TYPE_MAP[t.testType as string] || t.testType,
        SAMPLING_METHOD_MAP[t.method as string] || t.method,
        t.populationSize,
        t.sampleSize,
        t.confidenceLevel,
        TEST_CONCLUSION_MAP[t.conclusion as string] || t.conclusion,
        TEST_PLAN_STATUS_MAP[t.status as string] || t.status,
        t.isKeyControl ? '是' : '否',
        t.deviationCount,
        t.deficiencyCandidate ? '是' : '否',
        t.testerName || '',
        t.reviewerName || '',
        t.nextTestAt || ''
      ])
    );
    toastOk(`已导出 ${list.length} 条测试计划（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

onMounted(async () => {
  await loadControls();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.testType = null;
  query.conclusion = null;
  query.status = null;
  query.isKeyControl = null;
  query.pageNum = 1;
  load();
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

// ---------------- 新建 / 编辑 ----------------

const editModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    controlId: '',
    periodStart: '',
    periodEnd: '',
    testType: 'OPERATING',
    method: 'RANDOM',
    populationSize: 100,
    sampleSize: 25,
    confidenceLevel: '95',
    seed: '',
    testerName: '',
    remark: ''
  }
});

function openCreate(): void {
  editModal.mode = 'create';
  editModal.id = '';
  editModal.form = {
    controlId: '',
    periodStart: '',
    periodEnd: '',
    testType: 'OPERATING',
    method: 'RANDOM',
    populationSize: 100,
    sampleSize: 25,
    confidenceLevel: '95',
    seed: '',
    testerName: '',
    remark: ''
  };
  editModal.show = true;
}

function openEdit(t: ControlTest): void {
  editModal.mode = 'edit';
  editModal.id = t.id;
  editModal.form = {
    controlId: t.controlId,
    periodStart: t.periodStart,
    periodEnd: t.periodEnd,
    testType: t.testType,
    method: t.method,
    populationSize: t.populationSize,
    sampleSize: t.sampleSize,
    confidenceLevel: t.confidenceLevel,
    seed: t.seed,
    testerName: t.testerName || '',
    remark: t.remark || ''
  };
  editModal.show = true;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateText(v: string): boolean {
  if (!DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!f.controlId) {
    toastError('请选择受测控制');
    return;
  }
  if (!f.periodStart || !f.periodEnd) {
    toastError('请完整填写测试期间起止日期');
    return;
  }
  if (!isValidDateText(f.periodStart) || !isValidDateText(f.periodEnd)) {
    toastError('测试期间日期格式应为 YYYY-MM-DD');
    return;
  }
  if (f.periodEnd < f.periodStart) {
    toastError('测试期间结束日期不能早于开始日期');
    return;
  }
  if (!(Number(f.populationSize) > 0)) {
    toastError('总体条数必须大于 0');
    return;
  }
  if (!(f.sampleSize > 0 && f.sampleSize <= f.populationSize)) {
    toastError('样本量须大于 0 且不超过总体条数');
    return;
  }
  if (!f.testerName.trim()) {
    toastError('请填写测试人姓名');
    return;
  }
  const cmd: ControlTestCmd = {
    controlId: f.controlId,
    periodStart: f.periodStart,
    periodEnd: f.periodEnd,
    testType: f.testType,
    method: f.method,
    populationSize: Number(f.populationSize),
    sampleSize: Number(f.sampleSize),
    confidenceLevel: f.confidenceLevel,
    seed: f.seed || undefined,
    testerName: f.testerName,
    remark: f.remark
  };
  editModal.saving = true;
  try {
    if (editModal.mode === 'create') {
      await csaTestApi.test.planCreate(cmd);
      toastOk('测试计划已创建（草稿）');
    } else {
      await csaTestApi.test.planUpdate(editModal.id, cmd);
      toastOk('计划已保存');
    }
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// r3：台账批量勾选状态（须在 removePlan 前声明；已有样本/步骤或已复核的计划按守卫拒绝）
const checkedKeys = ref<string[]>([]);
const batchDeleting = ref(false);

async function removePlan(t: ControlTest): Promise<void> {
  try {
    await csaTestApi.test.planRemove(t.id);
    checkedKeys.value = checkedKeys.value.filter(k => k !== t.id);
    toastOk('计划已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function onCheck(keys: Array<string | number>): void {
  checkedKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchDeleting.value) return;
  batchDeleting.value = true;
  try {
    const results = await Promise.allSettled(ids.map(id => csaTestApi.test.planRemove(id)));
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      toastError(`批量删除完成：${ids.length - failed} 条成功，${failed} 条被守卫拒绝（已有测试样本或已复核）`);
    } else {
      toastOk(`已删除选中的 ${ids.length} 个测试计划`);
    }
    checkedKeys.value = [];
    await load();
  } finally {
    batchDeleting.value = false;
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, loading: false, err: '', data: null as ControlTestDetail | null });
let detailId = '';

async function openDetail(t: ControlTest): Promise<void> {
  detailId = t.id;
  detail.show = true;
  detail.loading = true;
  detail.err = '';
  detail.data = null;
  try {
    detail.data = await csaTestApi.test.planDetail(t.id);
  } catch (e) {
    detail.err = errText(e);
  } finally {
    detail.loading = false;
  }
}

async function retryDetail(): Promise<void> {
  if (detailId) await openDetail({ id: detailId } as ControlTest);
}

function goExecute(t: ControlTest): void {
  router.push({ path: '/audit/test/execute', query: { id: t.id } });
}

const columns: DataTableColumns<ControlTest> = [
  { type: 'selection', width: 40, fixed: 'left' },
  { title: '测试编号', key: 'code', width: 110, render: (t: ControlTest) => h('span', { class: 'mono' }, t.code) },
  {
    title: '受测控制',
    key: 'controlName',
    minWidth: 180,
    render: (t: ControlTest) =>
      h('div', [
        h('div', { class: 'cell-main' }, t.controlName || '-'),
        h('div', { class: 'cell-sub' }, t.controlCode || t.controlId)
      ])
  },
  {
    title: '测试类型',
    key: 'testType',
    width: 90,
    render: (t: ControlTest) => TEST_TYPE_MAP[t.testType] || t.testType
  },
  {
    title: '抽样方法',
    key: 'method',
    width: 90,
    render: (t: ControlTest) => SAMPLING_METHOD_MAP[t.method] || t.method
  },
  {
    title: '总体 / 样本',
    key: 'population',
    width: 100,
    render: (t: ControlTest) => h('span', { class: 'num' }, `${t.populationSize} / ${t.sampleSize}`)
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 96,
    render: (t: ControlTest) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: conclusionTagType(t.conclusion) },
        () => TEST_CONCLUSION_MAP[t.conclusion] || t.conclusion
      )
  },
  {
    title: '偏差',
    key: 'deviationCount',
    width: 70,
    render: (t: ControlTest) => h('span', { class: 'num' }, t.deviationCount)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (t: ControlTest) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: planTagType(t.status) },
        () => TEST_PLAN_STATUS_MAP[t.status] || t.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (t: ControlTest) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goExecute(t) }, () => '执行'),
        t.status === 'DRAFT'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(t) }, () => '编辑')
          : null,
        t.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removePlan(t) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除计划「${t.code}」？`
              }
            )
          : null
      ])
  }
];

type DetailSampleRow = NonNullable<ControlTestDetail['samples']>[number];
type DetailStepRow = NonNullable<ControlTestDetail['steps']>[number];

const sampleColumns = [
  {
    title: '样本号',
    key: 'sampleNo',
    width: 80,
    render: (s: DetailSampleRow) => h('span', { class: 'mono' }, s.sampleNo)
  },
  { title: '样本信息', key: 'sampleDesc', minWidth: 160 },
  {
    title: '证据编号',
    key: 'evidenceId',
    width: 120,
    render: (s: DetailSampleRow) => h('span', { class: 'mono' }, s.evidenceId || '-')
  },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (s: DetailSampleRow) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: resultTagType(s.result) },
        () => SAMPLE_RESULT_MAP[s.result] || s.result
      )
  },
  {
    title: '例外说明',
    key: 'exceptionNote',
    minWidth: 140,
    render: (s: DetailSampleRow) => h('span', { class: 'cell-sub' }, s.exceptionNote || '-')
  }
];

const stepColumns = [
  { title: '步骤', key: 'stepNo', width: 60, render: (s: DetailStepRow) => h('span', { class: 'num' }, s.stepNo) },
  { title: '测试程序', key: 'procedure', minWidth: 180 },
  {
    title: '预期结果',
    key: 'expectedResult',
    minWidth: 140,
    render: (s: DetailStepRow) => h('span', { class: 'cell-sub' }, s.expectedResult)
  },
  {
    title: '实际结果',
    key: 'actualResult',
    minWidth: 140,
    render: (s: DetailStepRow) => h('span', { class: 'cell-sub' }, s.actualResult || '-')
  },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (s: DetailStepRow) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: resultTagType(s.result) },
        () => SAMPLE_RESULT_MAP[s.result] || s.result
      )
  }
];
</script>

<template>
  <AuditPage title="控制测试计划" desc="穿行 / 设计 / 运行 / ITGC 测试计划编制、样本与步骤查看、进入执行">
    <PageAiAdvice page-key="test/plan" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 控制名称"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.testType"
          size="small"
          placeholder="测试类型"
          clearable
          :options="[
            { label: '穿行', value: 'WALKTHROUGH' },
            { label: '设计', value: 'DESIGN' },
            { label: '运行', value: 'OPERATING' },
            { label: 'ITGC', value: 'ITGC' }
          ]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="结论"
          clearable
          :options="[
            { label: '有效', value: 'EFFECTIVE' },
            { label: '部分有效', value: 'PARTIAL' },
            { label: '无效', value: 'INEFFECTIVE' },
            { label: '不适用', value: 'NA' }
          ]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="计划状态"
          clearable
          :options="[
            { label: '计划', value: 'DRAFT' },
            { label: '执行中', value: 'EXECUTING' },
            { label: '已提交', value: 'SUBMITTED' },
            { label: '已复核', value: 'REVIEWED' }
          ]"
          style="width: 110px"
        />
        <NSelect
          v-model:value="query.isKeyControl"
          size="small"
          placeholder="是否关键"
          clearable
          :options="[
            { label: '关键控制', value: '1' },
            { label: '非关键', value: '0' }
          ]"
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportPlans">导出</NButton>
      <NPopconfirm @positive-click="batchRemove">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!checkedKeys.length" :loading="batchDeleting">
            批量删除
            <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedKeys.length }} 个测试计划？已有样本、步骤或已复核的计划将被守卫拒绝。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">新建计划</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(t: ControlTest) => t.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheck"
        >
          <template #empty>
            <NEmpty description="暂无测试计划" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 新建 / 编辑计划 -->
    <NModal
      v-model:show="editModal.show"
      preset="card"
      :title="editModal.mode === 'create' ? '新建测试计划' : '编辑测试计划'"
      style="width: 720px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            受测控制
            <i>*</i>
          </label>
          <NSelect
            v-model:value="editModal.form.controlId"
            size="small"
            filterable
            placeholder="选择控制"
            :options="controlOptions.map(c => ({ label: `${c.code} · ${c.name}`, value: c.id }))"
          />
        </div>
        <div class="f-row">
          <label>测试类型</label>
          <NSelect
            v-model:value="editModal.form.testType"
            size="small"
            :options="[
              { label: '穿行', value: 'WALKTHROUGH' },
              { label: '设计', value: 'DESIGN' },
              { label: '运行', value: 'OPERATING' },
              { label: 'ITGC', value: 'ITGC' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>抽样方法</label>
          <NSelect
            v-model:value="editModal.form.method"
            size="small"
            :options="[
              { label: '随机抽样', value: 'RANDOM' },
              { label: '分层抽样', value: 'STRATIFIED' },
              { label: '检查法', value: 'INSPECTION' },
              { label: '询问法', value: 'INQUIRY' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>
            测试期间起
            <i>*</i>
          </label>
          <input v-model="editModal.form.periodStart" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>
            测试期间止
            <i>*</i>
          </label>
          <input v-model="editModal.form.periodEnd" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>总体条数</label>
          <NInputNumber v-model:value="editModal.form.populationSize" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>样本量</label>
          <NInputNumber v-model:value="editModal.form.sampleSize" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>置信水平</label>
          <NSelect
            v-model:value="editModal.form.confidenceLevel"
            size="small"
            :options="[
              { label: '90%', value: '90' },
              { label: '95%', value: '95' },
              { label: '99%', value: '99' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>抽样种子</label>
          <NInput v-model:value="editModal.form.seed" size="small" placeholder="可空，如 SEED-2026-0005" />
        </div>
        <div class="f-row">
          <label>
            测试人
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.testerName" size="small" placeholder="姓名" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="editModal.form.remark" type="textarea" size="small" :rows="2" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 计划详情 -->
    <NModal
      v-model:show="detail.show"
      preset="card"
      :title="detail.data ? `${detail.data.test.code} · ${detail.data.test.controlName || ''}` : '计划详情'"
      style="width: 880px"
    >
      <NSpin :show="detail.loading">
        <div v-if="detail.err" class="err detail-err">
          <span>详情加载失败：{{ detail.err }}</span>
          <NButton size="tiny" @click="retryDetail">重试</NButton>
        </div>
        <template v-else-if="detail.data">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="planTagType(detail.data.test.status)">
              {{ TEST_PLAN_STATUS_MAP[detail.data.test.status] || detail.data.test.status }}
            </NTag>
            <NTag size="small" :bordered="false" :type="conclusionTagType(detail.data.test.conclusion)">
              {{ TEST_CONCLUSION_MAP[detail.data.test.conclusion] || detail.data.test.conclusion }}
            </NTag>
            <span>
              样本 {{ detail.data.samples.length }} · 步骤 {{ detail.data.steps.length }} · 偏差
              {{ detail.data.test.deviationCount }}
            </span>
          </div>
          <div class="sub-title">样本执行记录（{{ detail.data.samples.length }}）</div>
          <NDataTable
            class="dt"
            :columns="sampleColumns"
            :data="detail.data.samples"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(s: DetailSampleRow) => s.id"
          >
            <template #empty>
              <NEmpty description="暂无样本记录" size="small" />
            </template>
          </NDataTable>
          <div class="sub-title">测试步骤（{{ detail.data.steps.length }}）</div>
          <NDataTable
            class="dt"
            :columns="stepColumns"
            :data="detail.data.steps"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(s: DetailStepRow) => s.id"
          >
            <template #empty>
              <NEmpty description="暂无测试步骤" size="small" />
            </template>
          </NDataTable>
        </template>
      </NSpin>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  min-width: 0;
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
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
  gap: 8px;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.detail-err {
  margin-bottom: 12px;
}
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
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
  gap: 8px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.sub-title {
  margin: 12px 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
</style>
