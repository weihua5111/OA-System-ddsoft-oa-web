<script setup lang="ts">
// 20261225-chenweihua：FE-W07-06 举报件详情。
// 路由参数 id 取工单编号；展示基本信息、流转时间轴、调查组、笔录与取证清单摘要、结论反馈表单；
// 未找到记录显示空态并提供返回工作台入口。数据出口：fraudCoreApi.ticket。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NDatePicker, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { FraudTicket, TicketStatus, TicketUrgency } from '../demo/ext/fraud-core';

defineOptions({ name: 'FraudTicketDetail' });

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const notFound = ref(false);
const err = ref('');
const ticket = ref<FraudTicket | null>(null);

const form = reactive({ conclusion: '', feedback: '' });
const saving = ref(false);

const STATUS_MAP: Record<TicketStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INITIAL: { label: '初核中', type: 'warning' },
    FILED: { label: '已立案', type: 'info' },
    INVESTIGATING: { label: '调查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    CLOSED: { label: '已办结', type: 'success' },
    REJECTED: { label: '已退回', type: 'error' }
  };

const URGENCY_MAP: Record<TicketUrgency, string> = {
  URGENT: '紧急',
  NORMAL: '普通',
  ROUTINE: '常规'
};

async function load(): Promise<void> {
  const id = String(route.params.id || '');
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    ticket.value = await fraudCoreApi.ticket.detail(id);
    form.conclusion = ticket.value.conclusion || '';
    form.feedback = ticket.value.feedback || '';
  } catch (e) {
    notFound.value = true;
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function backList(): void {
  router.push('/audit/fraud/ticket');
}

async function submitConclusion(): Promise<void> {
  if (!ticket.value) return;
  if (!form.conclusion.trim()) {
    toastError('请填写调查结论');
    return;
  }
  saving.value = true;
  try {
    await fraudCoreApi.ticket.conclude(ticket.value.id, form.conclusion, form.feedback);
    toastOk('结论已提交并反馈举报人');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

// ---------------- C07：受理 / 推进 / 编辑 / 导出 ----------------

const acceptModal = reactive({ show: false, saving: false, handler: '', dept: '' });
const editModal = reactive({
  show: false,
  saving: false,
  category: '',
  targetName: '',
  targetUnit: '',
  matter: '',
  urgency: 'NORMAL' as TicketUrgency,
  deadlineTs: null as number | null
});

const ADVANCE_LABEL: Partial<Record<TicketStatus, string>> = {
  ACCEPTED: '推进至初核',
  INITIAL: '推进至立案',
  FILED: '推进至调查',
  INVESTIGATING: '推进至反馈',
  FEEDBACK: '办结归档'
};

function dateStr(ts: number | null): string {
  return ts ? dayjs(ts).format('YYYY-MM-DD') : '';
}

function openAccept(): void {
  if (!ticket.value) return;
  acceptModal.handler = ticket.value.handler === '待分派' ? '' : ticket.value.handler;
  acceptModal.dept = ticket.value.dept;
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!ticket.value) return;
  if (!acceptModal.handler.trim()) {
    toastError('请填写承办人');
    return;
  }
  acceptModal.saving = true;
  try {
    await fraudCoreApi.ticket.accept(ticket.value.id, acceptModal.handler, acceptModal.dept);
    toastOk('工单已受理分派');
    acceptModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

async function advance(): Promise<void> {
  if (!ticket.value) return;
  try {
    const next = await fraudCoreApi.ticket.advance(ticket.value.id);
    toastOk(`已推进至「${STATUS_MAP[next].label}」，时间轴已追加`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openEdit(): void {
  if (!ticket.value) return;
  editModal.category = ticket.value.category;
  editModal.targetName = ticket.value.targetName;
  editModal.targetUnit = ticket.value.targetUnit;
  editModal.matter = ticket.value.matter;
  editModal.urgency = ticket.value.urgency;
  editModal.deadlineTs = ticket.value.deadline ? dayjs(ticket.value.deadline).valueOf() : null;
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!ticket.value) return;
  if (!editModal.category.trim()) {
    toastError('请填写举报分类');
    return;
  }
  if (!editModal.targetName.trim()) {
    toastError('请填写被举报对象');
    return;
  }
  if (!editModal.matter.trim()) {
    toastError('请填写举报事项');
    return;
  }
  editModal.saving = true;
  try {
    await fraudCoreApi.ticket.update(ticket.value.id, {
      category: editModal.category,
      targetName: editModal.targetName,
      targetUnit: editModal.targetUnit,
      matter: editModal.matter,
      urgency: editModal.urgency,
      deadline: dateStr(editModal.deadlineTs)
    });
    toastOk('工单信息已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

function exportTicket(): void {
  if (!ticket.value) return;
  const t = ticket.value;
  downloadCsv(
    `举报工单_${t.code}_${fileStamp()}.csv`,
    [
      '工单编号',
      '查询码',
      '分类',
      '被举报对象',
      '事发单位',
      '事项',
      '紧急度',
      '状态',
      '承办人',
      '部门',
      '受理日期',
      '时限',
      '结论',
      '反馈'
    ],
    [
      [
        t.code,
        t.queryCode,
        t.category,
        t.targetName,
        t.targetUnit,
        t.matter,
        URGENCY_MAP[t.urgency],
        STATUS_MAP[t.status].label,
        t.handler,
        t.dept,
        t.acceptDate,
        t.deadline,
        t.conclusion,
        t.feedback
      ]
    ]
  );
  toastOk('已导出工单（CSV）');
}

// ---------------- C07：核查组成员 / 笔录 / 证据子表维护 ----------------

const memberModal = reactive({ show: false, saving: false, name: '', role: '' });
const interviewModal = reactive({
  show: false,
  saving: false,
  person: '',
  dateTs: dayjs().startOf('day').valueOf() as number | null,
  summary: ''
});
const evidenceModal = reactive({
  show: false,
  saving: false,
  name: '',
  type: '书证',
  dateTs: dayjs().startOf('day').valueOf() as number | null
});
const EVIDENCE_TYPES = ['书证', '物证', '电子数据', '证人证言', '鉴定意见', '勘验笔录', '视听资料'].map(v => ({
  label: v,
  value: v
}));
const URGENCY_OPTIONS = (Object.keys(URGENCY_MAP) as TicketUrgency[]).map(v => ({
  label: URGENCY_MAP[v],
  value: v
}));

async function reload(): Promise<void> {
  await load();
}

function openMember(): void {
  memberModal.name = '';
  memberModal.role = '';
  memberModal.show = true;
}
async function submitMember(): Promise<void> {
  if (!ticket.value) return;
  if (!memberModal.name.trim()) {
    toastError('请填写成员姓名');
    return;
  }
  memberModal.saving = true;
  try {
    await fraudCoreApi.ticket.memberAdd(ticket.value.id, { name: memberModal.name, role: memberModal.role });
    toastOk('核查组成员已添加');
    memberModal.show = false;
    await reload();
  } catch (e) {
    toastError(e);
  } finally {
    memberModal.saving = false;
  }
}
async function removeMember(name: string): Promise<void> {
  if (!ticket.value) return;
  try {
    await fraudCoreApi.ticket.memberRemove(ticket.value.id, name);
    toastOk('成员已移除');
    await reload();
  } catch (e) {
    toastError(e);
  }
}

function openInterview(): void {
  interviewModal.person = '';
  interviewModal.summary = '';
  interviewModal.dateTs = dayjs().startOf('day').valueOf();
  interviewModal.show = true;
}
async function submitInterview(): Promise<void> {
  if (!ticket.value) return;
  if (!interviewModal.person.trim()) {
    toastError('请填写访谈对象');
    return;
  }
  if (!interviewModal.summary.trim()) {
    toastError('请填写访谈摘要');
    return;
  }
  interviewModal.saving = true;
  try {
    await fraudCoreApi.ticket.interviewAdd(ticket.value.id, {
      person: interviewModal.person,
      date: dateStr(interviewModal.dateTs),
      summary: interviewModal.summary
    });
    toastOk('访谈记录已新增');
    interviewModal.show = false;
    await reload();
  } catch (e) {
    toastError(e);
  } finally {
    interviewModal.saving = false;
  }
}
async function removeInterview(id: string): Promise<void> {
  if (!ticket.value) return;
  try {
    await fraudCoreApi.ticket.interviewRemove(ticket.value.id, id);
    toastOk('访谈记录已删除');
    await reload();
  } catch (e) {
    toastError(e);
  }
}

function openEvidence(): void {
  evidenceModal.name = '';
  evidenceModal.type = '书证';
  evidenceModal.dateTs = dayjs().startOf('day').valueOf();
  evidenceModal.show = true;
}
async function submitEvidence(): Promise<void> {
  if (!ticket.value) return;
  if (!evidenceModal.name.trim()) {
    toastError('请填写证据名称');
    return;
  }
  evidenceModal.saving = true;
  try {
    await fraudCoreApi.ticket.evidenceAdd(ticket.value.id, {
      name: evidenceModal.name,
      type: evidenceModal.type,
      date: dateStr(evidenceModal.dateTs)
    });
    toastOk('证据材料已登记');
    evidenceModal.show = false;
    await reload();
  } catch (e) {
    toastError(e);
  } finally {
    evidenceModal.saving = false;
  }
}
async function removeEvidence(id: string): Promise<void> {
  if (!ticket.value) return;
  try {
    await fraudCoreApi.ticket.evidenceRemove(ticket.value.id, id);
    toastOk('证据材料已移除');
    await reload();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 询问笔录表格列 ----------------

const interviewColumns = [
  {
    title: '笔录编号',
    key: 'id',
    width: 110,
    render: (iv: FraudTicket['interviews'][number]) => h('span', { class: 'mono' }, iv.id)
  },
  { title: '被访谈人', key: 'person', width: 130, render: (iv: FraudTicket['interviews'][number]) => iv.person },
  {
    title: '日期',
    key: 'date',
    width: 110,
    render: (iv: FraudTicket['interviews'][number]) => h('span', { class: 'num' }, iv.date)
  },
  {
    title: '摘要',
    key: 'summary',
    render: (iv: FraudTicket['interviews'][number]) => h('div', { class: 'ellipsis', title: iv.summary }, iv.summary)
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (iv: FraudTicket['interviews'][number]) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeInterview(iv.id) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => `确认删除「${iv.person}」的访谈记录？`
        }
      )
  }
];
</script>

<template>
  <AuditPage title="举报件详情" desc="举报线索基本信息、流转过程、调查组、笔录取证与结论反馈">
    <PageAiAdvice page-key="fraud/ticket/:id" />
    <template #actions>
      <NButton size="small" @click="backList">返回工作台</NButton>
      <NButton v-if="ticket" size="small" @click="exportTicket">导出工单</NButton>
      <NButton
        v-if="ticket && ticket.status !== 'CLOSED' && ticket.status !== 'REJECTED'"
        size="small"
        @click="openEdit"
      >
        编辑信息
      </NButton>
      <NButton v-if="ticket && ticket.status === 'PENDING'" size="small" type="primary" @click="openAccept">
        受理分派
      </NButton>
      <NPopconfirm v-if="ticket && ADVANCE_LABEL[ticket.status]" @positive-click="advance">
        <template #trigger>
          <NButton size="small" type="success">{{ ADVANCE_LABEL[ticket.status] }}</NButton>
        </template>
        确认推进工单到下一办理环节？流转将写入时间轴。
      </NPopconfirm>
    </template>

    <NSpin :show="loading">
      <div v-if="notFound" class="empty-box">
        <NEmpty size="small" description="未找到对应记录">
          <NButton size="small" type="primary" @click="backList">返回举报工作台</NButton>
        </NEmpty>
      </div>

      <template v-else-if="ticket">
        <PanelCard :title="`工单 ${ticket.code}`" :extra="`查询码 ${ticket.queryCode}`">
          <div class="head-row">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[ticket.status].type">
              {{ STATUS_MAP[ticket.status].label }}
            </NTag>
            <NTag size="small" :bordered="false">{{ ticket.category }}</NTag>
            <NTag size="small" :bordered="false">{{ URGENCY_MAP[ticket.urgency] }}</NTag>
          </div>
          <div class="d-grid">
            <div>
              <label>被举报对象</label>
              {{ ticket.targetName }}
            </div>
            <div>
              <label>事发单位</label>
              {{ ticket.targetUnit }}
            </div>
            <div>
              <label>举报人</label>
              {{ ticket.reporter }}
            </div>
            <div>
              <label>承办人</label>
              {{ ticket.handler }}
            </div>
            <div>
              <label>承办部门</label>
              {{ ticket.dept }}
            </div>
            <div>
              <label>办理时限</label>
              {{ ticket.deadline }}
            </div>
          </div>
          <div class="d-block">
            <label>举报事项</label>
            <p>{{ ticket.matter }}</p>
          </div>
          <div v-if="ticket.attachments.length" class="d-block">
            <label>附件材料</label>
            <div class="attach-list">
              <NTag v-for="a in ticket.attachments" :key="a.name" size="small" :bordered="false">
                {{ a.name }}（{{ a.size }}）
              </NTag>
            </div>
          </div>
          <div v-else class="d-block">
            <label>附件材料</label>
            <NEmpty size="small" description="暂无附件材料" />
          </div>
        </PanelCard>

        <PanelCard title="流转状态时间轴">
          <div v-if="ticket.timeline.length" class="timeline">
            <div v-for="(t, i) in ticket.timeline" :key="i" class="tl-item">
              <div class="tl-dot" :class="{ last: i === ticket.timeline.length - 1 }"></div>
              <div class="tl-body">
                <div class="tl-head">
                  <span class="tl-stage">{{ t.stage }}</span>
                  <span class="tl-time">{{ t.at }}</span>
                </div>
                <div class="tl-note">{{ t.note }}</div>
                <div class="tl-by">经办人：{{ t.by }}</div>
              </div>
            </div>
          </div>
          <NEmpty v-else size="small" description="暂无流转记录" />
        </PanelCard>

        <PanelCard title="调查组与取证情况">
          <div class="section-block">
            <div class="section-head">
              <label>调查组成员（{{ ticket.members.length }}）</label>
              <NButton size="tiny" type="primary" ghost @click="openMember">添加成员</NButton>
            </div>
            <div class="member-chips">
              <NTag
                v-for="m in ticket.members"
                :key="m.name"
                size="small"
                :bordered="false"
                closable
                @close="removeMember(m.name)"
              >
                {{ m.name }} · {{ m.role }}
              </NTag>
              <NEmpty v-if="!ticket.members.length" size="small" description="尚未指定调查组成员，可点击右上角添加" />
            </div>
          </div>

          <div class="section-block">
            <div class="section-head">
              <label>询问笔录（{{ ticket.interviews.length }}）</label>
              <NButton size="tiny" type="primary" ghost @click="openInterview">新增笔录</NButton>
            </div>
            <NDataTable
              class="dt"
              :columns="interviewColumns"
              :data="ticket.interviews"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="r => r.id"
            >
              <template #empty>
                <NEmpty size="small" description="暂无询问笔录">
                  <template #extra>
                    <NButton size="tiny" type="primary" @click="openInterview">新增笔录</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </div>

          <div class="section-block">
            <div class="section-head">
              <label>取证清单（{{ ticket.evidence.length }}）</label>
              <NButton size="tiny" type="primary" ghost @click="openEvidence">登记证据</NButton>
            </div>
            <div class="evidence-list">
              <div v-for="ev in ticket.evidence" :key="ev.id" class="evidence-row">
                <NTag size="tiny" :bordered="false">{{ ev.type }}</NTag>
                <span class="ev-name">{{ ev.name }}</span>
                <span class="ev-date">{{ ev.date }}</span>
                <NPopconfirm @positive-click="removeEvidence(ev.id)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">移除</NButton>
                  </template>
                  确认移除证据「{{ ev.name }}」？
                </NPopconfirm>
              </div>
              <NEmpty v-if="!ticket.evidence.length" description="暂无取证材料，可点击右上角登记" size="small" />
            </div>
          </div>
        </PanelCard>

        <PanelCard title="结论与反馈">
          <div class="form-grid">
            <div class="f-row span2">
              <label>
                调查结论
                <i>*</i>
              </label>
              <NInput
                v-model:value="form.conclusion"
                type="textarea"
                size="small"
                :rows="3"
                maxlength="600"
                placeholder="写明核查事实、是否构成违规及处理建议"
              />
            </div>
            <div class="f-row span2">
              <label>反馈意见</label>
              <NInput
                v-model:value="form.feedback"
                type="textarea"
                size="small"
                :rows="2"
                maxlength="300"
                placeholder="向举报人反馈的意见说明（可选）"
              />
            </div>
          </div>
          <div class="d-foot">
            <NPopconfirm @positive-click="submitConclusion">
              <template #trigger>
                <NButton size="small" type="primary" :loading="saving">提交结论</NButton>
              </template>
              确认提交调查结论并反馈举报人？提交后工单流转为「已反馈」，操作将写入流转时间轴。
            </NPopconfirm>
          </div>
        </PanelCard>
      </template>
    </NSpin>

    <!-- 受理分派 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="受理举报工单" style="width: 520px">
      <div class="form-grid">
        <div class="f-row">
          <label>承办部门</label>
          <NInput v-model:value="acceptModal.dept" size="small" />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            承办人
          </label>
          <NInput v-model:value="acceptModal.handler" size="small" placeholder="承办人姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">确认受理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 编辑工单基本信息 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑工单信息" style="width: 640px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            <i>*</i>
            举报分类
          </label>
          <NInput v-model:value="editModal.category" size="small" />
        </div>
        <div class="f-row">
          <label>紧急度</label>
          <NSelect v-model:value="editModal.urgency" size="small" :options="URGENCY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            被举报对象
          </label>
          <NInput v-model:value="editModal.targetName" size="small" />
        </div>
        <div class="f-row">
          <label>事发单位</label>
          <NInput v-model:value="editModal.targetUnit" size="small" />
        </div>
        <div class="f-row">
          <label>办理时限</label>
          <NDatePicker v-model:value="editModal.deadlineTs" type="date" size="small" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>
            <i>*</i>
            举报事项
          </label>
          <NInput v-model:value="editModal.matter" type="textarea" size="small" :rows="3" maxlength="600" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 添加核查组成员 -->
    <NModal v-model:show="memberModal.show" preset="card" title="添加核查组成员" style="width: 480px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            <i>*</i>
            姓名
          </label>
          <NInput v-model:value="memberModal.name" size="small" />
        </div>
        <div class="f-row">
          <label>角色</label>
          <NInput v-model:value="memberModal.role" size="small" placeholder="如：核查成员 / 法务支持" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="memberModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="memberModal.saving" @click="submitMember">添加</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增访谈笔录 -->
    <NModal v-model:show="interviewModal.show" preset="card" title="新增询问笔录" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            <i>*</i>
            被访谈人
          </label>
          <NInput v-model:value="interviewModal.person" size="small" />
        </div>
        <div class="f-row">
          <label>访谈日期</label>
          <NDatePicker v-model:value="interviewModal.dateTs" type="date" size="small" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>
            <i>*</i>
            访谈摘要
          </label>
          <NInput v-model:value="interviewModal.summary" type="textarea" size="small" :rows="4" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="interviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="interviewModal.saving" @click="submitInterview">
            保存笔录
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 登记证据材料 -->
    <NModal v-model:show="evidenceModal.show" preset="card" title="登记证据材料" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            <i>*</i>
            证据名称
          </label>
          <NInput v-model:value="evidenceModal.name" size="small" placeholder="如：银行流水截图、合同复印件" />
        </div>
        <div class="f-row">
          <label>证据类型</label>
          <NSelect v-model:value="evidenceModal.type" size="small" :options="EVIDENCE_TYPES" />
        </div>
        <div class="f-row">
          <label>取证日期</label>
          <NDatePicker v-model:value="evidenceModal.dateTs" type="date" size="small" style="width: 100%" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evidenceModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evidenceModal.saving" @click="submitEvidence">登记</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.empty-box {
  padding: 32px 0;
  display: flex;
  justify-content: center;
}
.head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 8px 0 16px;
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
.attach-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 12px;
}
.tl-dot {
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.tl-dot.last {
  background: var(--pv-success);
}
.tl-body {
  min-width: 0;
}
.tl-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tl-stage {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-time {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.tl-by {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.section-block {
  margin-bottom: 16px;
}
.section-block:last-child {
  margin-bottom: 0;
}
.section-block > label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.section-head label {
  font-size: 12px;
  color: var(--pv-muted);
}
.member-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.muted {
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.evidence-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.evidence-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.ev-name {
  color: var(--pv-text);
}
.ev-date {
  color: var(--pv-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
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
.d-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
