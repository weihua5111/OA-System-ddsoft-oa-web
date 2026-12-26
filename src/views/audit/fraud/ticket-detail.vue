<script setup lang="ts">
// 20261225-chenweihua：FE-W07-06 举报件详情。
// 路由参数 id 取工单编号；展示基本信息、流转时间轴、调查组、笔录与取证清单摘要、结论反馈表单；
// 未找到记录显示空态并提供返回工作台入口。数据出口：fraudCoreApi.ticket。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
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
  }
];
</script>

<template>
  <AuditPage title="举报件详情" desc="举报线索基本信息、流转过程、调查组、笔录取证与结论反馈">
    <template #actions>
      <NButton size="small" @click="backList">返回工作台</NButton>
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
            <label>调查组成员</label>
            <div class="member-chips">
              <NTag v-for="m in ticket.members" :key="m.name" size="small" :bordered="false">
                {{ m.name }} · {{ m.role }}
              </NTag>
              <NEmpty v-if="!ticket.members.length" size="small" description="尚未指定调查组成员" />
            </div>
          </div>

          <div class="section-block">
            <label>询问笔录</label>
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
                <NEmpty size="small" description="暂无询问笔录" />
              </template>
            </NDataTable>
          </div>

          <div class="section-block">
            <label>取证清单</label>
            <div class="evidence-list">
              <div v-for="ev in ticket.evidence" :key="ev.id" class="evidence-row">
                <NTag size="tiny" :bordered="false">{{ ev.type }}</NTag>
                <span class="ev-name">{{ ev.name }}</span>
                <span class="ev-date">{{ ev.date }}</span>
              </div>
              <NEmpty v-if="!ticket.evidence.length" description="暂无取证材料" size="small" />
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
