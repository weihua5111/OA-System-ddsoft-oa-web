<script setup lang="ts">
// 20261114-chenweihua：工单详情弹窗（SLA 时间线 + 受理/转反馈/解决/关闭/重开/回访 + 知识库引用）。
// 依赖：demo/service（动作函数与派生口径）。被依赖：tickets.vue。
// 约束：动作校验全部在数据层，失败不静默；时间线把「截止时刻」与「实际动作」都摆出来，超时一眼可见；
//       重开保留原解决方案供追溯，低分回访必须写原因。
import { computed, ref } from 'vue';
import {
  LOW_SCORE_MAX,
  type Ticket,
  closeTicket,
  isResolveOverdue,
  isResponseOverdue,
  knowledgeOf,
  linkKnowledge,
  partnerName,
  rateTicket,
  reopenTicket,
  requestFeedback,
  resolveDue,
  resolveRemainHours,
  resolveTicket,
  respondTicket,
  responseDue,
  responseRemainHours,
  resumeTicket,
  svdb,
  ticketCategoryLabel,
  ticketPriorityLabel,
  ticketPriorityTagType,
  ticketStatusLabel,
  ticketStatusTagType,
  wasResolveOverdue
} from '../demo/service';

const show = ref(false);
const ticketId = ref('');
const ticket = computed<Ticket | undefined>(() => svdb.tickets.find(t => t.id === ticketId.value));

const assignee = ref('');
const resolution = ref('');
const reopenReason = ref('');
const score = ref(5);
const comment = ref('');
const kbPick = ref<string | null>(null);

function open(id: string): void {
  ticketId.value = id;
  assignee.value = '';
  resolution.value = '';
  reopenReason.value = '';
  score.value = 5;
  comment.value = '';
  kbPick.value = null;
  show.value = true;
}
defineExpose({ open });

const kbOptions = computed(() => svdb.knowledge.map(k => ({ label: `${k.code} ${k.title}`, value: k.id })));
const linkedKb = computed(() =>
  (ticket.value?.kbIds ?? []).flatMap(id => {
    const k = knowledgeOf(id);
    return k ? [k] : [];
  })
);

// ---------------------------------------------------------------- SLA 时间线（截止与实际动作都留痕）
interface TimelineItem {
  time: string;
  title: string;
  desc?: string;
  type: 'default' | 'info' | 'success' | 'warning' | 'error';
}
const timeline = computed<TimelineItem[]>(() => {
  const t = ticket.value;
  if (!t) return [];
  const items: TimelineItem[] = [
    {
      time: t.createdAt,
      title: '工单创建',
      desc: `${partnerName(t.partnerId)} · ${ticketCategoryLabel[t.category]} · ${ticketPriorityLabel[t.priority]}优先级`,
      type: 'info'
    }
  ];
  if (t.respondedAt) {
    const remain = responseRemainHours(t);
    items.push({
      time: t.respondedAt,
      title: `受理 · ${t.assignee ?? '未指派'}`,
      desc: remain >= 0 ? '响应时限内受理' : `超响应时限 ${-remain}h`,
      type: remain >= 0 ? 'success' : 'warning'
    });
  } else {
    const overdue = isResponseOverdue(t);
    items.push({
      time: responseDue(t),
      title: '响应截止',
      desc: overdue ? '已超时，尚未受理' : `剩余 ${responseRemainHours(t)}h`,
      type: overdue ? 'error' : 'default'
    });
  }
  if (t.resolvedAt) {
    const late = wasResolveOverdue(t);
    items.push({
      time: t.resolvedAt,
      title: '已解决',
      desc: late ? `超解决时限 ${-resolveRemainHours(t)}h。${t.resolution ?? ''}` : t.resolution,
      type: late ? 'warning' : 'success'
    });
  } else {
    const overdue = isResolveOverdue(t);
    items.push({
      time: resolveDue(t),
      title: '解决截止',
      desc: overdue ? `已超时 ${-resolveRemainHours(t)}h（待反馈不暂停计时）` : `剩余 ${resolveRemainHours(t)}h`,
      type: overdue ? 'error' : 'default'
    });
  }
  if (t.closedAt) items.push({ time: t.closedAt, title: '已关闭', type: 'default' });
  if (t.satisfaction) {
    items.push({
      time: t.satisfaction.at,
      title: `回访评价 ${t.satisfaction.score} 分`,
      desc: t.satisfaction.comment || undefined,
      type: t.satisfaction.score <= LOW_SCORE_MAX ? 'warning' : 'success'
    });
  }
  return items.sort((a, b) => a.time.localeCompare(b.time));
});

// ---------------------------------------------------------------- 动作（校验在数据层，成功后就地刷新不关弹窗）
async function doRespond(): Promise<void> {
  if (ticket.value) await respondTicket(ticket.value.id, assignee.value);
}
async function doFeedback(): Promise<void> {
  if (ticket.value) await requestFeedback(ticket.value.id);
}
async function doResume(): Promise<void> {
  if (ticket.value) await resumeTicket(ticket.value.id);
}
async function doResolve(): Promise<void> {
  if (ticket.value) await resolveTicket(ticket.value.id, resolution.value);
}
async function doClose(): Promise<void> {
  if (ticket.value) await closeTicket(ticket.value.id);
}
async function doReopen(): Promise<void> {
  if (ticket.value) await reopenTicket(ticket.value.id, reopenReason.value);
}
async function doRate(): Promise<void> {
  if (ticket.value) await rateTicket(ticket.value.id, score.value, comment.value);
}
async function doLink(): Promise<void> {
  if (ticket.value && kbPick.value) {
    await linkKnowledge(ticket.value.id, kbPick.value);
    kbPick.value = null;
  }
}

const modalStyle = { width: '680px' };
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="ticket ? `${ticket.ticketNo} · ${ticket.title}` : '工单详情'"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="(v: boolean) => (show = v)"
  >
    <div v-if="ticket" class="d-body">
      <div class="d-meta">
        <NTag size="small" :type="ticketStatusTagType[ticket.status]" :bordered="false">
          {{ ticketStatusLabel[ticket.status] }}
        </NTag>
        <NTag size="small" :type="ticketPriorityTagType[ticket.priority]" :bordered="false">
          {{ ticketPriorityLabel[ticket.priority] }}优先级
        </NTag>
        <span class="d-meta-item">{{ partnerName(ticket.partnerId) }}</span>
        <span class="d-meta-item">{{ ticketCategoryLabel[ticket.category] }}</span>
        <span v-if="ticket.assignee" class="d-meta-item">处理人：{{ ticket.assignee }}</span>
      </div>

      <NAlert v-if="ticket.reopenNote" type="warning" title="该工单曾被重开">
        {{ ticket.reopenNote }}（原解决方案保留供追溯）
      </NAlert>

      <p class="d-desc">{{ ticket.desc }}</p>
      <NAlert v-if="ticket.resolution" type="success" title="解决方案">{{ ticket.resolution }}</NAlert>

      <h4 class="d-sub">SLA 时间线</h4>
      <NTimeline size="medium">
        <NTimelineItem
          v-for="(it, i) in timeline"
          :key="i"
          :type="it.type"
          :title="it.title"
          :time="it.time"
          :content="it.desc"
        />
      </NTimeline>

      <h4 class="d-sub">知识库引用</h4>
      <div class="d-kb">
        <NTag v-for="k in linkedKb" :key="k.id" size="small" type="info" :bordered="false">
          {{ k.code }} {{ k.title }}
        </NTag>
        <span v-if="!linkedKb.length" class="muted">暂无引用</span>
      </div>
      <div class="d-form-row">
        <NSelect
          :value="kbPick"
          :options="kbOptions"
          placeholder="选择知识条目"
          filterable
          class="d-input"
          @update:value="(v: string | null) => (kbPick = v)"
        />
        <NButton size="small" :disabled="!kbPick" @click="doLink">引用</NButton>
      </div>

      <template v-if="ticket.status === 'open'">
        <h4 class="d-sub">受理工单</h4>
        <div class="d-form-row">
          <NInput
            :value="assignee"
            placeholder="处理人（必填，责任到人）"
            class="d-input"
            @update:value="(v: string) => (assignee = v)"
          />
          <NButton type="primary" size="small" @click="doRespond">受理</NButton>
        </div>
      </template>

      <template v-if="ticket.status === 'processing' || ticket.status === 'pending'">
        <h4 class="d-sub">标记解决</h4>
        <NInput
          :value="resolution"
          type="textarea"
          :rows="2"
          placeholder="解决方案（必填，回访时伙伴要看）"
          @update:value="(v: string) => (resolution = v)"
        />
        <div class="d-actions">
          <NButton v-if="ticket.status === 'processing'" size="small" @click="doFeedback">转待伙伴反馈</NButton>
          <NButton v-if="ticket.status === 'pending'" size="small" @click="doResume">恢复处理</NButton>
          <NButton type="primary" size="small" @click="doResolve">标记解决</NButton>
        </div>
      </template>

      <template v-if="(ticket.status === 'resolved' || ticket.status === 'closed') && !ticket.satisfaction">
        <h4 class="d-sub">回访评价</h4>
        <div class="d-form-row">
          <NRate :value="score" @update:value="(v: number) => (score = v)" />
          <span class="muted">≤{{ LOW_SCORE_MAX }} 分必须填写原因</span>
        </div>
        <NInput
          :value="comment"
          type="textarea"
          :rows="2"
          placeholder="回访意见（低分必填，便于改进）"
          @update:value="(v: string) => (comment = v)"
        />
        <div class="d-actions">
          <NButton type="primary" size="small" @click="doRate">提交评价</NButton>
        </div>
      </template>

      <div v-if="ticket.status === 'resolved'" class="d-actions">
        <NButton size="small" @click="doClose">关闭工单</NButton>
      </div>

      <template v-if="ticket.status === 'closed'">
        <h4 class="d-sub">重开工单</h4>
        <div class="d-form-row">
          <NInput
            :value="reopenReason"
            placeholder="重开原因（必填）"
            class="d-input"
            @update:value="(v: string) => (reopenReason = v)"
          />
          <NButton size="small" type="warning" @click="doReopen">重开</NButton>
        </div>
      </template>

      <div v-if="ticket.satisfaction" class="d-rated">
        回访已完成：{{ ticket.satisfaction.score }} 分 · {{ ticket.satisfaction.at }}
        <template v-if="ticket.satisfaction.comment">· {{ ticket.satisfaction.comment }}</template>
      </div>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.d-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
}
/* 20261114-chenweihua：滚动条跟域内视觉语言走，不用浏览器默认灰条 */
.d-body::-webkit-scrollbar {
  width: 8px;
}
.d-body::-webkit-scrollbar-track {
  background: transparent;
}
.d-body::-webkit-scrollbar-thumb {
  background: var(--pv-border);
  border-radius: 4px;
}
.d-body::-webkit-scrollbar-thumb:hover {
  background: var(--pv-muted);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.d-meta-item {
  font-size: 12px;
  color: var(--pv-muted);
}
.d-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.d-sub {
  margin: 6px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-kb {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.d-form-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.d-input {
  flex: 1;
}
.d-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
}
.d-rated {
  padding: 8px 10px;
  font-size: 12px;
  color: var(--pv-success);
  background: color-mix(in srgb, var(--pv-success) 8%, transparent);
  border-radius: var(--pv-radius-sm);
}
.muted {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
