<script setup lang="ts">
// 20261220-chenweihua：工单详情抽屉，展示基本信息 / SLA 时限 / 处理记录，支持受理、填写解决方案、升级、备注、转问题单与定位 CMDB。
// 依赖：naive-ui、demo/itsm-demo、demo/source。被依赖：itsm.vue。
// 约束：仅演示态可推进状态；后台态用 blockDemoWrite 拦截，不伪造成功。
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  type ItsmTicket,
  PRIORITY_TONE,
  PROBLEM_STATUS_TONE,
  TICKET_STATUS_TONE,
  itsmDemo,
  suggestKnowledge,
  ticketSlaState
} from '../demo/itsm-demo';
import { blockDemoWrite } from '../demo/source';

const props = defineProps<{ show: boolean; ticket: ItsmTicket | null; nowText: string }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'updated'): void;
  (e: 'locate', assetId: string): void;
}>();
defineOptions({ name: 'TicketDrawer' });

const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const sla = computed(() => (props.ticket ? ticketSlaState(props.ticket, props.nowText) : null));
const isResolved = computed(() => props.ticket?.status === '已解决' || props.ticket?.status === '已关闭');
const canEscalate = computed(
  () => Boolean(props.ticket) && props.ticket?.status !== '已解决' && props.ticket?.status !== '已关闭'
);
const linkedProblem = computed(() =>
  props.ticket ? itsmDemo.problems.find(p => p.relatedTicketNos.includes(props.ticket?.ticketNo ?? '')) : undefined
);
const kbSuggestions = computed(() => (props.ticket ? suggestKnowledge(props.ticket.serviceName) : []));
const solutionDraft = ref('');
const noteDraft = ref('');

watch(
  () => [props.ticket?.id, props.show] as const,
  ([, visible]) => {
    if (!visible) return;
    solutionDraft.value = props.ticket?.solution ?? '';
    noteDraft.value = '';
  },
  { immediate: true }
);

const notes = computed(() => {
  const t = props.ticket;
  if (!t) return [];
  return (t.notes ?? []).slice().sort((a, b) => a.time.localeCompare(b.time));
});

function guard(): boolean {
  return blockDemoWrite(text => message.warning(text));
}

function padTime(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function appendNote(type: ItsmTicket['notes'][number]['type'], content: string): void {
  const t = props.ticket;
  if (!t) return;
  t.notes.push({ time: props.nowText || padTime(), author: '值班工程师', type, content });
}

function respond(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  t.status = '处理中';
  if (!t.respondedAt) t.respondedAt = props.nowText;
  if (!t.assignee || t.assignee === '待分配') t.assignee = '服务台值班';
  appendNote('受理', `${t.assignee} 已受理，支持组 ${t.group || '—'} 开始处置`);
  message.success(`${t.ticketNo} 已受理，进入处理中`);
  emit('updated');
}

function resolve(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  if (!solutionDraft.value.trim()) {
    message.warning('请填写解决方案后再标记解决');
    return;
  }
  if (!t.respondedAt) t.respondedAt = props.nowText;
  t.status = '已解决';
  t.resolvedAt = props.nowText;
  t.solution = solutionDraft.value.trim();
  appendNote('处置', t.solution);
  message.success(`${t.ticketNo} 已标记解决，等待申请人验证关闭`);
  emit('updated');
}

function closeTicket(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  t.status = '已关闭';
  appendNote('关单', '申请人确认解决，工单关闭归档');
  message.success(`${t.ticketNo} 已关闭归档`);
  emit('updated');
}

function escalateTarget(level: number): string {
  if (level >= 3) return '运维经理 / 值班总监';
  return level === 2 ? '支持组主管' : '二线专家组';
}

function problemPriorityOf(priority: ItsmTicket['priority']): '高' | '中' | '低' {
  if (priority === 'P1') return '高';
  return priority === 'P2' ? '中' : '低';
}

function escalate(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  if (!canEscalate.value) {
    message.warning('已解决 / 已关闭工单不可升级');
    return;
  }
  t.escalatedLevel = (t.escalatedLevel ?? 0) + 1;
  const target = escalateTarget(t.escalatedLevel);
  appendNote('升级', `工单升级至 L${t.escalatedLevel}（${target}），同步通知值班组长`);
  message.success(`${t.ticketNo} 已升级至 L${t.escalatedLevel}：${target}`);
  emit('updated');
}

function addNote(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  const content = noteDraft.value.trim();
  if (!content) {
    message.warning('请输入处理记录内容');
    return;
  }
  appendNote('备注', content);
  noteDraft.value = '';
  message.success('处理记录已添加');
  emit('updated');
}

function quoteKb(kbNo: string, summary: string): void {
  const line = `参考 ${kbNo}：${summary}`;
  solutionDraft.value = solutionDraft.value.trim() ? `${solutionDraft.value.trim()}\n${line}` : line;
}

function toProblem(): void {
  const t = props.ticket;
  if (!t || guard()) return;
  if (linkedProblem.value) {
    message.info(`已关联问题单 ${linkedProblem.value.problemNo}`);
    return;
  }
  const day = t.startTime.slice(0, 10).replace(/-/g, '');
  const seq = itsmDemo.problems.length + 1;
  itsmDemo.problems.unshift({
    id: `PB${Date.now()}`,
    problemNo: `PRB-${day}-${String(seq).padStart(3, '0')}`,
    title: `${t.title}（根因待分析）`,
    status: '分析中',
    owner: t.assignee === '待分配' ? '服务台' : t.assignee,
    rootCause: '',
    workaround: '',
    createdAt: props.nowText,
    relatedTicketNos: [t.ticketNo],
    priority: problemPriorityOf(t.priority),
    knownError: false,
    permanentFix: '',
    updatedAt: props.nowText
  });
  message.success(`已由 ${t.ticketNo} 创建问题单，进入根因分析`);
  emit('updated');
}

const noteTone: Record<string, 'info' | 'warning' | 'success' | 'error' | 'default'> = {
  创建: 'default',
  受理: 'info',
  处置: 'success',
  备注: 'default',
  升级: 'warning',
  关单: 'success'
};
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="660" placement="right">
    <NDrawerContent v-if="ticket" closable :native-scrollbar="false">
      <template #header>
        <div class="tk-head">
          <span class="tk-no">{{ ticket.ticketNo }}</span>
          <NTag size="small" :bordered="false" :type="PRIORITY_TONE[ticket.priority]">{{ ticket.priority }}</NTag>
          <NTag size="small" :bordered="false" :type="TICKET_STATUS_TONE[ticket.status]">{{ ticket.status }}</NTag>
          <NTag v-if="ticket.majorIncident" size="small" :bordered="false" type="error">重大事件</NTag>
          <NTag v-if="ticket.escalatedLevel > 0" size="small" :bordered="false" type="warning">
            已升级 L{{ ticket.escalatedLevel }}
          </NTag>
        </div>
      </template>

      <div class="tk-title">{{ ticket.title }}</div>

      <div class="sla-banner" :class="`is-${sla?.tone ?? 'info'}`">
        <span>SLA 状态</span>
        <b>{{ sla?.text }}</b>
        <span class="sla-due">
          响应截止 {{ ticket.responseDue.slice(5) }} · 解决截止 {{ ticket.resolveDue.slice(5) }}
        </span>
      </div>

      <NDescriptions :column="2" label-placement="left" size="small" bordered>
        <NDescriptionsItem label="工单类型">{{ ticket.type }}</NDescriptionsItem>
        <NDescriptionsItem label="服务项">{{ ticket.serviceName }}</NDescriptionsItem>
        <NDescriptionsItem label="影响 / 紧急">
          {{ ticket.impact ?? '—' }} / {{ ticket.urgency ?? '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="来源渠道">{{ ticket.channel }}</NDescriptionsItem>
        <NDescriptionsItem label="申请人">{{ ticket.requester }}（{{ ticket.dept }}）</NDescriptionsItem>
        <NDescriptionsItem label="处理人">{{ ticket.assignee }}</NDescriptionsItem>
        <NDescriptionsItem label="支持组">{{ ticket.group || '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="关联资产">
          <span v-if="ticket.relatedAssetId" class="tk-asset">
            {{ ticket.relatedAssetName }}（{{ ticket.relatedAssetId }}）
            <NButton size="tiny" text type="primary" @click="emit('locate', ticket.relatedAssetId)">CMDB 查看</NButton>
          </span>
          <span v-else>未关联</span>
        </NDescriptionsItem>
      </NDescriptions>

      <div class="tk-block">
        <div class="tk-block-title">问题描述</div>
        <p class="tk-text">{{ ticket.description }}</p>
      </div>

      <div class="tk-block">
        <div class="tk-block-title">
          解决方案
          <span v-if="ticket.status === '处理中' || ticket.status === '待验证'" class="tk-block-hint">
            标记解决前需填写，可从右侧知识引用
          </span>
        </div>
        <NInput
          v-if="!isResolved"
          v-model:value="solutionDraft"
          type="textarea"
          :rows="3"
          maxlength="400"
          show-count
          placeholder="填写故障根因、处置动作与验证结果"
        />
        <p v-else class="tk-text">{{ ticket.solution || '—' }}</p>
        <div v-if="kbSuggestions.length" class="tk-kb">
          <span class="tk-kb-title">匹配知识</span>
          <div v-for="kb in kbSuggestions" :key="kb.id" class="tk-kb-row">
            <span class="tk-kb-no">{{ kb.kbNo }}</span>
            <span class="tk-kb-text">{{ kb.title }}</span>
            <NButton v-if="!isResolved" size="tiny" text type="primary" @click="quoteKb(kb.kbNo, kb.summary)">
              引用
            </NButton>
          </div>
        </div>
      </div>

      <div v-if="linkedProblem" class="tk-problem">
        <span class="tk-block-title">已关联问题单</span>
        <span class="tk-problem-no">{{ linkedProblem.problemNo }}</span>
        <NTag size="small" :bordered="false" :type="PROBLEM_STATUS_TONE[linkedProblem.status]">
          {{ linkedProblem.status }}
        </NTag>
        <span class="tk-problem-title">{{ linkedProblem.title }}</span>
      </div>

      <div class="tk-block">
        <div class="tk-block-title">处理记录（{{ notes.length }}）</div>
        <ol class="tk-timeline">
          <li v-for="(step, idx) in notes" :key="idx">
            <i class="tk-dot" :class="`dot-${noteTone[step.type]}`" />
            <div class="tk-step-head">
              <span class="tk-step-title">
                <NTag size="tiny" :bordered="false" :type="noteTone[step.type]">{{ step.type }}</NTag>
                {{ step.author }}
              </span>
              <span class="tk-step-time">{{ step.time }}</span>
            </div>
            <div class="tk-step-desc">{{ step.content }}</div>
          </li>
        </ol>
        <div v-if="!isResolved" class="tk-note-box">
          <NInput
            v-model:value="noteDraft"
            size="small"
            placeholder="补充处理进展、排查结论或交接说明"
            @keyup.enter="addNote"
          />
          <NButton size="small" secondary @click="addNote">添加记录</NButton>
        </div>
      </div>

      <template #footer>
        <NSpace justify="end" :wrap="true">
          <NButton v-if="ticket.status === '待受理'" size="small" type="primary" @click="respond">受理工单</NButton>
          <NButton
            v-if="ticket.status === '处理中' || ticket.status === '待验证'"
            size="small"
            type="primary"
            @click="resolve"
          >
            标记解决
          </NButton>
          <NButton v-if="ticket.status === '已解决'" size="small" type="primary" @click="closeTicket">
            验证并关闭
          </NButton>
          <NButton v-if="canEscalate" size="small" type="warning" secondary @click="escalate">
            升级 L{{ (ticket.escalatedLevel ?? 0) + 1 }}
          </NButton>
          <NButton v-if="isResolved" size="small" :disabled="Boolean(linkedProblem)" @click="toProblem">
            转问题单
          </NButton>
          <NButton size="small" @click="showProxy = false">关闭</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.tk-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.tk-no {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.tk-title {
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-1);
}
.sla-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-left: 3px solid var(--line-color);
  border-radius: 4px;
}
.sla-banner b {
  color: var(--text-1);
}
.sla-banner.is-error {
  border-left-color: rgb(var(--error-color));
}
.sla-banner.is-error b {
  color: rgb(var(--error-color));
}
.sla-banner.is-warning {
  border-left-color: rgb(var(--warning-color));
}
.sla-banner.is-warning b {
  color: rgb(var(--warning-color));
}
.sla-banner.is-success {
  border-left-color: rgb(var(--success-color));
}
.sla-banner.is-success b {
  color: rgb(var(--success-color));
}
.sla-due {
  margin-left: auto;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.tk-asset {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.tk-block {
  margin-top: 16px;
}
.tk-block-title {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.tk-block-hint {
  font-weight: 400;
  color: var(--text-3);
}
.tk-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-1);
  white-space: pre-wrap;
}
.tk-kb {
  padding: 8px 10px;
  margin-top: 8px;
  font-size: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.tk-kb-title {
  display: block;
  margin-bottom: 4px;
  font-weight: 600;
  color: var(--text-2);
}
.tk-kb-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 2px 0;
}
.tk-kb-no {
  flex: 0 0 auto;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.tk-kb-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tk-problem {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  margin-top: 14px;
  font-size: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.tk-problem .tk-block-title {
  margin: 0;
}
.tk-problem-no {
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.tk-problem-title {
  color: var(--text-2);
}
.tk-timeline {
  padding: 0;
  margin: 0;
  list-style: none;
}
.tk-timeline li {
  position: relative;
  padding: 0 0 14px 18px;
  border-left: 1px solid var(--line-color);
}
.tk-timeline li:last-child {
  padding-bottom: 0;
  border-left-color: transparent;
}
.tk-dot {
  position: absolute;
  top: 4px;
  left: -4.5px;
  width: 8px;
  height: 8px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}
.tk-dot.dot-success {
  background: rgb(var(--success-color));
}
.tk-dot.dot-warning {
  background: rgb(var(--warning-color));
}
.tk-dot.dot-default {
  background: var(--text-3);
}
.tk-step-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}
.tk-step-title {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
  color: var(--text-1);
}
.tk-step-time {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.tk-step-desc {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-2);
}
.tk-note-box {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 10px;
}
</style>
