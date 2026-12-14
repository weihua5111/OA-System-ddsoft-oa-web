<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { addRisk, getContractList, getRiskLedger, getRiskSummary } from '../demo/api/contract';
import { RISK_LEVEL_MAP, RISK_STATUS_MAP, STAFF_POOL } from '../demo/constants';
import { formatDate } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { ContractRisk } from '../demo/types';

const router = useRouter();
const message = useMessage();

const CATEGORY_MAP: Record<string, { label: string; color: string }> = {
  legal: { label: '法律', color: '#7c3aed' },
  finance: { label: '财务', color: '#d97706' },
  performance: { label: '履约', color: '#2563eb' },
  compliance: { label: '合规', color: '#0891b2' },
  other: { label: '其他', color: '#64748b' }
};

const query = reactive<{
  level: string;
  category: string;
  status: string;
  keyword: string;
  page: number;
  pageSize: number;
}>({ level: '', category: '', status: '', keyword: '', page: 1, pageSize: 10 });

const levelKey = computed({
  get: () => query.level,
  set: v => {
    query.level = v;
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

const loading = ref(false);
const list = ref<(ContractRisk & { contractNo?: string; contractName?: string })[]>([]);
const total = ref(0);
const summary = ref({ open: 0, high: 0, medium: 0, low: 0, closed: 0, total: 0 });

async function load() {
  loading.value = true;
  try {
    const [ledger, s] = await Promise.all([
      getRiskLedger({
        page: query.page,
        pageSize: query.pageSize,
        level: query.level || undefined,
        category: query.category || undefined,
        status: query.status || undefined,
        keyword: query.keyword || undefined
      }),
      getRiskSummary()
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

/* ------------------------------ 新增风险 ------------------------------ */
const showAdd = ref(false);
const contractOptions = ref<{ label: string; value: string }[]>([]);
const riskForm = reactive({
  contractId: '' as string,
  title: '',
  level: 'medium',
  category: 'legal',
  description: '',
  impact: '',
  suggestion: '',
  owner: '陈伟华'
});

async function openAdd() {
  if (!contractOptions.value.length) {
    const r = await getContractList({ page: 1, pageSize: 200 });
    contractOptions.value = r.list.map(c => ({ label: `${c.contractNo} · ${c.name}`, value: c.id }));
  }
  Object.assign(riskForm, { contractId: '', title: '', description: '', impact: '', suggestion: '' });
  showAdd.value = true;
}

async function submitRisk() {
  if (!riskForm.contractId) {
    message.warning('请选择所属合同');
    return;
  }
  if (!riskForm.title.trim()) {
    message.warning('请填写风险标题');
    return;
  }
  await addRisk(riskForm.contractId, {
    title: riskForm.title,
    level: riskForm.level as ContractRisk['level'],
    category: riskForm.category as ContractRisk['category'],
    description: riskForm.description,
    impact: riskForm.impact,
    suggestion: riskForm.suggestion,
    owner: riskForm.owner
  });
  message.success('风险已登记');
  showAdd.value = false;
  load();
}

const canAdd = computed(() => riskForm.contractId && Boolean(riskForm.title.trim()));

/* ------------------------------ 列配置 ------------------------------ */
const columns: DataTableColumns<ContractRisk & { contractNo?: string; contractName?: string }> = [
  {
    title: '风险事件',
    key: 'title',
    width: 230,
    render: row =>
      h('div', [
        h('div', { class: 'text-13px font-medium' }, row.title),
        h(
          'div',
          { class: 'text-12px text-gray-400 mt-0.5' },
          row.category ? `${CATEGORY_MAP[row.category]?.label ?? row.category} · ${row.owner}` : row.owner
        )
      ])
  },
  {
    title: '关联合同',
    key: 'contract',
    width: 210,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        h('div', { class: 'text-13px' }, row.contractName || '-'),
        h('div', { class: 'text-12px text-gray-400' }, row.contractNo)
      ])
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: row =>
      h(
        NTag,
        { size: 'small', type: RISK_LEVEL_MAP[row.level]?.tag ?? 'default', bordered: false },
        { default: () => RISK_LEVEL_MAP[row.level]?.label ?? row.level }
      )
  },
  {
    title: '影响',
    key: 'impact',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => h('span', { class: 'text-13px text-gray-600' }, row.impact || '-')
  },
  {
    title: '处置建议',
    key: 'suggestion',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: row => h('span', { class: 'text-13px text-gray-500' }, row.suggestion || '-')
  },
  {
    title: '登记日期',
    key: 'createdAt',
    width: 100,
    render: row => h('span', { class: 'text-13px text-gray-500' }, formatDate(row.createdAt))
  },
  {
    title: '状态',
    key: 'status',
    width: 86,
    render: row => {
      let tagType: 'success' | 'primary' | 'error' = 'error';
      if (row.status === 'closed') tagType = 'success';
      else if (row.status === 'processing') tagType = 'primary';
      return h(
        NTag,
        { size: 'small', type: tagType, bordered: false },
        { default: () => RISK_STATUS_MAP[row.status] ?? row.status }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    // 20261204-chenweihua：原来用裸 div 包两个文字按钮，没有间距，「处置 详情」粘成一串
    render: row =>
      h(NSpace, { size: 10, wrap: false }, () => [
        row.status === 'open'
          ? h(
              NButton,
              {
                text: true,
                type: 'primary',
                size: 'small',
                onClick: () => router.push(`/oa/contract/detail/${row.contractId}?tab=risks`)
              },
              { default: () => '处置' }
            )
          : null,
        h(
          NButton,
          {
            text: true,
            size: 'small',
            type: 'info',
            onClick: () => router.push(`/oa/contract/detail/${row.contractId}?tab=risks`)
          },
          { default: () => '详情' }
        )
      ])
  }
];

// 20261204-chenweihua：补 extra 副文本，与其他页指标卡保持同一高度与信息密度
const summaryCards = computed(() => {
  const s = summary.value;
  return [
    { label: '待处置风险', value: s.open, color: '#dc2626', extra: '含处理中，未闭环' },
    { label: '高风险', value: s.high, color: '#dc2626', extra: '需立即介入处置' },
    { label: '中风险', value: s.medium, color: '#d97706', extra: '按节点跟踪' },
    { label: '低风险', value: s.low, color: '#64748b', extra: '常规监控即可' },
    { label: '已关闭', value: s.closed, color: '#16a34a', extra: '已闭环归档' }
  ];
});

const levelOptions = Object.entries(RISK_LEVEL_MAP).map(([v, m]) => ({ label: m.label, value: v }));
const categoryOptions = Object.entries(CATEGORY_MAP).map(([v, m]) => ({ label: m.label, value: v }));
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="RISK CENTER"
      title="风险中心"
      subtitle="跨合同的履约与法律风险聚合视图，按等级与状态集中处置"
      :actions="[
        { label: '登记风险', key: 'create' },
        { label: '刷新', key: 'refresh' }
      ]"
      @action="k => (k === 'create' ? openAdd() : load())"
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
        <NTabs v-model:value="levelKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部等级</NTab>
          <NTab name="high">高风险</NTab>
          <NTab name="medium">中风险</NTab>
          <NTab name="low">低风险</NTab>
        </NTabs>
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0">
          <NTab name="">全部状态</NTab>
          <NTab name="open">待处置</NTab>
          <NTab name="closed">已关闭</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="风险/合同关键字"
          clearable
          class="!w-48"
          size="small"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 条风险</span>
      </div>

      <NDataTable
        :columns="columns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as ContractRisk).id"
        size="small"
        :scroll-x="1200"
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

    <!-- 登记风险弹窗 -->
    <NModal v-model:show="showAdd" preset="card" title="登记风险事件" style="width: 560px">
      <NForm label-placement="left" :label-width="84">
        <NFormItem label="所属合同" required>
          <NSelect v-model:value="riskForm.contractId" :options="contractOptions" filterable placeholder="选择合同" />
        </NFormItem>
        <NFormItem label="风险标题" required>
          <NInput v-model:value="riskForm.title" placeholder="如：付款逾期风险 / 相对方涉诉风险" />
        </NFormItem>
        <NFormItem label="风险等级">
          <NSelect v-model:value="riskForm.level" :options="levelOptions" />
        </NFormItem>
        <NFormItem label="风险类别">
          <NSelect v-model:value="riskForm.category" :options="categoryOptions" />
        </NFormItem>
        <NFormItem label="风险描述">
          <NInput v-model:value="riskForm.description" type="textarea" :rows="2" placeholder="风险事实与依据" />
        </NFormItem>
        <NFormItem label="影响评估">
          <NInput v-model:value="riskForm.impact" type="textarea" :rows="2" placeholder="可能的损失/后果" />
        </NFormItem>
        <NFormItem label="处置建议">
          <NInput v-model:value="riskForm.suggestion" type="textarea" :rows="2" placeholder="建议的应对措施" />
        </NFormItem>
        <NFormItem label="责任人">
          <NSelect v-model:value="riskForm.owner" :options="STAFF_POOL.map(s => ({ label: s, value: s }))" filterable />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showAdd = false">取消</NButton>
          <NButton type="primary" :disabled="!canAdd" @click="submitRisk">登记</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
