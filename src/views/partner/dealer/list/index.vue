<script setup lang="ts">
/**
 * 经销商列表（DMS）—— 静态数据版
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, NProgress, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type Partner, partners } from '../../mock';

defineOptions({ name: 'PartnerDealerList' });

const router = useRouter();
const keyword = ref('');

const dealers = computed<Partner[]>(() => {
  return partners
    .filter(p => p.roles.includes('dealer'))
    .filter(p => {
      if (!keyword.value) return true;
      return p.name.includes(keyword.value) || p.code.includes(keyword.value);
    });
});

// 20261114-chenweihua：目标达成率与进度条色绑定，抽成函数避免嵌套三元
function progressStatus(pct: number): 'success' | 'warning' | 'error' {
  if (pct >= 60) return 'success';
  if (pct >= 30) return 'warning';
  return 'error';
}

// 20261114-chenweihua：模板里不用 v-model:xxx —— 本项目 ESLint 的 vue/no-v-model-argument
// 不允许组件带参双向绑定，统一写成 :value + @update:value
function onKeywordUpdate(value: string) {
  keyword.value = value;
}

const columns: DataTableColumns<Partner> = [
  { title: '经销商编号', key: 'code', width: 160 },
  {
    title: '经销商名称',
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
  { title: '所在地区', key: 'region', width: 180, render: row => `${row.province} ${row.city}` },
  {
    title: '累计销售额',
    key: 'totalSales',
    width: 140,
    render: row => `¥ ${row.totalSales.toLocaleString()}`
  },
  {
    title: '年度目标达成',
    key: 'targetProgress',
    width: 180,
    render: row => {
      // mock：根据销售额算达成率
      const target = 30000000;
      const pct = Math.min(100, Math.round((row.totalSales / target) * 100));
      return h('div', { style: 'display:flex;align-items:center;gap:8px;' }, [
        h(NProgress, {
          type: 'line',
          percentage: pct,
          status: progressStatus(pct),
          style: 'width:100px'
        }),
        h('span', { style: 'font-size:12px;color:#666' }, `${pct}%`)
      ]);
    }
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    render: () =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true }, () => '渠道订单'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '返利查询'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '授权')
      ])
  }
];
</script>

<template>
  <div class="partner-dealer-list">
    <NCard :bordered="false" size="small">
      <NSpace :size="12" class="filter-bar">
        <NInput
          :value="keyword"
          placeholder="搜索经销商名称 / 编号"
          clearable
          class="keyword-input"
          @update:value="onKeywordUpdate"
        />
        <NButton type="primary" class="create-button">新建经销商</NButton>
        <NButton @click="router.push('/partner/dealer/authorization')">授权管理</NButton>
      </NSpace>
      <NDataTable
        :columns="columns"
        :data="dealers"
        :row-key="(row: Partner) => row.id"
        :scroll-x="1300"
        :bordered="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.partner-dealer-list {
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
