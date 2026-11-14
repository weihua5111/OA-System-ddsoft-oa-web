<script setup lang="ts">
/**
 * 伙伴档案列表（MDM）—— 静态数据版
 *
 * 统一管理供应商/经销商/合作伙伴的企业主数据。
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, NSelect, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import {
  PARTNER_LEVEL_LABEL,
  PARTNER_ROLE_LABEL,
  PARTNER_STATUS_LABEL,
  type Partner,
  type PartnerLevel,
  type PartnerRole,
  type PartnerStatus,
  partners
} from '../../mock';

defineOptions({ name: 'PartnerMdmList' });

const router = useRouter();

const keyword = ref('');
const roleFilter = ref<PartnerRole | null>(null);
const levelFilter = ref<PartnerLevel | null>(null);
const statusFilter = ref<PartnerStatus | null>(null);

const roleOptions: SelectOption[] = [
  { label: '全部角色', value: '' },
  ...Object.entries(PARTNER_ROLE_LABEL).map(([value, label]) => ({ label, value }))
];

const levelOptions: SelectOption[] = [
  { label: '全部分级', value: '' },
  ...Object.entries(PARTNER_LEVEL_LABEL).map(([value, label]) => ({ label, value }))
];

const statusOptions: SelectOption[] = [
  { label: '全部状态', value: '' },
  ...Object.entries(PARTNER_STATUS_LABEL).map(([value, label]) => ({ label, value }))
];

const roleTagType: Record<PartnerRole, 'success' | 'info' | 'warning' | 'error' | 'primary' | 'default'> = {
  supplier: 'primary',
  dealer: 'success',
  agent: 'info',
  isv: 'warning',
  service_provider: 'info',
  outsourcer: 'default'
};

const levelTagType: Record<PartnerLevel, 'error' | 'warning' | 'success' | 'info' | 'default'> = {
  strategic: 'error',
  preferred: 'success',
  qualified: 'info',
  observe: 'warning',
  eliminated: 'default'
};

const statusTagType: Record<PartnerStatus, 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success',
  pending: 'warning',
  frozen: 'error',
  eliminated: 'default'
};

const filteredRows = computed<Partner[]>(() => {
  return partners.filter(p => {
    if (keyword.value) {
      const kw = keyword.value.toLowerCase();
      const hit = p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw) || p.creditCode.includes(kw);
      if (!hit) return false;
    }
    if (roleFilter.value && !p.roles.includes(roleFilter.value)) return false;
    if (levelFilter.value && p.level !== levelFilter.value) return false;
    if (statusFilter.value && p.status !== statusFilter.value) return false;
    return true;
  });
});

const columns: DataTableColumns<Partner> = [
  {
    title: '伙伴编号',
    key: 'code',
    width: 160,
    fixed: 'left'
  },
  {
    title: '企业名称',
    key: 'name',
    width: 260,
    render: row =>
      h(
        'a',
        {
          style: 'color:#2080f0;cursor:pointer;',
          onClick: () => goDetail(row.id)
        },
        row.name
      )
  },
  {
    title: '角色',
    key: 'roles',
    width: 180,
    render: row =>
      h(NSpace, { size: 4 }, () =>
        row.roles.map(r =>
          h(NTag, { size: 'small', type: roleTagType[r], bordered: false }, () => PARTNER_ROLE_LABEL[r])
        )
      )
  },
  {
    title: '分级',
    key: 'level',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: levelTagType[row.level], bordered: false }, () => PARTNER_LEVEL_LABEL[row.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: statusTagType[row.status], bordered: false },
        () => PARTNER_STATUS_LABEL[row.status]
      )
  },
  {
    title: '首联系人',
    key: 'firstContact',
    width: 120,
    render: row => row.contacts[0]?.name ?? '—'
  },
  {
    title: '所在地区',
    key: 'region',
    width: 160,
    render: row => `${row.province} ${row.city}`
  },
  {
    title: '负责人',
    key: 'ownerName',
    width: 100
  },
  {
    title: '绩效分',
    key: 'performance',
    width: 90,
    render: row => (row.performance > 0 ? row.performance : '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 8 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', tertiary: true, onClick: () => goDetail(row.id) }, () => '详情'),
        h(NButton, { size: 'tiny', tertiary: true }, () => '编辑')
      ])
  }
];

function goDetail(id: string) {
  router.push({ path: '/partner/mdm/detail', query: { id } });
}

function resetFilters() {
  keyword.value = '';
  roleFilter.value = null;
  levelFilter.value = null;
  statusFilter.value = null;
}
</script>

<template>
  <div class="partner-mdm-list">
    <NCard :bordered="false" size="small">
      <!-- 筛选栏 -->
      <NSpace :size="12" class="filter-bar">
        <NInput
          :value="keyword"
          placeholder="搜索企业名称 / 编号 / 信用代码"
          clearable
          class="filter-keyword"
          @update:value="(v: string) => (keyword = v)"
        />
        <NSelect
          :value="roleFilter"
          :options="roleOptions"
          placeholder="角色"
          class="filter-role-select"
          clearable
          @update:value="(v: PartnerRole | null) => (roleFilter = v)"
        />
        <NSelect
          :value="levelFilter"
          :options="levelOptions"
          placeholder="分级"
          class="filter-select"
          clearable
          @update:value="(v: PartnerLevel | null) => (levelFilter = v)"
        />
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="状态"
          class="filter-select"
          clearable
          @update:value="(v: PartnerStatus | null) => (statusFilter = v)"
        />
        <NButton @click="resetFilters">重置</NButton>
        <NButton type="primary" class="filter-create">新建伙伴档案</NButton>
      </NSpace>

      <!-- 表格 -->
      <NDataTable
        :columns="columns"
        :data="filteredRows"
        :row-key="(row: Partner) => row.id"
        :scroll-x="1400"
        :bordered="false"
        size="medium"
      />
    </NCard>
  </div>
</template>

<style scoped>
.partner-mdm-list {
  padding: 0;
}

.filter-bar {
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.filter-keyword {
  width: 280px;
}
.filter-select {
  width: 120px;
}
.filter-role-select {
  width: 140px;
}
.filter-create {
  margin-left: auto;
}
</style>
