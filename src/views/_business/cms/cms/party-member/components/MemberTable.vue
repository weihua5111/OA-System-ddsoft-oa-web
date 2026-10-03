<script setup lang="ts">
import { h } from 'vue';
import { NAvatar, NButton, NDataTable, NPagination, NSpace, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import ButtonIcon from '@/components/custom/button-icon.vue';
import { $t } from '@/locales';

interface Props {
  loading?: boolean;
  data: Api.Cms.PartyMember[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
  };
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  data: () => []
});

const emit = defineEmits<{
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
  (e: 'view-archive', id: CommonType.IdType): void;
}>();

// 表格列定义
const columns: DataTableColumns<Api.Cms.PartyMember> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => (props.pagination.page - 1) * props.pagination.pageSize + index + 1
  },
  {
    title: '用户信息',
    key: 'info',
    minWidth: 200,
    render: row => {
      return h('div', { class: 'flex items-center gap-8px' }, [
        h(NAvatar, {
          size: 36,
          src: row.photo ? `/api${row.photo}` : undefined,
          round: true,
          'fallback-src': '/avatar/default-avatar.png'
        }),
        h('div', {}, [
          h('div', { class: 'text-14px font-medium' }, row.name),
          h('div', { class: 'text-12px text-gray-500' }, `ID: ${row.id}`)
        ])
      ]);
    }
  },
  {
    title: '登录名',
    key: 'loginName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '电话',
    key: 'phone',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.phone || '-'
  },
  {
    title: '手机',
    key: 'mobile',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.mobile || '-'
  },
  {
    title: '归属公司',
    key: 'companyName',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.companyName || '-'
  },
  {
    title: '部门',
    key: 'officeName',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.officeName || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    align: 'center',
    render: row => {
      return h(NSpace, { justify: 'center' }, () => [
        h(
          NTooltip,
          null,
          {
            default: () => '查看档案'
          },
          h(ButtonIcon, {
            text: true,
            type: 'primary',
            icon: 'material-symbols:visibility-outline',
            onClick: () => emit('view-archive', row.id)
          })
        )
      ]);
    }
  }
];
</script>

<template>
  <div class="member-table">
    <NDataTable
      :loading="loading"
      :columns="columns"
      :data="data"
      :row-key="(row: Api.Cms.PartyMember) => row.id"
      :scroll-x="1000"
      :pagination="false"
      bordered
      size="small"
    />
    <div class="flex justify-end pt-16px">
      <NPagination
        :page="pagination.page"
        :page-size="pagination.pageSize"
        :item-count="pagination.total"
        :page-sizes="[10, 20, 50, 100]"
        show-quick-jumper
        show-size-picker
        @update:page="emit('page-change', $event)"
        @update:page-size="emit('page-size-change', $event)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.member-table {
  height: 100%;
}
</style>
