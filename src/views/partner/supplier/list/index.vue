<script setup lang="ts">
/**
 * 供应商列表（SRM）—— 静态数据版
 * 从 MDM 伙伴中筛选角色含 supplier 的企业。
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { PARTNER_LEVEL_LABEL, type Partner, partners } from '../../mock';

defineOptions({ name: 'PartnerSupplierList' });

const router = useRouter();
const keyword = ref('');

const suppliers = computed<Partner[]>(() => {
  return partners
    .filter(p => p.roles.includes('supplier'))
    .filter(p => {
      if (!keyword.value) return true;
      return p.name.includes(keyword.value) || p.code.includes(keyword.value);
    });
});

const levelTagType: Record<string, 'error' | 'warning' | 'success' | 'info' | 'default'> = {
  strategic: 'error',
  preferred: 'success',
  qualified: 'info',
  observe: 'warning',
  eliminated: 'default'
};

// 20261114-chenweihua：绩效分档位与标签色绑定，抽成函数避免嵌套三元
function performanceTagType(score: number): 'success' | 'info' | 'warning' {
  if (score >= 85) return 'success';
  if (score >= 70) return 'info';
  return 'warning';
}

// 20261114-chenweihua：模板里不用 v-model:xxx —— 本项目 ESLint 的 vue/no-v-model-argument
// 不允许组件带参双向绑定，统一写成 :value + @update:value
function onKeywordUpdate(value: string) {
  keyword.value = value;
}

const columns: DataTableColumns<Partner> = [
  { title: '供应商编号', key: 'code', width: 160 },
  {
    title: '供应商名称',
    key: 'name',
    width: 260,
    render: row =>
      h(
        'a',
        {
          style: 'color:#2080f0;cursor:pointer;',
          onClick: () => router.push({ path: '/partner/mdm/detail', query: { id: row.id } })
        },
        row.name
      )
  },
  { title: '供应品类', key: 'industry', width: 160 },
  {
    title: '分级',
    key: 'level',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: levelTagType[row.level], bordered: false }, () => PARTNER_LEVEL_LABEL[row.level])
  },
  {
    title: '累计采购额',
    key: 'totalPurchase',
    width: 130,
    render: row => `¥ ${row.totalPurchase.toLocaleString()}`
  },
  {
    title: 'QCDS 绩效',
    key: 'performance',
    width: 100,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          type: performanceTagType(row.performance),
          bordered: false
        },
        () => (row.performance > 0 ? `${row.performance} 分` : '未评定')
      )
  },
  { title: '所在地区', key: 'region', width: 140, render: row => `${row.province} ${row.city}` },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    render: () =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true }, () => '对账单'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '绩效'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '冻结')
      ])
  }
];
</script>

<template>
  <div class="partner-supplier-list">
    <NCard :bordered="false" size="small">
      <NSpace :size="12" class="filter-bar">
        <NInput
          :value="keyword"
          placeholder="搜索供应商名称 / 编号"
          clearable
          class="keyword-input"
          @update:value="onKeywordUpdate"
        />
        <NButton type="primary" class="create-button">新建供应商</NButton>
        <NButton @click="router.push('/partner/supplier/admission')">准入申请</NButton>
      </NSpace>
      <NDataTable
        :columns="columns"
        :data="suppliers"
        :row-key="(row: Partner) => row.id"
        :scroll-x="1300"
        :bordered="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.partner-supplier-list {
  padding: 0;
}

.filter-bar {
  margin-bottom: 16px;
}

.keyword-input {
  width: 280px;
}

.create-button {
  margin-left: auto;
}
</style>
