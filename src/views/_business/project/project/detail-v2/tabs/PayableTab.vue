<script setup lang="ts">
/**
 * 付款管理标签页
 * 功能：项目付款管理页面，包含付款统计、付款计划、付款记录
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NTag,
  NDataTable,
  NSpace,
  NTabs,
  NTabPane,
  useMessage
} from 'naive-ui';
import {
  CardOutline,
  TrendingUpOutline,
  TrendingDownOutline,
  PieChartOutline,
  DownloadOutline,
  AddOutline,
  RefreshOutline,
  WalletOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { payableList } from '../mock';

const message = useMessage();

/** 子Tab激活项 */
const activeSubTab = ref('plan');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'plan', label: '付款计划' },
  { key: 'record', label: '付款记录' }
];

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return (amount / 10000).toFixed(2) + '万';
  }
  return amount.toLocaleString(getLocale());
}

/** 付款统计数据 */
const payableStats = computed(() => {
  const totalAmount = payableList.reduce((sum, item) => sum + item.amount, 0);
  const paidAmount = payableList
    .filter(item => item.status === '已付款')
    .reduce((sum, item) => sum + item.amount, 0);
  const unpaidAmount = payableList
    .filter(item => item.status !== '已付款')
    .reduce((sum, item) => sum + item.amount, 0);
  const paymentRate = totalAmount > 0 ? ((paidAmount / totalAmount) * 100).toFixed(2) : '0.00';
  return {
    totalAmount,
    paidAmount,
    unpaidAmount,
    paymentRate
  };
});

/** 付款统计卡片 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '合同总额',
    value: formatAmount(payableStats.value.totalAmount),
    fullValue: payableStats.value.totalAmount,
    color: '#1890ff',
    icon: CardOutline
  },
  {
    key: 'paid',
    label: '已付款',
    value: formatAmount(payableStats.value.paidAmount),
    fullValue: payableStats.value.paidAmount,
    color: '#52c41a',
    icon: TrendingUpOutline
  },
  {
    key: 'unpaid',
    label: '未付款',
    value: formatAmount(payableStats.value.unpaidAmount),
    fullValue: payableStats.value.unpaidAmount,
    color: '#faad14',
    icon: TrendingDownOutline
  },
  {
    key: 'rate',
    label: '付款率',
    value: payableStats.value.paymentRate + '%',
    fullValue: payableStats.value.paymentRate,
    color: '#722ed1',
    icon: PieChartOutline
  }
]);

/** 付款计划表格列 */
const planColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '计划编号',
    key: 'planNo',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款阶段',
    key: 'stage',
    width: 100,
    align: 'center' as const
  },
  {
    title: '计划金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) => `¥${row.amount.toLocaleString(getLocale())}`
  },
  {
    title: '计划付款日期',
    key: 'dueDate',
    width: 130,
    align: 'center' as const
  },
  {
    title: '实际付款日期',
    key: 'actualDate',
    width: 130,
    align: 'center' as const
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'default'> = {
        '已付款': 'success',
        '待付款': 'warning',
        '未到期': 'default'
      };
      return h(NTag, { type: typeMap[row.status] || 'default', size: 'small', round: true }, () => row.status);
    }
  }
];

/** 付款记录mock数据 */
const paymentRecordList = [
  {
    id: 1,
    recordNo: 'FKJL-001',
    contractNo: '采购合同-0003',
    amount: 24000,
    date: '2024-06-16',
    method: '银行转账',
    handler: '皮成刚',
    remark: '采购预付款'
  },
  {
    id: 2,
    recordNo: 'FKJL-002',
    contractNo: 'EPC合同-0003',
    amount: 60000,
    date: '2024-06-12',
    method: '银行转账',
    handler: '超级用户',
    remark: 'EPC总包预付款'
  }
];

/** 付款记录表格列 */
const recordColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '付款编号',
    key: 'recordNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d; font-weight: 500;' }, `¥${row.amount.toLocaleString(getLocale())}`)
  },
  {
    title: '付款日期',
    key: 'date',
    width: 120,
    align: 'center' as const
  },
  {
    title: '付款方式',
    key: 'method',
    width: 100,
    align: 'center' as const
  },
  {
    title: '经办人',
    key: 'handler',
    width: 100,
    align: 'center' as const
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true }
  }
];

/** 子Tab表格数据映射 */
const subTableData = computed(() => ({
  plan: payableList,
  record: paymentRecordList
}));

/** 子Tab表格列映射 */
const subTableColumns: Record<string, any[]> = {
  plan: planColumns,
  record: recordColumns
};
</script>

<template>
  <div class="payable-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <NIcon :component="WalletOutline" size="20" style="color: #1890ff;" aria-hidden="true" />
        <span>付款管理</span>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary>
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" quaternary>
          <template #icon>
            <NIcon :component="DownloadOutline" aria-hidden="true" />
          </template>
          导出
        </NButton>
        <NButton size="small" type="primary">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新增付款
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value" :style="{ color: card.color }">
            {{ card.value }}
          </div>
        </div>
      </div>
    </div>

    <!-- 子Tab区域 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane
          v-for="tab in subTabOptions"
          :key="tab.key"
          :name="tab.key"
          :tab="tab.label"
        >
          <div class="sub-tab-content">
            <NDataTable
              :columns="subTableColumns[tab.key]"
              :data="subTableData[tab.key]"
              :bordered="false"
              :single-line="false"
              size="small"
              :pagination="{
                pageSize: 10,
                showSizePicker: true,
                pageSizes: [10, 20, 50]
              }"
            />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.payable-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}

.stat-card-value {
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
}

/* 子Tab */
.sub-tab-card {
  border-radius: 8px;
}

.sub-tabs {
  padding: 0 16px;
}

.sub-tab-content {
  padding: 8px 16px 16px;
}
</style>
