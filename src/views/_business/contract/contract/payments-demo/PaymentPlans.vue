<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NProgress,
  NSelect,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type LedgerSummary, addPlan, getLedgerSummary, getPlanLedger } from '../demo/api/payment';
import { getContractList } from '../demo/api/contract';
import { DIRECTION_MAP, PLAN_STATUS_MAP } from '../demo/constants';
import { formatDate, formatMoney, formatMoneyShort } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { PayDirection, PaymentPlan } from '../demo/types';

const route = useRoute();
const router = useRouter();
const message = useMessage();

/* ------------------------------ 筛选 ------------------------------ */
const query = reactive<{
  direction: PayDirection | 'all';
  status: string;
  keyword: string;
  overdue: boolean;
  upcoming: boolean;
  page: number;
  pageSize: number;
}>({
  direction: 'all',
  status: '',
  keyword: '',
  overdue: false,
  upcoming: false,
  page: 1,
  pageSize: 10
});

const statusTabs = [
  { label: '全部', value: '' },
  { label: '已结清', value: 'settled' },
  { label: '部分核销', value: 'partial' },
  { label: '未到期', value: 'pending' },
  { label: '已逾期', value: 'overdue' }
];

// 消费驾驶舱跳转 ?overdue=1 / ?upcoming=1
if (route.query.overdue === '1') query.overdue = true;
if (route.query.upcoming === '1') query.upcoming = true;

const directionKey = computed({
  get: () => query.direction,
  set: v => {
    query.direction = v as PayDirection | 'all';
    query.page = 1;
    load();
  }
});
const statusKey = computed({
  get: () => query.status,
  set: v => {
    query.status = v;
    query.page = 1;
    load();
  }
});

function toggleFlag(flag: 'overdue' | 'upcoming') {
  query[flag] = !query[flag];
  query.page = 1;
  load();
}

/* ------------------------------ 数据加载 ------------------------------ */
const loading = ref(false);
const list = ref<(PaymentPlan & { contractNo: string; contractName: string; counterparty: string })[]>([]);
const total = ref(0);
const summary = ref<LedgerSummary | null>(null);

async function load() {
  loading.value = true;
  try {
    const [ledger, s] = await Promise.all([
      getPlanLedger({
        page: query.page,
        pageSize: query.pageSize,
        direction: query.direction === 'all' ? undefined : query.direction,
        status: query.status || undefined,
        keyword: query.keyword || undefined,
        overdue: query.overdue || undefined,
        upcoming: query.upcoming || undefined
      }),
      getLedgerSummary(query.direction === 'all' ? undefined : query.direction)
    ]);
    list.value = ledger.list;
    total.value = ledger.total;
    summary.value = s;
  } finally {
    loading.value = false;
  }
}

function search() {
  query.page = 1;
  load();
}

onMounted(load);

/* ------------------------------ 新增计划 ------------------------------ */
const showAdd = ref(false);
const contractOptions = ref<{ label: string; value: string }[]>([]);
const planForm = reactive({
  contractId: '' as string,
  direction: 'pay' as PayDirection,
  name: '',
  amount: 0,
  ratio: 0,
  planDate: Date.now() + 30 * 86400000,
  condition: ''
});

async function openAdd() {
  if (!contractOptions.value.length) {
    const r = await getContractList({ page: 1, pageSize: 200 });
    contractOptions.value = r.list.map(c => ({ label: `${c.contractNo} · ${c.name}`, value: c.id }));
  }
  planForm.contractId = '';
  planForm.name = '';
  planForm.amount = 0;
  planForm.ratio = 0;
  planForm.condition = '';
  showAdd.value = true;
}

function fmtDay(v: number): string {
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function submitPlan() {
  if (!planForm.contractId) {
    message.warning('请选择所属合同');
    return;
  }
  if (planForm.amount <= 0) {
    message.warning('请填写计划金额');
    return;
  }
  await addPlan({
    contractId: planForm.contractId,
    name: planForm.name || `${planForm.direction === 'receive' ? '收款' : '付款'}节点`,
    direction: planForm.direction,
    amount: planForm.amount,
    ratio: planForm.ratio,
    planDate: fmtDay(planForm.planDate),
    condition: planForm.condition
  });
  message.success('计划已新增');
  showAdd.value = false;
  load();
}

const canAdd = computed(() => planForm.contractId && planForm.amount > 0);

/* ------------------------------ 列配置 ------------------------------ */
const columns: DataTableColumns<PaymentPlan & { contractNo: string; contractName: string; counterparty: string }> = [
  {
    title: '合同',
    key: 'contractName',
    width: 210,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        h('div', { class: 'text-13px font-medium' }, row.contractName),
        h('div', { class: 'text-12px text-gray-400' }, row.contractNo)
      ])
  },
  {
    title: '计划',
    key: 'name',
    width: 160,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        h('div', { class: 'text-13px' }, `#${row.batchNo} ${row.name}`),
        row.condition ? h('div', { class: 'text-12px text-gray-400 truncate' }, row.condition) : null
      ])
  },
  {
    title: '方向',
    key: 'direction',
    width: 70,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.direction === 'receive' ? 'success' : 'warning', bordered: false },
        { default: () => (row.direction === 'receive' ? '收款' : '付款') }
      )
  },
  {
    title: '相对方',
    key: 'counterparty',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => h('span', { class: 'text-13px' }, row.counterparty || '-')
  },
  {
    title: '金额(¥)',
    key: 'amount',
    width: 130,
    align: 'right',
    render: row => h('span', { class: 'text-13px font-medium' }, formatMoney(row.amount, 0))
  },
  {
    title: '计划日期',
    key: 'planDate',
    width: 110,
    render: row => h('span', { class: 'text-13px' }, formatDate(row.planDate))
  },
  {
    title: '已核销',
    key: 'paidAmount',
    width: 90,
    align: 'right',
    render: row => h('span', { class: 'text-13px text-gray-500' }, formatMoney(row.paidAmount ?? 0, 0))
  },
  {
    title: '结清进度',
    key: 'settle',
    width: 130,
    render: row => {
      const pct = row.amount > 0 ? Math.min(100, Math.round(((row.paidAmount ?? 0) / row.amount) * 100)) : 0;
      return h(NProgress, {
        type: 'line',
        percentage: pct,
        height: 6,
        color: pct >= 100 ? '#16a34a' : '#2563eb',
        railColor: '#eef2f7'
      });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: PLAN_STATUS_MAP[row.status].tag, bordered: false },
        { default: () => PLAN_STATUS_MAP[row.status].label }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: () => router.push(`/oa/contract/detail/${row.contractId}?tab=finance`)
        },
        { default: () => '查看' }
      )
  }
];

const statCards = computed(() => {
  const s = summary.value;
  if (!s) return [];
  return [
    {
      label: '计划总额',
      value: `¥${formatMoneyShort(s.totalPlanAmount)}`,
      color: '#2563eb',
      extra: `共 ${s.planCount} 条计划`
    },
    { label: '已核销', value: `¥${formatMoneyShort(s.settledAmount)}`, color: '#16a34a' },
    { label: '待执行', value: `¥${formatMoneyShort(s.pendingAmount)}`, color: '#d97706' },
    { label: '逾期未结', value: `¥${formatMoneyShort(s.overdueAmount)}`, color: '#dc2626' },
    { label: '30 天内到期', value: `¥${formatMoneyShort(s.upcoming30)}`, color: '#7c3aed' }
  ];
});
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="PAYMENT PLAN"
      title="收付款计划台账"
      subtitle="跨合同资金安排总览：结清进度、逾期与临近到期一目了然"
      :actions="[
        { label: '新增计划', key: 'create' },
        { label: '刷新', key: 'refresh' }
      ]"
      @action="k => (k === 'create' ? openAdd() : load())"
    />

    <!-- 统计卡 -->
    <div class="stat-strip">
      <div v-for="c in statCards" :key="c.label" class="stat-tile">
        <span class="stat-label">{{ c.label }}</span>
        <strong class="stat-value" :style="{ color: c.color }">{{ c.value }}</strong>
        <span v-if="c.extra" class="stat-extra">{{ c.extra }}</span>
      </div>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <!-- 筛选 -->
      <div class="mb-3 flex flex-nowrap items-center gap-2">
        <NTabs v-model:value="directionKey" type="segment" size="small" class="shrink-0">
          <NTab name="all">全部方向</NTab>
          <NTab name="receive">收款</NTab>
          <NTab name="pay">付款</NTab>
        </NTabs>
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0">
          <NTab v-for="t in statusTabs" :key="t.value" :name="t.value">{{ t.label }}</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="合同名称/编号/计划名"
          clearable
          class="!w-52"
          size="small"
          @keyup.enter="search"
        />
        <NButton
          size="small"
          :type="query.overdue ? 'error' : 'default'"
          :secondary="query.overdue"
          @click="toggleFlag('overdue')"
        >
          仅看逾期
        </NButton>
        <NButton
          size="small"
          :type="query.upcoming ? 'primary' : 'default'"
          :secondary="query.upcoming"
          @click="toggleFlag('upcoming')"
        >
          30 天内到期
        </NButton>
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto shrink-0 whitespace-nowrap text-13px text-gray-400">共 {{ total }} 条计划</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as PaymentPlan & { contractNo: string }).contractNo + '-' + (r as PaymentPlan).batchNo"
        size="small"
        :scroll-x="1080"
      />
      <div class="mt-3 flex justify-end">
        <NPagination
          v-model:page="query.page"
          :page-size="query.pageSize"
          :item-count="total"
          size="small"
          @update:page="load"
        />
      </div>
    </NCard>

    <!-- 新增计划弹窗 -->
    <NModal v-model:show="showAdd" preset="card" title="新增收付款计划" style="width: 560px">
      <NForm label-placement="left" :label-width="84">
        <NFormItem label="所属合同" required>
          <NSelect v-model:value="planForm.contractId" :options="contractOptions" filterable placeholder="选择合同" />
        </NFormItem>
        <NFormItem label="方向" required>
          <NSelect
            v-model:value="planForm.direction"
            :options="Object.entries(DIRECTION_MAP).map(([v, m]) => ({ label: m.label, value: v }))"
          />
        </NFormItem>
        <NFormItem label="节点名称">
          <NInput v-model:value="planForm.name" placeholder="如：预付款 / 进度款 / 质保金" />
        </NFormItem>
        <NFormItem label="金额(¥)" required>
          <NInputNumber v-model:value="planForm.amount" :min="0" :step="10000" w-full />
        </NFormItem>
        <NFormItem label="占比(%)">
          <NInputNumber v-model:value="planForm.ratio" :min="0" :max="100" w-full />
        </NFormItem>
        <NFormItem label="计划日期" required>
          <NDatePicker v-model:value="planForm.planDate" type="date" w-full />
        </NFormItem>
        <NFormItem label="支付条件">
          <NInput
            v-model:value="planForm.condition"
            type="textarea"
            :rows="2"
            placeholder="触发条件，如：验收合格后 15 日内"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showAdd = false">取消</NButton>
          <NButton type="primary" :disabled="!canAdd" @click="submitPlan">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
