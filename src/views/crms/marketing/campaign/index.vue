<script setup lang="ts">
/**
 * 客户营销页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,

  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { demoMode } from '@/views/crm/demo/mode';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'CrmMarketing' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 计算属性/函数 - 替换模板中的toFixed方法调用
const formatPercent = (value: number) => `${value.toFixed(1)}%`;
const calcBudgetPercent = (spent: number, budget: number) => `${((spent / budget) * 100).toFixed(1)}%`;
const calcReachRate = (sent: number, target: number) => (target > 0 ? ((sent / target) * 100).toFixed(1) : '0');

// ─── Types ────────────────────────────────────────────────────────────────────

type CampaignType = 'sms' | 'email' | 'wechat' | 'activity' | 'discount';
type CampaignStatus = 'draft' | 'published' | 'ongoing' | 'ended' | 'cancelled';

interface Campaign {
  id: number;
  campaignName: string;
  campaignType: CampaignType;
  targetCustomers: number;
  sentCount: number;
  openRate: number;
  clickRate: number;
  conversionCount: number;
  conversionRate: number;
  startDate: string;
  endDate: string;
  status: CampaignStatus;
  creatorName: string;
  budget: number;
  spentAmount: number;
  description: string;
  channels: string[];
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockCampaigns: Campaign[] = [
  {
    id: 1,
    campaignName: '春季新品发布会邀请函',
    campaignType: 'email',
    targetCustomers: 2500,
    sentCount: 2380,
    openRate: 68.5,
    clickRate: 32.1,
    conversionCount: 186,
    conversionRate: 7.8,
    startDate: '2026-03-01',
    endDate: '2026-03-15',
    status: 'ended',
    creatorName: '张伟',
    budget: 50000,
    spentAmount: 48500,
    description: '向目标客户发送春季新品发布会邀请函，提升品牌影响力。',
    channels: ['邮件', '短信']
  },
  {
    id: 2,
    campaignName: '会员积分兑换活动',
    campaignType: 'discount',
    targetCustomers: 5800,
    sentCount: 5620,
    openRate: 72.3,
    clickRate: 45.8,
    conversionCount: 892,
    conversionRate: 15.9,
    startDate: '2026-03-05',
    endDate: '2026-03-31',
    status: 'ended',
    creatorName: '李娜',
    budget: 120000,
    spentAmount: 115200,
    description: '会员积分兑换优惠券，促进二次消费。',
    channels: ['微信', '短信']
  },
  {
    id: 3,
    campaignName: '企业微信直播课',
    campaignType: 'wechat',
    targetCustomers: 1200,
    sentCount: 1150,
    openRate: 81.2,
    clickRate: 56.4,
    conversionCount: 215,
    conversionRate: 18.7,
    startDate: '2026-03-10',
    endDate: '2026-03-10',
    status: 'ended',
    creatorName: '王芳',
    budget: 30000,
    spentAmount: 28500,
    description: '通过企业微信开展产品功能讲解直播课。',
    channels: ['微信']
  },
  {
    id: 4,
    campaignName: '周末线下沙龙活动',
    campaignType: 'activity',
    targetCustomers: 200,
    sentCount: 198,
    openRate: 95.5,
    clickRate: 78.8,
    conversionCount: 68,
    conversionRate: 34.3,
    startDate: '2026-03-08',
    endDate: '2026-03-08',
    status: 'ended',
    creatorName: '刘强',
    budget: 25000,
    spentAmount: 23200,
    description: '邀请VIP客户参加线下产品体验沙龙。',
    channels: ['线下活动']
  },
  {
    id: 5,
    campaignName: '生日祝福短信推送',
    campaignType: 'sms',
    targetCustomers: 3200,
    sentCount: 3180,
    openRate: 52.3,
    clickRate: 18.6,
    conversionCount: 124,
    conversionRate: 3.9,
    startDate: '2026-03-15',
    endDate: '2026-03-20',
    status: 'ended',
    creatorName: '张伟',
    budget: 15000,
    spentAmount: 14800,
    description: '为3月份生日的客户发送祝福短信及优惠券。',
    channels: ['短信']
  },
  {
    id: 6,
    campaignName: '618大促预热活动',
    campaignType: 'discount',
    targetCustomers: 8000,
    sentCount: 7850,
    openRate: 75.8,
    clickRate: 48.2,
    conversionCount: 1560,
    conversionRate: 19.9,
    startDate: '2026-03-20',
    endDate: '2026-04-30',
    status: 'ongoing',
    creatorName: '李娜',
    budget: 200000,
    spentAmount: 128000,
    description: '618大促预热，提前锁定客户购买意向。',
    channels: ['微信', '邮件', '短信']
  },
  {
    id: 7,
    campaignName: '新品试用招募',
    campaignType: 'wechat',
    targetCustomers: 1500,
    sentCount: 1420,
    openRate: 83.6,
    clickRate: 62.1,
    conversionCount: 285,
    conversionRate: 20.1,
    startDate: '2026-03-25',
    endDate: '2026-04-15',
    status: 'ongoing',
    creatorName: '王芳',
    budget: 80000,
    spentAmount: 56000,
    description: '招募目标客户试用新品，收集反馈意见。',
    channels: ['微信']
  },
  {
    id: 8,
    campaignName: '端午节客户关怀',
    campaignType: 'sms',
    targetCustomers: 4200,
    sentCount: 4100,
    openRate: 58.9,
    clickRate: 22.4,
    conversionCount: 168,
    conversionRate: 4.1,
    startDate: '2026-03-28',
    endDate: '2026-04-05',
    status: 'ongoing',
    creatorName: '刘强',
    budget: 18000,
    spentAmount: 9500,
    description: '端午节前夕发送祝福短信及礼品兑换券。',
    channels: ['短信']
  },
  {
    id: 9,
    campaignName: '行业峰会参会邀请',
    campaignType: 'activity',
    targetCustomers: 350,
    sentCount: 340,
    openRate: 91.2,
    clickRate: 75.6,
    conversionCount: 98,
    conversionRate: 28.8,
    startDate: '2026-04-10',
    endDate: '2026-04-12',
    status: 'published',
    creatorName: '张伟',
    budget: 60000,
    spentAmount: 0,
    description: '邀请行业客户参加年度峰会，扩大行业影响力。',
    channels: ['邮件', '短信', '线下活动']
  },
  {
    id: 10,
    campaignName: '企业团购优惠',
    campaignType: 'discount',
    targetCustomers: 2000,
    sentCount: 1950,
    openRate: 69.4,
    clickRate: 38.7,
    conversionCount: 312,
    conversionRate: 16.0,
    startDate: '2026-04-01',
    endDate: '2026-04-30',
    status: 'ongoing',
    creatorName: '李娜',
    budget: 100000,
    spentAmount: 65000,
    description: '针对企业客户推出团购优惠活动。',
    channels: ['微信', '邮件']
  },
  {
    id: 11,
    campaignName: '产品功能更新通知',
    campaignType: 'email',
    targetCustomers: 5600,
    sentCount: 5400,
    openRate: 64.2,
    clickRate: 28.5,
    conversionCount: 216,
    conversionRate: 4.0,
    startDate: '2026-04-05',
    endDate: '2026-04-10',
    status: 'ongoing',
    creatorName: '王芳',
    budget: 22000,
    spentAmount: 18000,
    description: '向存量客户推送产品功能更新说明。',
    channels: ['邮件']
  },
  {
    id: 12,
    campaignName: '老客户回馈计划',
    campaignType: 'discount',
    targetCustomers: 3800,
    sentCount: 0,
    openRate: 0,
    clickRate: 0,
    conversionCount: 0,
    conversionRate: 0,
    startDate: '2026-04-18',
    endDate: '2026-05-18',
    status: 'draft',
    creatorName: '刘强',
    budget: 150000,
    spentAmount: 0,
    description: '针对3年以上老客户推出专属回馈优惠。',
    channels: ['微信', '短信', '邮件']
  },
  {
    id: 13,
    campaignName: '母亲节专题活动',
    campaignType: 'activity',
    targetCustomers: 500,
    sentCount: 0,
    openRate: 0,
    clickRate: 0,
    conversionCount: 0,
    conversionRate: 0,
    startDate: '2026-04-25',
    endDate: '2026-05-10',
    status: 'draft',
    creatorName: '张伟',
    budget: 40000,
    spentAmount: 0,
    description: '母亲节线下亲子活动报名招募。',
    channels: ['微信', '线下活动']
  },
  {
    id: 14,
    campaignName: '沉默客户唤醒计划',
    campaignType: 'sms',
    targetCustomers: 2200,
    sentCount: 2100,
    openRate: 48.6,
    clickRate: 15.2,
    conversionCount: 78,
    conversionRate: 3.7,
    startDate: '2026-03-01',
    endDate: '2026-03-31',
    status: 'cancelled',
    creatorName: '李娜',
    budget: 12000,
    spentAmount: 9800,
    description: '唤醒180天未活跃的沉默客户。',
    channels: ['短信']
  },
  {
    id: 15,
    campaignName: 'Q2季度客户答谢会',
    campaignType: 'activity',
    targetCustomers: 300,
    sentCount: 0,
    openRate: 0,
    clickRate: 0,
    conversionCount: 0,
    conversionRate: 0,
    startDate: '2026-06-01',
    endDate: '2026-06-15',
    status: 'draft',
    creatorName: '王芳',
    budget: 80000,
    spentAmount: 0,
    description: 'Q2季度线上答谢会，感谢优质客户支持。',
    channels: ['微信', '线下活动']
  },
  {
    id: 16,
    campaignName: '定向降价促销',
    campaignType: 'discount',
    targetCustomers: 6500,
    sentCount: 6200,
    openRate: 70.1,
    clickRate: 42.3,
    conversionCount: 1240,
    conversionRate: 20.0,
    startDate: '2026-02-15',
    endDate: '2026-03-31',
    status: 'ended',
    creatorName: '刘强',
    budget: 180000,
    spentAmount: 175000,
    description: '指定产品线定向降价促销，冲刺季度业绩。',
    channels: ['微信', '邮件', '短信']
  }
];

// ─── State ─────────────────────────────────────────────────────────────────────

const loading = ref(false);
const dataList = ref<Campaign[]>([]);
const total = ref(0);
const pagination = ref({ page: 1, pageSize: 10, pageSizes: [10, 20, 30] });

const searchKeyword = ref('');
const filterType = ref<CampaignType | null>(null);
const filterStatus = ref<CampaignStatus | null>(null);
const dateRange = ref<[number, number] | null>(null);
const activeTab = ref<string>('all');

const drawerVisible = ref(false);
const drawerMode = ref<'view' | 'edit' | 'create'>('view');
const selectedCampaign = ref<Campaign | null>(null);

const formVisible = ref(false);
const formData = ref<Partial<Campaign>>({});
const isEdit = ref(false);

// ─── Options ───────────────────────────────────────────────────────────────────

const campaignTypeOptions = [
  { label: '全部类型', value: 'all' },
  { label: '短信营销', value: 'sms' },
  { label: '邮件营销', value: 'email' },
  { label: '微信营销', value: 'wechat' },
  { label: '线下活动', value: 'activity' },
  { label: '优惠促销', value: 'discount' }
];

const campaignStatusOptions = [
  { label: '全部状态', value: 'all' },
  { label: '草稿', value: 'draft' },
  { label: '已发布', value: 'published' },
  { label: '进行中', value: 'ongoing' },
  { label: '已结束', value: 'ended' },
  { label: '已取消', value: 'cancelled' }
];

const channelOptions = [
  { label: '短信', value: '短信' },
  { label: '邮件', value: '邮件' },
  { label: '微信', value: '微信' },
  { label: '线下活动', value: '线下活动' }
];

// ─── Computed ─────────────────────────────────────────────────────────────────

const stats = computed(() => ({
  total: dataList.value.length,
  ongoing: dataList.value.filter(c => c.status === 'ongoing').length,
  ended: dataList.value.filter(c => c.status === 'ended').length,
  reached: dataList.value.reduce((sum, c) => sum + c.sentCount, 0)
}));

const filteredData = computed(() => {
  // 20261123-chenweihua：关闭演示后本页不再展示内联静态数据（营销活动接口尚未接入后台）
  let data = demoMode.value ? [...mockCampaigns] : [];

  if (searchKeyword.value) {
    data = data.filter(c => c.campaignName.includes(searchKeyword.value));
  }

  if (activeTab.value !== 'all') {
    data = data.filter(c => c.campaignType === activeTab.value);
  }

  if (filterStatus.value) {
    data = data.filter(c => c.status === filterStatus.value);
  }

  if (dateRange.value) {
    const [start, end] = dateRange.value;
    const startStr = new Date(start).toISOString().slice(0, 10);
    const endStr = new Date(end).toISOString().slice(0, 10);
    data = data.filter(c => c.startDate >= startStr && c.endDate <= endStr);
  }

  return data;
});

// ─── Columns ──────────────────────────────────────────────────────────────────

const columns: DataTableColumns<Campaign> = [
  {
    title: '活动名称',
    key: 'campaignName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '活动类型',
    key: 'campaignType',
    width: 100,
    render(row) {
      const map: Record<CampaignType, { label: string; color: string }> = {
        sms: { label: '短信', color: 'default' },
        email: { label: '邮件', color: 'info' },
        wechat: { label: '微信', color: 'success' },
        activity: { label: '活动', color: 'warning' },
        discount: { label: '优惠', color: 'error' }
      };
      const s = map[row.campaignType];
      return h(NTag, { type: s.color as any, size: 'small' }, { default: () => s.label });
    }
  },
  {
    title: '目标客户',
    key: 'targetCustomers',
    width: 100,
    render(row) {
      return `${row.targetCustomers.toLocaleString(getLocale())} 人`;
    }
  },
  {
    title: '已发送',
    key: 'sentCount',
    width: 100,
    render(row) {
      return row.sentCount > 0 ? `${row.sentCount.toLocaleString(getLocale())} 人` : '-';
    }
  },
  {
    title: '开始日期',
    key: 'startDate',
    width: 110
  },
  {
    title: '结束日期',
    key: 'endDate',
    width: 110
  },
  {
    title: '打开率',
    key: 'openRate',
    width: 130,
    render(row) {
      if (row.sentCount === 0) return '-';
      return h('div', { class: 'flex items-center gap-2' }, [
        h('div', { class: 'flex-1 bg-gray-100 rounded-full overflow-hidden h-2' }, [
          h('div', {
            class: 'h-full bg-blue-500 rounded-full',
            style: { width: `${row.openRate}%` }
          })
        ]),
        h('span', { class: 'text-xs text-gray-600 whitespace-nowrap' }, `${row.openRate}%`)
      ]);
    }
  },
  {
    title: '转化率',
    key: 'conversionRate',
    width: 130,
    render(row) {
      if (row.sentCount === 0) return '-';
      return h('div', { class: 'flex items-center gap-2' }, [
        h('div', { class: 'flex-1 bg-gray-100 rounded-full overflow-hidden h-2' }, [
          h('div', {
            class: 'h-full bg-green-500 rounded-full',
            style: { width: `${row.conversionRate}%` }
          })
        ]),
        h('span', { class: 'text-xs text-gray-600 whitespace-nowrap' }, `${row.conversionRate}%`)
      ]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      const map: Record<CampaignStatus, { label: string; color: string }> = {
        draft: { label: '草稿', color: 'default' },
        published: { label: '已发布', color: 'info' },
        ongoing: { label: '进行中', color: 'success' },
        ended: { label: '已结束', color: 'warning' },
        cancelled: { label: '已取消', color: 'error' }
      };
      const s = map[row.status];
      return h(NTag, { type: s.color as any, size: 'small' }, { default: () => s.label });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => handleView(row)
          },
          { default: () => '详情' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            ghost: true,
            disabled: row.status === 'ended' || row.status === 'cancelled',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            ghost: true,
            disabled: row.status !== 'ongoing' && row.status !== 'published',
            onClick: () => handleEnd(row)
          },
          { default: () => '结束' }
        )
      ]);
    }
  }
];

// ─── Methods ──────────────────────────────────────────────────────────────────

async function loadData() {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 300));
    dataList.value = filteredData.value;
    total.value = filteredData.value.length;
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = null;
  dateRange.value = null;
  activeTab.value = 'all';
  pagination.value.page = 1;
  loadData();
}

function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.value.page = 1;
  loadData();
}

function handleView(row: Campaign) {
  selectedCampaign.value = row;
  drawerMode.value = 'view';
  drawerVisible.value = true;
}

function handleEdit(row: Campaign) {
  selectedCampaign.value = row;
  formData.value = { ...row };
  isEdit.value = true;
  formVisible.value = true;
}

function handleAdd() {
  formData.value = {
    status: 'draft',
    channels: []
  };
  isEdit.value = false;
  formVisible.value = true;
}

function handleEnd(row: Campaign) {
  dialog.warning({
    title: '结束活动',
    content: `确定要结束活动"${row.campaignName}"吗？结束后的活动将无法再次编辑。`,
    positiveText: '确定结束',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = mockCampaigns.findIndex(c => c.id === row.id);
      if (idx !== -1) {
        mockCampaigns[idx].status = 'ended';
      }
      message.success('活动已结束');
      loadData();
    }
  });
}

async function handleSave(data: Partial<Campaign>) {
  try {
    await new Promise(resolve => setTimeout(resolve, 300));
    if (isEdit.value) {
      const idx = mockCampaigns.findIndex(c => c.id === data.id);
      if (idx !== -1) {
        mockCampaigns[idx] = { ...mockCampaigns[idx], ...data } as Campaign;
      }
      message.success('修改成功');
    } else {
      const newId = Math.max(...mockCampaigns.map(c => c.id)) + 1;
      mockCampaigns.unshift({ ...(data as Campaign), id: newId });
      message.success('创建成功');
    }
    formVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  }
}

function formatCurrency(value: number): string {
  if (value >= 10000) return `${(value / 10000).toFixed(1)} 万`;
  return value.toLocaleString(getLocale());
}

// ─── Load initial data ────────────────────────────────────────────────────────

loadData();
</script>

<template>
  <div class="marketing-container">
    <div class="!p-0">
      <!-- Header -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户营销
          <span class="ml-2 text-sm text-gray-500 font-normal">管理和追踪营销活动效果，提升客户转化率</span>
        </h1>
      </div>

      <!-- Stats Cards -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGridItem>
          <div class="rounded-xl bg-white p-5 shadow-sm">
            <p class="text-sm text-blue-600 font-medium">营销活动数</p>
            <p class="mt-2 text-2xl text-gray-800 font-bold">{{ stats.total }}</p>
            <p class="mt-1 text-xs text-gray-400">个活动</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="rounded-xl bg-white p-5 shadow-sm">
            <p class="text-sm text-green-600 font-medium">进行中</p>
            <p class="mt-2 text-2xl text-gray-800 font-bold">{{ stats.ongoing }}</p>
            <p class="mt-1 text-xs text-gray-400">个活动</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="rounded-xl bg-white p-5 shadow-sm">
            <p class="text-sm text-orange-600 font-medium">已结束</p>
            <p class="mt-2 text-2xl text-gray-800 font-bold">{{ stats.ended }}</p>
            <p class="mt-1 text-xs text-gray-400">个活动</p>
          </div>
        </NGridItem>
        <NGridItem>
          <div class="rounded-xl bg-white p-5 shadow-sm">
            <p class="text-sm text-purple-600 font-medium">总触达客户</p>
            <p class="mt-2 text-2xl text-gray-800 font-bold">{{ formatNumber(stats.reached) }}</p>
            <p class="mt-1 text-xs text-gray-400">人次</p>
          </div>
        </NGridItem>
      </NGrid>

      <!-- Tabs -->
      <div class="mb-4 rounded-xl bg-white p-4 shadow-sm">
        <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
          <NTabPane name="all" tab="全部" />
          <NTabPane name="sms" tab="短信" />
          <NTabPane name="email" tab="邮件" />
          <NTabPane name="wechat" tab="微信" />
          <NTabPane name="activity" tab="活动" />
          <NTabPane name="discount" tab="优惠" />
        </NTabs>
      </div>

      <!-- Table Card -->
      <div class="rounded-xl bg-white p-4 shadow-sm">
        <!-- Filters -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索活动名称..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterStatus"
            :options="campaignStatusOptions"
            placeholder="活动状态"
            clearable
            style="width: 130px"
          />
          <NDatePicker v-model:value="dateRange" type="daterange" clearable style="width: 260px" />
          <NButton @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建活动</NButton>
        </div>

        <!-- Data Table -->
        <NDataTable
          :columns="columns"
          :data="filteredData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Campaign) => row.id"
          striped
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />
      </div>
    </div>

    <!-- Detail Drawer -->
    <NModal v-model:show="drawerVisible" :width="drawerWidth" closable preset="card" :mask-closable="false">
        <div v-if="selectedCampaign" class="space-y-6">
          <!-- Basic Info -->
          <NCard title="基本信息" size="small">
            <NGrid :cols="2" :x-gap="12">
              <NGridItem>
                <div class="text-xs text-gray-500">活动名称</div>
                <div class="mt-1 font-medium">{{ selectedCampaign.campaignName }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">活动类型</div>
                <div class="mt-1">
                  <NTag type="info" size="small">
                    {{
                      { sms: '短信', email: '邮件', wechat: '微信', activity: '活动', discount: '优惠' }[
                        selectedCampaign.campaignType
                      ]
                    }}
                  </NTag>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">创建人</div>
                <div class="mt-1 font-medium">{{ selectedCampaign.creatorName }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">状态</div>
                <div class="mt-1">
                  <NTag
                    :type="
                      { draft: 'default', published: 'info', ongoing: 'success', ended: 'warning', cancelled: 'error' }[
                        selectedCampaign.status
                      ] as any
                    "
                    size="small"
                  >
                    {{
                      { draft: '草稿', published: '已发布', ongoing: '进行中', ended: '已结束', cancelled: '已取消' }[
                        selectedCampaign.status
                      ]
                    }}
                  </NTag>
                </div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">开始日期</div>
                <div class="mt-1 font-medium">{{ selectedCampaign.startDate }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">结束日期</div>
                <div class="mt-1 font-medium">{{ selectedCampaign.endDate }}</div>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- Budget Info -->
          <NCard title="预算信息" size="small">
            <NGrid :cols="2" :x-gap="12">
              <NGridItem>
                <div class="text-xs text-gray-500">预算金额</div>
                <div class="mt-1 text-lg font-medium">{{ formatCurrency(selectedCampaign.budget) }} 元</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">已花费</div>
                <div class="mt-1 text-lg text-orange-600 font-medium">
                  {{ formatCurrency(selectedCampaign.spentAmount) }} 元
                </div>
              </NGridItem>
            </NGrid>
            <div class="mt-3">
              <div class="mb-1 flex justify-between text-xs text-gray-500">
                <span>预算使用进度</span>
                <span>{{ calcBudgetPercent(selectedCampaign.spentAmount, selectedCampaign.budget) }}</span>
              </div>
              <NProgress
                type="line"
                :percentage="(selectedCampaign.spentAmount / selectedCampaign.budget) * 100"
                :height="8"
                :show-indicator="false"
              />
            </div>
          </NCard>

          <!-- Target Stats -->
          <NCard title="目标客户统计" size="small">
            <NGrid :cols="3" :x-gap="12">
              <NGridItem>
                <div class="text-xs text-gray-500">目标客户</div>
                <div class="mt-1 text-lg font-medium">{{ formatNumber(selectedCampaign.targetCustomers) }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">已发送</div>
                <div class="mt-1 text-lg font-medium">{{ formatNumber(selectedCampaign.sentCount) }}</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">触达率</div>
                <div class="mt-1 text-lg font-medium">
                  {{ calcReachRate(selectedCampaign.sentCount, selectedCampaign.targetCustomers) }}%
                </div>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- Effect Stats -->
          <NCard title="效果指标" size="small">
            <NGrid :cols="2" :x-gap="12">
              <NGridItem>
                <div class="text-xs text-gray-500">打开率</div>
                <div class="mt-1 text-lg text-blue-600 font-medium">{{ selectedCampaign.openRate }}%</div>
                <NProgress
                  type="line"
                  :percentage="selectedCampaign.openRate"
                  :height="6"
                  :show-indicator="false"
                  color="#3b82f6"
                />
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">转化率</div>
                <div class="mt-1 text-lg text-green-600 font-medium">{{ selectedCampaign.conversionRate }}%</div>
                <NProgress
                  type="line"
                  :percentage="selectedCampaign.conversionRate"
                  :height="6"
                  :show-indicator="false"
                  color="#22c55e"
                />
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">点击率</div>
                <div class="mt-1 text-lg text-purple-600 font-medium">{{ selectedCampaign.clickRate }}%</div>
              </NGridItem>
              <NGridItem>
                <div class="text-xs text-gray-500">转化人数</div>
                <div class="mt-1 text-lg text-orange-600 font-medium">{{ selectedCampaign.conversionCount }}</div>
              </NGridItem>
            </NGrid>
          </NCard>

          <!-- Channel Info -->
          <NCard title="投放渠道" size="small">
            <div class="flex flex-wrap gap-2">
              <NTag v-for="channel in selectedCampaign.channels" :key="channel" type="info">
                {{ channel }}
              </NTag>
            </div>
          </NCard>

          <!-- Description -->
          <NCard title="活动描述" size="small">
            <p class="text-sm text-gray-600">{{ selectedCampaign.description }}</p>
          </NCard>
        </div>
    </NModal>

    <!-- Create/Edit Modal -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑活动' : '新建活动'"
      style="width: 90%; max-width: 700px"
    >
      <NForm label-placement="left" label-width="110">
        <NGrid :cols="2" :x-gap="16">
          <NGridItem class="col-span-2">
            <NFormItem label="活动名称" required>
              <NInput v-model:value="formData.campaignName" placeholder="请输入活动名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="活动类型" required>
              <NSelect
                v-model:value="formData.campaignType"
                :options="[
                  { label: '短信营销', value: 'sms' },
                  { label: '邮件营销', value: 'email' },
                  { label: '微信营销', value: 'wechat' },
                  { label: '线下活动', value: 'activity' },
                  { label: '优惠促销', value: 'discount' }
                ]"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="状态">
              <NSelect
                v-model:value="formData.status"
                :options="[
                  { label: '草稿', value: 'draft' },
                  { label: '已发布', value: 'published' },
                  { label: '进行中', value: 'ongoing' },
                  { label: '已结束', value: 'ended' },
                  { label: '已取消', value: 'cancelled' }
                ]"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="开始日期" required>
              <NDatePicker
                v-model:formatted-value="formData.startDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="结束日期" required>
              <NDatePicker
                v-model:formatted-value="formData.endDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="预算金额">
              <NInput
                :value="formData.budget as any"
                @update:value="(v: string) => (formData.budget = v as any)"
                placeholder="请输入预算金额"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="目标客户数量">
              <NInput
                :value="formData.targetCustomers as any"
                @update:value="(v: string) => (formData.targetCustomers = v as any)"
                placeholder="请输入目标客户数量"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="目标渠道">
              <NSelect
                v-model:value="formData.channels"
                :options="channelOptions"
                multiple
                placeholder="请选择投放渠道"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="活动描述">
              <NInput v-model:value="formData.description" type="textarea" :rows="3" placeholder="请输入活动描述" />
            </NFormItem>
          </NGridItem>
        </NGrid>
        <div class="mt-4 flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSave(formData)">保存</NButton>
        </div>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.marketing-container {
  height: 100%;
  overflow: auto;
}

.col-span-2 {
  grid-column: span 2;
}
</style>
