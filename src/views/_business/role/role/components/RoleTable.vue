<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { NDivider, NTag } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import { dataScopeOptions } from '../types';
import { ROLE_PERMS } from '../perms';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleTable'
});

/**
 * 移动端分页视图模型：useNaivePaginatedTable 实际回传 naive PaginationProps（page/itemCount），
 * 历史模板按 pageNum/total 读取，这里保留两个可选别名字段以通过类型检查，运行时访问路径不变。
 */
type MobilePaginationModel = PaginationProps & {
  pageNum?: number;
  total?: number;
};

interface Props {
  data: Api.System.Role[];
  loading: boolean;
  scrollX: number;
  mobilePagination: MobilePaginationModel;
  checkedRowKeys: CommonType.IdType[];
}

interface Emits {
  (e: 'update:checkedRowKeys', value: CommonType.IdType[]): void;
  (e: 'edit', row: Api.System.Role): void;
  (e: 'delete', row: Api.System.Role): void;
  (e: 'dataScope', row: Api.System.Role): void;
  (e: 'authUser', row: Api.System.Role): void;
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
}

const checkedRowKeys = computed({
  get: () => props.checkedRowKeys,
  set: (val: CommonType.IdType[]) => emit('update:checkedRowKeys', val)
});

const { hasAuth } = useAuth();

function getDataScopeLabel(value: string | undefined): string {
  if (!value) return '-';
  const option = dataScopeOptions.find(opt => opt.value === value);
  return option?.label || value;
}

function renderOperateButtons(row: Api.System.Role) {
  if (row.roleId === 1) return null;

  const buttons: ReturnType<typeof h>[] = [];

  if (hasAuth(ROLE_PERMS.edit.code)) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:drive-file-rename-outline',
        tooltipContent: $t('common.edit'),
        onClick: () => emit('edit', row)
      })
    );

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:database',
        tooltipContent: '数据范围',
        onClick: () => emit('dataScope', row)
      })
    );

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:assignment-ind-outline',
        tooltipContent: '分配用户',
        onClick: () => emit('authUser', row)
      })
    );
  }

  if (hasAuth(ROLE_PERMS.remove.code)) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'error',
        icon: 'material-symbols:delete-outline',
        tooltipContent: $t('common.delete'),
        popconfirmContent: $t('common.confirmDelete'),
        onPositiveClick: () => emit('delete', row)
      })
    );
  }

  const result: ReturnType<typeof h>[] = [];
  buttons.forEach((btn, index) => {
    if (index > 0) {
      result.push(h(NDivider, { vertical: true, key: `divider-${index}` }));
    }
    result.push(btn);
  });

  return h('div', { class: 'flex-center gap-8px' }, result);
}

const columns: DataTableColumns<Api.System.Role> = [
  {
    type: 'selection',
    align: 'center',
    width: 48
  },
  {
    key: 'index',
    title: $t('common.index'),
    align: 'center',
    width: 64,
    render: (_, index) => index + 1
  },
  {
    key: 'roleName',
    title: '角色名称',
    align: 'center',
    minWidth: 120
  },
  {
    key: 'roleKey',
    title: '角色标识',
    align: 'center',
    minWidth: 120
  },
  {
    key: 'roleSort',
    title: '显示顺序',
    align: 'center',
    minWidth: 100
  },
  {
    key: 'dataScope',
    title: '数据范围',
    align: 'center',
    minWidth: 140,
    render: row => h(NTag, { type: 'info' }, () => getDataScopeLabel(row.dataScope))
  },
  {
    key: 'status',
    title: '状态',
    align: 'center',
    minWidth: 100,
    render: row =>
      h(NTag, { type: row.status === '0' ? 'success' : 'error' }, () => (row.status === '0' ? '正常' : '停用'))
  },
  {
    key: 'createTime',
    title: '创建时间',
    align: 'center',
    minWidth: 160
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 280,
    render: renderOperateButtons
  }
];

function handlePageChange(page: number) {
  emit('page-change', page);
}

function handlePageSizeChange(pageSize: number) {
  emit('page-size-change', pageSize);
}
</script>

<template>
  <NDataTable
    v-model:checked-row-keys="checkedRowKeys"
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="row => row.roleId"
    :scroll-x="scrollX"
    :pagination="{
      page: mobilePagination.pageNum,
      pageSize: mobilePagination.pageSize,
      total: mobilePagination.total,
      'onUpdate:page': handlePageChange,
      'onUpdate:pageSize': handlePageSizeChange
    } as PaginationProps"
  />
</template>

<style scoped></style>
