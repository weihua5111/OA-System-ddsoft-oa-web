<script setup lang="ts">
/**
 * 经销商授权管理 —— 静态数据版
 */
import { h } from 'vue';
import { NButton, NCard, NDataTable, NProgress, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { DEALER_LEVEL_LABEL, type DealerAuthorization, dealerAuthorizations } from '../../mock';

defineOptions({ name: 'PartnerDealerAuthorization' });

const authStatusType: Record<DealerAuthorization['status'], 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success',
  expiring: 'warning',
  expired: 'error',
  revoked: 'default'
};

const authStatusLabel: Record<DealerAuthorization['status'], string> = {
  active: '生效中',
  expiring: '即将到期',
  expired: '已过期',
  revoked: '已撤销'
};

// 20261114-chenweihua：目标达成率与进度条色绑定，抽成函数避免嵌套三元
function progressStatus(pct: number): 'success' | 'warning' | 'error' {
  if (pct >= 80) return 'success';
  if (pct >= 50) return 'warning';
  return 'error';
}

const columns: DataTableColumns<DealerAuthorization> = [
  { title: '授权编号', key: 'authNo', width: 140 },
  { title: '经销商名称', key: 'partnerName', width: 240 },
  {
    title: '级别',
    key: 'level',
    width: 100,
    render: row => h(NTag, { size: 'small', type: 'info', bordered: false }, () => DEALER_LEVEL_LABEL[row.level])
  },
  { title: '授权区域', key: 'region', width: 200 },
  {
    title: '授权产品线',
    key: 'productLines',
    width: 160,
    render: row => row.productLines.join('、')
  },
  { title: '授权期限', key: 'period', width: 200, render: row => `${row.startDate} ~ ${row.endDate}` },
  {
    title: '信用额度',
    key: 'creditLimit',
    width: 120,
    render: row => `¥ ${row.creditLimit.toLocaleString()}`
  },
  {
    title: '年度目标达成',
    key: 'achievement',
    width: 180,
    render: row => {
      const pct = Math.round((row.achievedAmount / row.annualTarget) * 100);
      return h('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: pct,
          status: progressStatus(pct),
          style: 'width:90px'
        }),
        h('span', { style: 'font-size:12px;color:#666' }, `${pct}%`)
      ]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: authStatusType[row.status], bordered: false }, () => authStatusLabel[row.status])
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    render: () =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true }, () => '续签'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '查看授权书')
      ])
  }
];
</script>

<template>
  <div class="partner-dealer-authorization">
    <NCard :bordered="false" size="small">
      <NSpace :size="12" class="filter-bar">
        <NButton type="primary" class="create-button">新建授权</NButton>
      </NSpace>
      <NDataTable
        :columns="columns"
        :data="dealerAuthorizations"
        :row-key="(row: DealerAuthorization) => row.id"
        :scroll-x="1500"
        :bordered="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.partner-dealer-authorization {
  padding: 0;
}

.filter-bar {
  margin-bottom: 16px;
}

.create-button {
  margin-left: auto;
}
</style>
