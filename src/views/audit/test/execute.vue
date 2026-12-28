<script setup lang="ts">
// 20261225-chenweihua：控制测试执行（FE-W01-08）。计划选择 + 抽样计算器 + 样本执行 + 步骤执行 + 结论提交 + 复核签字 + 结论回写。
// 接口：/audit/v1/test/**；样本表客户端分页渲染（页 20 条），百级样本轻量渲染；证据为记录型编号/链接（演示态无文件服务）。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import SamplingCalculator from '../components/SamplingCalculator.vue';
import { csaTestApi } from '../api/csa-test-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  SAMPLE_RESULT_MAP,
  TEST_CONCLUSION_MAP,
  TEST_CONCLUSION_OPTIONS,
  TEST_PLAN_STATUS_MAP,
  conclusionTagType,
  planTagType
} from '../constants-csa-test';
import type {
  ControlTest,
  ControlTestDetail,
  SampleExtractCmd,
  SampleExtractResult,
  SampleItem,
  TestExecuteCmd
} from '../types/csa-test';
import { c03HtmlReport, c03Table } from '../demo/ext/depth-C03';

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const err = ref('');
const plans = ref<ControlTest[]>([]);
const selectedId = ref('');
const detail = ref<ControlTestDetail | null>(null);
const extractResult = ref<SampleExtractResult | null>(null);
const submitting = ref(false);
const savingAll = ref(false);

interface SampleRow {
  id: string;
  sampleNo: string;
  sampleDesc: string;
  evidenceId: string;
  result: string;
  exceptionNote: string;
}

interface StepRow {
  id: string;
  stepNo: number;
  procedure: string;
  expectedResult: string;
  actualResult: string;
  result: string;
}

const samples = ref<SampleRow[]>([]);
const steps = ref<StepRow[]>([]);
const conclusion = ref('NA');
const conclusionNote = ref('');

const samplePage = reactive({ pageNum: 1, pageSize: 20 });

const planOptions = computed(() =>
  plans.value.map(p => ({ label: `${p.code} · ${p.controlName || p.controlId}`, value: p.id }))
);

const current = computed(() => detail.value?.test || null);
const editable = computed(() => {
  const s = current.value?.status;
  return s === 'DRAFT' || s === 'EXECUTING';
});
const reviewable = computed(() => current.value?.status === 'SUBMITTED');

const deviationCount = computed(() => samples.value.filter(s => s.result === 'DEVIATION').length);

const samplePageCount = computed(() => Math.max(1, Math.ceil(samples.value.length / samplePage.pageSize)));
const pagedSamples = computed(() => {
  const start = (samplePage.pageNum - 1) * samplePage.pageSize;
  return samples.value.slice(start, start + samplePage.pageSize);
});

async function loadPlans(): Promise<void> {
  const res = await csaTestApi.test.planPage({ pageNum: 1, pageSize: 200 });
  plans.value = res.rows || [];
}

async function loadDetail(id: string): Promise<void> {
  if (!id) {
    detail.value = null;
    samples.value = [];
    steps.value = [];
    return;
  }
  loading.value = true;
  err.value = '';
  try {
    const d = await csaTestApi.test.planDetail(id);
    detail.value = d;
    samples.value = d.samples.map(s => ({
      id: s.id,
      sampleNo: s.sampleNo,
      sampleDesc: s.sampleDesc,
      evidenceId: s.evidenceId,
      result: s.result,
      exceptionNote: s.exceptionNote || ''
    }));
    steps.value = d.steps.map(s => ({
      id: s.id,
      stepNo: s.stepNo,
      procedure: s.procedure,
      expectedResult: s.expectedResult,
      actualResult: s.actualResult,
      result: s.result
    }));
    conclusion.value = d.test.conclusion || 'NA';
    conclusionNote.value = d.test.conclusionNote || '';
    extractResult.value = null;
    samplePage.pageNum = 1;
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

/** 导出当前测试的执行底稿（HTML，可用 Word 打开）：基本信息 + 样本结果 + 步骤执行 */
function exportPaper(): void {
  const t = current.value;
  if (!t) {
    toastError('请先选择并加载测试计划');
    return;
  }
  const body = `<h2>一、测试基本信息</h2>${c03Table(
    ['项目', '内容'],
    [
      ['测试编号', t.code],
      ['控制', `${t.controlCode || ''} ${t.controlName || ''}`],
      ['组织', t.orgName || ''],
      ['测试期间', `${t.periodStart} ~ ${t.periodEnd}`],
      ['测试类型 / 抽样方法', `${t.testType} / ${t.method}`],
      ['总体量 / 样本量 / 置信水平', `${t.populationSize} / ${t.sampleSize} / ${t.confidenceLevel}`],
      [
        '状态 / 结论',
        `${TEST_PLAN_STATUS_MAP[t.status as string] || t.status} / ${TEST_CONCLUSION_MAP[t.conclusion as string] || t.conclusion}`
      ],
      ['偏差数 / 缺陷候选', `${t.deviationCount} / ${t.deficiencyCandidate ? '是' : '否'}`],
      ['测试人 / 复核人', `${t.testerName || ''} / ${t.reviewerName || ''}`],
      ['结论说明', t.conclusionNote || '']
    ]
  )}<h2>二、样本执行结果（${samples.value.length} 条）</h2>${c03Table(
    ['样本编号', '样本描述', '证据编号', '结果', '异常说明'],
    samples.value.map(s => [
      s.sampleNo,
      s.sampleDesc,
      s.evidenceId,
      SAMPLE_RESULT_MAP[s.result] || s.result,
      s.exceptionNote
    ])
  )}<h2>三、测试步骤执行（${steps.value.length} 步）</h2>${c03Table(
    ['步骤', '测试程序', '预期结果', '实际结果', '结果'],
    steps.value.map(s => [
      s.stepNo,
      s.procedure,
      s.expectedResult,
      s.actualResult,
      SAMPLE_RESULT_MAP[s.result] || s.result
    ])
  )}`;
  c03HtmlReport(`控制测试底稿-${t.code}`, `控制测试执行底稿 ${t.code}（前端演示数据）`, body);
  toastOk('测试底稿已导出（HTML，可用 Word 打开）');
}

watch(selectedId, id => {
  loadDetail(id);
});

onMounted(async () => {
  try {
    await loadPlans();
    const queryId = typeof route.query.id === 'string' ? route.query.id : '';
    if (queryId && plans.value.some(p => p.id === queryId)) {
      selectedId.value = queryId;
    } else if (plans.value.length) {
      selectedId.value = plans.value[0].id;
    }
    await loadDetail(selectedId.value);
  } catch (e) {
    toastError(e);
  }
});

function onSelectPlan(): void {
  router.replace({ path: '/audit/test/execute', query: selectedId.value ? { id: selectedId.value } : {} });
}

// ---------------- 抽样 ----------------

async function onExtract(cmd: SampleExtractCmd): Promise<void> {
  if (!selectedId.value) return;
  try {
    const res = await csaTestApi.test.extract(cmd);
    extractResult.value = res;
    samples.value = res.sampleNos.map((no, idx) => ({
      id: `sample-${no}`,
      sampleNo: no,
      sampleDesc: `第 ${idx + 1} 笔抽样记录（总体下标 ${res.indices[idx] + 1}）`,
      evidenceId: '',
      result: 'NA',
      exceptionNote: ''
    }));
    samplePage.pageNum = 1;
    toastOk(`已抽取 ${res.sampleSize} 个样本，种子 ${res.seed}`);
  } catch (e) {
    toastError(e);
  }
}

async function saveSample(row: SampleRow): Promise<void> {
  if (!selectedId.value) return;
  const payload: SampleItem = {
    sampleNo: row.sampleNo,
    sampleDesc: row.sampleDesc,
    evidenceId: row.evidenceId.trim(),
    result: row.result,
    exceptionNote: row.exceptionNote.trim()
  };
  try {
    await csaTestApi.test.sampleSave(selectedId.value, payload);
    toastOk(`样本 ${row.sampleNo} 已保存`);
  } catch (e) {
    toastError(e);
  }
}

async function saveAllSamples(): Promise<void> {
  if (!selectedId.value || savingAll.value) return;
  const planId = selectedId.value;
  savingAll.value = true;
  try {
    const tasks = samples.value.map(row => {
      const payload: SampleItem = {
        sampleNo: row.sampleNo,
        sampleDesc: row.sampleDesc,
        evidenceId: row.evidenceId.trim(),
        result: row.result,
        exceptionNote: row.exceptionNote.trim()
      };
      return csaTestApi.test.sampleSave(planId, payload);
    });
    await Promise.all(tasks);
    toastOk(`已保存 ${samples.value.length} 个样本记录并留痕`);
  } catch (e) {
    toastError(e);
  } finally {
    savingAll.value = false;
  }
}

// ---------------- 提交执行 ----------------

function validateExecute(): string {
  if (!samples.value.length) return '请先在抽样计算器中抽取样本并完成执行记录';
  for (const s of samples.value) {
    if (s.result === 'DEVIATION') {
      if (!s.exceptionNote.trim()) return `样本 ${s.sampleNo} 标记为偏差，必须填写例外说明`;
      if (!s.evidenceId.trim()) return `样本 ${s.sampleNo} 标记为偏差，必须登记证据编号或链接`;
    }
  }
  if (conclusion.value === 'INEFFECTIVE' && !conclusionNote.value.trim()) {
    return '结论为「无效」时必须填写结论理由';
  }
  return '';
}

async function submitExecute(): Promise<void> {
  if (!selectedId.value || !current.value || submitting.value) return;
  const invalid = validateExecute();
  if (invalid) {
    toastError(invalid);
    return;
  }
  const cmd: TestExecuteCmd = {
    conclusion: conclusion.value,
    conclusionNote: conclusionNote.value.trim(),
    deviationCount: deviationCount.value,
    samples: samples.value.map(s => ({
      sampleNo: s.sampleNo,
      sampleDesc: s.sampleDesc,
      evidenceId: s.evidenceId.trim(),
      result: s.result,
      exceptionNote: s.exceptionNote.trim()
    })),
    steps: steps.value.map(s => ({
      stepNo: s.stepNo,
      procedure: s.procedure,
      expectedResult: s.expectedResult,
      actualResult: s.actualResult.trim(),
      result: s.result
    }))
  };
  submitting.value = true;
  try {
    const updated = await csaTestApi.test.execute(selectedId.value, cmd);
    // 结论回写：调用 result/feedback 通知后台回写 audit_control 有效性字段
    await csaTestApi.test.feedback(selectedId.value);
    toastOk('执行结果已提交并留痕，结论已回写受测控制有效性字段');
    if (updated.deficiencyCandidate === 1) {
      toastOk('关键控制结论为无效，已生成缺陷候选');
    }
    await loadDetail(selectedId.value);
  } catch (e) {
    toastError(e);
  } finally {
    submitting.value = false;
  }
}

// ---------------- 复核 ----------------

const reviewModal = reactive({ show: false, saving: false, approved: true, comment: '' });

function openReview(): void {
  reviewModal.approved = true;
  reviewModal.comment = '';
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!selectedId.value) return;
  if (!reviewModal.comment.trim()) {
    toastError('请填写复核意见');
    return;
  }
  reviewModal.saving = true;
  try {
    await csaTestApi.test.review(selectedId.value, {
      approved: reviewModal.approved,
      comment: reviewModal.comment.trim()
    });
    reviewModal.show = false;
    toastOk(reviewModal.approved ? '复核通过' : '退回执行');
    await loadDetail(selectedId.value);
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

const RESULT_OPTIONS = [
  { label: '通过', value: 'PASS' },
  { label: '偏差', value: 'DEVIATION' },
  { label: '不适用', value: 'NA' }
];

const sampleColumns = [
  {
    title: '样本号',
    key: 'sampleNo',
    width: 90,
    render: (row: SampleRow) => h('span', { class: 'mono' }, row.sampleNo)
  },
  {
    title: '样本信息',
    key: 'sampleDesc',
    minWidth: 200,
    render: (row: SampleRow) =>
      h(NInput, {
        value: row.sampleDesc,
        size: 'small',
        disabled: !editable.value,
        maxlength: 200,
        'onUpdate:value': (v: string) => {
          row.sampleDesc = v;
        }
      })
  },
  {
    title: '证据编号 / 链接',
    key: 'evidenceId',
    width: 180,
    render: (row: SampleRow) =>
      h(NInput, {
        value: row.evidenceId,
        size: 'small',
        disabled: !editable.value,
        placeholder: '记录型证据',
        maxlength: 200,
        'onUpdate:value': (v: string) => {
          row.evidenceId = v;
        }
      })
  },
  {
    title: '执行结果',
    key: 'result',
    width: 120,
    render: (row: SampleRow) =>
      h(NSelect, {
        value: row.result,
        size: 'small',
        disabled: !editable.value,
        options: RESULT_OPTIONS,
        'onUpdate:value': (v: string) => {
          row.result = v;
        }
      })
  },
  {
    title: '例外说明',
    key: 'exceptionNote',
    minWidth: 180,
    render: (row: SampleRow) =>
      h(NInput, {
        value: row.exceptionNote,
        size: 'small',
        disabled: !editable.value,
        maxlength: 200,
        'onUpdate:value': (v: string) => {
          row.exceptionNote = v;
        }
      })
  },
  {
    title: '操作（行内编辑 / 保存 / 删除）',
    key: 'ops',
    width: 176,
    render: (row: SampleRow) =>
      editable.value
        ? h('div', { class: 'gapb-ops-cell' }, [
            h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => saveSample(row) }, () => '保存'),
            h(
              NPopconfirm,
              { onPositiveClick: () => gapBDeleteSample(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认从本次执行清单删除样本「${row.sampleNo}」？仅删除当前页面内存态记录，刷新后复位。`
              }
            )
          ])
        : null
  }
];

// B 批：删除样本仅作用于当前执行页内存态（不调后端、不影响抽样种子）
function gapBDeleteSample(row: SampleRow): void {
  const idx = samples.value.findIndex(s => s.id === row.id);
  if (idx >= 0) samples.value.splice(idx, 1);
  toastOk(`样本 ${row.sampleNo} 已从当前执行清单移除（演示内存态，刷新复位）`);
}

const stepColumns = [
  { title: '步骤', key: 'stepNo', width: 60, render: (s: StepRow) => h('span', { class: 'num' }, s.stepNo) },
  {
    title: '测试程序',
    key: 'procedure',
    minWidth: 220,
    render: (s: StepRow) =>
      h('div', [h('div', { class: 'cell-main' }, s.procedure), h('div', { class: 'cell-sub' }, s.expectedResult)])
  },
  {
    title: '预期结果',
    key: 'expectedResult',
    width: 160,
    render: (s: StepRow) => h('div', { class: 'cell-sub' }, s.expectedResult)
  },
  {
    title: '实际结果 / 说明',
    key: 'actualResult',
    width: 200,
    render: (s: StepRow) =>
      h(NInput, {
        value: s.actualResult,
        size: 'small',
        disabled: !editable.value,
        maxlength: 300,
        placeholder: '实际执行结果',
        'onUpdate:value': (v: string) => {
          s.actualResult = v;
        }
      })
  },
  {
    title: '结果',
    key: 'result',
    width: 120,
    render: (s: StepRow) =>
      h(NSelect, {
        value: s.result,
        size: 'small',
        disabled: !editable.value,
        options: RESULT_OPTIONS,
        'onUpdate:value': (v: string) => {
          s.result = v;
        }
      })
  }
];
</script>

<template>
  <AuditPage title="控制测试执行" desc="抽样计算器取数、样本与步骤执行记录、结论提交与复核签字">
    <PageAiAdvice page-key="test/execute" />
    <template #actions>
      <NSelect
        v-model:value="selectedId"
        size="small"
        filterable
        placeholder="选择测试计划"
        :options="planOptions"
        style="width: 300px"
        @update:value="onSelectPlan"
      />
      <NButton size="small" :loading="loading" @click="loadDetail(selectedId)">刷新</NButton>
      <NButton size="small" :disabled="!current" @click="exportPaper">导出底稿</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="loadDetail(selectedId)">重试</NButton>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="!current && !err" class="no-plan" description="请先选择或新建控制测试计划" size="large" />
      <div v-if="current" class="exec">
        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">{{ current.code }} · {{ current.controlName || current.controlId }}</div>
            <div class="panel-tags">
              <NTag size="small" :bordered="false" :type="planTagType(current.status)">
                {{ TEST_PLAN_STATUS_MAP[current.status] || current.status }}
              </NTag>
              <NTag size="small" :bordered="false" :type="conclusionTagType(current.conclusion)">
                {{ TEST_CONCLUSION_MAP[current.conclusion] || current.conclusion }}
              </NTag>
              <NTag v-if="current.isKeyControl === 1" size="small" :bordered="false" type="warning">关键控制</NTag>
            </div>
          </div>
          <div class="meta-line">
            <span>期间：{{ current.periodStart }} ~ {{ current.periodEnd }}</span>
            <span>总体：{{ current.populationSize }}</span>
            <span>样本：{{ current.sampleSize }}</span>
            <span>偏差：{{ deviationCount }}</span>
            <span>测试人：{{ current.testerName || '-' }}</span>
            <span>复核人：{{ current.reviewerName || '-' }}</span>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">抽样计算（R-TEST-001）</div>
          </div>
          <SamplingCalculator
            :population-size="current.populationSize"
            :sample-size="current.sampleSize"
            :method="current.method"
            :confidence-level="current.confidenceLevel"
            :is-key-control="current.isKeyControl"
            :seed="current.seed"
            :result="extractResult"
            @extract="onExtract"
          />
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">样本执行记录（{{ samples.length }}）</div>
            <div class="panel-tags">
              <NButton v-if="editable" size="tiny" :loading="savingAll" @click="saveAllSamples">保存全部样本</NButton>
            </div>
          </div>
          <NDataTable
            class="dt"
            :columns="sampleColumns"
            :data="pagedSamples"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(row: SampleRow) => row.id"
          >
            <template #empty>
              <NEmpty description="尚未抽取样本，请先在抽样计算器中抽取" size="small" />
            </template>
          </NDataTable>
          <div v-if="samples.length > samplePage.pageSize" class="pager">
            <span class="pager-text">共 {{ samples.length }} 个样本</span>
            <NButton size="tiny" :disabled="samplePage.pageNum <= 1" @click="samplePage.pageNum -= 1">上一页</NButton>
            <span class="pager-cur">{{ samplePage.pageNum }} / {{ samplePageCount }}</span>
            <NButton size="tiny" :disabled="samplePage.pageNum >= samplePageCount" @click="samplePage.pageNum += 1">
              下一页
            </NButton>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">测试步骤（{{ steps.length }}）</div>
          </div>
          <NDataTable
            class="dt"
            :columns="stepColumns"
            :data="steps"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(s: StepRow) => s.id"
          >
            <template #empty>
              <NEmpty description="暂无测试步骤" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">测试结论</div>
          </div>
          <div class="conclusion-row">
            <NSelect
              v-model:value="conclusion"
              size="small"
              :disabled="!editable"
              :options="TEST_CONCLUSION_OPTIONS.map(o => ({ label: o.label, value: o.value }))"
              style="width: 180px"
            />
            <span v-if="deviationCount" class="deviation-hint">偏差样本 {{ deviationCount }} 个</span>
          </div>
          <div class="note-row">
            <label>
              结论理由
              <template v-if="conclusion === 'INEFFECTIVE'">（无效必填）</template>
            </label>
            <NInput
              v-model:value="conclusionNote"
              type="textarea"
              size="small"
              :rows="3"
              maxlength="500"
              :disabled="!editable"
              placeholder="结论依据、偏差原因与后续跟踪建议"
            />
          </div>
        </div>

        <div class="foot-bar">
          <NPopconfirm
            v-if="editable"
            positive-text="确认提交"
            negative-text="再检查一下"
            @positive-click="submitExecute"
          >
            <template #trigger>
              <NButton type="primary" :loading="submitting">提交执行结果</NButton>
            </template>
            提交后执行记录将进入复核流程，确认提交当前样本、步骤与结论吗？
          </NPopconfirm>
          <NButton v-if="reviewable" type="primary" @click="openReview">复核签字</NButton>
        </div>
      </div>
    </NSpin>

    <!-- 复核 -->
    <NModal v-model:show="reviewModal.show" preset="card" title="测试复核" style="width: 480px">
      <div class="form-grid">
        <div class="f-row">
          <label>复核结论</label>
          <div class="switch-line">
            <NSwitch v-model:value="reviewModal.approved" size="small" />
            <span>{{ reviewModal.approved ? '通过' : '退回执行' }}</span>
          </div>
        </div>
        <div class="f-row span2">
          <label>
            复核意见
            <i>*</i>
          </label>
          <NInput
            v-model:value="reviewModal.comment"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="复核依据或退回理由"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">确认复核</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.exec {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-tags {
  display: flex;
  align-items: center;
  gap: 6px;
}
.meta-line {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.no-plan {
  padding: 48px 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.conclusion-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.deviation-hint {
  font-size: 12px;
  color: var(--pv-warning);
}
.note-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
  font-size: 12px;
}
.note-row label {
  color: var(--pv-muted);
}
.foot-bar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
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
.switch-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
