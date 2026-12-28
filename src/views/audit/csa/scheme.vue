<script setup lang="ts">
// 20261225-chenweihua：CSA 方案管理（FE-W01-07）。方案列表 + 新建/编辑 + 问卷题目维护 + 批量派单 + 状态启停。
// 接口：/audit/v1/csa/scheme/**、/audit/v1/csa/question/**；口径与契约 w1-csa-test.md 第 1.1~1.9 节一致。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { csaTestApi } from '../api/csa-test-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  CSA_DIMENSION_MAP,
  CSA_DIMENSION_OPTIONS,
  CSA_METHOD_MAP,
  CSA_METHOD_OPTIONS,
  CSA_SCHEME_STATUS_MAP,
  CSA_SCHEME_STATUS_OPTIONS,
  schemeTagType
} from '../constants-csa-test';
import type {
  CsaQuestion,
  CsaQuestionCmd,
  CsaScheme,
  CsaSchemeCmd,
  CsaSchemeDetail,
  CsaSchemeQuery
} from '../types/csa-test';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const rows = ref<CsaScheme[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as string | null,
  assessYear: null as number | null,
  pageNum: 1,
  pageSize: 10
});

/** 按当前筛选导出 CSA 方案台账全量 CSV */
async function exportSchemes(): Promise<void> {
  try {
    const res = await csaTestApi.csa.schemePage({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      assessYear: query.assessYear ?? undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = res.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的 CSA 方案');
      return;
    }
    c03Csv(
      'CSA控制自评方案台账',
      [
        '方案编码',
        '方案名称',
        '评估年度',
        '组织',
        '评估方法',
        '覆盖单位',
        '覆盖流程',
        '负责人',
        '计划开始',
        '计划结束',
        '状态',
        '题目数',
        '任务数',
        '已提交',
        '已复核'
      ],
      list.map(s => [
        s.code,
        s.name,
        s.assessYear,
        s.orgName || '',
        CSA_METHOD_MAP[s.method as string] || s.method,
        s.scopeOrgs || '',
        s.scopeProcesses || '',
        s.ownerName || '',
        s.plannedStart || '',
        s.plannedEnd || '',
        CSA_SCHEME_STATUS_MAP[s.status as string] || s.status,
        s.questionCount,
        s.taskCount,
        s.submittedCount,
        s.reviewedCount
      ])
    );
    toastOk(`已导出 ${list.length} 个 CSA 方案（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page: CsaSchemeQuery = {
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      assessYear: query.assessYear ?? undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    };
    const res = await csaTestApi.csa.schemePage(page);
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.assessYear = null;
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

function completionPct(s: CsaScheme): number {
  return s.taskCount ? Math.round((s.submittedCount / s.taskCount) * 100) : 0;
}

// ---------------- 新建 / 编辑方案 ----------------

const editModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    assessYear: new Date().getFullYear(),
    periodStart: '',
    periodEnd: '',
    scope: '',
    method: 'QUESTIONNAIRE',
    scopeOrgs: '',
    scopeProcesses: '',
    workGroup: '',
    ownerName: '',
    plannedStart: '',
    plannedEnd: '',
    remark: ''
  }
});

function openCreate(): void {
  editModal.mode = 'create';
  editModal.id = '';
  editModal.form = {
    name: '',
    assessYear: new Date().getFullYear(),
    periodStart: '',
    periodEnd: '',
    scope: '',
    method: 'QUESTIONNAIRE',
    scopeOrgs: '',
    scopeProcesses: '',
    workGroup: '',
    ownerName: '',
    plannedStart: '',
    plannedEnd: '',
    remark: ''
  };
  editModal.show = true;
}

function openEdit(s: CsaScheme): void {
  editModal.mode = 'edit';
  editModal.id = s.id;
  editModal.form = {
    name: s.name,
    assessYear: s.assessYear,
    periodStart: s.periodStart,
    periodEnd: s.periodEnd,
    scope: s.scope,
    method: s.method,
    scopeOrgs: s.scopeOrgs,
    scopeProcesses: s.scopeProcesses,
    workGroup: s.workGroup,
    ownerName: s.ownerName || '',
    plannedStart: s.plannedStart,
    plannedEnd: s.plannedEnd,
    remark: s.remark || ''
  };
  editModal.show = true;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateText(v: string): boolean {
  if (!v) return true;
  if (!DATE_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

async function submitEdit(): Promise<void> {
  const f = editModal.form;
  if (!f.name.trim()) {
    toastError('请填写方案名称');
    return;
  }
  if (!(f.assessYear >= 2000 && f.assessYear <= 2100)) {
    toastError('评价年度须在 2000~2100');
    return;
  }
  if (!f.ownerName.trim()) {
    toastError('请填写方案负责人');
    return;
  }
  if (!f.periodStart || !f.periodEnd) {
    toastError('请完整填写评价期间起止日期');
    return;
  }
  if (!isValidDateText(f.periodStart) || !isValidDateText(f.periodEnd)) {
    toastError('评价期间日期格式应为 YYYY-MM-DD');
    return;
  }
  if (f.periodEnd < f.periodStart) {
    toastError('评价期间结束日期不能早于开始日期');
    return;
  }
  if (!isValidDateText(f.plannedStart) || !isValidDateText(f.plannedEnd)) {
    toastError('计划日期格式应为 YYYY-MM-DD');
    return;
  }
  if (f.plannedStart && f.plannedEnd && f.plannedEnd < f.plannedStart) {
    toastError('计划结束日期不能早于计划开始日期');
    return;
  }
  const cmd: CsaSchemeCmd = {
    name: f.name.trim(),
    assessYear: Number(f.assessYear),
    periodStart: f.periodStart,
    periodEnd: f.periodEnd,
    scope: f.scope,
    method: f.method,
    scopeOrgs: f.scopeOrgs,
    scopeProcesses: f.scopeProcesses,
    workGroup: f.workGroup,
    ownerId: 'u-demo',
    ownerName: f.ownerName,
    plannedStart: f.plannedStart,
    plannedEnd: f.plannedEnd,
    remark: f.remark
  };
  editModal.saving = true;
  try {
    if (editModal.mode === 'create') {
      await csaTestApi.csa.schemeCreate(cmd);
      toastOk('方案已创建（草稿）');
    } else {
      await csaTestApi.csa.schemeUpdate(editModal.id, cmd);
      toastOk('方案已保存');
    }
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 方案详情 / 题目维护 ----------------

const detail = reactive({ show: false, loading: false, data: null as CsaSchemeDetail | null });

async function openDetail(s: CsaScheme): Promise<void> {
  detail.show = true;
  detail.loading = true;
  detail.data = null;
  try {
    detail.data = await csaTestApi.csa.schemeDetail(s.id);
  } catch (e) {
    toastError(e);
  } finally {
    detail.loading = false;
  }
}

const qModal = reactive({
  show: false,
  saving: false,
  schemeId: '',
  editingId: '',
  form: {
    code: '',
    dimension: 'CA',
    title: '',
    description: '',
    weight: 1,
    scoreStd: '',
    evidenceRequired: 1,
    evidenceDesc: '',
    controlId: '',
    riskId: '',
    sort: 1
  }
});

function openQuestionCreate(): void {
  if (!detail.data) return;
  qModal.schemeId = detail.data.scheme.id;
  qModal.editingId = '';
  qModal.form = {
    code: `Q-${String(detail.data.questions.length + 1).padStart(2, '0')}`,
    dimension: 'CA',
    title: '',
    description: '',
    weight: 1,
    scoreStd: '',
    evidenceRequired: 1,
    evidenceDesc: '',
    controlId: '',
    riskId: '',
    sort: detail.data.questions.length + 1
  };
  qModal.show = true;
}

function openQuestionEdit(q: CsaQuestion): void {
  qModal.schemeId = q.schemeId;
  qModal.editingId = q.id;
  qModal.form = {
    code: q.code,
    dimension: q.dimension,
    title: q.title,
    description: q.description,
    weight: q.weight,
    scoreStd: q.scoreStd,
    evidenceRequired: q.evidenceRequired,
    evidenceDesc: q.evidenceDesc || '',
    controlId: q.controlId || '',
    riskId: q.riskId || '',
    sort: q.sort
  };
  qModal.show = true;
}

async function submitQuestion(): Promise<void> {
  const f = qModal.form;
  if (!f.code.trim()) {
    toastError('请填写题目编号');
    return;
  }
  if (!f.title.trim()) {
    toastError('请填写题面');
    return;
  }
  if (!(f.weight >= 0 && f.weight <= 10)) {
    toastError('权重须在 0~10');
    return;
  }
  const cmd: CsaQuestionCmd = {
    id: qModal.editingId || null,
    code: f.code,
    dimension: f.dimension,
    title: f.title.trim(),
    description: f.description,
    weight: Number(f.weight),
    scoreStd: f.scoreStd,
    evidenceRequired: Number(f.evidenceRequired),
    evidenceDesc: f.evidenceDesc || null,
    riskId: f.riskId || null,
    controlId: f.controlId || null,
    sort: Number(f.sort) || 0,
    status: 'ENABLE'
  };
  qModal.saving = true;
  try {
    await csaTestApi.csa.questionSave(qModal.schemeId, cmd);
    qModal.show = false;
    toastOk('题目已保存');
    if (detail.data) detail.data = await csaTestApi.csa.schemeDetail(qModal.schemeId);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    qModal.saving = false;
  }
}

async function removeQuestion(q: CsaQuestion): Promise<void> {
  try {
    await csaTestApi.csa.questionRemove(q.id);
    toastOk('题目已删除');
    if (detail.data) detail.data = await csaTestApi.csa.schemeDetail(q.schemeId);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 批量派单 ----------------

const launchModal = reactive({ show: false, saving: false, scheme: null as CsaScheme | null });

function launchTargets(s: CsaScheme): string[] {
  return (s.scopeOrgs || '')
    .split(';')
    .map(x => x.trim())
    .filter(Boolean);
}

function openLaunch(s: CsaScheme): void {
  launchModal.scheme = s;
  launchModal.show = true;
}

async function confirmLaunch(): Promise<void> {
  const s = launchModal.scheme;
  if (!s) return;
  const orgs = launchTargets(s);
  if (!orgs.length) {
    toastError('方案未配置覆盖单位，无法派单');
    return;
  }
  const processName =
    (s.scopeProcesses || '')
      .split(';')
      .map(x => x.trim())
      .filter(Boolean)[0] || '';
  const targets = orgs.map(org => ({
    respondentOrgId: `org-${org}`,
    respondentOrgName: org,
    processName,
    controlId: '',
    respondentId: 'u-demo',
    respondentName: s.ownerName || '',
    reviewerId: 'u-zheng',
    reviewerName: '周正'
  }));
  launchModal.saving = true;
  try {
    const res = await csaTestApi.csa.schemeLaunch(s.id, { targets });
    toastOk(`已生成 ${res.generated} 个自评任务`);
    launchModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    launchModal.saving = false;
  }
}

// ---------------- 状态流转 ----------------

const statusBusy = ref<Set<string>>(new Set());

async function changeStatus(s: CsaScheme, status: string): Promise<void> {
  const key = `${s.id}-${status}`;
  if (statusBusy.value.has(key)) return;
  statusBusy.value.add(key);
  try {
    await csaTestApi.csa.schemeStatus(s.id, status);
    toastOk(`方案状态已调整为「${CSA_SCHEME_STATUS_MAP[status] || status}」，流转记录已留痕`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    statusBusy.value.delete(key);
  }
}

function statusConfirmText(status: string): string {
  if (status === 'IN_PROGRESS') return '确认启动该方案？启动后可进行批量派单与问卷填报。';
  if (status === 'COMPLETED') return '确认将方案标记为完成？完成后将停止新增派单。';
  if (status === 'CLOSED') return '确认关闭该方案？关闭后仅可查看，不可再编辑或派单。';
  return '确认调整方案状态？';
}

const columns = [
  { title: '方案编号', key: 'code', width: 120, render: (s: CsaScheme) => h('span', { class: 'mono' }, s.code) },
  {
    title: '方案名称',
    key: 'name',
    minWidth: 200,
    render: (s: CsaScheme) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(s) }, () => s.name),
        h('div', { class: 'cell-sub' }, `${s.workGroup} · ${s.ownerName || '-'}`)
      ])
  },
  {
    title: '年度',
    key: 'assessYear',
    width: 80,
    render: (s: CsaScheme) => h('span', { class: 'num' }, String(s.assessYear))
  },
  {
    title: '评价期间',
    key: 'period',
    width: 150,
    render: (s: CsaScheme) => h('div', { class: 'cell-sub' }, `${s.periodStart} ~ ${s.periodEnd}`)
  },
  { title: '自评方法', key: 'method', width: 96, render: (s: CsaScheme) => CSA_METHOD_MAP[s.method] || s.method },
  {
    title: '覆盖单位 / 流程',
    key: 'scope',
    minWidth: 200,
    render: (s: CsaScheme) =>
      h('div', {}, [
        h('div', { class: 'ellipsis', title: s.scopeOrgs }, s.scopeOrgs),
        h('div', { class: 'ellipsis', title: s.scopeProcesses }, s.scopeProcesses)
      ])
  },
  {
    title: '进度',
    key: 'progress',
    width: 160,
    render: (s: CsaScheme) =>
      h('div', {}, [
        h('div', { class: 'prog' }, [
          h('div', { class: 'prog-track' }, [
            h('div', { class: 'prog-fill', style: { width: `${completionPct(s)}%` } })
          ]),
          h('span', { class: 'prog-text' }, `${s.submittedCount}/${s.taskCount}`)
        ]),
        h('div', { class: 'cell-sub' }, `已复核 ${s.reviewedCount} · 题目 ${s.questionCount}`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (s: CsaScheme) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: schemeTagType(s.status) },
        () => CSA_SCHEME_STATUS_MAP[s.status] || s.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    render: (s: CsaScheme) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(s) }, () => '题目/详情')
      ];
      if (s.status === 'DRAFT' || s.status === 'IN_PROGRESS') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(s) }, () => '编辑'),
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openLaunch(s) }, () => '批量派单')
        );
      }
      if (s.status === 'DRAFT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(s, 'IN_PROGRESS') },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    type: 'success',
                    size: 'tiny',
                    loading: statusBusy.value.has(`${s.id}-IN_PROGRESS`)
                  },
                  () => '启动'
                ),
              default: () => statusConfirmText('IN_PROGRESS')
            }
          )
        );
      }
      if (s.status === 'IN_PROGRESS') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(s, 'COMPLETED') },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    type: 'success',
                    size: 'tiny',
                    loading: statusBusy.value.has(`${s.id}-COMPLETED`)
                  },
                  () => '完成'
                ),
              default: () => statusConfirmText('COMPLETED')
            }
          ),
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(s, 'CLOSED') },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    type: 'warning',
                    size: 'tiny',
                    loading: statusBusy.value.has(`${s.id}-CLOSED`)
                  },
                  () => '关闭'
                ),
              default: () => statusConfirmText('CLOSED')
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const questionColumns = [
  { title: '编号', key: 'code', width: 70, render: (q: CsaQuestion) => h('span', { class: 'mono' }, q.code) },
  {
    title: '维度',
    key: 'dimension',
    width: 84,
    render: (q: CsaQuestion) => CSA_DIMENSION_MAP[q.dimension] || q.dimension
  },
  {
    title: '题面',
    key: 'title',
    minWidth: 200,
    render: (q: CsaQuestion) =>
      h('div', {}, [
        h('div', { class: 'cell-main' }, q.title),
        q.description ? h('div', { class: 'cell-sub' }, q.description) : null
      ])
  },
  {
    title: '权重',
    key: 'weight',
    width: 70,
    render: (q: CsaQuestion) => h('span', { class: 'num' }, String(q.weight))
  },
  {
    title: '证据',
    key: 'evidenceRequired',
    width: 76,
    render: (q: CsaQuestion) => (q.evidenceRequired ? '必填' : '选填')
  },
  {
    title: '评分标准',
    key: 'scoreStd',
    width: 200,
    render: (q: CsaQuestion) => h('div', { class: 'cell-sub' }, q.scoreStd)
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (q: CsaQuestion) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openQuestionEdit(q) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeQuestion(q) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除题目「${q.title}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="CSA 内控自评价方案" desc="问卷/研讨/访谈/自评方案编制、题目维护、批量派单与状态跟踪">
    <PageAiAdvice page-key="csa/scheme" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="方案状态"
          clearable
          :options="CSA_SCHEME_STATUS_OPTIONS as { label: string; value: string }[]"
          style="width: 130px"
        />
        <NInputNumber
          v-model:value="query.assessYear"
          size="small"
          placeholder="年度"
          :min="2000"
          :max="2100"
          clearable
          style="width: 110px"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportSchemes">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建方案</NButton>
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
          :row-key="(s: CsaScheme) => s.id"
        >
          <template #empty>
            <NEmpty description="暂无 CSA 方案" size="small" />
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

    <!-- 新建 / 编辑方案 -->
    <NModal
      v-model:show="editModal.show"
      preset="card"
      :title="editModal.mode === 'create' ? '新建 CSA 方案' : '编辑 CSA 方案'"
      style="width: 760px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            方案名称
            <i>*</i>
          </label>
          <NInput
            v-model:value="editModal.form.name"
            size="small"
            maxlength="120"
            placeholder="如：2026 年度内控自评价"
          />
        </div>
        <div class="f-row">
          <label>
            评价年度
            <i>*</i>
          </label>
          <NInputNumber
            v-model:value="editModal.form.assessYear"
            size="small"
            :min="2000"
            :max="2100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>自评方法</label>
          <NSelect
            v-model:value="editModal.form.method"
            size="small"
            :options="CSA_METHOD_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row">
          <label>
            评价期间起
            <i>*</i>
          </label>
          <input v-model="editModal.form.periodStart" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>
            评价期间止
            <i>*</i>
          </label>
          <input v-model="editModal.form.periodEnd" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>计划开始</label>
          <input v-model="editModal.form.plannedStart" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>计划结束</label>
          <input v-model="editModal.form.plannedEnd" type="date" class="date-native" />
        </div>
        <div class="f-row span2">
          <label>覆盖单位</label>
          <NInput
            v-model:value="editModal.form.scopeOrgs"
            size="small"
            placeholder="分号分隔，如：集团总部;财务管理部;采购中心"
          />
        </div>
        <div class="f-row span2">
          <label>覆盖流程</label>
          <NInput
            v-model:value="editModal.form.scopeProcesses"
            size="small"
            placeholder="分号分隔，如：资金支付;费用报销;采购与供应商"
          />
        </div>
        <div class="f-row">
          <label>自评工作组</label>
          <NInput v-model:value="editModal.form.workGroup" size="small" placeholder="如：内控自评工作组" />
        </div>
        <div class="f-row">
          <label>
            负责人
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row span2">
          <label>范围说明</label>
          <NInput
            v-model:value="editModal.form.scope"
            type="textarea"
            size="small"
            :rows="2"
            maxlength="500"
            placeholder="覆盖的关键流程、控制领域与自评范围"
          />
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

    <!-- 方案详情 / 题目维护 -->
    <NModal
      v-model:show="detail.show"
      preset="card"
      :title="detail.data ? `${detail.data.scheme.code} · ${detail.data.scheme.name}` : '方案详情'"
      style="width: 920px"
    >
      <NSpin :show="detail.loading">
        <template v-if="detail.data">
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="schemeTagType(detail.data.scheme.status)">
              {{ CSA_SCHEME_STATUS_MAP[detail.data.scheme.status] || detail.data.scheme.status }}
            </NTag>
            <span>期间：{{ detail.data.scheme.periodStart }} ~ {{ detail.data.scheme.periodEnd }}</span>
            <span>计划：{{ detail.data.scheme.plannedStart }} ~ {{ detail.data.scheme.plannedEnd }}</span>
            <span>
              任务：{{ detail.data.scheme.taskCount }}（已提交 {{ detail.data.scheme.submittedCount }} / 已复核
              {{ detail.data.scheme.reviewedCount }}）
            </span>
          </div>
          <div class="sub-title">
            问卷题目（{{ detail.data.questions.length }}）
            <NButton size="tiny" type="primary" class="sub-action" @click="openQuestionCreate">新增题目</NButton>
          </div>
          <NDataTable
            class="dt question-dt"
            :columns="questionColumns"
            :data="detail.data.questions"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(q: CsaQuestion) => q.id"
          >
            <template #empty>
              <NEmpty description="尚未配置题目，请先新增" size="small" />
            </template>
          </NDataTable>
        </template>
      </NSpin>
    </NModal>

    <!-- 题目新增 / 编辑 -->
    <NModal
      v-model:show="qModal.show"
      preset="card"
      :title="qModal.editingId ? '编辑题目' : '新增题目'"
      style="width: 720px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>题目编号</label>
          <NInput v-model:value="qModal.form.code" size="small" placeholder="如 Q-13" />
        </div>
        <div class="f-row">
          <label>维度</label>
          <NSelect
            v-model:value="qModal.form.dimension"
            size="small"
            :options="CSA_DIMENSION_OPTIONS as { label: string; value: string }[]"
          />
        </div>
        <div class="f-row span2">
          <label>
            题面
            <i>*</i>
          </label>
          <NInput v-model:value="qModal.form.title" size="small" maxlength="200" />
        </div>
        <div class="f-row span2">
          <label>题目说明</label>
          <NInput v-model:value="qModal.form.description" type="textarea" size="small" :rows="2" maxlength="300" />
        </div>
        <div class="f-row">
          <label>权重（0~10）</label>
          <NInputNumber
            v-model:value="qModal.form.weight"
            size="small"
            :min="0"
            :max="10"
            :step="0.1"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>排序号</label>
          <NInputNumber v-model:value="qModal.form.sort" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>1~5 评分标准</label>
          <NInput
            v-model:value="qModal.form.scoreStd"
            type="textarea"
            size="small"
            :rows="2"
            maxlength="400"
            placeholder="1=无控制；5=控制完整有效，分档描述"
          />
        </div>
        <div class="f-row">
          <label>要求证据</label>
          <NSwitch v-model:value="qModal.form.evidenceRequired" size="small" />
        </div>
        <div class="f-row">
          <label>关联控制 ID</label>
          <NInput v-model:value="qModal.form.controlId" size="small" placeholder="可空" />
        </div>
        <div class="f-row span2">
          <label>证据要求说明</label>
          <NInput
            v-model:value="qModal.form.evidenceDesc"
            size="small"
            maxlength="200"
            placeholder="需提供的证据材料清单"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="qModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="qModal.saving" @click="submitQuestion">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 批量派单确认 -->
    <NModal v-model:show="launchModal.show" preset="card" title="批量派单" style="width: 520px">
      <template v-if="launchModal.scheme">
        <p class="launch-text">
          确认按方案「{{ launchModal.scheme.name }}」覆盖的 {{ launchTargets(launchModal.scheme).length }}
          个单位批量生成自评任务？生成后任务状态为待填报，方案状态转入进行中。
        </p>
        <div class="launch-orgs">
          <NTag
            v-for="org in launchTargets(launchModal.scheme)"
            :key="org"
            size="small"
            :bordered="false"
            class="launch-org"
          >
            {{ org }}
          </NTag>
          <NEmpty v-if="!launchTargets(launchModal.scheme).length" description="未配置覆盖单位" size="small" />
        </div>
      </template>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="launchModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="launchModal.saving" @click="confirmLaunch">确认派单</NButton>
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.cell-sub,
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.prog,
.dt :deep(.prog) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.prog-track,
.dt :deep(.prog-track) {
  flex: 1;
  height: 6px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-fill,
.dt :deep(.prog-fill) {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.prog-text,
.dt :deep(.prog-text) {
  font-size: 11px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-action {
  margin-left: auto;
}
.launch-text {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.launch-orgs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.launch-org {
  margin: 0;
}
</style>
