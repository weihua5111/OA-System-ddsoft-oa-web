<script setup lang="tsx">
import type { VNode } from 'vue';
import { type DataTableColumns, NDivider, NImage, NSpace } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import type { DictionaryItem } from '../api';
import { DICTIONARY_PERMS } from '../perms';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'DictDataTable'
});

interface Props {
  data: DictionaryItem[];
  loading: boolean;
  scrollX?: number;
  pagination?: {
    page: number;
    pageSize: number;
    pageCount: number;
    itemCount: number;
  };
}

interface Emits {
  (e: 'edit', row: DictionaryItem): void;
  (e: 'delete', row: DictionaryItem): void;
  (e: 'batchDelete', ids: number[]): void;
  (e: 'pageUpdate', page: number): void;
  (e: 'pageSizeUpdate', pageSize: number): void;
}

const { hasAuth } = useAuth();

const checkedRowKeys = defineModel<number[]>('checkedRowKeys', {
  default: () => []
});

const columns: DataTableColumns<DictionaryItem> = [
  {
    type: 'selection',
    align: 'center',
    width: 48,
    fixed: 'left' as const
  },
  {
    key: 'index',
    title: $t('common.index'),
    align: 'center',
    width: 64,
    render: (_row, index) => {
      const { page, pageSize } = props.pagination || { page: 1, pageSize: 10 };
      return (page - 1) * pageSize + index + 1;
    }
  },
  {
    key: 'name',
    title: $t('page.tools.dictionary.name'),
    align: 'center',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    key: 'value',
    title: $t('page.tools.dictionary.value'),
    align: 'center',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    key: 'type',
    title: $t('page.tools.dictionary.type'),
    align: 'center',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    key: 'picture',
    title: $t('page.tools.dictionary.picture'),
    align: 'center',
    width: 100,
    render: (row: DictionaryItem) => {
      if (row.picture) {
        return <NImage src={row.picture} width={60} height={60} object-fit="cover" />;
      }
      return '-';
    }
  },
  {
    key: 'description',
    title: $t('page.tools.dictionary.description'),
    align: 'center',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    key: 'sort',
    title: $t('page.tools.dictionary.sort'),
    align: 'center',
    width: 80
  },
  {
    key: 'createTime',
    title: $t('page.common.createTime'),
    align: 'center',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 160,
    fixed: 'right' as const,
    render: (row: DictionaryItem) => {
      const buttons: VNode[] = [];

      if (hasAuth(DICTIONARY_PERMS.edit.code)) {
        buttons.push(
          <ButtonIcon
            text
            type="primary"
            icon="material-symbols:drive-file-rename-outline-outline"
            tooltipContent={$t('common.edit')}
            onClick={() => emit('edit', row)}
          />
        );
      }

      if (hasAuth(DICTIONARY_PERMS.edit.code) && hasAuth(DICTIONARY_PERMS.remove.code)) {
        buttons.push(<NDivider vertical />);
      }

      if (hasAuth(DICTIONARY_PERMS.remove.code)) {
        buttons.push(
          <ButtonIcon
            text
            type="error"
            icon="material-symbols:delete-outline"
            tooltipContent={$t('common.delete')}
            popconfirmContent={$t('common.confirmDelete')}
            onPositiveClick={() => emit('delete', row)}
          />
        );
      }

      return <NSpace justify="center">{buttons}</NSpace>;
    }
  }
];

function handlePageChange(page: number) {
  emit('pageUpdate', page);
}

function handlePageSizeChange(pageSize: number) {
  emit('pageSizeUpdate', pageSize);
}
</script>

<template>
  <NDataTable
    v-model:checked-row-keys="checkedRowKeys"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="scrollX"
    :row-key="(row: DictionaryItem) => row.id!"
    :pagination="pagination"
    class="dict-data-table"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
  />
</template>

<style scoped lang="scss">
.dict-data-table {
  :deep(.n-data-table-th) {
    white-space: nowrap;
  }

  :deep(.n-data-table-td) {
    vertical-align: middle;
  }
}
</style>
