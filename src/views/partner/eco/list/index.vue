<script setup lang="ts">
/**
 * 合作伙伴生态（PRM）—— 静态数据版
 * 管理 ISV/集成商/代理商的认证、商机报备、佣金。
 */
import { h } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NSpace, NStatistic, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { partners } from '../../mock';

defineOptions({ name: 'PartnerEcoList' });

interface EcoPartner {
  id: string;
  name: string;
  certLevel: 'registered' | 'certified' | 'silver' | 'gold';
  certStatus: 'active' | 'expiring' | 'expired';
  registeredDeals: number;
  wonDeals: number;
  commission: number;
  contact: string;
}

const ecoPartners: EcoPartner[] = partners
  .filter(p => p.roles.includes('isv') || p.roles.includes('agent'))
  .map((p, i) => ({
    id: p.id,
    name: p.name,
    certLevel: (['gold', 'silver', 'certified', 'registered'] as const)[i % 4],
    certStatus: (['active', 'active', 'expiring', 'active'] as const)[i % 4],
    registeredDeals: 3 + i * 2,
    wonDeals: 1 + i,
    commission: 120000 + i * 85000,
    contact: p.contacts[0]?.name ?? '—'
  }));

const levelLabel: Record<EcoPartner['certLevel'], string> = {
  registered: '注册伙伴',
  certified: '认证伙伴',
  silver: '银牌伙伴',
  gold: '金牌伙伴'
};

const levelType: Record<EcoPartner['certLevel'], 'default' | 'info' | 'warning' | 'success'> = {
  registered: 'default',
  certified: 'info',
  silver: 'warning',
  gold: 'success'
};

// 20261114-chenweihua：认证状态的文案与色型改查表，避免在渲染函数里写嵌套三元
const certStatusLabel: Record<EcoPartner['certStatus'], string> = {
  active: '有效',
  expiring: '即将年审',
  expired: '已过期'
};

const certStatusType: Record<EcoPartner['certStatus'], 'success' | 'warning' | 'error'> = {
  active: 'success',
  expiring: 'warning',
  expired: 'error'
};

const columns: DataTableColumns<EcoPartner> = [
  { title: '伙伴名称', key: 'name', width: 260 },
  {
    title: '认证级别',
    key: 'certLevel',
    width: 110,
    render: row =>
      h(NTag, { size: 'small', type: levelType[row.certLevel], bordered: false }, () => levelLabel[row.certLevel])
  },
  {
    title: '认证状态',
    key: 'certStatus',
    width: 100,
    render: row =>
      h(
        NTag,
        { size: 'small', type: certStatusType[row.certStatus], bordered: false },
        () => certStatusLabel[row.certStatus]
      )
  },
  { title: '报备商机数', key: 'registeredDeals', width: 110 },
  { title: '成交商机数', key: 'wonDeals', width: 100 },
  {
    title: '累计佣金',
    key: 'commission',
    width: 130,
    render: row => `¥ ${row.commission.toLocaleString()}`
  },
  { title: '对接人', key: 'contact', width: 100 },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    render: () =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true }, () => '商机报备'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '佣金结算')
      ])
  }
];
</script>

<template>
  <div>
    <NGrid :cols="3" :x-gap="12" :y-gap="12" class="eco-stat-grid">
      <NGi>
        <NCard :bordered="false" size="small">
          <NStatistic label="认证伙伴总数" :value="ecoPartners.length" />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small">
          <NStatistic label="本月报备商机" :value="12" />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small">
          <!--
            20261114-chenweihua：单位「元」原先写成了 NCard 的 suffix 槽（NCard 无此槽，内容其实没渲染出来），
            改挂到 NStatistic 的 suffix 槽，单位与数值同行显示，与原意一致。
          -->
          <NStatistic label="本月待结算佣金" :value="86500">
            <template #suffix>元</template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <NCard :bordered="false" size="small">
      <NSpace :size="12" class="eco-actions">
        <NButton type="primary" class="eco-action-btn">伙伴认证申请</NButton>
      </NSpace>
      <NDataTable
        :columns="columns"
        :data="ecoPartners"
        :row-key="(row: EcoPartner) => row.id"
        :scroll-x="1200"
        :bordered="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.eco-stat-grid {
  margin-bottom: 16px;
}
.eco-actions {
  margin-bottom: 16px;
}
.eco-action-btn {
  margin-left: auto;
}
</style>
