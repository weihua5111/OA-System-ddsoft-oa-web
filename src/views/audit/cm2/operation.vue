<script setup lang="ts">
// 20261225-chenweihua：FE-W40-05 合规运行管理。
// 6 个 Tab：培训 / 咨询与举报 / 第三方与境外 / 考核与汇报 / 体系评价与 CAPA / 评审与文化。
// 举报工单仅显示去标识编号 W-2027-xxxx，任何位置不出现举报人姓名 / 联系方式。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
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
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import RiskBar from '../components/RiskBar.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { cm2State, thirdpartyApprove } from '../demo/ext/cm2-core';
import type {
  Appraise,
  Consult,
  Cpa,
  RetrainTask,
  Thirdparty,
  TrainPlan,
  TrainRecord,
  Whistle
} from '../demo/ext/cm2-core';
import {
  DepthEditModal,
  type DepthField,
  type DepthTrace,
  TraceDrawer,
  addTrace,
  genId,
  removeRow,
  traceKey,
  tracesOf
} from '../demo/ext/depth-C02';

defineOptions({ name: 'Cm2Operation' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const loading = ref(false);
const err = ref('');
const trainPlans = ref<TrainPlan[]>([]);
const trainRecords = ref<TrainRecord[]>([]);
const retrainTasks = ref<RetrainTask[]>([]);
const consults = ref<Consult[]>([]);
const whistles = ref<Whistle[]>([]);
const thirdparties = ref<Thirdparty[]>([]);
const abroadProjects = ref<{ id: string; name: string; country: string; reviewStatus: string }[]>([]);
const appraises = ref<Appraise[]>([]);
const evalElements = ref<{ code: string; name: string; score: number }[]>([]);
const capas = ref<Cpa[]>([]);
type ReviewAction = { id: string; item: string; owner: string; status: string };
const reviewMeeting = ref<{
  inputs: string[];
  outputs: string[];
  actions: ReviewAction[];
}>({ inputs: [], outputs: [], actions: [] });
const culturePlan = ref('');

/** 导出合规运行台账（Markdown，多板块，数据全部来自当前已加载数据集） */
function exportOperationLedger(): void {
  const lines: string[] = [];
  lines.push('# 合规运行管理台账');
  lines.push('');
  lines.push(`导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}`);
  lines.push('');
  lines.push('## 一、培训计划');
  lines.push('| 课程 | 分层 | 形式 | 必修 | 计划日期 |');
  lines.push('| --- | --- | --- | --- | --- |');
  trainPlans.value.forEach(p =>
    lines.push(`| ${p.name} | ${p.layer} | ${p.form} | ${p.required ? '必修' : '选修'} | ${p.date} |`)
  );
  lines.push('');
  lines.push('## 二、培训记录');
  lines.push('| 课程 | 受众 | 参训 | 通过率 |');
  lines.push('| --- | --- | --- | --- |');
  trainRecords.value.forEach(r =>
    lines.push(`| ${r.topic} | ${r.audience} | ${r.attend}/${r.total} | ${r.passRate}% |`)
  );
  lines.push('');
  lines.push('## 三、合规咨询');
  lines.push('| 编号 | 事项 | 紧急度 | 状态 | 提交时间 | 答复 |');
  lines.push('| --- | --- | --- | --- | --- | --- |');
  consults.value.forEach(c =>
    lines.push(`| ${c.no} | ${c.topic} | ${c.urgency} | ${c.status} | ${c.submitAt} | ${c.reply || '待答复'} |`)
  );
  lines.push('');
  lines.push('## 四、第三方准入');
  lines.push('| 名称 | 类型 | 国别 | 风险 | 尽调 | 承诺函 | 审批 | 缺项 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  thirdparties.value.forEach(t =>
    lines.push(
      `| ${t.name} | ${t.type} | ${t.country} | ${t.riskLevel} | ${t.ddStatus} | ${t.promiseSigned ? '已签' : '未签'} | ${t.approved ? `已批准(${t.approvedAt || ''})` : '未审批'} | ${t.missing.join('、') || '无'} |`
    )
  );
  lines.push('');
  lines.push('## 五、CAPA 闭环');
  lines.push('| 问题 | 纠正措施 | 状态 | 验证结果 | 重开次数 |');
  lines.push('| --- | --- | --- | --- | --- |');
  capas.value.forEach(c =>
    lines.push(`| ${c.problem} | ${c.corrective} | ${c.status} | ${c.verifyResult || '待验证'} | ${c.reopenCount} |`)
  );
  lines.push('');
  lines.push('## 六、境外项目');
  abroadProjects.value.forEach(p => lines.push(`- ${p.name}（${p.country}）：${p.reviewStatus}`));
  lines.push('');
  downloadBlob(
    `合规运行管理台账-${dayjs().format('YYYYMMDD-HHmm')}.md`,
    `\uFEFF${lines.join('\n')}`,
    'text/markdown;charset=utf-8'
  );
  toastOk('合规运行台账 Markdown 已开始下载');
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tp, tr, rt, cs, wh, tpList, ap, apList, ev, cp, rm, cpCulture] = await Promise.all([
      cm2CoreApi.operation.trainPlans(),
      cm2CoreApi.operation.trainRecords(),
      cm2CoreApi.operation.retrainTasks(),
      cm2CoreApi.operation.consults(),
      cm2CoreApi.operation.whistles(),
      cm2CoreApi.operation.thirdparties(),
      cm2CoreApi.operation.abroadProjects(),
      cm2CoreApi.operation.appraises(),
      cm2CoreApi.operation.evalElements(),
      cm2CoreApi.operation.capas(),
      cm2CoreApi.operation.reviewMeeting(),
      cm2CoreApi.operation.culturePlan()
    ]);
    trainPlans.value = tp;
    trainRecords.value = tr;
    retrainTasks.value = rt;
    consults.value = cs;
    whistles.value = wh;
    thirdparties.value = tpList;
    abroadProjects.value = ap;
    appraises.value = apList;
    evalElements.value = ev;
    capas.value = cp;
    reviewMeeting.value = rm;
    culturePlan.value = cpCulture;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- C02 深度：运行台账统一维护（演示内存态） ----------------

type OpEntity = 'trainPlan' | 'trainRecord' | 'retrain' | 'consult' | 'thirdparty' | 'appraise' | 'capa' | 'abroad';

const ENTITY_LABEL: Record<OpEntity, string> = {
  trainPlan: '培训计划',
  trainRecord: '培训记录',
  retrain: '再培训任务',
  consult: '合规咨询',
  thirdparty: '第三方',
  appraise: '考核记录',
  capa: 'CAPA',
  abroad: '境外项目'
};

const traceShow = ref(false);
const traceRows = ref<DepthTrace[]>([]);

function openTrace(entity: string, id: string): void {
  traceRows.value = tracesOf(traceKey(`cm2-op-${entity}`, id));
  traceShow.value = true;
}

function listOf(key: OpEntity): Array<{ id: string }> {
  switch (key) {
    case 'trainPlan':
      return cm2State.trainPlans;
    case 'trainRecord':
      return cm2State.trainRecords;
    case 'retrain':
      return cm2State.retrainTasks;
    case 'consult':
      return cm2State.consults;
    case 'thirdparty':
      return cm2State.thirdparties;
    case 'appraise':
      return cm2State.appraises;
    case 'capa':
      return cm2State.capas;
    case 'abroad':
      return cm2State.abroadProjects;
    default:
      return [];
  }
}

function removeEntity(key: OpEntity, id: string, code?: string): void {
  removeRow(listOf(key), id);
  addTrace(
    traceKey(`cm2-op-${key}`, id),
    `删除${ENTITY_LABEL[key]}`,
    `${code || id} 已删除（演示内存态，刷新恢复种子）`
  );
  toastOk(`${ENTITY_LABEL[key]}已删除（演示内存态）`);
  load();
}

const modalShow = ref(false);
const modalEntity = ref<OpEntity>('trainPlan');
const editingRow = ref<Record<string, unknown> | null>(null);

const modalTitle = computed(() => `${editingRow.value ? '编辑' : '新增'}${ENTITY_LABEL[modalEntity.value]}`);

const modalFields = computed<DepthField[]>(() => {
  switch (modalEntity.value) {
    case 'trainPlan':
      return [
        { key: 'name', label: '课程名称', required: true, full: true },
        {
          key: 'layer',
          label: '培训分层',
          type: 'select',
          options: ['全员', '中层管理人员', '基层员工', '新员工'].map(v => ({ label: v, value: v }))
        },
        {
          key: 'form',
          label: '培训形式',
          type: 'select',
          options: ['线下集中培训', '线上学习', '专题研讨', '以考促学'].map(v => ({ label: v, value: v }))
        },
        { key: 'date', label: '计划日期', type: 'date', required: true },
        { key: 'required', label: '是否必修', type: 'switch' }
      ];
    case 'trainRecord':
      return [
        { key: 'topic', label: '课程主题', required: true, full: true },
        { key: 'audience', label: '参训对象', required: true },
        { key: 'date', label: '培训日期', type: 'date', required: true },
        { key: 'attend', label: '参训人数', type: 'number', min: 0, required: true },
        { key: 'total', label: '应到人数', type: 'number', min: 1, required: true },
        { key: 'passRate', label: '通过率(%)', type: 'number', min: 0, max: 100, required: true }
      ];
    case 'retrain':
      return [
        {
          key: 'trigger',
          label: '触发类型',
          type: 'select',
          options: ['制度更新', '违规事件', '岗位调整', '审计发现'].map(v => ({ label: v, value: v }))
        },
        { key: 'topic', label: '培训主题', required: true, full: true },
        { key: 'deadline', label: '完成期限', type: 'date', required: true },
        { key: 'overdue', label: '是否已逾期', type: 'switch' }
      ];
    case 'consult':
      return [
        { key: 'topic', label: '咨询事项', required: true, full: true },
        {
          key: 'urgency',
          label: '紧急度',
          type: 'select',
          options: ['紧急', '一般', '例行'].map(v => ({ label: v, value: v }))
        },
        { key: 'dept', label: '承办部门' },
        { key: 'submitAt', label: '提交时间', type: 'date' },
        { key: 'dueAt', label: '答复期限', type: 'date' },
        {
          key: 'status',
          label: '状态',
          type: 'select',
          options: ['待答复', '已答复'].map(v => ({ label: v, value: v }))
        },
        { key: 'reply', label: '答复内容', type: 'textarea', full: true }
      ];
    case 'thirdparty':
      return [
        { key: 'name', label: '第三方名称', required: true, full: true },
        { key: 'type', label: '类型' },
        { key: 'country', label: '国别/地区' },
        {
          key: 'riskLevel',
          label: '风险等级',
          type: 'select',
          options: ['高', '中', '低'].map(v => ({ label: v, value: v }))
        },
        {
          key: 'ddStatus',
          label: '尽调状态',
          type: 'select',
          options: ['已完成', '进行中', '缺尽调'].map(v => ({ label: v, value: v }))
        },
        { key: 'promiseSigned', label: '已签承诺函', type: 'switch' },
        { key: 'missingText', label: '缺项（逗号分隔）', full: true }
      ];
    case 'appraise':
      return [
        { key: 'indicator', label: '考核指标', required: true, full: true },
        { key: 'score', label: '得分', type: 'number', min: 0, max: 100, required: true },
        {
          key: 'grade',
          label: '等级',
          type: 'select',
          options: ['优秀', '良好', '合格', '待改进'].map(v => ({ label: v, value: v }))
        },
        { key: 'application', label: '结果运用', full: true }
      ];
    case 'capa':
      return [
        { key: 'problem', label: '问题描述', required: true, full: true },
        { key: 'corrective', label: '纠正措施', type: 'textarea', required: true, full: true },
        {
          key: 'status',
          label: '状态',
          type: 'select',
          options: ['开放', '验证中', '已关闭', '重开'].map(v => ({ label: v, value: v }))
        },
        { key: 'reopenCount', label: '重开次数', type: 'number', min: 0 },
        { key: 'verifyResult', label: '验证结果', type: 'textarea', full: true }
      ];
    case 'abroad':
      return [
        { key: 'name', label: '项目名称', required: true, full: true },
        { key: 'country', label: '国别/地区', required: true },
        {
          key: 'reviewStatus',
          label: '审查状态',
          type: 'select',
          options: ['待审查', '审查中', '审查通过', '审查退回'].map(v => ({ label: v, value: v }))
        }
      ];
    default:
      return [];
  }
});

function openCreate(key: OpEntity): void {
  modalEntity.value = key;
  editingRow.value = null;
  modalShow.value = true;
}

function openEdit(key: OpEntity, row: Record<string, unknown>): void {
  modalEntity.value = key;
  const cloned: Record<string, unknown> = { ...row };
  if (key === 'thirdparty' && Array.isArray(cloned.missing)) {
    cloned.missingText = (cloned.missing as string[]).join('，');
  }
  editingRow.value = cloned;
  modalShow.value = true;
}

type RowBuilder = (form: Record<string, unknown>, id: string) => Record<string, unknown>;

const buildTrainPlanRow: RowBuilder = (form, id) => ({
  id,
  name: String(form.name || ''),
  layer: String(form.layer || '全员'),
  form: String(form.form || '线下集中培训'),
  required: Boolean(form.required),
  date: String(form.date || dayjs().format('YYYY-MM-DD'))
});

const buildTrainRecordRow: RowBuilder = (form, id) => ({
  id,
  topic: String(form.topic || ''),
  audience: String(form.audience || ''),
  attend: Number(form.attend || 0),
  total: Number(form.total || 0),
  passRate: Number(form.passRate || 0),
  date: String(form.date || dayjs().format('YYYY-MM-DD'))
});

const buildRetrainRow: RowBuilder = (form, id) => ({
  id,
  trigger: String(form.trigger || '审计发现'),
  topic: String(form.topic || ''),
  deadline: String(form.deadline || dayjs().format('YYYY-MM-DD')),
  overdue: Boolean(form.overdue)
});

const buildConsultRow: RowBuilder = (form, id) => ({
  id,
  no: String(editingRow.value?.no || `CNS-NEW-${dayjs().format('YYMMDD')}`),
  topic: String(form.topic || ''),
  urgency: form.urgency || '一般',
  submitAt: String(form.submitAt || dayjs().format('YYYY-MM-DD')),
  dueAt: String(form.dueAt || dayjs().add(3, 'day').format('YYYY-MM-DD')),
  overdue: false,
  status: form.status || '待答复',
  reply: String(form.reply || ''),
  dept: String(form.dept || '合规管理部')
});

const buildThirdpartyRow: RowBuilder = (form, id) => ({
  id,
  name: String(form.name || ''),
  type: String(form.type || '服务商'),
  country: String(form.country || '中国'),
  riskLevel: form.riskLevel || '中',
  ddStatus: form.ddStatus || '缺尽调',
  promiseSigned: Boolean(form.promiseSigned),
  missing: String(form.missingText || '')
    .split(/[,，、]/)
    .map(s => s.trim())
    .filter(Boolean),
  approved: Boolean(editingRow.value?.approved),
  approvedAt: editingRow.value?.approvedAt as string | undefined,
  approvedBy: editingRow.value?.approvedBy as string | undefined
});

const buildAppraiseRow: RowBuilder = (form, id) => ({
  id,
  indicator: String(form.indicator || ''),
  score: Number(form.score || 0),
  grade: String(form.grade || '合格'),
  application: String(form.application || '')
});

const buildCapaRow: RowBuilder = (form, id) => ({
  id,
  problem: String(form.problem || ''),
  corrective: String(form.corrective || ''),
  status: form.status || '开放',
  verifyResult: String(form.verifyResult || ''),
  reopenCount: Number(form.reopenCount || 0)
});

const buildAbroadRow: RowBuilder = (form, id) => ({
  id,
  name: String(form.name || ''),
  country: String(form.country || ''),
  reviewStatus: String(form.reviewStatus || '待审查')
});

const ROW_BUILDERS: Record<OpEntity, RowBuilder> = {
  trainPlan: buildTrainPlanRow,
  trainRecord: buildTrainRecordRow,
  retrain: buildRetrainRow,
  consult: buildConsultRow,
  thirdparty: buildThirdpartyRow,
  appraise: buildAppraiseRow,
  capa: buildCapaRow,
  abroad: buildAbroadRow
};

function saveModal(form: Record<string, unknown>): void {
  const key = modalEntity.value;
  const isEdit = Boolean(editingRow.value);
  const id = String(editingRow.value?.id || genId(`CM2-OP-${key.toUpperCase()}`));
  const row = ROW_BUILDERS[key](form, id);
  const list = listOf(key) as unknown as Array<Record<string, unknown>>;
  const idx = list.findIndex(x => x.id === id);
  if (idx >= 0) list[idx] = row;
  else list.unshift(row);
  addTrace(
    traceKey(`cm2-op-${key}`, id),
    isEdit ? `编辑${ENTITY_LABEL[key]}` : `新增${ENTITY_LABEL[key]}`,
    String(row.name || row.topic || row.problem || id)
  );
  toastOk(`${ENTITY_LABEL[key]}已${isEdit ? '更新' : '新增'}（演示内存态）`);
  modalShow.value = false;
  load();
}

// ---------------- 咨询 ----------------

function sla(c: Consult): { tone: 'info' | 'yellow' | 'red'; text: string } {
  if (c.overdue) return { tone: 'red', text: '已超时' };
  const left = (new Date(c.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

const consultDrawer = reactive({ show: false, item: null as Consult | null, reply: '' });

function openConsult(c: Consult): void {
  consultDrawer.item = c;
  consultDrawer.reply = c.reply;
  consultDrawer.show = true;
}

async function saveReply(): Promise<void> {
  if (!consultDrawer.item) return;
  if (!consultDrawer.reply.trim()) {
    toastError('请填写答复内容后再提交');
    return;
  }
  try {
    await cm2CoreApi.operation.consultReply(consultDrawer.item.id, consultDrawer.reply.trim());
    addTrace(
      traceKey('cm2-op-consult', consultDrawer.item.id),
      '提交咨询答复',
      consultDrawer.reply.trim().slice(0, 60)
    );
    toastOk('答复已提交并同步咨询工单');
    consultDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 举报 ----------------

const whistleDrawer = reactive({ show: false, item: null as Whistle | null });

const whistleStatusMap: Record<Whistle['status'], 'yellow' | 'info' | 'green'> = {
  待受理: 'yellow',
  调查中: 'info',
  已办结: 'green'
};

const whistleForm = reactive({ plan: '', conclusion: '', feedback: '' });

async function openWhistle(w: Whistle): Promise<void> {
  try {
    const detail = await cm2CoreApi.operation.whistleDetail(w.id);
    whistleDrawer.item = detail;
    whistleForm.plan = detail.plan || '';
    whistleForm.conclusion = detail.conclusion || '';
    whistleForm.feedback = detail.feedback || '';
    whistleDrawer.show = true;
  } catch (e) {
    toastError(e);
  }
}

function syncWhistleStored(id: string, patch: Partial<Whistle>): void {
  const stored = cm2State.whistles.find(x => x.id === id);
  if (stored) Object.assign(stored, patch);
  if (whistleDrawer.item && whistleDrawer.item.id === id) Object.assign(whistleDrawer.item, patch);
}

function acceptWhistle(): void {
  if (!whistleDrawer.item) return;
  if (!whistleForm.plan.trim()) {
    toastError('受理并启动调查前，请先填写调查方案');
    return;
  }
  syncWhistleStored(whistleDrawer.item.id, { status: '调查中', stage: '调查中', plan: whistleForm.plan.trim() });
  addTrace(traceKey('cm2-op-whistle', whistleDrawer.item.id), '举报受理并启动调查', whistleDrawer.item.code);
  toastOk('已受理，工单进入调查中（演示内存态）');
  load();
}

function closeWhistle(): void {
  if (!whistleDrawer.item) return;
  if (!whistleForm.conclusion.trim() || !whistleForm.feedback.trim()) {
    toastError('办结前必须填写调查结论与处理反馈');
    return;
  }
  syncWhistleStored(whistleDrawer.item.id, {
    status: '已办结',
    stage: '已办结',
    plan: whistleForm.plan.trim(),
    conclusion: whistleForm.conclusion.trim(),
    feedback: whistleForm.feedback.trim()
  });
  addTrace(traceKey('cm2-op-whistle', whistleDrawer.item.id), '举报办结', whistleDrawer.item.code);
  toastOk('举报工单已办结并留痕（演示内存态）');
  whistleDrawer.show = false;
  load();
}

function deleteWhistle(w: Whistle): void {
  removeRow(cm2State.whistles, w.id);
  whistles.value = whistles.value.filter(x => x.id !== w.id);
  addTrace(traceKey('cm2-op-whistle', w.id), '删除举报工单（作废）', w.code);
  toastOk('举报工单已删除（演示内存态，刷新恢复种子）');
}

// ---------------- 第三方 ----------------

function togglePromise(t: Thirdparty): void {
  t.promiseSigned = !t.promiseSigned;
  addTrace(traceKey('cm2-op-thirdparty', t.id), t.promiseSigned ? '补签合规承诺函' : '撤销承诺函标记', t.name);
  toastOk(t.promiseSigned ? '承诺函已标记签署（演示内存态）' : '已撤销承诺函标记（演示内存态）');
}

function completeDd(t: Thirdparty): void {
  t.ddStatus = '已完成';
  t.missing = [];
  addTrace(traceKey('cm2-op-thirdparty', t.id), '完成尽职调查并补齐缺项', t.name);
  toastOk('尽调已完成、缺项已清空（演示内存态）');
}

function setAbroadStatus(p: { id: string; name: string; reviewStatus: string }, status: string): void {
  p.reviewStatus = status;
  const stored = cm2State.abroadProjects.find(x => x.id === p.id);
  if (stored) stored.reviewStatus = status;
  addTrace(traceKey('cm2-op-abroad', p.id), '境外项目审查状态变更', `${p.name} → ${status}`);
  toastOk(`「${p.name}」已变更为「${status}」（演示内存态）`);
}

function deleteAbroad(p: { id: string; name: string }): void {
  removeRow(cm2State.abroadProjects, p.id);
  abroadProjects.value = abroadProjects.value.filter(x => x.id !== p.id);
  addTrace(traceKey('cm2-op-abroad', p.id), '删除境外项目', p.name);
  toastOk('境外项目已删除（演示内存态）');
}

// ---------------- 体系评价 / 评审行动项 / 文化计划 ----------------

const evalDraft = reactive({ code: '', name: '', score: 80 });

function addEvalElement(): void {
  if (!evalDraft.code.trim() || !evalDraft.name.trim()) {
    toastError('请填写要素编码与名称');
    return;
  }
  if (evalDraft.score < 0 || evalDraft.score > 100) {
    toastError('评分需在 0-100 之间');
    return;
  }
  const row = { code: evalDraft.code.trim(), name: evalDraft.name.trim(), score: Number(evalDraft.score) };
  cm2State.evalElements.push(row);
  evalElements.value = [...cm2State.evalElements];
  addTrace(traceKey('cm2-op-eval', row.code), '新增体系评价要素', row.name);
  toastOk('评价要素已新增（演示内存态）');
  evalDraft.code = '';
  evalDraft.name = '';
  evalDraft.score = 80;
}

function updateEvalScore(e: { code: string; name: string; score: number }, score: number | null): void {
  if (score === null || Number.isNaN(score)) return;
  e.score = score;
  const stored = cm2State.evalElements.find(x => x.code === e.code);
  if (stored) stored.score = score;
  addTrace(traceKey('cm2-op-eval', e.code), '更新要素评分', `${e.name} → ${score}`);
}

function deleteEvalElement(e: { code: string; name: string }): void {
  const idx = cm2State.evalElements.findIndex(x => x.code === e.code);
  if (idx >= 0) cm2State.evalElements.splice(idx, 1);
  evalElements.value = evalElements.value.filter(x => x.code !== e.code);
  addTrace(traceKey('cm2-op-eval', e.code), '删除评价要素', e.name);
  toastOk('评价要素已删除（演示内存态）');
}

const actionDraft = reactive({ item: '', owner: '' });

function addAction(): void {
  if (!actionDraft.item.trim() || !actionDraft.owner.trim()) {
    toastError('请填写行动项内容与责任人');
    return;
  }
  const action: ReviewAction = {
    id: genId('CM2-ACT'),
    item: actionDraft.item.trim(),
    owner: actionDraft.owner.trim(),
    status: '进行中'
  };
  reviewMeeting.value.actions.push(action);
  cm2State.reviewMeeting.actions.push(action);
  addTrace(traceKey('cm2-op-meeting', 'actions'), '新增管理评审行动项', action.item);
  toastOk('行动项已新增（演示内存态）');
  actionDraft.item = '';
  actionDraft.owner = '';
}

function cycleAction(a: ReviewAction): void {
  a.status = a.status === '进行中' ? '已完成' : '进行中';
  const stored = cm2State.reviewMeeting.actions.find(x => x.id === a.id);
  if (stored) stored.status = a.status;
  addTrace(traceKey('cm2-op-meeting', a.id), '行动项状态更新', `${a.item} → ${a.status}`);
  toastOk(`行动项已标记为「${a.status}」（演示内存态）`);
}

function removeAction(a: ReviewAction): void {
  const idx = reviewMeeting.value.actions.findIndex(x => x.id === a.id);
  if (idx >= 0) reviewMeeting.value.actions.splice(idx, 1);
  const sIdx = cm2State.reviewMeeting.actions.findIndex(x => x.id === a.id);
  if (sIdx >= 0) cm2State.reviewMeeting.actions.splice(sIdx, 1);
  addTrace(traceKey('cm2-op-meeting', a.id), '删除行动项', a.item);
  toastOk('行动项已删除（演示内存态）');
}

const inputDraft = ref('');
const outputDraft = ref('');

function addMeetingLine(kind: 'inputs' | 'outputs'): void {
  const draft = kind === 'inputs' ? inputDraft : outputDraft;
  const text = draft.value.trim();
  if (!text) {
    toastError('请先填写内容');
    return;
  }
  reviewMeeting.value[kind].push(text);
  cm2State.reviewMeeting[kind].push(text);
  addTrace(traceKey('cm2-op-meeting', kind), kind === 'inputs' ? '新增评审输入' : '新增评审输出', text.slice(0, 60));
  draft.value = '';
}

function removeMeetingLine(kind: 'inputs' | 'outputs', index: number): void {
  const text = reviewMeeting.value[kind][index];
  reviewMeeting.value[kind].splice(index, 1);
  cm2State.reviewMeeting[kind].splice(index, 1);
  addTrace(traceKey('cm2-op-meeting', kind), kind === 'inputs' ? '删除评审输入' : '删除评审输出', text.slice(0, 60));
}

const cultureShow = ref(false);
const cultureDraft = ref('');
const modalWidthStyle = { width: '640px' };

function openCultureEdit(): void {
  cultureDraft.value = culturePlan.value;
  cultureShow.value = true;
}

function saveCulture(): void {
  if (!cultureDraft.value.trim()) {
    toastError('文化计划内容不能为空');
    return;
  }
  culturePlan.value = cultureDraft.value.trim();
  cm2State.culturePlan = cultureDraft.value.trim();
  addTrace(traceKey('cm2-op-culture', 'plan'), '更新合规文化计划', cultureDraft.value.trim().slice(0, 60));
  toastOk('文化计划已保存（演示内存态）');
  cultureShow.value = false;
}

// ---------------- 第三方 ----------------

const RISK_TONE_MAP: Record<Thirdparty['riskLevel'], 'red' | 'yellow' | 'green'> = {
  高: 'red',
  中: 'yellow',
  低: 'green'
};
function riskTone(r: Thirdparty['riskLevel']): 'red' | 'yellow' | 'green' {
  return RISK_TONE_MAP[r];
}

async function approveThirdparty(t: Thirdparty): Promise<void> {
  try {
    const updated = thirdpartyApprove(t.id);
    const idx = thirdparties.value.findIndex(x => x.id === t.id);
    if (idx >= 0) thirdparties.value[idx] = { ...updated };
    addTrace(
      traceKey('cm2-op-thirdparty', t.id),
      '第三方准入审批通过',
      `${t.name} · ${updated.approvedAt} · ${updated.approvedBy}`
    );
    toastOk(`${t.name} 准入审批通过（${updated.approvedAt}，审批人：${updated.approvedBy}）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- CAPA ----------------

async function verifyCapa(c: Cpa, valid: boolean): Promise<void> {
  try {
    await cm2CoreApi.operation.capaVerify(c.id, valid);
    addTrace(traceKey('cm2-op-capa', c.id), valid ? 'CAPA 验证有效并关闭' : 'CAPA 验证无效退回重开', c.problem);
    toastOk(valid ? '验证有效，CAPA 已关闭' : '验证无效，已退回重开');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const capaStatusMap: Record<Cpa['status'], 'green' | 'info' | 'yellow' | 'red'> = {
  开放: 'yellow',
  验证中: 'info',
  已关闭: 'green',
  重开: 'red'
};

const overdueText = (deadline: string, overdue: boolean): string => {
  if (overdue) return '已到期需完成';
  const left = (new Date(deadline).getTime() - Date.now()) / 3600000;
  return `剩余 ${Math.max(0, Math.round(left))} 小时`;
};

const evalAvg = computed(() => {
  if (!evalElements.value.length) return 0;
  return Math.round((evalElements.value.reduce((a, b) => a + b.score, 0) / evalElements.value.length) * 10) / 10;
});

function requiredTag(t: TrainPlan) {
  return h(LightTag, { tone: t.required ? 'red' : 'neutral', text: t.required ? '必修' : '选修' });
}

function urgencyTone(u: Consult['urgency']): 'red' | 'yellow' | 'neutral' {
  if (u === '紧急') return 'red';
  if (u === '一般') return 'yellow';
  return 'neutral';
}

function ddStatusTone(s: Thirdparty['ddStatus']): 'green' | 'yellow' | 'red' {
  if (s === '已完成') return 'green';
  if (s === '进行中') return 'yellow';
  return 'red';
}

const trainPlanColumns = [
  { title: '课程', key: 'name', minWidth: 180 },
  { title: '分层', key: 'layer', width: 100 },
  { title: '形式', key: 'form', width: 100 },
  { title: '必修', key: 'required', width: 80, render: (r: TrainPlan) => requiredTag(r) },
  { title: '计划日期', key: 'date', width: 120, render: (r: TrainPlan) => h('span', { class: 'mono' }, r.date) },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: TrainPlan) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('trainPlan', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('trainPlan', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('trainPlan', r.id, r.name) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除培训计划「${r.name}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const trainRecordColumns = [
  { title: '课程', key: 'topic', minWidth: 180 },
  { title: '受众', key: 'audience', width: 140 },
  { title: '参训', key: 'attend', width: 100, render: (r: TrainRecord) => `${r.attend}/${r.total}` },
  {
    title: '通过率',
    key: 'passRate',
    width: 180,
    render: (r: TrainRecord) => h(RiskBar, { value: r.passRate, max: 100 })
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: TrainRecord) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('trainRecord', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('trainRecord', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('trainRecord', r.id, r.topic) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除培训记录「${r.topic}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const retrainColumns = [
  {
    title: '触发类型',
    key: 'trigger',
    width: 120,
    render: (r: RetrainTask) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.overdue ? 'error' : 'default' }, () => r.trigger)
  },
  { title: '培训主题', key: 'topic', minWidth: 200 },
  { title: '到期', key: 'deadline', width: 130, render: (r: RetrainTask) => h('span', { class: 'mono' }, r.deadline) },
  {
    title: '状态',
    key: 'status',
    width: 180,
    render: (r: RetrainTask) =>
      h(LightTag, { tone: r.overdue ? 'red' : 'yellow', text: overdueText(r.deadline, r.overdue) })
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: RetrainTask) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('retrain', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('retrain', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('retrain', r.id, r.topic) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除再培训任务「${r.topic}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const consultColumns = [
  { title: '编号', key: 'no', width: 120, render: (r: Consult) => h('span', { class: 'mono' }, r.no) },
  { title: '咨询事项', key: 'topic', minWidth: 200 },
  {
    title: '紧急度',
    key: 'urgency',
    width: 90,
    render: (r: Consult) => h(LightTag, { tone: urgencyTone(r.urgency), text: r.urgency })
  },
  { title: '提交时间', key: 'submitAt', width: 150, render: (r: Consult) => h('span', { class: 'mono' }, r.submitAt) },
  {
    title: 'SLA',
    key: 'sla',
    width: 120,
    render: (r: Consult) => {
      const s = sla(r);
      return h(LightTag, { tone: s.tone, text: s.text });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Consult) => h(LightTag, { tone: r.status === '已答复' ? 'green' : 'yellow', text: r.status })
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (r: Consult) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openConsult(r) }, () =>
          r.status === '已答复' ? '查看/追加答复' : '答复'
        ),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('consult', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('consult', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('consult', r.id, r.no) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除咨询工单「${r.no}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const whistleColumns = [
  { title: '编号', key: 'code', width: 140, render: (r: Whistle) => h('span', { class: 'mono' }, r.code) },
  { title: '类别', key: 'category', width: 120 },
  {
    title: '匿名',
    key: 'anonymous',
    width: 110,
    render: (r: Whistle) =>
      h(LightTag, { tone: r.anonymous ? 'neutral' : 'info', text: r.anonymous ? '匿名' : '实名(受控)' })
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Whistle) => h(LightTag, { tone: whistleStatusMap[r.status], text: r.status })
  },
  {
    title: '受理日期',
    key: 'acceptDate',
    width: 130,
    render: (r: Whistle) => h('span', { class: 'mono' }, r.acceptDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    fixed: 'right' as const,
    render: (r: Whistle) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openWhistle(r) }, () => '详情/办理'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('whistle', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => deleteWhistle(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '作废'),
            default: () => `确认作废举报工单「${r.code}」？作废后列表不再展示，仅影响演示内存数据。`
          }
        )
      ])
  }
];

const thirdpartyColumns = [
  { title: '第三方', key: 'name', minWidth: 160 },
  { title: '类型', key: 'type', width: 110 },
  { title: '国别', key: 'country', width: 90 },
  {
    title: '风险等级',
    key: 'riskLevel',
    width: 100,
    render: (r: Thirdparty) => h(LightTag, { tone: riskTone(r.riskLevel), text: r.riskLevel })
  },
  {
    title: '尽调状态',
    key: 'ddStatus',
    width: 100,
    render: (r: Thirdparty) => h(LightTag, { tone: ddStatusTone(r.ddStatus), text: r.ddStatus })
  },
  {
    title: '承诺函',
    key: 'promiseSigned',
    width: 100,
    render: (r: Thirdparty) =>
      h(LightTag, { tone: r.promiseSigned ? 'green' : 'red', text: r.promiseSigned ? '已签署' : '未签署' })
  },
  {
    title: '缺项',
    key: 'missing',
    minWidth: 140,
    render: (r: Thirdparty) =>
      h(
        'div',
        { class: 'chip-cell' },
        r.missing.length
          ? r.missing.map(m => h('span', { class: 'missing-chip' }, m))
          : [h('span', { class: 'sub' }, '—')]
      )
  },
  {
    title: '准入审批',
    key: 'approved',
    width: 150,
    render: (r: Thirdparty) =>
      r.approved
        ? h('span', { class: 'sub' }, `已批准 ${r.approvedAt || ''}`)
        : h(LightTag, { tone: 'yellow', text: '待审批' })
  },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (r: Thirdparty) => {
      const nodes = [];
      if (!r.promiseSigned) {
        nodes.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => togglePromise(r) }, () => '补承诺函')
        );
      }
      if (r.ddStatus !== '已完成') {
        nodes.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => completeDd(r) }, () => '完成尽调')
        );
      }
      if (r.approved) {
        nodes.push(h(NButton, { text: true, size: 'tiny', disabled: true }, () => '已审批'));
      } else {
        const blocked = r.missing.length > 0 || !r.promiseSigned;
        nodes.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => approveThirdparty(r), disabled: blocked },
            {
              trigger: () =>
                h(
                  NButton,
                  { text: true, type: blocked ? 'default' : 'primary', size: 'tiny', disabled: blocked },
                  () => (blocked ? '条件未齐' : '审批通过')
                ),
              default: () => `确认批准「${r.name}」准入？审批将写入留痕（审批人/时间）。`
            }
          )
        );
      }
      nodes.push(
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('thirdparty', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        )
      );
      nodes.push(
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('thirdparty', r.id) },
          () => '轨迹'
        )
      );
      nodes.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('thirdparty', r.id, r.name) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除第三方「${r.name}」？仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops ops-wrap' }, nodes);
    }
  }
];

const appraiseColumns = [
  { title: '指标', key: 'indicator', minWidth: 200 },
  { title: '得分', key: 'score', width: 200, render: (r: Appraise) => h(RiskBar, { value: r.score, max: 100 }) },
  {
    title: '等级',
    key: 'grade',
    width: 100,
    render: (r: Appraise) => h(NTag, { size: 'tiny', bordered: false }, () => r.grade)
  },
  { title: '结果运用', key: 'application', minWidth: 200 },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: Appraise) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('appraise', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('appraise', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('appraise', r.id, r.indicator) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除考核记录「${r.indicator}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const capaColumns = [
  { title: '问题', key: 'problem', minWidth: 180 },
  { title: '纠正措施', key: 'corrective', minWidth: 180 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Cpa) => h(LightTag, { tone: capaStatusMap[r.status], text: r.status })
  },
  {
    title: '验证结果',
    key: 'verifyResult',
    width: 160,
    render: (r: Cpa) => h('span', { class: 'ellipsis' }, r.verifyResult || '待验证')
  },
  { title: '重开次数', key: 'reopenCount', width: 90 },
  {
    title: '操作',
    key: 'ops',
    width: 300,
    fixed: 'right' as const,
    render: (r: Cpa) =>
      h('div', { class: 'ops ops-wrap' }, [
        h(
          NPopconfirm,
          { onPositiveClick: () => verifyCapa(r, true) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'primary' }, () => '验证有效'),
            default: () => `确认「${r.problem}」整改措施验证有效并关闭 CAPA？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => verifyCapa(r, false) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'warning' }, () => '验证无效'),
            default: () => `确认验证无效？该 CAPA 将退回重开并累计重开次数。`
          }
        ),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openEdit('capa', r as unknown as Record<string, unknown>)
          },
          () => '编辑'
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('capa', r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEntity('capa', r.id, r.problem) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除 CAPA「${r.problem}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const actionColumns = [
  { title: '行动项', key: 'item', minWidth: 220 },
  { title: '责任人', key: 'owner', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ReviewAction) => h(LightTag, { tone: r.status === '进行中' ? 'info' : 'green', text: r.status })
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    fixed: 'right' as const,
    render: (r: ReviewAction) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => cycleAction(r) }, () =>
          r.status === '进行中' ? '标记完成' : '重新打开'
        ),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openTrace('meeting', r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAction(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除行动项「${r.item}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="合规运行管理" desc="培训、咨询举报、第三方、考核、体系评价、CAPA 与评审文化">
    <PageAiAdvice page-key="cm2/operation" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportOperationLedger">导出台账（Markdown）</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs type="line">
        <!-- 培训 -->
        <NTabPane name="train" tab="培训">
          <div class="two-col">
            <PanelCard title="培训计划">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate('trainPlan')">新增计划</NButton>
              </template>
              <NDataTable
                class="dt"
                :columns="trainPlanColumns"
                :data="trainPlans"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: TrainPlan) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无培训计划" size="small">
                    <template #extra>
                      <NButton size="small" type="primary" @click="openCreate('trainPlan')">新增培训计划</NButton>
                    </template>
                  </NEmpty>
                </template>
              </NDataTable>
            </PanelCard>
            <PanelCard title="培训记录与通过率">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate('trainRecord')">登记记录</NButton>
              </template>
              <NDataTable
                class="dt"
                :columns="trainRecordColumns"
                :data="trainRecords"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: TrainRecord) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无培训记录" size="small">
                    <template #extra>
                      <NButton size="small" type="primary" @click="openCreate('trainRecord')">登记培训记录</NButton>
                    </template>
                  </NEmpty>
                </template>
              </NDataTable>
            </PanelCard>
          </div>
          <PanelCard title="再培训触发任务" extra="制度更新 / 违规事件 / 岗位调整等触发">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('retrain')">新增任务</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="retrainColumns"
              :data="retrainTasks"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: RetrainTask) => r.id"
              :row-class-name="(r: RetrainTask) => (r.overdue ? 'overdue-row' : '')"
            >
              <template #empty>
                <NEmpty description="暂无再培训任务" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate('retrain')">新增再培训任务</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 咨询与举报 -->
        <NTabPane name="consult" tab="咨询与举报">
          <PanelCard title="合规咨询" extra="紧急度与 SLA 倒计时">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('consult')">登记咨询</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="consultColumns"
              :data="consults"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Consult) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无咨询记录" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate('consult')">登记合规咨询</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="合规举报" extra="举报人身份受保护，工单仅以去标识编号呈现">
            <NDataTable
              class="dt"
              :columns="whistleColumns"
              :data="whistles"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Whistle) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无举报工单（举报工单由受理渠道同步，演示态可在后台接入后维护）" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 第三方与境外 -->
        <NTabPane name="third" tab="第三方与境外">
          <PanelCard title="第三方清单" extra="高风险准入须完成尽调并签署承诺函">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('thirdparty')">新增第三方</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="thirdpartyColumns"
              :data="thirdparties"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Thirdparty) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无第三方记录" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate('thirdparty')">新增第三方</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="境外项目">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('abroad')">新增项目</NButton>
            </template>
            <NEmpty v-if="!abroadProjects.length" description="暂无境外项目" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate('abroad')">新增境外项目</NButton>
              </template>
            </NEmpty>
            <div v-else class="proj-grid">
              <div v-for="p in abroadProjects" :key="p.id" class="proj-card">
                <div class="proj-name">{{ p.name }}</div>
                <div class="proj-meta">{{ p.country }}</div>
                <div class="proj-ops">
                  <LightTag tone="info" :text="p.reviewStatus" />
                  <NSelect
                    :value="p.reviewStatus"
                    size="tiny"
                    class="proj-select"
                    :options="['待审查', '审查中', '审查通过', '审查退回'].map(v => ({ label: v, value: v }))"
                    @update:value="(v: string) => setAbroadStatus(p, v)"
                  />
                  <NButton size="tiny" text type="primary" @click="openTrace('abroad', p.id)">轨迹</NButton>
                  <NPopconfirm @positive-click="deleteAbroad(p)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    确认删除该境外项目？仅影响演示内存数据。
                  </NPopconfirm>
                </div>
              </div>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 考核与汇报 -->
        <NTabPane name="appraise" tab="考核与汇报">
          <PanelCard title="合规考核">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('appraise')">新增考核</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="appraiseColumns"
              :data="appraises"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Appraise) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无考核记录" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate('appraise')">新增考核记录</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="合规汇报记录" :extra="`体系评价均分 ${evalAvg} 分`">
            <div class="report-block">
              <div class="rb-title">
                管理评审输入
                <span class="rb-add">
                  <NInput v-model:value="inputDraft" size="tiny" placeholder="新增输入项" class="rb-input" />
                  <NButton size="tiny" type="primary" @click="addMeetingLine('inputs')">添加</NButton>
                </span>
              </div>
              <ul class="rb-list">
                <li v-for="(x, i) in reviewMeeting.inputs" :key="`in-${i}`" class="rb-li">
                  <span>{{ x }}</span>
                  <NButton size="tiny" text type="error" @click="removeMeetingLine('inputs', i)">移除</NButton>
                </li>
              </ul>
              <NEmpty v-if="!reviewMeeting.inputs.length" description="暂无评审输入" size="small" />
            </div>
            <div class="report-block">
              <div class="rb-title">
                评审输出
                <span class="rb-add">
                  <NInput v-model:value="outputDraft" size="tiny" placeholder="新增输出项" class="rb-input" />
                  <NButton size="tiny" type="primary" @click="addMeetingLine('outputs')">添加</NButton>
                </span>
              </div>
              <ul class="rb-list">
                <li v-for="(x, i) in reviewMeeting.outputs" :key="`out-${i}`" class="rb-li">
                  <span>{{ x }}</span>
                  <NButton size="tiny" text type="error" @click="removeMeetingLine('outputs', i)">移除</NButton>
                </li>
              </ul>
              <NEmpty v-if="!reviewMeeting.outputs.length" description="暂无评审输出" size="small" />
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 体系评价与 CAPA -->
        <NTabPane name="capa" tab="体系评价与 CAPA">
          <PanelCard title="ISO 19600 要素评分" :extra="`均分 ${evalAvg} 分`">
            <div class="eval-add">
              <NInput v-model:value="evalDraft.code" size="tiny" placeholder="编码，如 E7" class="eval-code-input" />
              <NInput v-model:value="evalDraft.name" size="tiny" placeholder="要素名称" class="eval-name-input" />
              <NInputNumber v-model:value="evalDraft.score" size="tiny" :min="0" :max="100" class="eval-score-input" />
              <NButton size="tiny" type="primary" @click="addEvalElement">新增要素</NButton>
            </div>
            <NEmpty v-if="!evalElements.length" description="暂无要素评分，请先新增评价要素" size="small" />
            <div v-for="e in evalElements" :key="e.code" class="eval-row">
              <div class="eval-head">
                <span class="eval-code mono">{{ e.code }}</span>
                <span class="eval-name">{{ e.name }}</span>
                <span class="eval-ops">
                  <NInputNumber
                    :value="e.score"
                    size="tiny"
                    :min="0"
                    :max="100"
                    class="eval-score-input"
                    @update:value="(v: number | null) => updateEvalScore(e, v)"
                  />
                  <NButton size="tiny" text type="error" @click="deleteEvalElement(e)">删除</NButton>
                </span>
              </div>
              <RiskBar :value="e.score" :max="100" />
            </div>
          </PanelCard>
          <PanelCard title="CAPA 闭环跟踪" extra="验证有效关闭；无效重开并累计次数">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCreate('capa')">新增 CAPA</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="capaColumns"
              :data="capas"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Cpa) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无 CAPA 记录" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="openCreate('capa')">新增纠正预防措施</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 评审与文化 -->
        <NTabPane name="review" tab="评审与文化">
          <PanelCard title="管理评审行动项">
            <div class="action-add">
              <NInput
                v-model:value="actionDraft.item"
                size="small"
                placeholder="行动项内容"
                class="action-item-input"
              />
              <NInput
                v-model:value="actionDraft.owner"
                size="small"
                placeholder="责任人/部门"
                class="action-owner-input"
              />
              <NButton size="small" type="primary" @click="addAction">新增行动项</NButton>
            </div>
            <NDataTable
              class="dt"
              :columns="actionColumns"
              :data="reviewMeeting.actions"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: ReviewAction) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无行动项，请在上方新增" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="合规文化计划">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openCultureEdit">编辑计划</NButton>
            </template>
            <NEmpty v-if="!culturePlan" description="暂无文化建设计划，点击右上角编辑维护" size="small" />
            <p v-else class="culture-text">{{ culturePlan }}</p>
          </PanelCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 咨询答复抽屉 -->
    <NDrawer v-model:show="consultDrawer.show" :width="520" placement="right">
      <NDrawerContent v-if="consultDrawer.item" :title="`咨询答复 · ${consultDrawer.item.no}`" closable>
        <div class="d-meta">
          <span>{{ consultDrawer.item.topic }}</span>
          <span class="mono">承办：{{ consultDrawer.item.dept }}</span>
        </div>
        <div class="form-block">
          <label>
            答复内容
            <i>*</i>
          </label>
          <NInput v-model:value="consultDrawer.reply" type="textarea" :rows="4" size="small" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="consultDrawer.show = false">取消</NButton>
            <NPopconfirm @positive-click="saveReply">
              <template #trigger>
                <NButton size="small" type="primary">提交答复</NButton>
              </template>
              确认提交该咨询答复？提交后工单状态将变更为「已答复」。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 举报详情抽屉（身份受保护，不显示举报人信息） -->
    <NDrawer v-model:show="whistleDrawer.show" :width="560" placement="right">
      <NDrawerContent v-if="whistleDrawer.item" :title="`举报工单 · ${whistleDrawer.item.code}`" closable>
        <div class="protected-strip">举报人身份受保护；非调查角色不可见任何身份信息。</div>
        <div class="d-meta">
          <NTag size="tiny" :bordered="false">{{ whistleDrawer.item.category }}</NTag>
          <LightTag :tone="whistleStatusMap[whistleDrawer.item.status]" :text="whistleDrawer.item.status" />
          <span>阶段：{{ whistleDrawer.item.stage }}</span>
          <span class="mono">受理 {{ whistleDrawer.item.acceptDate }}</span>
        </div>
        <div class="form-block">
          <label>调查方案</label>
          <NInput
            v-model:value="whistleForm.plan"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="受理后填写调查范围、方式与人员安排"
          />
        </div>
        <div class="form-block">
          <label>调查结论</label>
          <NInput
            v-model:value="whistleForm.conclusion"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="办结前必须形成调查结论"
          />
        </div>
        <div class="form-block">
          <label>处理与反馈</label>
          <NInput
            v-model:value="whistleForm.feedback"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="处理措施、整改与向举报人反馈口径（不泄露举报人信息）"
          />
        </div>
        <template #footer>
          <div class="m-foot whistle-foot">
            <NButton size="small" @click="whistleDrawer.show = false">关闭</NButton>
            <NButton size="small" @click="openTrace('whistle', whistleDrawer.item.id)">操作轨迹</NButton>
            <NPopconfirm v-if="whistleDrawer.item.status === '待受理'" @positive-click="acceptWhistle">
              <template #trigger>
                <NButton size="small" type="warning">受理并启动调查</NButton>
              </template>
              确认受理该举报工单并进入调查中？需先填写调查方案。
            </NPopconfirm>
            <NPopconfirm v-if="whistleDrawer.item.status === '调查中'" @positive-click="closeWhistle">
              <template #trigger>
                <NButton size="small" type="primary">办结并反馈</NButton>
              </template>
              确认办结？办结需填写调查结论与处理反馈，操作将留痕。
            </NPopconfirm>
            <NButton v-if="whistleDrawer.item.status === '已办结'" size="small" disabled>已办结</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      :title="modalTitle"
      :fields="modalFields"
      :row="editingRow"
      :width="720"
      @save="saveModal"
    />

    <NModal v-model:show="cultureShow" preset="card" title="编辑合规文化计划" :style="modalWidthStyle">
      <NInput
        v-model:value="cultureDraft"
        type="textarea"
        :rows="8"
        placeholder="填写年度合规文化建设计划：宣贯培训、合规月、案例警示、考核激励等"
      />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="cultureShow = false">取消</NButton>
          <NButton size="small" type="primary" @click="saveCulture">保存</NButton>
        </div>
      </template>
    </NModal>

    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="合规运行操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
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
.dt :deep(.overdue-row .n-data-table-td) {
  color: rgb(var(--error-color));
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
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
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.ops-wrap) {
  flex-wrap: wrap;
  row-gap: 4px;
  white-space: normal;
}
.proj-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.proj-select {
  width: 110px;
}
.eval-add {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.eval-code-input {
  width: 90px;
}
.eval-name-input {
  flex: 1;
  min-width: 160px;
}
.eval-score-input {
  width: 96px;
}
.eval-head {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 6px;
}
.eval-ops {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.action-add {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.action-item-input {
  flex: 1;
}
.action-owner-input {
  width: 180px;
}
.rb-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.rb-add {
  display: flex;
  gap: 6px;
  align-items: center;
  font-weight: 400;
}
.rb-input {
  width: 220px;
}
.rb-li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.whistle-foot {
  flex-wrap: wrap;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.chip-cell) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.dt :deep(.missing-chip) {
  display: inline-block;
  margin: 0 4px 4px 0;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--error-color) / 0.1);
  color: rgb(var(--error-color));
  font-size: 11px;
}
.proj-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.proj-card {
  padding: 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.proj-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.proj-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.eval-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.eval-row:last-child {
  border-bottom: 0;
}
.eval-head {
  display: flex;
  gap: 10px;
  margin-bottom: 6px;
}
.eval-code {
  color: var(--pv-muted);
  min-width: 56px;
}
.eval-name {
  font-size: 12px;
  color: var(--pv-text-2);
}
.report-block {
  margin-bottom: 12px;
}
.rb-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.rb-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.culture-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.plain {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.protected-strip {
  padding: 10px 12px;
  border: 1px solid rgb(var(--info-color) / 0.4);
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--info-color) / 0.08);
  color: var(--pv-text-2);
  font-size: 12px;
  margin-bottom: 12px;
  line-height: 1.6;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}
@media (max-width: 1280px) {
  .two-col,
  .proj-grid {
    grid-template-columns: 1fr;
  }
}
</style>
