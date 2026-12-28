<script setup lang="ts">
// 20261225-chenweihua：FE-W15-01 合规治理（合规组织 / 年度合规计划 / SMART 目标）。
// 数据出口：complianceApi.gov；演示态内存读写，无占位空态。
// 20261227-C02：补齐三实体新增/编辑/删除/计划流转/真实导出/操作轨迹/空态新增入口（前端演示内存态，刷新复位）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ComplianceGoal, ComplianceOrg, CompliancePlan } from '../demo/ext/compliance-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import {
  TraceDrawer,
  addTrace,
  complianceState,
  exportCsv,
  exportWord,
  genId,
  removeRow,
  traceKey,
  tracesOf,
  upsertRow
} from '../demo/ext/depth-C02';

defineOptions({ name: 'ComplianceGov' });

const loading = ref(false);
const err = ref('');
const orgs = ref<ComplianceOrg[]>([]);
const plans = ref<CompliancePlan[]>([]);
const goals = ref<ComplianceGoal[]>([]);

const ROLE_MAP: Record<string, string> = {
  COMMITTEE: '决策机构',
  COO: '合规官',
  LIAISON: '联络员'
};
const ROLE_OPTIONS = Object.entries(ROLE_MAP).map(([value, label]) => ({ label, value }));

const PLAN_STATUS_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'default' | 'error' }> = {
  PLANNING: { label: '规划中', type: 'default' },
  PENDING: { label: '待启动', type: 'default' },
  IN_PROGRESS: { label: '进行中', type: 'warning' },
  DONE: { label: '已完成', type: 'success' },
  OVERDUE: { label: '超期', type: 'error' }
};
const PLAN_STATUS_OPTIONS = Object.entries(PLAN_STATUS_MAP).map(([value, v]) => ({ label: v.label, value }));

const MILESTONE_STATUS_MAP: Record<string, string> = {
  DONE: '已完成',
  IN_PROGRESS: '进行中',
  PENDING: '待启动',
  OVERDUE: '已超期'
};

const GOAL_STATUS_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'default' }> = {
  ON_TRACK: { label: '正常推进', type: 'success' },
  AT_RISK: { label: '存在风险', type: 'warning' },
  DONE: { label: '已完成', type: 'default' }
};
const GOAL_STATUS_OPTIONS = Object.entries(GOAL_STATUS_MAP).map(([value, v]) => ({ label: v.label, value }));

const ORG_STATUS_OPTIONS = [
  { label: '在岗', value: 'ACTIVE' },
  { label: '停用', value: 'INACTIVE' }
];

function milestoneTagType(status: string): 'success' | 'warning' | 'default' {
  if (status === 'DONE') return 'success';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'default';
}

const activeOrgCount = computed(() => orgs.value.filter(o => o.status === 'ACTIVE').length);
const inProgressPlanCount = computed(() => plans.value.filter(p => p.status === 'IN_PROGRESS').length);
const openGoalCount = computed(() => goals.value.filter(g => g.status !== 'DONE').length);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [orgList, planList, goalList] = await Promise.all([
      complianceApi.gov.orgs(),
      complianceApi.gov.plans(),
      complianceApi.gov.goals()
    ]);
    orgs.value = orgList;
    plans.value = planList;
    goals.value = goalList;
  } catch (e) {
    err.value = errText(e);
    toastError(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 新增 / 编辑弹窗（三实体共用） ----------------

type FormKind = 'org' | 'plan' | 'goal';

interface GovFormState {
  id: string;
  code: string;
  roleType: string;
  orgName: string;
  department: string;
  personName: string;
  title: string;
  contact: string;
  status: string;
  sinceDate: string | null;
  year: number | null;
  planTitle: string;
  ownerName: string;
  startDate: string | null;
  endDate: string | null;
  progress: number | null;
  remark: string;
  goalName: string;
  period: string;
  specific: string;
  measurable: string;
  achievable: string;
  relevant: string;
  timeBound: string;
}

function emptyForm(): GovFormState {
  return {
    id: '',
    code: '',
    roleType: 'LIAISON',
    orgName: '',
    department: '',
    personName: '',
    title: '',
    contact: '',
    status: 'ACTIVE',
    sinceDate: null,
    year: new Date().getFullYear(),
    planTitle: '',
    ownerName: '',
    startDate: null,
    endDate: null,
    progress: 0,
    remark: '',
    goalName: '',
    period: '',
    specific: '',
    measurable: '',
    achievable: '',
    relevant: '',
    timeBound: ''
  };
}

const modalShow = ref(false);
const modalKind = ref<FormKind>('org');
const form = reactive<GovFormState>(emptyForm());
const modalTitle = computed(() => {
  const act = form.id ? '编辑' : '新增';
  let name = 'SMART 目标';
  if (modalKind.value === 'org') name = '合规组织';
  else if (modalKind.value === 'plan') name = '年度合规计划';
  return `${act}${name}`;
});

function openCreate(kind: FormKind): void {
  modalKind.value = kind;
  Object.assign(form, emptyForm());
  if (kind === 'plan') form.code = `CP-${new Date().getFullYear()}-NEW`;
  if (kind === 'org') form.code = `ORG-NEW-${Date.now().toString(36).toUpperCase()}`;
  if (kind === 'goal') form.code = `GOAL-NEW-${Date.now().toString(36).toUpperCase()}`;
  modalShow.value = true;
}

function openEdit(kind: FormKind, row: ComplianceOrg | CompliancePlan | ComplianceGoal): void {
  modalKind.value = kind;
  Object.assign(form, emptyForm());
  form.id = row.id;
  form.code = row.code;
  if (kind === 'org') {
    const o = row as ComplianceOrg;
    Object.assign(form, {
      roleType: o.roleType,
      orgName: o.orgName,
      department: o.department,
      personName: o.personName,
      title: o.title,
      contact: o.contact,
      status: o.status,
      sinceDate: o.sinceDate || null
    });
  } else if (kind === 'plan') {
    const p = row as CompliancePlan;
    Object.assign(form, {
      year: p.year,
      planTitle: p.title,
      ownerName: p.ownerName,
      startDate: p.startDate || null,
      endDate: p.endDate || null,
      progress: p.progress,
      status: p.status,
      remark: p.remark || ''
    });
  } else {
    const g = row as ComplianceGoal;
    Object.assign(form, {
      goalName: g.name,
      ownerName: g.ownerName,
      period: g.period,
      progress: g.progress,
      status: g.status,
      specific: g.specific,
      measurable: g.measurable,
      achievable: g.achievable,
      relevant: g.relevant,
      timeBound: g.timeBound
    });
  }
  modalShow.value = true;
}

function validateOrg(): string {
  if (!form.code.trim()) return '请填写编号';
  if (!form.orgName.trim()) return '请填写组织 / 部门名称';
  if (!form.personName.trim()) return '请填写责任人';
  if (!form.title.trim()) return '请填写职务';
  return '';
}

function validatePlan(): string {
  if (!form.code.trim()) return '请填写计划编号';
  if (!form.planTitle.trim()) return '请填写计划事项';
  if (!form.ownerName.trim()) return '请填写责任人';
  if (!form.startDate || !form.endDate) return '请选择计划起止日期';
  if (form.startDate > form.endDate) return '开始日期不能晚于结束日期';
  if (form.progress === null || form.progress < 0 || form.progress > 100) return '进度须为 0-100 的整数';
  return '';
}

function validateGoal(): string {
  if (!form.code.trim()) return '请填写目标编号';
  if (!form.goalName.trim()) return '请填写目标名称';
  if (!form.ownerName.trim()) return '请填写责任人';
  if (!form.period.trim()) return '请填写考核周期';
  const smartMissing =
    !form.specific.trim() ||
    !form.measurable.trim() ||
    !form.achievable.trim() ||
    !form.relevant.trim() ||
    !form.timeBound.trim();
  if (smartMissing) return 'SMART 五维描述（具体/可衡量/可达成/相关性/时限）均须填写';
  if (form.progress === null || form.progress < 0 || form.progress > 100) return '进度须为 0-100 的整数';
  return '';
}

function validateForm(): string {
  if (modalKind.value === 'org') return validateOrg();
  if (modalKind.value === 'plan') return validatePlan();
  return validateGoal();
}

function saveOrg(): void {
  const existingOrg = form.id ? complianceState.orgs.find(o => o.id === form.id) : undefined;
  const row: ComplianceOrg = {
    id: form.id || genId('ORG'),
    code: form.code.trim(),
    roleType: form.roleType as ComplianceOrg['roleType'],
    orgName: form.orgName.trim(),
    department: form.department.trim(),
    personName: form.personName.trim(),
    title: form.title.trim(),
    contact: form.contact.trim(),
    status: form.status as ComplianceOrg['status'],
    sinceDate: form.sinceDate || '',
    // 组织职责为文本字段、在专门维护区管理，编辑基础信息时保留既有 duties，避免覆盖。
    duties: existingOrg?.duties ?? ''
  };
  upsertRow(complianceState.orgs, row);
  addTrace(
    traceKey('gov-org', row.id),
    form.id ? '编辑合规组织' : '新增合规组织',
    `${row.code} ${row.orgName} / ${row.personName}`
  );
  toastOk(form.id ? '合规组织已更新（演示内存态）' : '合规组织已新增（演示内存态）');
}

function savePlan(): void {
  const existing = form.id ? complianceState.plans.find(p => p.id === form.id) : undefined;
  const row: CompliancePlan = {
    id: form.id || genId('CP'),
    code: form.code.trim(),
    year: Number(form.year) || new Date().getFullYear(),
    title: form.planTitle.trim(),
    ownerName: form.ownerName.trim(),
    startDate: form.startDate || '',
    endDate: form.endDate || '',
    status: form.status as CompliancePlan['status'],
    progress: Number(form.progress) || 0,
    milestones: existing?.milestones?.length
      ? existing.milestones
      : [{ name: '计划启动', planDate: form.startDate || '', status: 'PENDING' }],
    remark: form.remark.trim()
  };
  upsertRow(complianceState.plans, row);
  addTrace(
    traceKey('gov-plan', row.id),
    form.id ? '编辑年度计划' : '新增年度计划',
    `${row.code} ${row.title}，进度 ${row.progress}%，状态 ${PLAN_STATUS_MAP[row.status].label}`
  );
  toastOk(form.id ? '年度计划已更新（演示内存态）' : '年度计划已新增（演示内存态）');
}

function saveGoal(): void {
  const row: ComplianceGoal = {
    id: form.id || genId('GOAL'),
    code: form.code.trim(),
    name: form.goalName.trim(),
    specific: form.specific.trim(),
    measurable: form.measurable.trim(),
    achievable: form.achievable.trim(),
    relevant: form.relevant.trim(),
    timeBound: form.timeBound.trim(),
    progress: Number(form.progress) || 0,
    ownerName: form.ownerName.trim(),
    period: form.period.trim(),
    status: form.status as ComplianceGoal['status']
  };
  upsertRow(complianceState.goals, row);
  addTrace(
    traceKey('gov-goal', row.id),
    form.id ? '编辑 SMART 目标' : '新增 SMART 目标',
    `${row.code} ${row.name}，进度 ${row.progress}%`
  );
  toastOk(form.id ? 'SMART 目标已更新（演示内存态）' : 'SMART 目标已新增（演示内存态）');
}

async function saveForm(): Promise<void> {
  const msg = validateForm();
  if (msg) {
    toastError(msg);
    return;
  }
  try {
    if (modalKind.value === 'org') saveOrg();
    else if (modalKind.value === 'plan') savePlan();
    else saveGoal();
    modalShow.value = false;
    await load();
  } catch (e) {
    toastError(e, '保存失败');
  }
}

function deleteRow(kind: FormKind, row: ComplianceOrg | CompliancePlan | ComplianceGoal): void {
  let list: Array<{ id: string }> = complianceState.goals;
  let label = 'SMART 目标';
  if (kind === 'org') {
    list = complianceState.orgs;
    label = '合规组织';
  } else if (kind === 'plan') {
    list = complianceState.plans;
    label = '年度计划';
  }
  removeRow(list, row.id);
  addTrace(traceKey(`gov-${kind}`, row.id), `删除${label}`, `${(row as { code: string }).code} 已删除（演示内存态）`);
  toastOk(`${label}已删除（演示内存态，刷新后恢复）`);
  load();
}

/** 计划状态前置校验与流转：待启动/规划中 → 进行中；进行中 → 已完成（进度置 100） */
function advancePlan(p: CompliancePlan, target: CompliancePlan['status']): void {
  const allowed: Record<string, CompliancePlan['status'][]> = {
    PLANNING: ['IN_PROGRESS'],
    PENDING: ['IN_PROGRESS'],
    IN_PROGRESS: ['DONE'],
    DONE: [],
    OVERDUE: ['IN_PROGRESS']
  };
  if (!allowed[p.status]?.includes(target)) {
    toastError(`当前状态「${PLAN_STATUS_MAP[p.status].label}」不允许流转到「${PLAN_STATUS_MAP[target].label}」`);
    return;
  }
  p.status = target;
  if (target === 'DONE') p.progress = 100;
  if (target === 'IN_PROGRESS' && p.progress === 0) p.progress = 10;
  addTrace(
    traceKey('gov-plan', p.id),
    '计划状态流转',
    `${p.code} → ${PLAN_STATUS_MAP[target].label}，进度 ${p.progress}%`
  );
  toastOk(`计划已流转为「${PLAN_STATUS_MAP[target].label}」`);
  load();
}

// ---------------- 导出（当前已加载全量，真实下载） ----------------

function exportOrgCsv(): void {
  if (!orgs.value.length) {
    toastError('当前没有可导出的合规组织');
    return;
  }
  exportCsv(
    '合规治理-组织架构',
    [
      { title: '编号', key: 'code' },
      { title: '角色', format: o => ROLE_MAP[o.roleType] || o.roleType },
      { title: '组织/部门', key: 'orgName' },
      { title: '责任人', key: 'personName' },
      { title: '职务', key: 'title' },
      { title: '联系电话', key: 'contact' },
      { title: '主要职责', key: 'duties' },
      { title: '状态', format: o => (o.status === 'ACTIVE' ? '在岗' : '停用') },
      { title: '任职日期', key: 'sinceDate' }
    ],
    orgs.value
  );
}

function exportPlanCsv(): void {
  if (!plans.value.length) {
    toastError('当前没有可导出的年度计划');
    return;
  }
  exportCsv(
    '合规治理-年度计划',
    [
      { title: '计划编号', key: 'code' },
      { title: '年度', key: 'year' },
      { title: '计划事项', key: 'title' },
      { title: '责任人', key: 'ownerName' },
      { title: '开始日期', key: 'startDate' },
      { title: '结束日期', key: 'endDate' },
      { title: '进度(%)', key: 'progress' },
      { title: '状态', format: p => PLAN_STATUS_MAP[p.status].label },
      { title: '备注', key: 'remark' }
    ],
    plans.value
  );
}

function exportGoalCsv(): void {
  if (!goals.value.length) {
    toastError('当前没有可导出的 SMART 目标');
    return;
  }
  exportCsv(
    '合规治理-SMART目标',
    [
      { title: '编号', key: 'code' },
      { title: '目标名称', key: 'name' },
      { title: '责任人', key: 'ownerName' },
      { title: '周期', key: 'period' },
      { title: '进度(%)', key: 'progress' },
      { title: '状态', format: g => GOAL_STATUS_MAP[g.status].label },
      { title: '具体', key: 'specific' },
      { title: '可衡量', key: 'measurable' },
      { title: '可达成', key: 'achievable' },
      { title: '相关性', key: 'relevant' },
      { title: '时限', key: 'timeBound' }
    ],
    goals.value
  );
}

function exportOrgWord(): void {
  if (!orgs.value.length) {
    toastError('当前没有可导出的合规组织');
    return;
  }
  exportWord({
    baseName: '合规治理-组织架构',
    title: '合规治理组织架构表',
    columns: [
      { title: '编号', key: 'code' },
      { title: '角色', format: o => ROLE_MAP[o.roleType] || o.roleType },
      { title: '组织/部门', key: 'orgName' },
      { title: '责任人', key: 'personName' },
      { title: '职务', key: 'title' },
      { title: '状态', format: o => (o.status === 'ACTIVE' ? '在岗' : '停用') }
    ],
    rows: orgs.value
  });
}

function exportPlanWord(): void {
  if (!plans.value.length) {
    toastError('当前没有可导出的年度计划');
    return;
  }
  exportWord({
    baseName: '合规治理-年度计划',
    title: '年度合规计划表',
    columns: [
      { title: '计划编号', key: 'code' },
      { title: '计划事项', key: 'title' },
      { title: '责任人', key: 'ownerName' },
      { title: '起止时间', format: p => `${p.startDate} ~ ${p.endDate}` },
      { title: '进度', format: p => `${p.progress}%` },
      { title: '状态', format: p => PLAN_STATUS_MAP[p.status].label }
    ],
    rows: plans.value
  });
}

// ---------------- 轨迹抽屉 ----------------

const traceShow = ref(false);
const traceRows = ref<ReturnType<typeof tracesOf>>([]);
function openTraces(kind: FormKind, id: string): void {
  traceRows.value = tracesOf(traceKey(`gov-${kind}`, id));
  traceShow.value = true;
}

function renderOps(kind: FormKind, row: ComplianceOrg | CompliancePlan | ComplianceGoal): ReturnType<typeof h> {
  const btns = [
    h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(kind, row) }, () => '编辑'),
    h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(kind, row.id) }, () => '轨迹')
  ];
  if (kind === 'plan') {
    const p = row as CompliancePlan;
    if (p.status === 'PLANNING' || p.status === 'PENDING' || p.status === 'OVERDUE') {
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => advancePlan(p, 'IN_PROGRESS') },
          {
            trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '启动'),
            default: () => `确认启动计划「${p.title}」？启动后状态变为进行中。`
          }
        )
      );
    } else if (p.status === 'IN_PROGRESS') {
      btns.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => advancePlan(p, 'DONE') },
          {
            trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '完成'),
            default: () => '确认将该计划标记为已完成？进度将置为 100%。'
          }
        )
      );
    }
  }
  btns.push(
    h(
      NPopconfirm,
      { onPositiveClick: () => deleteRow(kind, row) },
      {
        trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
        default: () => '删除后仅影响当前演示内存数据，刷新页面恢复种子；确认删除？'
      }
    )
  );
  return h('div', { class: 'row-ops' }, btns);
}

const orgColumns = [
  {
    title: '角色',
    key: 'roleType',
    width: 110,
    render: (o: ComplianceOrg) =>
      h(NTag, { size: 'small', bordered: false, type: 'info' }, () => ROLE_MAP[o.roleType] || o.roleType)
  },
  {
    title: '组织 / 部门',
    key: 'orgName',
    minWidth: 180,
    render: (o: ComplianceOrg) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-name' }, o.orgName),
        h('div', { class: 'cell-sub' }, o.department)
      ])
  },
  { title: '责任人', key: 'personName', width: 90 },
  { title: '职务', key: 'title', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '主要职责', key: 'duties', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (o: ComplianceOrg) =>
      h(NTag, { size: 'small', bordered: false, type: o.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        o.status === 'ACTIVE' ? '在岗' : '停用'
      )
  },
  { title: '操作', key: 'ops', width: 210, fixed: 'right' as const, render: (o: ComplianceOrg) => renderOps('org', o) }
];

const planColumns = [
  { title: '计划编号', key: 'code', width: 130, render: (p: CompliancePlan) => h('span', { class: 'mono' }, p.code) },
  {
    title: '计划事项',
    key: 'title',
    minWidth: 240,
    render: (p: CompliancePlan) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-name' }, p.title),
        h(
          'div',
          { class: 'milestones' },
          p.milestones.map(m =>
            h(
              NTag,
              {
                key: m.name,
                size: 'tiny',
                bordered: false,
                type: milestoneTagType(m.status)
              },
              () => `${MILESTONE_STATUS_MAP[m.status] || m.status} · ${m.name}`
            )
          )
        )
      ])
  },
  { title: '责任人', key: 'ownerName', width: 90 },
  {
    title: '起止时间',
    key: 'dateRange',
    width: 170,
    render: (p: CompliancePlan) => h('span', { class: 'cell-sub' }, `${p.startDate} ~ ${p.endDate}`)
  },
  {
    title: '进度',
    key: 'progress',
    width: 170,
    render: (p: CompliancePlan) =>
      h('div', { class: 'bar' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${p.progress}%` } })]),
        h('span', { class: 'bar-num' }, `${p.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (p: CompliancePlan) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: PLAN_STATUS_MAP[p.status].type },
        () => PLAN_STATUS_MAP[p.status].label
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (p: CompliancePlan) => renderOps('plan', p)
  }
];
</script>

<template>
  <AuditPage
    title="合规治理"
    desc="合规组织架构、年度合规计划节点与 SMART 目标分解；覆盖决策机构、合规官与部门联络员三层"
  >
    <PageAiAdvice page-key="compliance/gov" />
    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ activeOrgCount }}</span>
          <span class="kpi-label">在册合规角色成员</span>
          <span class="kpi-sub">决策机构 / 合规官 / 部门联络员</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ plans.length }}</span>
          <span class="kpi-label">年度合规计划</span>
          <span class="kpi-sub">{{ inProgressPlanCount }} 项正在推进</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ goals.length }}</span>
          <span class="kpi-label">SMART 目标</span>
          <span class="kpi-sub">{{ openGoalCount }} 项目标待收尾</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ inProgressPlanCount }}</span>
          <span class="kpi-label">进行中计划</span>
          <span class="kpi-sub">按里程碑节点跟踪闭环</span>
        </div>
      </div>

      <PanelCard title="合规组织" extra="三层合规治理架构：决策机构 → 合规官 → 部门联络员">
        <template #extra>
          <NButton size="small" type="primary" @click="openCreate('org')">新增组织</NButton>
          <NButton size="small" @click="exportOrgCsv">导出 CSV</NButton>
          <NButton size="small" @click="exportOrgWord">导出 Word</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="orgColumns"
          :data="orgs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceOrg) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无合规组织，可新增三层治理架构成员" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate('org')">新增组织</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="年度合规计划" extra="节点状态与完成进度">
        <template #extra>
          <NButton size="small" type="primary" @click="openCreate('plan')">新增计划</NButton>
          <NButton size="small" @click="exportPlanCsv">导出 CSV</NButton>
          <NButton size="small" @click="exportPlanWord">导出 Word</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="planColumns"
          :data="plans"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CompliancePlan) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无年度合规计划，可新增并维护里程碑" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate('plan')">新增计划</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <PanelCard title="SMART 目标" extra="具体 / 可衡量 / 可达成 / 相关性 / 时限 五维评价">
        <template #extra>
          <NButton size="small" type="primary" @click="openCreate('goal')">新增目标</NButton>
          <NButton size="small" @click="exportGoalCsv">导出 CSV</NButton>
        </template>
        <div v-if="goals.length" class="goal-grid">
          <div v-for="g in goals" :key="g.id" class="goal-card">
            <div class="goal-head">
              <div class="goal-name">{{ g.name }}</div>
              <NTag size="small" :bordered="false" :type="GOAL_STATUS_MAP[g.status].type">
                {{ GOAL_STATUS_MAP[g.status].label }}
              </NTag>
            </div>
            <div class="goal-meta">
              <span class="mono">{{ g.code }}</span>
              <span>责任人：{{ g.ownerName }}</span>
              <span>{{ g.period }}</span>
            </div>
            <div class="bar">
              <div class="bar-track">
                <div class="bar-fill" :style="{ width: `${g.progress}%` }"></div>
              </div>
              <span class="bar-num">{{ g.progress }}%</span>
            </div>
            <dl class="smart-list">
              <div class="smart-row">
                <dt>具体</dt>
                <dd>{{ g.specific }}</dd>
              </div>
              <div class="smart-row">
                <dt>可衡量</dt>
                <dd>{{ g.measurable }}</dd>
              </div>
              <div class="smart-row">
                <dt>可达成</dt>
                <dd>{{ g.achievable }}</dd>
              </div>
              <div class="smart-row">
                <dt>相关性</dt>
                <dd>{{ g.relevant }}</dd>
              </div>
              <div class="smart-row">
                <dt>时限</dt>
                <dd>{{ g.timeBound }}</dd>
              </div>
            </dl>
            <div class="goal-ops">
              <NButton size="tiny" type="primary" text @click="openEdit('goal', g)">编辑</NButton>
              <NButton size="tiny" type="primary" text @click="openTraces('goal', g.id)">轨迹</NButton>
              <NPopconfirm @positive-click="deleteRow('goal', g)">
                <template #trigger>
                  <NButton size="tiny" type="error" text>删除</NButton>
                </template>
                确认删除该 SMART 目标？演示内存数据刷新后恢复。
              </NPopconfirm>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无 SMART 目标，可新增五维目标" size="small" class="goal-empty">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate('goal')">新增目标</NButton>
          </template>
        </NEmpty>
      </PanelCard>
    </NSpin>

    <!-- 新增 / 编辑弹窗 -->
    <NModal v-model:show="modalShow" preset="card" :title="modalTitle" style="width: 720px" :mask-closable="false">
      <NForm label-placement="left" label-width="96px" size="small">
        <template v-if="modalKind === 'org'">
          <NFormItem label="编号" required>
            <NInput v-model:value="form.code" placeholder="如 ORG-01" />
          </NFormItem>
          <NFormItem label="角色" required>
            <NSelect v-model:value="form.roleType" :options="ROLE_OPTIONS" />
          </NFormItem>
          <NFormItem label="组织/部门" required>
            <NInput v-model:value="form.orgName" placeholder="如 合规管理部" />
          </NFormItem>
          <NFormItem label="所属部门">
            <NInput v-model:value="form.department" />
          </NFormItem>
          <NFormItem label="责任人" required>
            <NInput v-model:value="form.personName" />
          </NFormItem>
          <NFormItem label="职务" required>
            <NInput v-model:value="form.title" />
          </NFormItem>
          <NFormItem label="联系电话">
            <NInput v-model:value="form.contact" />
          </NFormItem>
          <NFormItem label="任职日期">
            <NDatePicker
              v-model:formatted-value="form.sinceDate"
              type="date"
              value-format="yyyy-MM-dd"
              style="width: 100%"
            />
          </NFormItem>
          <NFormItem label="状态">
            <NSelect v-model:value="form.status" :options="ORG_STATUS_OPTIONS" />
          </NFormItem>
        </template>

        <template v-else-if="modalKind === 'plan'">
          <NFormItem label="计划编号" required>
            <NInput v-model:value="form.code" />
          </NFormItem>
          <NFormItem label="年度">
            <NInputNumber v-model:value="form.year" :min="2020" :max="2100" style="width: 100%" />
          </NFormItem>
          <NFormItem label="计划事项" required>
            <NInput v-model:value="form.planTitle" type="textarea" :rows="2" />
          </NFormItem>
          <NFormItem label="责任人" required>
            <NInput v-model:value="form.ownerName" />
          </NFormItem>
          <NFormItem label="起止日期" required>
            <div class="date-range">
              <NDatePicker
                v-model:formatted-value="form.startDate"
                type="date"
                value-format="yyyy-MM-dd"
                style="width: 50%"
              />
              <span>至</span>
              <NDatePicker
                v-model:formatted-value="form.endDate"
                type="date"
                value-format="yyyy-MM-dd"
                style="width: 50%"
              />
            </div>
          </NFormItem>
          <NFormItem label="进度(%)">
            <NInputNumber v-model:value="form.progress" :min="0" :max="100" style="width: 100%" />
          </NFormItem>
          <NFormItem label="状态">
            <NSelect v-model:value="form.status" :options="PLAN_STATUS_OPTIONS" />
          </NFormItem>
          <NFormItem label="备注">
            <NInput v-model:value="form.remark" type="textarea" :rows="2" />
          </NFormItem>
        </template>

        <template v-else>
          <NFormItem label="目标编号" required>
            <NInput v-model:value="form.code" />
          </NFormItem>
          <NFormItem label="目标名称" required>
            <NInput v-model:value="form.goalName" />
          </NFormItem>
          <NFormItem label="责任人" required>
            <NInput v-model:value="form.ownerName" />
          </NFormItem>
          <NFormItem label="考核周期" required>
            <NInput v-model:value="form.period" placeholder="如 2026 年度 / 2026Q4" />
          </NFormItem>
          <NFormItem label="进度(%)">
            <NInputNumber v-model:value="form.progress" :min="0" :max="100" style="width: 100%" />
          </NFormItem>
          <NFormItem label="状态">
            <NSelect v-model:value="form.status" :options="GOAL_STATUS_OPTIONS" />
          </NFormItem>
          <NFormItem label="具体 Specific" required>
            <NInput v-model:value="form.specific" type="textarea" :rows="2" />
          </NFormItem>
          <NFormItem label="可衡量 Measurable" required>
            <NInput v-model:value="form.measurable" type="textarea" :rows="2" />
          </NFormItem>
          <NFormItem label="可达成 Achievable" required>
            <NInput v-model:value="form.achievable" type="textarea" :rows="2" />
          </NFormItem>
          <NFormItem label="相关性 Relevant" required>
            <NInput v-model:value="form.relevant" type="textarea" :rows="2" />
          </NFormItem>
          <NFormItem label="时限 Time-bound" required>
            <NInput v-model:value="form.timeBound" type="textarea" :rows="2" />
          </NFormItem>
        </template>
      </NForm>
      <template #footer>
        <NButton @click="modalShow = false">取消</NButton>
        <NButton type="primary" @click="saveForm">保存</NButton>
      </template>
    </NModal>

    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规治理操作轨迹" />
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
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-sub {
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.milestones) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}
.row-ops {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.bar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1 1 auto;
  min-width: 80px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-track) {
  flex: 1 1 auto;
  min-width: 80px;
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
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.bar-num) {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.goal-empty {
  padding: 24px 0;
}
.goal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}
.goal-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  min-width: 0;
}
.goal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.goal-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.goal-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.goal-meta .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.smart-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}
.smart-row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  gap: 10px;
  font-size: 12px;
}
.smart-row dt {
  color: var(--pv-muted);
}
.smart-row dd {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.5;
}
.goal-ops {
  display: flex;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
}
.date-range {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
</style>
