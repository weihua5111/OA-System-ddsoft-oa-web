<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NStatistic,
  NTab,
  NTabs,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createCounterparty,
  getCounterpartyContractStats,
  getCounterpartyList,
  toggleCounterpartyStatus,
  updateCounterparty
} from '../demo/api/counterparty';
import { COUNTERPARTY_STATUS_MAP, COUNTERPARTY_TYPE_MAP, CREDIT_LEVEL_MAP } from '../demo/constants';
import { formatMoney } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { Counterparty } from '../demo/types';

const message = useMessage();
const dialog = useDialog();

const query = reactive<{
  keyword: string;
  type: string;
  creditLevel: string;
  status: string;
  page: number;
  pageSize: number;
}>({ keyword: '', type: '', creditLevel: '', status: '', page: 1, pageSize: 10 });

const typeKey = computed({
  get: () => query.type,
  set: v => {
    query.type = v;
    query.page = 1;
    load();
  }
});
const creditKey = computed({
  get: () => query.creditLevel,
  set: v => {
    query.creditLevel = v;
    query.page = 1;
    load();
  }
});
const loading = ref(false);
const list = ref<Counterparty[]>([]);
const total = ref(0);

async function load() {
  loading.value = true;
  try {
    const r = await getCounterpartyList({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      type: query.type || undefined,
      creditLevel: query.creditLevel || undefined,
      status: query.status || undefined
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

/* ------------------------------ 新增/编辑 ------------------------------ */
const showEdit = ref(false);
const editingId = ref('');
const form = reactive({
  name: '',
  shortName: '',
  type: 'customer',
  creditLevel: 'B',
  taxNo: '',
  legalPerson: '',
  contactName: '',
  contactPhone: '',
  address: '',
  bankName: '',
  bankAccount: '',
  remark: ''
});

function openCreate() {
  editingId.value = '';
  Object.assign(form, {
    name: '',
    shortName: '',
    type: 'customer',
    creditLevel: 'B',
    taxNo: '',
    legalPerson: '',
    contactName: '',
    contactPhone: '',
    address: '',
    bankName: '',
    bankAccount: '',
    remark: ''
  });
  showEdit.value = true;
}
function openEdit(row: Counterparty) {
  editingId.value = row.id;
  Object.assign(form, {
    name: row.name,
    shortName: row.shortName,
    type: row.type,
    creditLevel: row.creditLevel,
    taxNo: row.taxNo,
    legalPerson: row.legalPerson,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    address: row.address,
    bankName: row.bankName,
    bankAccount: row.bankAccount,
    remark: row.remark ?? ''
  });
  showEdit.value = true;
}

async function save() {
  if (!form.name.trim()) {
    message.warning('请填写相对方名称');
    return;
  }
  const payload: Partial<Counterparty> = {
    ...form,
    type: form.type as Counterparty['type'],
    creditLevel: form.creditLevel as Counterparty['creditLevel']
  };
  if (editingId.value) {
    await updateCounterparty(editingId.value, payload);
    message.success('相对方已更新');
  } else {
    await createCounterparty(payload);
    message.success('相对方已创建');
  }
  showEdit.value = false;
  load();
}

async function toggleStatus(row: Counterparty) {
  const next = row.status === 'active' ? 'frozen' : 'active';
  dialog.warning({
    title: next === 'frozen' ? '冻结相对方' : '恢复合作',
    content:
      next === 'frozen'
        ? `冻结后「${row.name}」将无法作为新增合同的相对方，确定继续？`
        : `恢复「${row.name}」的合作状态？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      await toggleCounterpartyStatus(row.id);
      message.success('状态已更新');
      load();
    }
  });
}

/* ------------------------------ 合作记录 ------------------------------ */
const showStats = ref(false);
const stats = ref<{
  totalContracts: number;
  totalAmount: number;
  activeContracts: number;
  overdueCount: number;
  recentContracts: { contractNo: string; name: string; amount: number; status: string; signDate: string }[];
} | null>(null);
const statsName = ref('');

async function openStats(row: Counterparty) {
  statsName.value = row.name;
  stats.value = await getCounterpartyContractStats(row.id);
  showStats.value = true;
}

const riskFlagText = (row: Counterparty) => (row.riskFlag ? '涉诉/预警' : '正常');

/* ------------------------------ 列配置 ------------------------------ */
const columns: DataTableColumns<Counterparty> = [
  {
    title: '相对方',
    key: 'name',
    width: 220,
    render: row =>
      h('div', [
        h('div', { class: 'text-13px font-medium' }, row.name),
        h('div', { class: 'text-12px text-gray-400' }, `${row.shortName} · ${row.legalPerson || '-'}`)
      ])
  },
  {
    title: '类型',
    key: 'type',
    width: 86,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          color: {
            color: `${COUNTERPARTY_TYPE_MAP[row.type].color}1a`,
            textColor: COUNTERPARTY_TYPE_MAP[row.type].color
          },
          bordered: false
        },
        { default: () => COUNTERPARTY_TYPE_MAP[row.type].label }
      )
  },
  {
    title: '信用',
    key: 'creditLevel',
    width: 80,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          type: ({ A: 'success', B: 'primary', C: 'warning', D: 'error' } as const)[row.creditLevel],
          bordered: false
        },
        { default: () => CREDIT_LEVEL_MAP[row.creditLevel].label }
      )
  },
  {
    title: '联系人',
    key: 'contact',
    width: 140,
    render: row =>
      h('div', [
        h('div', { class: 'text-13px' }, row.contactName || '-'),
        h('div', { class: 'text-12px text-gray-400' }, row.contactPhone || '')
      ])
  },
  {
    title: '合作次数',
    key: 'cooperationCount',
    width: 88,
    align: 'right',
    render: row => h('span', { class: 'text-13px' }, `${row.cooperationCount} 次`)
  },
  {
    title: '合作金额(¥)',
    key: 'cooperationAmount',
    width: 120,
    align: 'right',
    render: row => h('span', { class: 'text-13px font-medium' }, formatMoney(row.cooperationAmount, 0))
  },
  {
    title: '风险',
    key: 'riskFlag',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.riskFlag ? 'error' : 'success', bordered: false },
        { default: () => riskFlagText(row) }
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 86,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          type: ({ active: 'success', frozen: 'warning', blacklist: 'error' } as const)[row.status],
          bordered: false
        },
        { default: () => COUNTERPARTY_STATUS_MAP[row.status].label }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 10 },
        {
          default: () => [
            h(
              NButton,
              { text: true, size: 'small', type: 'primary', onClick: () => openStats(row) },
              { default: () => '合作' }
            ),
            h(
              NButton,
              { text: true, size: 'small', type: 'info', onClick: () => openEdit(row) },
              { default: () => '编辑' }
            ),
            row.status === 'active'
              ? h(
                  NButton,
                  { text: true, size: 'small', type: 'warning', onClick: () => toggleStatus(row) },
                  { default: () => '冻结' }
                )
              : h(
                  NButton,
                  { text: true, size: 'small', type: 'success', onClick: () => toggleStatus(row) },
                  { default: () => '恢复' }
                )
          ]
        }
      )
  }
];

// 20261204-chenweihua：补 extra 副文本，和其他演示页的指标卡保持同一高度与信息密度
const summaryCards = computed(() => {
  const l = list.value;
  const customer = l.filter(x => x.type === 'customer').length;
  const supplier = l.filter(x => x.type === 'supplier').length;
  const partner = l.filter(x => x.type === 'partner').length;
  return [
    {
      label: '相对方总数',
      value: total.value,
      color: '#2563eb',
      extra: `${customer} 客户 · ${supplier} 供应商 · ${partner} 合作方`
    },
    { label: '客户', value: customer, color: '#0891b2', extra: '对外销售与回款主体' },
    { label: '供应商', value: supplier, color: '#7c3aed', extra: '采购与外包结算主体' },
    { label: '风险预警', value: l.filter(x => x.riskFlag).length, color: '#dc2626', extra: '存在风险标记，需跟踪' },
    {
      label: '黑名单',
      value: l.filter(x => x.status === 'blacklist').length,
      color: '#dc2626',
      extra: '已冻结，不可新签合同'
    }
  ];
});

const typeOptions = Object.entries(COUNTERPARTY_TYPE_MAP).map(([v, m]) => ({ label: m.label, value: v }));
const creditOptions = Object.entries(CREDIT_LEVEL_MAP).map(([v, m]) => ({ label: m.label, value: v }));
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="COUNTERPARTY"
      title="相对方管理"
      subtitle="客户/供应商/合作方主体档案：信用等级、合作记录与风险状态统一维护"
      :actions="[
        { label: '新增相对方', key: 'create' },
        { label: '刷新', key: 'refresh' }
      ]"
      @action="k => (k === 'create' ? openCreate() : load())"
    />

    <div class="stat-strip">
      <div v-for="c in summaryCards" :key="c.label" class="stat-tile">
        <span class="stat-label">{{ c.label }}</span>
        <strong class="stat-value" :style="{ color: c.color }">{{ c.value }}</strong>
        <span class="stat-extra">{{ c.extra }}</span>
      </div>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <NTabs v-model:value="typeKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部类型</NTab>
          <NTab name="customer">客户</NTab>
          <NTab name="supplier">供应商</NTab>
          <NTab name="partner">合作方</NTab>
        </NTabs>
        <NTabs v-model:value="creditKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部信用</NTab>
          <NTab name="A">A 级</NTab>
          <NTab name="B">B 级</NTab>
          <NTab name="C">C 级</NTab>
          <NTab name="D">D 级</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="名称/简称/税号/联系人"
          clearable
          class="!w-52"
          size="small"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 家</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as Counterparty).id"
        size="small"
        :scroll-x="1180"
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

    <!-- 新建/编辑弹窗 -->
    <NModal v-model:show="showEdit" preset="card" :title="editingId ? '编辑相对方' : '新增相对方'" style="width: 680px">
      <NForm label-placement="left" :label-width="88">
        <div class="grid grid-cols-2 gap-x-4">
          <NFormItem label="全称" required>
            <NInput v-model:value="form.name" placeholder="营业执照全称" />
          </NFormItem>
          <NFormItem label="简称">
            <NInput v-model:value="form.shortName" placeholder="常用简称" />
          </NFormItem>
          <NFormItem label="类型">
            <NSelect v-model:value="form.type" :options="typeOptions" />
          </NFormItem>
          <NFormItem label="信用等级">
            <NSelect v-model:value="form.creditLevel" :options="creditOptions" />
          </NFormItem>
          <NFormItem label="税号">
            <NInput v-model:value="form.taxNo" placeholder="统一社会信用代码" />
          </NFormItem>
          <NFormItem label="法人代表">
            <NInput v-model:value="form.legalPerson" />
          </NFormItem>
          <NFormItem label="联系人">
            <NInput v-model:value="form.contactName" />
          </NFormItem>
          <NFormItem label="联系电话">
            <NInput v-model:value="form.contactPhone" placeholder="手机/座机" />
          </NFormItem>
          <NFormItem label="开户银行">
            <NInput v-model:value="form.bankName" />
          </NFormItem>
          <NFormItem label="银行账号">
            <NInput v-model:value="form.bankAccount" />
          </NFormItem>
        </div>
        <NFormItem label="注册地址" class="!mb-0">
          <NInput v-model:value="form.address" type="textarea" :rows="2" />
        </NFormItem>
        <NFormItem label="备注" class="mt-4">
          <NInput v-model:value="form.remark" type="textarea" :rows="2" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showEdit = false">取消</NButton>
          <NButton type="primary" @click="save">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 合作记录抽屉 -->
    <NDrawer v-model:show="showStats" :width="520">
      <NDrawerContent :title="`合作记录 · ${statsName}`" closable>
        <template v-if="stats">
          <NGrid :cols="4" :x-gap="10" class="mb-4">
            <NGridItem>
              <NStatistic label="合作合同">
                <NText strong>{{ stats.totalContracts }}</NText>
              </NStatistic>
            </NGridItem>
            <NGridItem>
              <NStatistic label="累计金额">
                <NText strong>¥{{ formatMoney(stats.totalAmount, 0) }}</NText>
              </NStatistic>
            </NGridItem>
            <NGridItem>
              <NStatistic label="执行中">
                <NText strong>{{ stats.activeContracts }}</NText>
              </NStatistic>
            </NGridItem>
            <NGridItem>
              <NStatistic label="逾期">
                <NText strong>{{ stats.overdueCount }}</NText>
              </NStatistic>
            </NGridItem>
          </NGrid>
          <div class="mb-2 text-14px font-semibold">近期合作合同</div>
          <NEmpty v-if="!stats.recentContracts.length" description="暂无合作合同" />
          <NTimeline v-else>
            <NTimelineItem
              v-for="c in stats.recentContracts"
              :key="c.contractNo"
              :title="c.name"
              :content="`${c.contractNo} · ¥${formatMoney(c.amount, 0)} · 签订 ${c.signDate}`"
            />
          </NTimeline>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
