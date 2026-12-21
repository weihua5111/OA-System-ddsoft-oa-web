<script setup lang="ts">
// 20261220-chenweihua：服务台新建工单弹框（事件 / 服务请求），按影响范围 × 紧急程度派生优先级并带出 SLA 与支持组。
// 依赖：naive-ui、demo（CI 节点）、demo/itsm-demo。被依赖：itsm.vue。
// 约束：工单模块为演示态能力；后台态拦截保存，不写本地数组冒充成功；目录预选服务项由 presetServiceId 带入。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { db } from '../demo';
import {
  type ItsmPriority,
  type ItsmTicket,
  PRIORITY_TONE,
  TICKET_SLA,
  type TicketLevel,
  type TicketType,
  addMinutes,
  calcPriority,
  itsmDemo,
  levelFromPriority,
  serviceCatalog,
  suggestKnowledge
} from '../demo/itsm-demo';
import { isBackendMode } from '../demo/source';

const props = defineProps<{ show: boolean; nowText: string; presetServiceId?: string }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void; (e: 'saved'): void }>();
defineOptions({ name: 'TicketModal' });

const message = useMessage();
const modalStyle = { width: '660px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const CHANNELS: ItsmTicket['channel'][] = ['服务门户', '电话', '邮件', '监控告警'];
const LEVELS: TicketLevel[] = ['高', '中', '低'];

const form = reactive({
  title: '',
  type: '事件' as TicketType,
  serviceId: 'SVC01',
  requester: '',
  dept: '',
  assignee: '待分配',
  channel: '服务门户' as ItsmTicket['channel'],
  relatedAssetId: '',
  impact: '高' as TicketLevel,
  urgency: '高' as TicketLevel,
  description: ''
});

const serviceOptions = computed(() =>
  serviceCatalog.filter(s => s.type === form.type).map(s => ({ label: `${s.name}（${s.group}）`, value: s.id }))
);
const currentService = computed(() => serviceCatalog.find(s => s.id === form.serviceId));
const derivedPriority = computed<ItsmPriority>(() => calcPriority(form.impact, form.urgency));
const slaPreview = computed(() => TICKET_SLA[derivedPriority.value]);
const isMajorIncident = computed(() => form.type === '事件' && derivedPriority.value === 'P1');
/** CMDB 节点作为关联资产选项，与依赖图 / CMDB 台账使用同一套资产 ID */
const assetOptions = computed(() => {
  const map = new Map<string, string>();
  db.ciRelations.forEach(r => {
    if (r.status !== '有效') return;
    map.set(r.fromAssetId, r.fromAssetName || r.fromAssetId);
    map.set(r.toAssetId, r.toAssetName || r.toAssetId);
  });
  return [{ label: '不关联资产', value: '' }, ...[...map.entries()].map(([value, label]) => ({ label, value }))];
});
const kbSuggestions = computed(() => suggestKnowledge(currentService.value?.name ?? ''));
const matrixRows = computed(() =>
  LEVELS.map(impact => ({
    impact,
    cells: LEVELS.map(urgency => ({
      urgency,
      priority: calcPriority(impact, urgency),
      active: impact === form.impact && urgency === form.urgency
    }))
  }))
);

function resetForm(): void {
  const preset = serviceCatalog.find(s => s.id === props.presetServiceId);
  const svc = preset ?? serviceCatalog[0];
  const lv = levelFromPriority(svc.defaultPriority);
  Object.assign(form, {
    title: '',
    type: svc.type,
    serviceId: svc.id,
    requester: '',
    dept: '',
    assignee: '待分配',
    channel: '服务门户' as ItsmTicket['channel'],
    relatedAssetId: '',
    impact: lv.impact,
    urgency: lv.urgency,
    description: ''
  });
}

watch(
  () => props.show,
  visible => {
    if (visible) resetForm();
  }
);
watch(
  () => props.presetServiceId,
  () => {
    if (props.show) resetForm();
  }
);
watch(
  () => form.type,
  t => {
    const cur = currentService.value;
    if (cur && cur.type === t) return;
    const first = serviceCatalog.find(s => s.type === t);
    if (first && form.serviceId !== first.id) form.serviceId = first.id;
  }
);
watch(
  () => form.serviceId,
  id => {
    const svc = serviceCatalog.find(s => s.id === id);
    if (!svc) return;
    if (form.type !== svc.type) form.type = svc.type;
    const lv = levelFromPriority(svc.defaultPriority);
    form.impact = lv.impact;
    form.urgency = lv.urgency;
  }
);

function nextNo(prefix: 'INC' | 'REQ', day: string): string {
  const head = `${prefix}-${day}-`;
  const max = itsmDemo.tickets
    .filter(t => t.ticketNo.startsWith(head))
    .reduce((acc, t) => Math.max(acc, Number(t.ticketNo.slice(head.length)) || 0), 0);
  return `${head}${String(max + 1).padStart(3, '0')}`;
}

function quoteKb(kbNo: string, summary: string): void {
  const line = `参考知识 ${kbNo}：${summary}`;
  form.description = form.description.trim() ? `${form.description.trim()}\n${line}` : line;
}

function save(): void {
  if (isBackendMode()) {
    message.warning('后台暂未接入服务台工单接口，请在演示数据模式下创建工单');
    return;
  }
  if (!form.title.trim()) {
    message.warning('请填写工单标题');
    return;
  }
  if (!form.requester.trim()) {
    message.warning('请填写申请人');
    return;
  }
  const svc = currentService.value;
  const priority = derivedPriority.value;
  const sla = slaPreview.value;
  const day = props.nowText.slice(0, 10).replace(/-/g, '');
  const prefix = form.type === '事件' ? 'INC' : 'REQ';
  const assetName = assetOptions.value.find(a => a.value === form.relatedAssetId)?.label ?? '';
  const ticket: ItsmTicket = {
    id: `TK${Date.now()}`,
    ticketNo: nextNo(prefix, day),
    title: form.title.trim(),
    type: form.type,
    priority,
    status: '待受理',
    serviceId: form.serviceId,
    serviceName: svc?.name ?? '',
    requester: form.requester.trim(),
    dept: form.dept.trim() || '—',
    assignee: form.assignee.trim() || '待分配',
    group: svc?.group ?? '',
    channel: form.channel,
    startTime: props.nowText,
    respondedAt: '',
    resolvedAt: '',
    responseDue: addMinutes(props.nowText, sla.response),
    resolveDue: addMinutes(props.nowText, sla.resolve),
    relatedAssetId: form.relatedAssetId,
    relatedAssetName: form.relatedAssetId ? assetName : '',
    description: form.description.trim() || form.title.trim(),
    impact: form.impact,
    urgency: form.urgency,
    majorIncident: isMajorIncident.value,
    escalatedLevel: 0,
    notes: [
      {
        time: props.nowText,
        author: form.requester.trim(),
        type: '创建',
        content: `${form.channel}渠道提交：${form.title.trim()}`
      }
    ]
  };
  itsmDemo.tickets.unshift(ticket);
  message.success(
    `工单 ${ticket.ticketNo} 已创建（${priority}），响应时限 ${sla.response} 分钟 / 解决时限 ${sla.resolve} 分钟`
  );
  emit('saved');
  showProxy.value = false;
}

const priorityOptionsText: Record<ItsmPriority, string> = {
  P1: '重大事件 · 立即处置',
  P2: '高优先级 · 快速响应',
  P3: '标准处理',
  P4: '低优先级 · 常规排期'
};
const impactText: Record<TicketLevel, string> = {
  高: '核心业务 / 多部门受影响',
  中: '单业务线受影响',
  低: '个人 / 局部受影响'
};
const urgencyText: Record<TicketLevel, string> = { 高: '业务已中断', 中: '业务降级', 低: '咨询或计划内' };
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="新建工单" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="92" size="small">
      <NFormItem label="工单标题" required>
        <NInput v-model:value="form.title" maxlength="60" placeholder="一句话描述故障现象或服务诉求" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="工单类型" class="form-col">
          <NRadioGroup v-model:value="form.type" size="small">
            <NRadioButton value="事件">事件</NRadioButton>
            <NRadioButton value="服务请求">服务请求</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="服务项" class="form-col">
          <NSelect v-model:value="form.serviceId" :options="serviceOptions" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="影响范围" class="form-col">
          <NSelect
            v-model:value="form.impact"
            :options="LEVELS.map(v => ({ label: `${v} · ${impactText[v]}`, value: v }))"
          />
        </NFormItem>
        <NFormItem label="紧急程度" class="form-col">
          <NSelect
            v-model:value="form.urgency"
            :options="LEVELS.map(v => ({ label: `${v} · ${urgencyText[v]}`, value: v }))"
          />
        </NFormItem>
      </div>

      <div class="priority-box">
        <div class="priority-main">
          <div class="priority-head">
            <span class="priority-label">派生优先级</span>
            <NTag size="small" :bordered="false" :type="PRIORITY_TONE[derivedPriority]">{{ derivedPriority }}</NTag>
            <NTag v-if="isMajorIncident" size="small" :bordered="false" type="error">重大事件</NTag>
            <span class="priority-desc">{{ priorityOptionsText[derivedPriority] }}</span>
          </div>
          <div class="priority-sla">
            响应时限
            <b>{{ slaPreview.response }}</b>
            分钟 · 解决时限
            <b>{{ slaPreview.resolve }}</b>
            分钟 · 剩余 ≤ {{ slaPreview.escalate }} 分钟触发升级；责任组：{{ currentService?.group ?? '—' }}
          </div>
        </div>
        <div class="matrix">
          <div class="matrix-corner">影响＼紧急</div>
          <div v-for="u in LEVELS" :key="u" class="matrix-col-head">{{ u }}</div>
          <template v-for="row in matrixRows" :key="row.impact">
            <div class="matrix-row-head">{{ row.impact }}</div>
            <div
              v-for="cell in row.cells"
              :key="cell.urgency"
              class="matrix-cell"
              :class="[`pri-${cell.priority}`, { 'is-active': cell.active }]"
            >
              {{ cell.priority }}
            </div>
          </template>
        </div>
      </div>

      <div class="form-row">
        <NFormItem label="申请人" class="form-col" required>
          <NInput v-model:value="form.requester" placeholder="姓名" />
        </NFormItem>
        <NFormItem label="部门" class="form-col">
          <NInput v-model:value="form.dept" placeholder="如 研发部" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="来源渠道" class="form-col">
          <NSelect v-model:value="form.channel" :options="CHANNELS.map(c => ({ label: c, value: c }))" />
        </NFormItem>
        <NFormItem label="关联资产" class="form-col">
          <NSelect v-model:value="form.relatedAssetId" :options="assetOptions" filterable />
        </NFormItem>
      </div>
      <NFormItem label="处理人">
        <NInput v-model:value="form.assignee" placeholder="留空默认待分配，由支持组负责人分派" />
      </NFormItem>
      <NFormItem label="问题描述">
        <NInput
          v-model:value="form.description"
          type="textarea"
          :rows="3"
          maxlength="400"
          show-count
          placeholder="补充现象、影响范围与已尝试的操作"
        />
      </NFormItem>
      <div v-if="kbSuggestions.length" class="kb-hint">
        <div class="kb-hint-title">知识库参考（点击引用可追加到问题描述）</div>
        <div v-for="kb in kbSuggestions" :key="kb.id" class="kb-hint-row">
          <span class="kb-hint-no">{{ kb.kbNo }}</span>
          <span class="kb-hint-text">{{ kb.title }}</span>
          <NButton size="tiny" text type="primary" @click="quoteKb(kb.kbNo, kb.summary)">引用</NButton>
        </div>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">提交工单</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
.priority-box {
  display: flex;
  gap: 14px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  margin-bottom: 14px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.priority-main {
  flex: 1 1 auto;
  min-width: 0;
}
.priority-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.priority-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}
.priority-desc {
  font-size: 12px;
  color: var(--text-3);
}
.priority-sla {
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}
.priority-sla b {
  color: var(--text-1);
}
.matrix {
  display: grid;
  flex: 0 0 auto;
  grid-template-columns: 30px repeat(3, 26px);
  gap: 2px;
  font-size: 10.5px;
  text-align: center;
}
.matrix-corner,
.matrix-col-head,
.matrix-row-head {
  display: grid;
  place-items: center;
  color: var(--text-3);
}
.matrix-corner {
  font-size: 9px;
  line-height: 1.1;
}
.matrix-cell {
  display: grid;
  place-items: center;
  height: 20px;
  font-weight: 600;
  color: var(--text-2);
  background: var(--card-color);
  border: 1px solid transparent;
  border-radius: 3px;
}
.matrix-cell.pri-P1 {
  color: rgb(var(--error-color));
}
.matrix-cell.pri-P2 {
  color: rgb(var(--warning-color));
}
.matrix-cell.pri-P3 {
  color: rgb(var(--info-color));
}
.matrix-cell.pri-P4 {
  color: var(--text-3);
}
.matrix-cell.is-active {
  border-color: currentcolor;
  box-shadow: 0 0 0 1px currentcolor inset;
}
.kb-hint {
  padding: 8px 10px;
  font-size: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.kb-hint-title {
  margin-bottom: 4px;
  font-weight: 600;
  color: var(--text-2);
}
.kb-hint-row {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 2px 0;
}
.kb-hint-no {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.kb-hint-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
