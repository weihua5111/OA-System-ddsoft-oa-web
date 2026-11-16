<script setup lang="ts">
// 20261116-chenweihua：面试（P3 Task 5，FR-REC-04）。轮次配置（1-3，同候选人同职位轮次去重防重复排期）/
// 面试官指派（员工 select）/时间地点（date+HH:mm 合成 DTO time 串）；评价表（维度评分 0-100 门+评语）
// 登记即完成面试；状态机 scheduled→done→passed/failed 为页面状态门（HrInterview 非 HrDocBase，
// docTransition 状态集不适用）：done 由评价登记驱动，pass/fail 走 REC_EDIT（审批预留，将来 Flowable
// 回调替换入口）；评价与结果均沉淀候选人时间线（logChange entity=candidate，sourceDoc=面试 id）；
// 仅 scheduled 可编辑/可删除/可登记评价。排期/评价弹窗超 500 行拆为两个子组件（表单+基础字段门），
// 去重/状态门/权限门/写入仍在本页统一执掌（口径唯一）。
// 依赖：demo/store、demo/source、core/perms、共享组件、两个弹窗子组件。被依赖：/hr/recruit/interview 路由。
// 约束：页面级 REC_VIEW 守卫；R31 写入口独立复核 hrCan；R29 授权收回即关闭残留弹窗；R44 in-flight 守卫；
// syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成挂 editing 模型，失败重试复用。
import { computed, ref, watch } from 'vue';
import type { HrInterview } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from '../core/perms';
import InterviewEvalModal from './interview-eval-modal.vue';
import InterviewScheduleModal from './interview-schedule-modal.vue';

const canView = computed(() => hrCan(HR_PERMS.REC_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.REC_EDIT));

const candidateMap = computed(() => new Map(hdb.candidates.map(c => [c.id, c])));
const postingMap = computed(() => new Map(hdb.jobPostings.map(p => [p.id, p])));
const employeeMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const STATUS_TEXT: Record<HrInterview['status'], string> = {
  scheduled: '已排期',
  done: '已完成',
  passed: '已通过',
  failed: '未通过'
};
// 页面状态门：done 只能由评价登记（saveEval）进入；passed/failed 终态。
const INTERVIEW_TRANSITIONS: Record<HrInterview['status'], Partial<Record<'pass' | 'fail', HrInterview['status']>>> = {
  scheduled: {},
  done: { pass: 'passed', fail: 'failed' },
  passed: {},
  failed: {}
};
function candidateName(id: string): string {
  return candidateMap.value.get(id)?.name ?? id;
}
function avgScore(scores: { score: number }[]): number {
  if (!scores.length) return 0;
  return Math.round((scores.reduce((s, x) => s + x.score, 0) / scores.length) * 10) / 10;
}
// 派生展示行（名称/轮次/状态文案/均分不落库）。
const interviewRows = computed(() =>
  hdb.interviews.map(iv => ({
    ...iv,
    candidateName: candidateName(iv.candidateId),
    postingTitle: postingMap.value.get(iv.postingId)?.title ?? iv.postingId,
    roundText: `第${iv.round}轮`,
    interviewerName: employeeMap.value.get(iv.interviewerId)?.name ?? iv.interviewerId,
    statusText: STATUS_TEXT[iv.status],
    scoreText: iv.scores.length ? String(avgScore(iv.scores)) : '—'
  }))
);
const columns = [
  { key: 'candidateName', title: '候选人', width: 110 },
  { key: 'postingTitle', title: '职位', width: 140 },
  { key: 'roundText', title: '轮次', width: 80 },
  { key: 'interviewerName', title: '面试官', width: 100 },
  { key: 'time', title: '时间', width: 160 },
  { key: 'location', title: '地点', width: 120 },
  { key: 'statusText', title: '状态', width: 90 },
  { key: 'scoreText', title: '均分', width: 70 }
];

const formRef = ref<InstanceType<typeof InterviewScheduleModal>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('IV'),
    candidateId: null,
    postingId: null,
    round: null,
    interviewerId: null,
    date: '',
    clock: '10:00',
    location: ''
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；仅 scheduled 可编辑。
  const src = hdb.interviews.find(iv => iv.id === row.id);
  if (!src) return;
  if (src.status !== 'scheduled') {
    pushToast('error', '仅已排期面试可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    candidateId: src.candidateId,
    postingId: src.postingId,
    round: src.round,
    interviewerId: src.interviewerId,
    date: src.time.slice(0, 10),
    clock: src.time.slice(11, 16),
    location: src.location
  };
}
// 写入逐笔成功判定（leave-balance 先例）：成功回填必整体替换数组（reloadDataset），
// 以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 写前数据门：同候选人同职位轮次去重（编辑排除自身）+真源重解析+scheduled 状态门（R32 先于 backendWrite）。
// 基础字段门由 InterviewScheduleModal.validate 承载，写入口统一复核。
function resolveInterview(model: Record<string, any>): HrInterview | string {
  const round = Number(model.round);
  const dup = hdb.interviews.some(
    iv =>
      iv.id !== editingId.value &&
      iv.candidateId === model.candidateId &&
      iv.postingId === model.postingId &&
      iv.round === round
  );
  if (dup) return `该候选人已存在此职位第${round}轮面试`;
  const src = editingId.value ? hdb.interviews.find(iv => iv.id === editingId.value) : undefined;
  if (editingId.value && !src) return '面试不存在或已被删除';
  if (src && src.status !== 'scheduled') return '仅已排期面试可编辑';
  return {
    id: editingId.value ?? model.id,
    candidateId: model.candidateId,
    postingId: model.postingId,
    round,
    interviewerId: model.interviewerId,
    time: `${model.date} ${model.clock}:00`,
    location: String(model.location).trim(),
    status: 'scheduled',
    scores: src?.scores ?? [],
    comment: src?.comment ?? ''
  };
}
function interviewSnapshot(iv: HrInterview): string {
  const interviewer = employeeMap.value.get(iv.interviewerId)?.name ?? iv.interviewerId;
  const posting = postingMap.value.get(iv.postingId)?.title ?? iv.postingId;
  return `${candidateName(iv.candidateId)}/${posting}/第${iv.round}轮/${iv.time}/${interviewer}`;
}
// 评价/结果沉淀候选人时间线：entity=candidate + sourceDoc=面试 id，档案时间线按单据回放。
function logCandidateTimeline(iv: HrInterview, field: string, text: string) {
  logChange({
    entity: 'candidate',
    entityId: iv.candidateId,
    entityName: candidateName(iv.candidateId),
    field,
    before: '',
    after: text,
    sourceDoc: iv.id
  });
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveInterview() {
  if (writing) {
    pushToast('error', '面试写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('IV');
  const draft = resolveInterview(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.interviews.find(iv => iv.id === draft.id) : undefined;
  const before = src ? interviewSnapshot(src) : '';
  writing = true;
  try {
    const beforeInterviews = hdb.interviews;
    const handled = await backendWrite(hdb.interviews, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforeInterviews, hdb.interviews)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.interviews.push(draft);
      logChange({
        entity: 'interview',
        entityId: draft.id,
        entityName: `${candidateName(draft.candidateId)}/第${draft.round}轮`,
        field: isEdit ? '编辑' : '新增',
        before,
        after: interviewSnapshot(draft)
      });
      pushToast('success', isEdit ? '面试安排已更新' : '面试已排期');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}

const evalFormRef = ref<InstanceType<typeof InterviewEvalModal>>();
const evalTarget = ref<string | null>(null);
const evalModel = ref<Record<string, any> | null>(null);
// R29：编辑权收回即关闭残留排期/评价弹窗（列表查看属 REC_VIEW，不收）。
watch(canEdit, v => {
  if (!v) {
    editing.value = null;
    evalTarget.value = null;
    evalModel.value = null;
  }
});
function onEvalUpdate(v: Record<string, any> | null) {
  evalModel.value = v;
  if (!v) evalTarget.value = null;
}
function openEval(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.interviews.find(iv => iv.id === row.id);
  if (!src) return;
  if (src.status !== 'scheduled') {
    pushToast('error', '仅已排期面试可登记评价');
    return;
  }
  evalTarget.value = src.id;
  evalModel.value = { scores: [], comment: '' };
}
// 评价数据门（维度/得分/评语）由 InterviewEvalModal.validate 承载，写入口在此统一复核。
async function saveEval() {
  if (writing) {
    pushToast('error', '面试写入进行中');
    return;
  }
  // R31：评价登记也是写入口，独立复核。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const model = evalModel.value;
  if (!model || !evalFormRef.value?.validate()) return;
  const src = hdb.interviews.find(iv => iv.id === evalTarget.value);
  if (!src) {
    pushToast('error', '面试不存在或已被删除');
    return;
  }
  // R32：状态门先于 backendWrite，残留弹窗对已流转面试不得二次登记。
  if (src.status !== 'scheduled') {
    pushToast('error', '仅已排期面试可登记评价');
    return;
  }
  const payload: HrInterview = {
    ...src,
    scores: (model.scores as any[]).map(r => ({ dimension: String(r.dimension).trim(), score: r.score })),
    comment: String(model.comment).trim(),
    status: 'done'
  };
  writing = true;
  try {
    const beforeInterviews = hdb.interviews;
    const handled = await backendWrite(hdb.interviews, 'update', payload);
    if (syncFailed(handled, beforeInterviews, hdb.interviews)) return;
    if (!handled) {
      Object.assign(src, payload);
      logChange({
        entity: 'interview',
        entityId: src.id,
        entityName: `${candidateName(src.candidateId)}/第${src.round}轮`,
        field: '状态',
        before: 'scheduled',
        after: 'done'
      });
      logCandidateTimeline(src, '面试评价', `第${src.round}轮均分${avgScore(payload.scores)}/${payload.comment}`);
      pushToast('success', '评价已登记，面试完成');
    }
    evalTarget.value = null;
    evalModel.value = null;
  } finally {
    writing = false;
  }
}
// 状态流转入口：pass/fail 走 REC_EDIT（审批预留）；状态门先于 backendWrite（R32），非法迁移不改状态。
async function interviewAction(row: { id: string }, action: 'pass' | 'fail') {
  if (writing) {
    pushToast('error', '面试写入进行中');
    return;
  }
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.interviews.find(iv => iv.id === row.id);
  if (!src) return;
  const next = INTERVIEW_TRANSITIONS[src.status][action];
  if (!next) {
    pushToast('error', `面试状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  writing = true;
  try {
    const beforeInterviews = hdb.interviews;
    const handled = await backendWrite(hdb.interviews, 'update', { ...src, status: next });
    if (syncFailed(handled, beforeInterviews, hdb.interviews)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'interview',
        entityId: src.id,
        entityName: `${candidateName(src.candidateId)}/第${src.round}轮`,
        field: '状态',
        before,
        after: next
      });
      logCandidateTimeline(src, '面试结果', `第${src.round}轮面试${next === 'passed' ? '通过' : '未通过'}`);
      pushToast('success', next === 'passed' ? '面试已通过' : '面试未通过');
    }
  } finally {
    writing = false;
  }
}
async function removeInterview(row: { id: string }) {
  if (writing) {
    pushToast('error', '面试写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.interviews.find(iv => iv.id === row.id);
  if (!src) return;
  if (src.status !== 'scheduled') {
    pushToast('error', '仅已排期面试可删除');
    return;
  }
  writing = true;
  try {
    const beforeInterviews = hdb.interviews;
    const handled = await backendWrite(hdb.interviews, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeInterviews, hdb.interviews)) return;
    if (handled) return;
    const idx = hdb.interviews.findIndex(iv => iv.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.interviews.splice(idx, 1);
    const snapshot = interviewSnapshot(removed);
    logChange({
      entity: 'interview',
      entityId: removed.id,
      entityName: `${candidateName(removed.candidateId)}/第${removed.round}轮`,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除面试 ${candidateName(removed.candidateId)}/第${removed.round}轮`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.REC_EDIT)) return;
      hdb.interviews.splice(Math.min(idx, hdb.interviews.length), 0, removed);
      logChange({
        entity: 'interview',
        entityId: removed.id,
        entityName: `${candidateName(removed.candidateId)}/第${removed.round}轮`,
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}

defineExpose({
  interviewRows,
  editing,
  editingId,
  evalTarget,
  evalModel,
  openCreate,
  openEdit,
  saveInterview,
  removeInterview,
  openEval,
  saveEval,
  interviewAction
});
</script>

<template>
  <HrPage title="面试管理">
    <template v-if="canView">
      <HrCrudTable
        :rows="interviewRows"
        :columns="columns"
        :search-keys="['candidateName', 'postingTitle', 'interviewerName', 'location']"
      >
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建面试</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="row.status === 'scheduled'" text size="small" type="primary" @click="openEdit(row)">
            编辑
          </NButton>
          <NButton v-if="row.status === 'scheduled'" text size="small" type="primary" @click="openEval(row)">
            登记评价
          </NButton>
          <NButton v-if="row.status === 'done'" text size="small" type="primary" @click="interviewAction(row, 'pass')">
            通过
          </NButton>
          <NButton v-if="row.status === 'done'" text size="small" type="warning" @click="interviewAction(row, 'fail')">
            未通过
          </NButton>
          <NPopconfirm
            v-if="row.status === 'scheduled'"
            positive-text="删除"
            @positive-click="() => removeInterview(row)"
          >
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除面试「{{ row.candidateName }}/{{ row.roundText }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <InterviewScheduleModal
        ref="formRef"
        v-model="editing"
        :title="editingId ? '编辑面试' : '新建面试'"
        @save="saveInterview"
      />
      <InterviewEvalModal
        ref="evalFormRef"
        :model-value="evalModel"
        @update:model-value="onEvalUpdate"
        @save="saveEval"
      />
    </template>
    <div v-else class="hr-interview__denied">
      <NEmpty description="无招聘查看权限（hr:rec:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-interview__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
