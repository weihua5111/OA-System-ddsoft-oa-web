<script setup lang="ts">
/**
 * 供应商准入申请 —— 静态数据版
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NSelect, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { ADMISSION_STATUS_LABEL, type AdmissionStatus, type SupplierAdmission, admissions } from '../../mock';

defineOptions({ name: 'PartnerSupplierAdmission' });

const statusFilter = ref<AdmissionStatus | null>(null);

const statusOptions: SelectOption[] = [
  { label: '全部状态', value: '' },
  ...Object.entries(ADMISSION_STATUS_LABEL).map(([value, label]) => ({ label, value }))
];

const statusTagType: Record<AdmissionStatus, 'default' | 'warning' | 'success' | 'error'> = {
  pending: 'default',
  reviewing: 'warning',
  approved: 'success',
  rejected: 'error'
};

const filtered = computed(() => {
  if (!statusFilter.value) return admissions;
  return admissions.filter(a => a.status === statusFilter.value);
});

// 20261114-chenweihua：模板里不用 v-model:xxx —— 本项目 ESLint 的 vue/no-v-model-argument
// 不允许组件带参双向绑定，统一写成 :value + @update:value。
// NSelect 的「全部状态」值为空串，与清空后的 null 等价（都表示不过滤），统一归一成 null
function onStatusUpdate(value: string | number | null) {
  statusFilter.value = value === '' || value === null ? null : (value as AdmissionStatus);
}

const columns: DataTableColumns<SupplierAdmission> = [
  { title: '申请编号', key: 'code', width: 140 },
  { title: '供应商名称', key: 'partnerName', width: 240 },
  { title: '供应品类', key: 'category', width: 120 },
  {
    title: '预估年采购额',
    key: 'expectedAmount',
    width: 140,
    render: row => `¥ ${row.expectedAmount.toLocaleString()}`
  },
  { title: '申请人', key: 'applicant', width: 100 },
  { title: '申请日期', key: 'applyDate', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(
        NTag,
        { size: 'small', type: statusTagType[row.status], bordered: false },
        () => ADMISSION_STATUS_LABEL[row.status]
      )
  },
  { title: '当前节点', key: 'currentStep', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true }, () =>
          row.status === 'reviewing' ? '审核' : '详情'
        ),
        row.status === 'pending' ? h(NButton, { size: 'tiny', type: 'warning', tertiary: true }, () => '提交') : null
      ])
  }
];
</script>

<template>
  <div class="partner-supplier-admission">
    <NCard :bordered="false" size="small">
      <NSpace :size="12" class="filter-bar">
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          clearable
          class="status-select"
          @update:value="onStatusUpdate"
        />
        <NButton type="primary" class="create-button">发起准入申请</NButton>
      </NSpace>
      <NDataTable
        :columns="columns"
        :data="filtered"
        :row-key="(row: SupplierAdmission) => row.id"
        :scroll-x="1200"
        :bordered="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.partner-supplier-admission {
  padding: 0;
}

.filter-bar {
  margin-bottom: 16px;
}

.status-select {
  width: 140px;
}

.create-button {
  margin-left: auto;
}
</style>
