<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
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
  NSelect,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { addPaymentRecord, getPlanLedger, getRecordLedger } from '../demo/api/payment';
import { RECORD_STATUS_MAP } from '../demo/constants';
import { formatDate, formatMoney } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { PayDirection, PaymentRecord } from '../demo/types';

const message = useMessage();

/* ------------------------------ 筛选 ------------------------------ */
const query = reactive<{
  direction: PayDirection | 'all';
  status: string;
  keyword: string;
  page: number;
  pageSize: number;
}>({ direction: 'all', status: '', keyword: '', page: 1, pageSize: 10 });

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

/* ------------------------------ 数据加载 ------------------------------ */
const loading = ref(false);
const list = ref<(PaymentRecord & { contractName?: string; contractNo?: string; planName?: string })[]>([]);
const total = ref(0);

async function load() {
  loading.value = true;
  try {
    const r = await getRecordLedger({
      page: query.page,
      pageSize: query.pageSize,
      direction: query.direction === 'all' ? undefined : query.direction,
      status: query.status || undefined,
      keyword: query.keyword || undefined
    });
    list.value = r.list;
    total.value = r.total;
  } finally {
    loading.value = false;
  }
}

function search() {
  query.page = 1;
  load();
}
onMounted(load);

/* ------------------------------ 新增流水 ------------------------------ */
const showAdd = ref(false);
const planOptions = ref<{ label: string; value: string }[]>([]);
const recForm = reactive({
  planId: '' as string,
  amount: 0,
  payDate: Date.now(),
  method: 'bank_transfer',
  accountName: '',
  accountNo: '',
  payer: '',
  payee: '',
  remark: ''
});

const methodOptions = [
  { label: '银行转账', value: 'bank_transfer' },
  { label: '电汇', value: 'wire' },
  { label: '承兑汇票', value: 'acceptance' },
  { label: '现金', value: 'cash' },
  { label: '其他', value: 'other' }
];

async function openAdd() {
  const r = await getPlanLedger({ page: 1, pageSize: 200, status: 'pending' }).catch(() => null);
  if (r) {
    planOptions.value = r.list.map(p => ({
      label: `${p.contractNo || ''} · ${p.name}（¥${formatMoney(p.amount, 0)}）`,
      value: p.id
    }));
  }
  recForm.planId = '';
  recForm.amount = 0;
  recForm.remark = '';
  showAdd.value = true;
}

function fmtDay(v: number): string {
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function submitRec() {
  if (!recForm.planId) {
    message.warning('请选择关联计划');
    return;
  }
  if (recForm.amount <= 0) {
    message.warning('请填写实际金额');
    return;
  }
  await addPaymentRecord({
    planId: recForm.planId,
    amount: recForm.amount,
    payDate: fmtDay(recForm.payDate),
    method: recForm.method,
    accountName: recForm.accountName,
    accountNo: recForm.accountNo,
    payer: recForm.payer,
    payee: recForm.payee,
    remark: recForm.remark,
    status: 'success'
  });
  message.success('流水登记成功');
  showAdd.value = false;
  load();
}

const canAdd = computed(() => recForm.planId && recForm.amount > 0);

/* ------------------------------ 列配置 ------------------------------ */
const columns: DataTableColumns<PaymentRecord & { contractName?: string; contractNo?: string; planName?: string }> = [
  {
    title: '登记日期',
    key: 'payDate',
    width: 100,
    render: row => h('span', { class: 'text-13px' }, formatDate(row.payDate))
  },
  {
    title: '关联计划',
    key: 'plan',
    width: 180,
    render: row =>
      h('div', [
        row.contractNo ? h('div', { class: 'text-12px text-gray-400' }, row.contractNo) : null,
        h('div', { class: 'text-13px' }, row.planName || '-')
      ])
  },
  {
    title: '方向',
    key: 'direction',
    width: 68,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.direction === 'receive' ? 'success' : 'warning', bordered: false },
        { default: () => (row.direction === 'receive' ? '收款' : '付款') }
      )
  },
  {
    title: '金额(¥)',
    key: 'amount',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'text-13px font-medium' }, formatMoney(row.amount, 2))
  },
  {
    title: '方式',
    key: 'method',
    width: 110,
    render: row =>
      h('span', { class: 'text-13px' }, methodOptions.find(m => m.value === row.method)?.label ?? row.method)
  },
  {
    title: '付款方',
    key: 'payer',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => h('span', { class: 'text-13px' }, row.payer || '-')
  },
  {
    title: '收款方',
    key: 'payee',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => h('span', { class: 'text-13px' }, row.payee || '-')
  },
  {
    title: '银行账户',
    key: 'account',
    width: 140,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.accountNo) return h('span', { class: 'text-12px text-gray-400' }, '-');
      return h('div', [
        h('div', { class: 'text-13px' }, row.accountName || ''),
        h('div', { class: 'text-12px text-gray-400' }, row.accountNo)
      ]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 76,
    render: row =>
      h(
        NTag,
        { size: 'small', type: RECORD_STATUS_MAP[row.status]?.tag ?? 'default', bordered: false },
        { default: () => RECORD_STATUS_MAP[row.status]?.label ?? row.status }
      )
  },
  {
    title: '备注',
    key: 'remark',
    minWidth: 180,
    // 20261204-chenweihua：ellipsis + 自定义 render 时 naive 不会给内层元素加省略号，
    // 文字被表格右边缘硬切；改用 ellipsis-cell 自截断并挂 title 兜底提示
    render: row =>
      h('span', { class: 'text-13px text-gray-500 ellipsis-cell', title: row.remark || '' }, row.remark || '-')
  }
];
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="PAYMENT RECORDS"
      title="收付款流水登记"
      subtitle="按计划核销的实际收付款记录，形成完整资金台账"
      :actions="[
        { label: '登记流水', key: 'create' },
        { label: '刷新', key: 'refresh' }
      ]"
      @action="k => (k === 'create' ? openAdd() : load())"
    />

    <NCard :bordered="false" class="!shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <NTabs v-model:value="directionKey" type="segment" size="small" class="shrink-0">
          <NTab name="all">全部</NTab>
          <NTab name="receive">收款</NTab>
          <NTab name="pay">付款</NTab>
        </NTabs>
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部状态</NTab>
          <NTab name="success">成功</NTab>
          <NTab name="failed">失败</NTab>
          <NTab name="voided">已冲正</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="计划名/账户/备注"
          clearable
          class="!w-52"
          size="small"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 笔流水</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as PaymentRecord).id"
        size="small"
        :scroll-x="1520"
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

    <!-- 登记流水弹窗 -->
    <NModal v-model:show="showAdd" preset="card" title="登记收付款流水" style="width: 560px">
      <NForm label-placement="left" :label-width="84">
        <NFormItem label="关联计划" required>
          <NSelect v-model:value="recForm.planId" :options="planOptions" filterable placeholder="选择待执行计划" />
        </NFormItem>
        <NFormItem label="实际金额(¥)" required>
          <NInputNumber v-model:value="recForm.amount" :min="0" :step="1000" :precision="2" w-full />
        </NFormItem>
        <NFormItem label="到账日期">
          <NDatePicker v-model:value="recForm.payDate" type="date" w-full />
        </NFormItem>
        <NFormItem label="支付方式">
          <NSelect v-model:value="recForm.method" :options="methodOptions" />
        </NFormItem>
        <NFormItem label="付款方">
          <NInput v-model:value="recForm.payer" placeholder="付款单位/个人" />
        </NFormItem>
        <NFormItem label="收款方">
          <NInput v-model:value="recForm.payee" placeholder="收款单位/个人" />
        </NFormItem>
        <NFormItem label="银行名称">
          <NInput v-model:value="recForm.accountName" placeholder="开户银行" />
        </NFormItem>
        <NFormItem label="银行账号">
          <NInput v-model:value="recForm.accountNo" placeholder="尾号后 4 位亦可" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="recForm.remark" type="textarea" :rows="2" placeholder="备注信息" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showAdd = false">取消</NButton>
          <NButton type="primary" :disabled="!canAdd" @click="submitRec">登记</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
