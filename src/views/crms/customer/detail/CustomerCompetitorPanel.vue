<script setup lang="ts">
/**
 * 客户详情 · 竞争对手公司名称
 *
 * 20261029-chenweihua：原型的《资料详情_1》里有一段「竞争对手公司名称」，
 * 客户详情的「资料详情」页签也要挂这一段（点进去就是那份对手资料）。
 *
 * <p>口径说明：库里没有「客户 → 竞争对手」的关联表（fe_crm_competitor 没有 customer_id），
 * 所以这里列的是**全部竞争对手**，并在页面上写明这一点 ——
 * 让人以为这些对手都属于当前客户，比少列几条更糟。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton } from 'naive-ui';
import { crmCompetitorApi } from '@/service/api/crms';
import { formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmCompetitor } from '@/types/api/crms';
import CustomerCompetitorDetailModal from './CustomerCompetitorDetailModal.vue';
import CustomerCompetitorFormModal from './CustomerCompetitorFormModal.vue';

interface Props {
  /** 当前客户 id（对手表里没有这一维度，页面上写明口径） */
  customerId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmCompetitor[]>([]);
const loading = ref(false);
const formShow = ref(false);
const detailShow = ref(false);
const detailTarget = ref<CrmCompetitor | null>(null);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCompetitorApi.page({ pageNum: 1, pageSize: 50 });
    rows.value = res.rows;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

const columns = computed<DataTableColumns<CrmCompetitor>>(() => [
  { title: '竞争对手公司名称', key: 'competitorName', width: 200, ellipsis: { tooltip: true } },
  { title: '所属行业', key: 'industry', width: 140, render: (row: CrmCompetitor) => formatCrmText(row.industry) },
  { title: '企业规模', key: 'scale', width: 120, render: (row: CrmCompetitor) => formatCrmText(row.scale) },
  { title: '所在地区', key: 'city', width: 120, render: (row: CrmCompetitor) => formatCrmText(row.city) },
  { title: '负责人员', key: 'ownerName', width: 120, render: (row: CrmCompetitor) => formatCrmText(row.ownerName) },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: (row: CrmCompetitor) => [
      h(
        NButton,
        {
          size: 'tiny',
          text: true,
          type: 'primary',
          onClick: () => {
            detailTarget.value = row;
            detailShow.value = true;
          }
        },
        { default: () => '详情' }
      )
    ]
  }
]);

const rowKey = (row: CrmCompetitor): string => row.id;

watch(
  () => props.customerId,
  () => loadData().catch(() => undefined)
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <section class="crm-customer-competitor">
    <div class="crm-customer-competitor__bar">
      <h4 class="crm-customer-competitor__title">竞争对手公司名称</h4>
      <NButton size="small" type="primary" @click="formShow = true">添加资料</NButton>
    </div>
    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :pagination="false"
      :scroll-x="crmScrollX(columns)"
    />
    <NText depth="3" class="crm-customer-competitor__note">
      竞争对手表里没有客户维度，这一列列出的是全部竞争对手，不只属于当前客户。
    </NText>

    <CustomerCompetitorFormModal :show="formShow" @update:show="v => (formShow = v)" @saved="loadData" />
    <CustomerCompetitorDetailModal
      :show="detailShow"
      :competitor="detailTarget"
      @update:show="v => (detailShow = v)"
      @saved="loadData"
    />
  </section>
</template>

<style scoped>
.crm-customer-competitor__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 16px 0 8px;
  flex-wrap: wrap;
}

.crm-customer-competitor__title {
  padding: 4px 0;
  margin: 0;
  font-size: 14px;
}

.crm-customer-competitor__note {
  font-size: 12px;
}
</style>
