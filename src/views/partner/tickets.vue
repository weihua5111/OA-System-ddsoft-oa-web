<script setup lang="ts">
// 20261114-chenweihua：服务工单页（SLA 双时钟 + 受理/解决/回访全流程 + 知识库引用）。
// 依赖：demo/service（数据与派生口径）、PvTicketDetail / PvTicketKb。被依赖：路由 /partner/tickets。
// 约束：SLA 阈值与超时判定一律取数据层函数，页面不实现规则；写操作只走动作函数；低分回访必须写原因。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  LOW_SCORE_MAX,
  SATISFACTION_TARGET,
  SLA_RESOLVE_HOURS,
  SLA_RESPONSE_HOURS,
  type Ticket,
  type TicketCategory,
  type TicketPriority,
  createTicket,
  isResolveOverdue,
  isResponseOverdue,
  partnerName,
  resolveRemainHours,
  responseRemainHours,
  serviceMetrics,
  svdb,
  ticketCategoryLabel,
  ticketPriorityLabel,
  ticketPriorityTagType,
  ticketStatusLabel,
  ticketStatusTagType,
  wasResolveOverdue
} from './demo/service';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvTicketDetail from './components/PvTicketDetail.vue';
import PvTicketKb from './components/PvTicketKb.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvTickets' });

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const categoryFilter = ref<string | null>(null);
const priorityFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({
  partner: null,
  category: null,
  priority: null,
  status: null,
  special: null
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const categoryOptions = Object.entries(ticketCategoryLabel).map(([value, label]) => ({ label, value }));
const priorityOptions = Object.entries(ticketPriorityLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(ticketStatusLabel).map(([value, label]) => ({ label, value }));
const specialOptions = [
  { label: '响应超时', value: 'responseOverdue' },
  { label: '解决超时', value: 'resolveOverdue' },
  { label: '待回访', value: 'unrated' },
  { label: '低分回访', value: 'lowScore' }
];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'category', label: '分类', options: categoryOptions },
  { key: 'priority', label: '优先级', options: priorityOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'special', label: '专项', options: specialOptions }
];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'category') categoryFilter.value = value;
  if (key === 'priority') priorityFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  categoryFilter.value = null;
  priorityFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, category: null, priority: null, status: null, special: null };
}

// 指标卡
const metrics = computed(() => serviceMetrics());
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['open', '待受理', m.open, 'mdi:inbox-outline', 'warning'],
    ['processing', '处理中', m.processing, 'mdi:progress-clock', 'info'],
    ['pending', '待伙伴反馈', m.pending, 'mdi:comment-question-outline', 'default'],
    ['responseOverdue', '响应超时', m.responseOverdue, 'mdi:timer-alert-outline', 'danger'],
    ['resolveOverdue', '解决超时', m.resolveOverdue, 'mdi:alarm-light-outline', 'danger'],
    ['unrated', '待回访', m.resolvedUnrated, 'mdi:star-outline', 'primary']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'open' || key === 'processing' || key === 'pending') return statusFilter.value === key;
  return specialFilter.value === key;
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'open' || key === 'processing' || key === 'pending') {
    statusFilter.value = statusFilter.value === key ? null : key;
    searchValues.value.status = statusFilter.value;
  } else {
    specialFilter.value = specialFilter.value === key ? null : key;
    searchValues.value.special = specialFilter.value;
  }
}

// 列表（排序 = 最需要被看见的在前）
const statusOrder: Record<Ticket['status'], number> = { open: 0, processing: 1, pending: 2, resolved: 3, closed: 4 };
const priorityOrder: Record<TicketPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
function compareAttention(a: Ticket, b: Ticket): number {
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  const ao = isResponseOverdue(a) || isResolveOverdue(a) ? 0 : 1;
  const bo = isResponseOverdue(b) || isResolveOverdue(b) ? 0 : 1;
  if (ao !== bo) return ao - bo;
  const po = priorityOrder[a.priority] - priorityOrder[b.priority];
  if (po !== 0) return po;
  return a.createdAt.localeCompare(b.createdAt);
}

// 20261114-chenweihua：维度筛选与专项筛选各拆一个谓词，合在一个 filter 里分支复杂度超 lint 上限
function matchDims(t: Ticket): boolean {
  if (partnerFilter.value && t.partnerId !== partnerFilter.value) return false;
  if (categoryFilter.value && t.category !== categoryFilter.value) return false;
  if (priorityFilter.value && t.priority !== priorityFilter.value) return false;
  if (statusFilter.value && t.status !== statusFilter.value) return false;
  return true;
}
function matchSpecial(t: Ticket): boolean {
  const s = specialFilter.value;
  if (!s) return true;
  if (s === 'responseOverdue') return isResponseOverdue(t);
  if (s === 'resolveOverdue') return isResolveOverdue(t);
  if (s === 'unrated') return t.status === 'resolved' && !t.satisfaction;
  if (s === 'lowScore') return Boolean(t.satisfaction && t.satisfaction.score <= LOW_SCORE_MAX);
  return true;
}

const filteredTickets = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return svdb.tickets
    .filter(t => {
      if (!matchDims(t) || !matchSpecial(t)) return false;
      if (!k) return true;
      return (
        t.ticketNo.toLowerCase().includes(k) ||
        t.title.toLowerCase().includes(k) ||
        t.desc.toLowerCase().includes(k) ||
        partnerName(t.partnerId).toLowerCase().includes(k)
      );
    })
    .sort(compareAttention);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({
  fallback: 10,
  count: () => filteredTickets.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const detailRef = ref<InstanceType<typeof PvTicketDetail> | null>(null);

function renderResponseSla(t: Ticket) {
  const remain = responseRemainHours(t);
  const done = Boolean(t.respondedAt);
  let text: string;
  if (remain >= 0) {
    text = done ? '按时受理' : `余 ${remain}h`;
  } else {
    text = `${done ? '受理' : '响应'}超时 ${-remain}h`;
  }
  return h('span', { class: remain >= 0 ? 'num' : 'num warn' }, text);
}
function renderResolveSla(t: Ticket) {
  if (t.resolvedAt) {
    const late = wasResolveOverdue(t);
    return h('span', { class: late ? 'num warn' : 'num ok' }, late ? '超时解决' : '按时解决');
  }
  const remain = resolveRemainHours(t);
  return h('span', { class: remain >= 0 ? 'num' : 'num warn' }, remain >= 0 ? `余 ${remain}h` : `超时 ${-remain}h`);
}

const columns: DataTableColumns<Ticket> = [
  {
    title: '工单',
    key: 'ticketNo',
    minWidth: 230,
    render: t =>
      h('div', [
        h('div', { class: 't-no' }, t.ticketNo),
        h('div', t.title),
        h('div', { class: 't-sub' }, partnerName(t.partnerId))
      ])
  },
  { title: '分类', key: 'category', width: 90, render: t => ticketCategoryLabel[t.category] },
  {
    title: '优先级',
    key: 'priority',
    width: 75,
    render: t =>
      h(
        NTag,
        { size: 'small', type: ticketPriorityTagType[t.priority], bordered: false },
        () => ticketPriorityLabel[t.priority]
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 115,
    render: t => {
      const marks: string[] = [];
      if (isResponseOverdue(t)) marks.push('响应超时');
      if (isResolveOverdue(t)) marks.push('解决超时');
      return h('div', [
        h(
          NTag,
          { size: 'small', type: ticketStatusTagType[t.status], bordered: false },
          () => ticketStatusLabel[t.status]
        ),
        marks.length ? h('div', { class: 'sla-mark' }, marks.join(' · ')) : null
      ]);
    }
  },
  { title: '响应 SLA', key: 'responseSla', width: 105, render: renderResponseSla },
  { title: '解决 SLA', key: 'resolveSla', width: 100, render: renderResolveSla },
  {
    title: '回访',
    key: 'satisfaction',
    width: 80,
    render: t => {
      if (t.satisfaction) {
        const low = t.satisfaction.score <= LOW_SCORE_MAX;
        return h('span', { class: low ? 'num warn' : 'num ok' }, `${t.satisfaction.score} 分`);
      }
      return h('span', { class: 'muted' }, t.status === 'resolved' ? '待回访' : '—');
    }
  },
  { title: '创建时间', key: 'createdAt', width: 135, render: t => h('span', { class: 'num' }, t.createdAt) },
  {
    title: '操作',
    key: 'actions',
    width: 70,
    fixed: 'right',
    render: t =>
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => detailRef.value?.open(t.id) },
        { default: () => '详情' }
      )
  }
];

// 新建工单
const showCreate = ref(false);
const form = reactive({
  partnerId: null as string | null,
  category: 'quality' as TicketCategory,
  priority: 'medium' as TicketPriority,
  title: '',
  desc: ''
});
function openCreate(): void {
  form.partnerId = null;
  form.category = 'quality';
  form.priority = 'medium';
  form.title = '';
  form.desc = '';
  showCreate.value = true;
}
async function submitCreate(): Promise<void> {
  const ok = await createTicket({
    partnerId: form.partnerId ?? '',
    category: form.category,
    priority: form.priority,
    title: form.title,
    desc: form.desc
  });
  if (ok) showCreate.value = false;
}

// 口径说明
const slaSummary = computed(() => {
  const r = SLA_RESPONSE_HOURS;
  const s = SLA_RESOLVE_HOURS;
  return `响应时限：紧急 ${r.urgent}h / 高 ${r.high}h / 中 ${r.medium}h / 低 ${r.low}h；解决时限：紧急 ${s.urgent}h / 高 ${s.high}h / 中 ${s.medium}h / 低 ${s.low}h。`;
});
const satisfactionSummary = computed(() => {
  const m = metrics.value;
  const avg = m.avgSatisfaction === null ? '—' : `${m.avgSatisfaction} 分`;
  const rate = m.slaResolveRate === null ? '—' : `${(m.slaResolveRate * 100).toFixed(1)}%`;
  return `当前均分 ${avg}（目标 ${SATISFACTION_TARGET}）· 解决 SLA 达成率 ${rate} · 低分回访 ${m.lowScoreCount} 单`;
});

// 20261226-chenweihua：SLA 与回访口径由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；
// 因含阈值常量与 slaSummary / satisfactionSummary 汇总，desc 改为 computed 字符串
const pageDesc = computed(
  () =>
    '伙伴服务请求统一入口：SLA 双时钟计时 → 受理 → 解决 → 回访评价，高频问题沉淀知识库并反哺处理。' +
    ` SLA 与回访口径（阈值来自数据层）：${slaSummary.value} 受理即停止响应计时；转待伙伴反馈不暂停解决计时；历史解决超时留痕并计入 SLA 达成率。满意度 ≤${LOW_SCORE_MAX} 分必须填写原因。${satisfactionSummary.value}。`
);

const tab = ref('tickets');
const createModalStyle = { width: '560px' };
</script>

<template>
  <PvPage title="服务工单与知识库" :desc="pageDesc">
    <!-- 20261226-chenweihua：工单列表检索条提到页头行，与标题同排；只在「工单列表」页签显示 -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'tickets'"
        placeholder="搜索单号 / 标题 / 描述 / 伙伴"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="openCreate">＋ 新建工单</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="cardActive(c.key)"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NTabs :value="tab" type="line" @update:value="(v: string) => (tab = v)">
      <NTabPane name="tickets" tab="工单列表" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filteredTickets"
            :row-key="(r: Ticket) => r.id"
            :pagination="pagination"
            :scroll-x="1080"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="kb" tab="知识库" display-directive="show:lazy">
        <PvTicketKb :active="tab === 'kb'" />
      </NTabPane>
    </NTabs>

    <NModal
      :show="showCreate"
      preset="card"
      title="新建工单"
      :style="createModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showCreate = v)"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            placeholder="选择伙伴"
            filterable
            @update:value="(v: string | null) => (form.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="分类">
          <NSelect
            :value="form.category"
            :options="categoryOptions"
            @update:value="(v: TicketCategory) => (form.category = v)"
          />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect
            :value="form.priority"
            :options="priorityOptions"
            @update:value="(v: TicketPriority) => (form.priority = v)"
          />
        </NFormItem>
        <NFormItem label="标题">
          <NInput :value="form.title" placeholder="一句话概括问题" @update:value="(v: string) => (form.title = v)" />
        </NFormItem>
        <NFormItem label="问题描述">
          <NInput
            :value="form.desc"
            type="textarea"
            :rows="3"
            placeholder="涉及订单 / 批次 / 现象，便于处理人定位"
            @update:value="(v: string) => (form.desc = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">提交工单</NButton>
        </NSpace>
      </template>
    </NModal>

    <PvTicketDetail ref="detailRef" />
  </PvPage>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
.t-no {
  font-weight: 600;
  font-size: 12px;
  color: var(--pv-muted);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.sla-mark {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-error);
}
.num {
  font-variant-numeric: tabular-nums;
}
.warn {
  color: var(--pv-error);
}
.ok {
  color: var(--pv-success);
}
.muted {
  color: var(--pv-faint);
}
</style>
