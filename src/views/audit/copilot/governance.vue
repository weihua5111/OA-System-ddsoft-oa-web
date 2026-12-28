<script setup lang="ts">
// 20261225-chenweihua：FE-W25-06 模型治理。
// 治理制度清单 + 模型风险评估（公平性 / 可解释性 / 数据合规检查状态）+ 人工复核记录 + 停用下线审批；
// 发起评估、审批批准 / 驳回均为内存操作，评估记录详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { mgApi } from '../api/mg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  AiModel,
  AssessmentStatus,
  CheckStatus,
  GovernancePolicy,
  ManualReview,
  OfflineApproval,
  RiskAssessment
} from '../demo/ext/mg-core';
import {
  type DepthField,
  DepthFormDrawer,
  DepthTrailTimeline,
  downloadCsv,
  downloadWord,
  useDepthTrail
} from '../demo/ext/depth-C09';

defineOptions({ name: 'CopilotGovernance' });

const trail = useDepthTrail();

const loading = ref(false);
const err = ref('');
const policies = ref<GovernancePolicy[]>([]);
const assessments = ref<RiskAssessment[]>([]);
const reviews = ref<ManualReview[]>([]);
const approvals = ref<OfflineApproval[]>([]);
const modelOptions = ref<AiModel[]>([]);

const stats = reactive({ policies: 0, assessments: 0, reviews: 0, pending: 0 });

const CHECK_MAP: Record<CheckStatus, string> = { PASS: '通过', PARTIAL: '部分通过', FAIL: '不通过', NA: '待评测' };
const ASSESS_MAP: Record<AssessmentStatus, string> = { PASS: '已通过', REVIEW: '复核中', FAIL: '不通过' };
const REVIEW_MAP = { ADOPT: '采纳', MODIFY: '修改', REJECT: '驳回' } as const;
const APPROVAL_MAP = { PENDING: '待审批', APPROVED: '已批准', REJECTED: '已驳回' } as const;

const CHECK_TAG_TYPE: Record<CheckStatus, 'success' | 'warning' | 'error' | 'default'> = {
  PASS: 'success',
  PARTIAL: 'warning',
  FAIL: 'error',
  NA: 'default'
};
const ASSESS_TAG_TYPE: Record<AssessmentStatus, 'success' | 'warning' | 'error'> = {
  PASS: 'success',
  REVIEW: 'warning',
  FAIL: 'error'
};
const REVIEW_TAG_TYPE: Record<ManualReview['result'], 'success' | 'warning' | 'error'> = {
  ADOPT: 'success',
  MODIFY: 'warning',
  REJECT: 'error'
};
const APPROVAL_TAG_TYPE: Record<OfflineApproval['status'], 'warning' | 'success' | 'error'> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'error'
};
const RISK_TAG_TYPE: Record<RiskAssessment['riskLevel'], 'error' | 'warning' | 'success'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'success'
};
function checkTagType(s: CheckStatus): 'success' | 'warning' | 'error' | 'default' {
  return CHECK_TAG_TYPE[s];
}
function assessTagType(s: AssessmentStatus): 'success' | 'warning' | 'error' {
  return ASSESS_TAG_TYPE[s];
}
function reviewTagType(r: ManualReview['result']): 'success' | 'warning' | 'error' {
  return REVIEW_TAG_TYPE[r];
}
function approvalTagType(s: OfflineApproval['status']): 'warning' | 'success' | 'error' {
  return APPROVAL_TAG_TYPE[s];
}
function riskTagType(r: RiskAssessment['riskLevel']): 'error' | 'warning' | 'success' {
  return RISK_TAG_TYPE[r];
}
function riskLabel(r: RiskAssessment['riskLevel']): string {
  if (r === 'HIGH') return '高';
  if (r === 'MEDIUM') return '中';
  return '低';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态审批轨迹（模块级响应式，会话内保留；mg-core 演示库仅保存最终 note，历史在页面侧留痕）
type ApprovalTrail = { at: string; action: string; operator: string; note?: string };
const approvalTrailMap = reactive<Record<string, ApprovalTrail[]>>({});
function ensureApprovalTrail(a: OfflineApproval): ApprovalTrail[] {
  if (!approvalTrailMap[a.id]) {
    approvalTrailMap[a.id] = [
      { at: a.createdAt, action: '提交停用/下线审批申请', operator: a.applicant, note: a.reason },
      ...(a.status !== 'PENDING'
        ? [
            {
              at: a.createdAt,
              action: a.status === 'APPROVED' ? '审批通过（演示初始状态）' : '审批驳回（演示初始状态）',
              operator: a.approverDept || '审批部门',
              note: a.note
            }
          ]
        : [])
    ];
  }
  return approvalTrailMap[a.id];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [policyList, assessPage, reviewList, approvalPage, models] = await Promise.all([
      mgApi.governance.policies(),
      mgApi.governance.assessments({ pageNum: 1, pageSize: 500 }),
      mgApi.governance.reviews(),
      mgApi.governance.approvals({ pageNum: 1, pageSize: 500 }),
      mgApi.model.page({ pageNum: 1, pageSize: 500 })
    ]);
    policies.value = policyList;
    assessments.value = assessPage.rows;
    reviews.value = reviewList;
    approvals.value = approvalPage.rows;
    modelOptions.value = models.rows;
    stats.policies = policyList.length;
    stats.assessments = assessPage.total;
    stats.reviews = reviewList.length;
    stats.pending = approvalPage.rows.filter(a => a.status === 'PENDING').length;
  } catch (e) {
    err.value = errText(e);
    policies.value = [];
    assessments.value = [];
    reviews.value = [];
    approvals.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 评估详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RiskAssessment | null });

function openDetail(item: RiskAssessment): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 发起评估 ----------------

const assessModal = reactive({
  show: false,
  saving: false,
  form: { modelCode: '', owner: '', conclusion: '' }
});

function openAssess(): void {
  assessModal.form = { modelCode: '', owner: '', conclusion: '' };
  assessModal.show = true;
}

async function submitAssess(): Promise<void> {
  if (!assessModal.form.modelCode) {
    toastError('请选择待评估模型');
    return;
  }
  if (!assessModal.form.owner.trim()) {
    toastError('请填写评估负责人');
    return;
  }
  assessModal.saving = true;
  try {
    await mgApi.governance.startAssessment({ ...assessModal.form });
    toastOk('评估任务已发起，进入复核流程');
    assessModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    assessModal.saving = false;
  }
}

// ---------------- 审批流转（弹层填写意见 + 轨迹） ----------------

const approveModal = reactive({
  show: false,
  saving: false,
  readonly: false,
  item: null as OfflineApproval | null,
  decision: 'APPROVED' as 'APPROVED' | 'REJECTED',
  note: ''
});

function openApprove(item: OfflineApproval): void {
  ensureApprovalTrail(item);
  approveModal.item = item;
  approveModal.readonly = false;
  approveModal.decision = 'APPROVED';
  approveModal.note = '';
  approveModal.show = true;
}

function openHistory(item: OfflineApproval): void {
  ensureApprovalTrail(item);
  approveModal.item = item;
  approveModal.readonly = true;
  approveModal.decision = item.status === 'REJECTED' ? 'REJECTED' : 'APPROVED';
  approveModal.note = item.note || '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  const item = approveModal.item;
  if (!item) return;
  if (approveModal.decision === 'REJECTED' && !approveModal.note.trim()) {
    toastError('驳回时必须填写审批意见');
    return;
  }
  const note = approveModal.note.trim() || (approveModal.decision === 'APPROVED' ? '同意审批结论' : '不予通过');
  approveModal.saving = true;
  try {
    await mgApi.governance.decideApproval(item.id, approveModal.decision, note);
    approvalTrailMap[item.id] ||= [];
    approvalTrailMap[item.id].unshift({
      at: nowText(),
      action: approveModal.decision === 'APPROVED' ? '审批通过' : '审批驳回',
      operator: `${item.approverDept || '模型治理审批部门'}（演示）`,
      note
    });
    toastOk(approveModal.decision === 'APPROVED' ? '已批准，轨迹已记录' : '已驳回，意见已记录');
    await load();
    const updated = approvals.value.find(a => a.id === item.id);
    if (updated) {
      approveModal.item = updated;
      approveModal.readonly = true;
    }
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

// ---------------- C09：制度 / 评估 / 复核 / 申请维护、导出与轨迹 ----------------

type GovDrawerKind = 'policy' | 'review' | 'approval' | 'assessment';
const govDrawer = reactive({
  show: false,
  saving: false,
  kind: 'policy' as GovDrawerKind,
  editingId: null as string | null,
  title: '',
  fields: [] as DepthField[],
  model: {} as Record<string, string | number | boolean | null>
});

const MODEL_OPTIONS = computed(() => modelOptions.value.map(m => ({ label: `${m.name}（${m.code}）`, value: m.code })));
const CHECK_OPTIONS = [
  { label: '通过', value: 'PASS' },
  { label: '部分通过', value: 'PARTIAL' },
  { label: '不通过', value: 'FAIL' },
  { label: '待评测', value: 'NA' }
];

function openPolicyCreate(): void {
  govDrawer.kind = 'policy';
  govDrawer.editingId = null;
  govDrawer.title = '新增治理制度';
  govDrawer.fields = [
    { key: 'title', label: '制度名称', required: true },
    { key: 'issuer', label: '发布部门' },
    { key: 'version', label: '版本号' },
    { key: 'effectiveDate', label: '生效日期', placeholder: 'YYYY-MM-DD' },
    {
      key: 'status',
      label: '状态',
      type: 'select',
      options: [
        { label: '现行', value: 'ACTIVE' },
        { label: '修订中', value: 'REVISING' }
      ]
    },
    { key: 'desc', label: '制度说明', type: 'textarea' }
  ];
  govDrawer.model = {
    title: '',
    issuer: '模型治理委员会',
    version: 'v1.0',
    effectiveDate: dayjs().format('YYYY-MM-DD'),
    status: 'ACTIVE',
    desc: ''
  };
  govDrawer.show = true;
}

function openPolicyEdit(row: GovernancePolicy): void {
  govDrawer.kind = 'policy';
  govDrawer.editingId = row.id;
  govDrawer.title = `编辑制度 · ${row.title}`;
  govDrawer.fields = [
    { key: 'title', label: '制度名称', required: true },
    { key: 'issuer', label: '发布部门' },
    { key: 'version', label: '版本号' },
    { key: 'effectiveDate', label: '生效日期' },
    {
      key: 'status',
      label: '状态',
      type: 'select',
      options: [
        { label: '现行', value: 'ACTIVE' },
        { label: '修订中', value: 'REVISING' }
      ]
    },
    { key: 'desc', label: '制度说明', type: 'textarea' }
  ];
  govDrawer.model = { ...row };
  govDrawer.show = true;
}

function openReviewCreate(): void {
  govDrawer.kind = 'review';
  govDrawer.editingId = null;
  govDrawer.title = '新增人工复核记录';
  govDrawer.fields = [
    { key: 'modelCode', label: '复核模型', type: 'select', required: true, options: MODEL_OPTIONS.value },
    { key: 'scene', label: '应用场景' },
    { key: 'reviewer', label: '复核人', required: true },
    {
      key: 'result',
      label: '复核结论',
      type: 'select',
      options: [
        { label: '采纳', value: 'ADOPT' },
        { label: '修改', value: 'MODIFY' },
        { label: '驳回', value: 'REJECT' }
      ]
    },
    { key: 'opinion', label: '复核意见', type: 'textarea', required: true },
    { key: 'note', label: '备注', type: 'textarea' }
  ];
  govDrawer.model = { modelCode: '', scene: '', reviewer: '', result: 'ADOPT', opinion: '', note: '' };
  govDrawer.show = true;
}

function openApprovalCreate(): void {
  govDrawer.kind = 'approval';
  govDrawer.editingId = null;
  govDrawer.title = '发起停用 / 下线申请';
  govDrawer.fields = [
    { key: 'modelCode', label: '申请模型', type: 'select', required: true, options: MODEL_OPTIONS.value },
    { key: 'applicant', label: '申请人', required: true },
    { key: 'approverDept', label: '审批部门' },
    { key: 'reason', label: '停用/下线原因', type: 'textarea', required: true }
  ];
  govDrawer.model = { modelCode: '', applicant: '', approverDept: '风险管控部 / 信息化管理部', reason: '' };
  govDrawer.show = true;
}

function openAssessmentEdit(row: RiskAssessment): void {
  govDrawer.kind = 'assessment';
  govDrawer.editingId = row.id;
  govDrawer.title = `更新评估 · ${row.modelName}`;
  govDrawer.fields = [
    { key: 'fairness', label: '公平性', type: 'select', options: CHECK_OPTIONS },
    { key: 'explainability', label: '可解释性', type: 'select', options: CHECK_OPTIONS },
    { key: 'compliance', label: '数据合规', type: 'select', options: CHECK_OPTIONS },
    {
      key: 'status',
      label: '评估状态',
      type: 'select',
      options: [
        { label: '已通过', value: 'PASS' },
        { label: '复核中', value: 'REVIEW' },
        { label: '不通过', value: 'FAIL' }
      ]
    },
    { key: 'conclusion', label: '评估结论', type: 'textarea' }
  ];
  govDrawer.model = {
    fairness: row.fairness,
    explainability: row.explainability,
    compliance: row.compliance,
    status: row.status,
    conclusion: row.conclusion
  };
  govDrawer.show = true;
}

async function submitGovDrawer(): Promise<void> {
  govDrawer.saving = true;
  const m = govDrawer.model;
  try {
    if (govDrawer.kind === 'policy') {
      if (govDrawer.editingId) {
        await mgApi.governance.policyUpdate(govDrawer.editingId, { ...m } as never);
        trail.log(govDrawer.editingId, '编辑治理制度', String(m.title || ''));
      } else {
        const created = await mgApi.governance.policyCreate({ ...m } as never);
        trail.log(created.id, '新增治理制度', created.title);
      }
      toastOk('制度已保存（演示内存态，刷新复位）');
    } else if (govDrawer.kind === 'review') {
      const created = await mgApi.governance.reviewCreate({ ...m } as never);
      trail.log(created.id, '新增人工复核记录', `${created.modelName} · ${created.reviewer}`);
      toastOk('复核记录已登记（演示内存态）');
    } else if (govDrawer.kind === 'approval') {
      const created = await mgApi.governance.approvalCreate({ ...m } as never);
      trail.log(created.id, '发起下线申请', `${created.modelName}：${created.reason}`);
      toastOk('停用/下线申请已提交，等待审批（演示内存态）');
    } else if (govDrawer.kind === 'assessment' && govDrawer.editingId) {
      await mgApi.governance.assessmentUpdate(govDrawer.editingId, { ...m } as never);
      trail.log(govDrawer.editingId, '更新风险评估', `状态 ${m.status}`);
      toastOk('评估结果已更新并留痕（演示内存态）');
    }
    govDrawer.show = false;
    await load();
    if (detail.item && govDrawer.kind === 'assessment') {
      const fresh = assessments.value.find(a => a.id === detail.item?.id);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    govDrawer.saving = false;
  }
}

async function removePolicy(row: GovernancePolicy): Promise<void> {
  try {
    await mgApi.governance.policyRemove(row.id);
    trail.log(row.id, '删除治理制度', row.title);
    toastOk('制度已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeAssessment(row: RiskAssessment): Promise<void> {
  try {
    await mgApi.governance.assessmentRemove(row.id);
    trail.log(row.id, '删除评估记录', row.modelName);
    toastOk('评估记录已删除（演示内存态）');
    if (detail.item?.id === row.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeReview(row: ManualReview): Promise<void> {
  try {
    await mgApi.governance.reviewRemove(row.id);
    trail.log(row.id, '删除复核记录', `${row.modelName} · ${row.reviewer}`);
    toastOk('复核记录已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function withdrawApproval(row: OfflineApproval): Promise<void> {
  try {
    await mgApi.governance.approvalWithdraw(row.id);
    approvalTrailMap[row.id] ||= [];
    approvalTrailMap[row.id].unshift({ at: nowText(), action: '申请人撤回申请', operator: row.applicant });
    toastOk('待审批申请已撤回（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(kind: 'policy' | 'assessment' | 'review' | 'approval'): void {
  const stamp = dayjs().format('YYYYMMDD-HHmm');
  if (kind === 'policy') {
    if (!policies.value.length) {
      toastError('暂无制度可导出');
      return;
    }
    const n = downloadCsv(
      `治理制度清单-${stamp}.csv`,
      ['编号', '制度名称', '发布部门', '版本', '生效日期', '状态', '说明'],
      policies.value.map(p => [
        p.id,
        p.title,
        p.issuer,
        p.version,
        p.effectiveDate,
        p.status === 'ACTIVE' ? '现行' : '修订中',
        p.desc
      ])
    );
    toastOk(`已导出 ${n} 条制度（CSV）`);
  } else if (kind === 'assessment') {
    if (!assessments.value.length) {
      toastError('暂无评估记录可导出');
      return;
    }
    const n = downloadCsv(
      `模型风险评估-${stamp}.csv`,
      [
        '编号',
        '模型编号',
        '模型名称',
        '风险等级',
        '公平性',
        '可解释性',
        '数据合规',
        '状态',
        '评估时间',
        '负责人',
        '结论'
      ],
      assessments.value.map(a => [
        a.id,
        a.modelCode,
        a.modelName,
        riskLabel(a.riskLevel),
        CHECK_MAP[a.fairness],
        CHECK_MAP[a.explainability],
        CHECK_MAP[a.compliance],
        ASSESS_MAP[a.status],
        a.assessedAt,
        a.owner,
        a.conclusion
      ])
    );
    toastOk(`已导出 ${n} 条评估记录（CSV）`);
  } else if (kind === 'review') {
    if (!reviews.value.length) {
      toastError('暂无复核记录可导出');
      return;
    }
    const n = downloadCsv(
      `人工复核记录-${stamp}.csv`,
      ['编号', '模型编号', '模型名称', '场景', '复核人', '时间', '结论', '复核意见', '备注'],
      reviews.value.map(r => [
        r.id,
        r.modelCode,
        r.modelName,
        r.scene,
        r.reviewer,
        r.time,
        REVIEW_MAP[r.result],
        r.opinion,
        r.note
      ])
    );
    toastOk(`已导出 ${n} 条复核记录（CSV）`);
  } else {
    if (!approvals.value.length) {
      toastError('暂无审批记录可导出');
      return;
    }
    const n = downloadCsv(
      `下线审批记录-${stamp}.csv`,
      ['编号', '模型编号', '模型名称', '申请原因', '申请人', '审批部门', '状态', '申请时间', '审批意见'],
      approvals.value.map(a => [
        a.id,
        a.modelCode,
        a.modelName,
        a.reason,
        a.applicant,
        a.approverDept,
        APPROVAL_MAP[a.status],
        a.createdAt,
        a.note
      ])
    );
    toastOk(`已导出 ${n} 条审批记录（CSV）`);
  }
}

function exportAssessmentWord(row: RiskAssessment): void {
  downloadWord(`模型风险评估-${row.modelCode}.doc`, `模型风险评估报告 · ${row.modelName}`, {
    meta: [
      ['模型编号', row.modelCode],
      ['风险等级', riskLabel(row.riskLevel)],
      ['评估状态', ASSESS_MAP[row.status]],
      ['评估时间 / 负责人', `${row.assessedAt} / ${row.owner}`]
    ],
    headers: ['检查维度', '结果'],
    rows: [
      ['公平性', CHECK_MAP[row.fairness]],
      ['可解释性', CHECK_MAP[row.explainability]],
      ['数据合规', CHECK_MAP[row.compliance]]
    ]
  });
  toastOk('评估报告已导出为 Word（.doc）');
}

const allTrail = computed(() =>
  [...trail.trailMap.entries()].flatMap(([key, items]) => items.map(i => ({ key, ...i })))
);

// ---------------- 表格列 ----------------

const policyColumns = [
  {
    title: '制度名称',
    key: 'title',
    minWidth: 200,
    render: (r: GovernancePolicy) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.title), h('div', { class: 'sub-text' }, r.desc)])
  },
  { title: '发布部门', key: 'issuer', width: 130 },
  {
    title: '版本',
    key: 'version',
    width: 80,
    render: (r: GovernancePolicy) => h('span', { class: 'mono' }, r.version)
  },
  {
    title: '生效日期',
    key: 'effectiveDate',
    width: 110,
    render: (r: GovernancePolicy) => h('span', { class: 'num' }, r.effectiveDate)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: GovernancePolicy) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.status === 'ACTIVE' ? 'success' : 'warning' }, () =>
        r.status === 'ACTIVE' ? '现行' : '修订中'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    fixed: 'right' as const,
    render: (r: GovernancePolicy) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openPolicyEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePolicy(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除制度「${r.title}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];

const assessmentColumns = [
  {
    title: '模型',
    key: 'modelName',
    minWidth: 180,
    render: (r: RiskAssessment) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.modelName),
        h('div', { class: 'sub-text mono' }, `${r.modelCode} · ${r.owner}`)
      ])
  },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 70,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: riskTagType(r.riskLevel) }, () => riskLabel(r.riskLevel))
  },
  {
    title: '公平性',
    key: 'fairness',
    width: 80,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: checkTagType(r.fairness) }, () => CHECK_MAP[r.fairness])
  },
  {
    title: '可解释性',
    key: 'explainability',
    width: 80,
    render: (r: RiskAssessment) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: checkTagType(r.explainability) },
        () => CHECK_MAP[r.explainability]
      )
  },
  {
    title: '数据合规',
    key: 'compliance',
    width: 80,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: checkTagType(r.compliance) }, () => CHECK_MAP[r.compliance])
  },
  {
    title: '评估状态',
    key: 'status',
    width: 90,
    render: (r: RiskAssessment) =>
      h(NTag, { size: 'tiny', bordered: false, type: assessTagType(r.status) }, () => ASSESS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 168,
    fixed: 'right' as const,
    render: (r: RiskAssessment) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openAssessmentEdit(r) }, () => '更新'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAssessment(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除「${r.modelName}」的评估记录？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];

const approvalColumns = [
  {
    title: '模型',
    key: 'modelName',
    minWidth: 160,
    render: (r: OfflineApproval) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.modelName), h('div', { class: 'sub-text mono' }, r.modelCode)])
  },
  {
    title: '申请原因',
    key: 'reason',
    minWidth: 200,
    render: (r: OfflineApproval) => h('span', { class: 'ellipsis', title: r.reason }, r.reason)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: OfflineApproval) =>
      h(NTag, { size: 'tiny', bordered: false, type: approvalTagType(r.status) }, () => APPROVAL_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: OfflineApproval) =>
      h('div', { class: 'ops' }, [
        r.status === 'PENDING'
          ? h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openApprove(r) }, () => '审批')
          : h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openHistory(r) }, () => '轨迹'),
        r.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => withdrawApproval(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '撤回'),
                default: () => '确认撤回该待审批申请？撤回后可重新发起。'
              }
            )
          : h('span', { class: 'sub-text' }, r.note)
      ])
  }
];

const reviewColumns = [
  {
    title: '模型',
    key: 'modelName',
    width: 130,
    render: (r: ManualReview) =>
      h('div', {}, [h('div', { class: 'policy-name' }, r.modelName), h('div', { class: 'sub-text mono' }, r.modelCode)])
  },
  { title: '场景', key: 'scene', minWidth: 120 },
  { title: '复核人', key: 'reviewer', width: 90 },
  { title: '时间', key: 'time', width: 150, render: (r: ManualReview) => h('span', { class: 'num' }, r.time) },
  {
    title: '结论',
    key: 'result',
    width: 80,
    render: (r: ManualReview) =>
      h(NTag, { size: 'tiny', bordered: false, type: reviewTagType(r.result) }, () => REVIEW_MAP[r.result])
  },
  {
    title: '复核意见',
    key: 'opinion',
    minWidth: 200,
    render: (r: ManualReview) => h('div', {}, [h('div', {}, r.opinion), h('div', { class: 'sub-text' }, r.note)])
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    fixed: 'right' as const,
    render: (r: ManualReview) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeReview(r) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => '确认删除该条人工复核记录？仅作用于当前演示内存态。'
        }
      )
  }
];
</script>

<template>
  <AuditPage
    title="模型治理"
    desc="AI 模型全生命周期治理：制度清单、风险评估、人工复核记录与停用下线审批，高风险模型保持 100% 人工复核"
  >
    <PageAiAdvice page-key="copilot/governance" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" secondary @click="openApprovalCreate">发起下线申请</NButton>
      <NButton size="small" type="primary" @click="openAssess">发起评估</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi">
        <div class="kpi-label">治理制度</div>
        <div class="kpi-value">{{ stats.policies }}</div>
        <div class="kpi-sub">准入 / 合规 / 复核 / 成本等口径</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">风险评估记录</div>
        <div class="kpi-value">{{ stats.assessments }}</div>
        <div class="kpi-sub">公平性 / 可解释性 / 合规检查</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">人工复核记录</div>
        <div class="kpi-value">{{ stats.reviews }}</div>
        <div class="kpi-sub">采纳 / 修改 / 驳回留痕</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">待审批下线</div>
        <div class="kpi-value">{{ stats.pending }}</div>
        <div class="kpi-sub">待风险管控 / 信息化部门审批</div>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 治理制度清单 -->
      <div class="card">
        <div class="card-title title-bar">
          <span>治理制度清单（{{ policies.length }}）</span>
          <span class="title-ops">
            <NButton size="tiny" secondary :disabled="!policies.length" @click="exportCsv('policy')">导出 CSV</NButton>
            <NButton size="tiny" type="primary" @click="openPolicyCreate">新增制度</NButton>
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="policyColumns"
          :data="policies"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无治理制度" size="small">
              <NButton size="tiny" type="primary" @click="openPolicyCreate">新增制度</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </div>

      <div class="layout">
        <!-- 模型风险评估 -->
        <div class="card">
          <div class="card-title title-bar">
            <span>模型风险评估（{{ assessments.length }}）</span>
            <span class="title-ops">
              <NButton size="tiny" secondary :disabled="!assessments.length" @click="exportCsv('assessment')">
                导出
              </NButton>
              <NButton size="tiny" type="primary" @click="openAssess">发起评估</NButton>
            </span>
          </div>
          <NDataTable
            class="dt"
            :columns="assessmentColumns"
            :data="assessments"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无评估记录" size="small">
                <NButton size="tiny" type="primary" @click="openAssess">发起评估</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>

        <!-- 停用 / 下线审批 -->
        <div class="card">
          <div class="card-title title-bar">
            <span>停用 / 下线审批（{{ approvals.length }}）</span>
            <span class="title-ops">
              <NButton size="tiny" secondary :disabled="!approvals.length" @click="exportCsv('approval')">导出</NButton>
              <NButton size="tiny" type="primary" @click="openApprovalCreate">发起申请</NButton>
            </span>
          </div>
          <NDataTable
            class="dt"
            :columns="approvalColumns"
            :data="approvals"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无审批记录" size="small">
                <NButton size="tiny" type="primary" @click="openApprovalCreate">发起下线申请</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
      </div>

      <!-- 人工复核记录 -->
      <div class="card">
        <div class="card-title title-bar">
          <span>人工复核记录（{{ reviews.length }}）</span>
          <span class="title-ops">
            <NButton size="tiny" secondary :disabled="!reviews.length" @click="exportCsv('review')">导出 CSV</NButton>
            <NButton size="tiny" type="primary" @click="openReviewCreate">新增复核记录</NButton>
          </span>
        </div>
        <NDataTable
          class="dt"
          :columns="reviewColumns"
          :data="reviews"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无复核记录" size="small">
              <NButton size="tiny" type="primary" @click="openReviewCreate">新增复核记录</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </div>

      <!-- C09 治理操作轨迹（页面演示内存态） -->
      <div class="card">
        <div class="card-title">治理操作轨迹（{{ allTrail.length }}）</div>
        <DepthTrailTimeline v-if="allTrail.length" :items="allTrail" />
        <NEmpty v-else description="暂无维护轨迹，新增/编辑/删除/审批操作将在此留痕" size="small" />
      </div>
    </NSpin>

    <!-- 评估详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.modelName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="assessTagType(detail.item.status)">
              {{ ASSESS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.modelCode }}</span>
            <span>{{ detail.item.assessedAt }} · {{ detail.item.owner }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>风险等级</label>
            {{ detail.item.riskLevel === 'HIGH' ? '高' : detail.item.riskLevel === 'MEDIUM' ? '中' : '低' }}
          </div>
          <div>
            <label>评估时间</label>
            {{ detail.item.assessedAt }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>检查项结果</label>
          <div class="check-row">
            <span>公平性</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.fairness)">
              {{ CHECK_MAP[detail.item.fairness] }}
            </NTag>
          </div>
          <div class="check-row">
            <span>可解释性</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.explainability)">
              {{ CHECK_MAP[detail.item.explainability] }}
            </NTag>
          </div>
          <div class="check-row">
            <span>数据合规</span>
            <NTag size="tiny" :bordered="false" :type="checkTagType(detail.item.compliance)">
              {{ CHECK_MAP[detail.item.compliance] }}
            </NTag>
          </div>
        </div>

        <div class="d-block">
          <label>评估结论</label>
          <p>{{ detail.item.conclusion }}</p>
        </div>

        <div class="d-block">
          <label>评估维护轨迹（{{ trail.trailMap.get(detail.item.id)?.length || 0 }}）</label>
          <DepthTrailTimeline :items="trail.trailMap.get(detail.item.id) || []" />
        </div>

        <template #footer>
          <div class="m-foot" style="flex-wrap: wrap">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" secondary @click="exportAssessmentWord(detail.item)">导出评估报告</NButton>
            <NButton size="small" type="info" @click="openAssessmentEdit(detail.item)">更新评估</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起评估 -->
    <NDrawer v-model:show="assessModal.show" :width="560" placement="right">
      <NDrawerContent title="发起模型风险评估" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              待评估模型
              <i>*</i>
            </label>
            <NSelect
              v-model:value="assessModal.form.modelCode"
              size="small"
              :options="modelOptions.map(m => ({ label: `${m.name}（${m.code}）`, value: m.code }))"
              placeholder="选择在用或灰度模型"
            />
          </div>
          <div class="f-row">
            <label>
              评估负责人
              <i>*</i>
            </label>
            <NInput v-model:value="assessModal.form.owner" size="small" placeholder="如：陈志远" />
          </div>
          <div class="f-row span2">
            <label>评估说明</label>
            <NInput
              v-model:value="assessModal.form.conclusion"
              type="textarea"
              size="small"
              :rows="3"
              placeholder="本次评估重点关注的风险维度"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="assessModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="assessModal.saving" @click="submitAssess">发起评估</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 停用/下线审批弹层 -->
    <NModal
      v-model:show="approveModal.show"
      preset="card"
      :style="{ width: '520px' }"
      :title="approveModal.readonly ? '审批轨迹' : '停用 / 下线审批'"
    >
      <div v-if="approveModal.item" class="approve-body">
        <div class="approve-summary">
          <div class="approve-model">
            {{ approveModal.item.modelName }}
            <span class="mono">{{ approveModal.item.modelCode }}</span>
          </div>
          <div class="approve-meta">
            申请人：{{ approveModal.item.applicant }} · 审批部门：{{ approveModal.item.approverDept }} ·
            {{ approveModal.item.createdAt }}
          </div>
          <div class="approve-reason">申请原因：{{ approveModal.item.reason }}</div>
          <div class="approve-status">
            当前状态：
            <NTag size="small" :bordered="false" :type="approvalTagType(approveModal.item.status)">
              {{ APPROVAL_MAP[approveModal.item.status] }}
            </NTag>
          </div>
        </div>

        <template v-if="!approveModal.readonly">
          <div class="f-row">
            <label>审批结论</label>
            <NRadioGroup v-model:value="approveModal.decision">
              <NRadio value="APPROVED">批准</NRadio>
              <NRadio value="REJECTED">驳回</NRadio>
            </NRadioGroup>
          </div>
          <div class="f-row align-start">
            <label>
              审批意见
              <i v-if="approveModal.decision === 'REJECTED'">*</i>
            </label>
            <NInput
              v-model:value="approveModal.note"
              type="textarea"
              size="small"
              :rows="3"
              maxlength="200"
              show-count
              :placeholder="approveModal.decision === 'REJECTED' ? '驳回时必须填写意见' : '可填写审批意见（选填）'"
            />
          </div>
        </template>

        <div class="trail-block">
          <label>审批轨迹（{{ approvalTrailMap[approveModal.item.id]?.length || 0 }}）</label>
          <ul v-if="approvalTrailMap[approveModal.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in approvalTrailMap[approveModal.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无审批轨迹" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="approveModal.show = false">
            {{ approveModal.readonly ? '关闭' : '取消' }}
          </NButton>
          <NButton
            v-if="!approveModal.readonly"
            size="small"
            type="primary"
            :loading="approveModal.saving"
            @click="submitApprove"
          >
            提交审批
          </NButton>
        </div>
      </template>
    </NModal>

    <DepthFormDrawer
      v-model:show="govDrawer.show"
      :title="govDrawer.title"
      :fields="govDrawer.fields"
      :model="govDrawer.model"
      :saving="govDrawer.saving"
      :width="560"
      @submit="submitGovDrawer"
    />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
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
  color: var(--pv-text-2);
}
.kpi-value {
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
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.title-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.title-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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
  color: var(--pv-text);
}
.dt :deep(.policy-name) {
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.policy-name {
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.check-row:last-child {
  border-bottom: 0;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.approve-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.approve-summary {
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-layout);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.approve-model {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  display: flex;
  align-items: center;
  gap: 8px;
}
.approve-meta,
.approve-reason {
  color: var(--pv-muted);
  line-height: 1.5;
}
.approve-status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--pv-text-2);
}
.f-row.align-start {
  align-items: flex-start;
}
.f-row.align-start label {
  padding-top: 4px;
}
.trail-block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
