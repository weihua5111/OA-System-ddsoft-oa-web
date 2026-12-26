<script setup lang="ts">
import { computed, h } from 'vue';
import { NButton, NDataTable, NImage, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import type { HomeCarousel } from '@/types/api/carousel';
import { $t } from '@/locales';

const props = defineProps<{
  loading: boolean;
  data: HomeCarousel[];
  pagination: PaginationProps;
}>();

const emit = defineEmits<{
  (e: 'edit', row: HomeCarousel): void;
  (e: 'delete', row: HomeCarousel): void;
  (e: 'toggle-status', row: HomeCarousel): void;
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
}>();

const columns = computed<DataTableColumns<HomeCarousel>>(() => [
  {
    title: $t('common.index'),
    key: '__index',
    width: 60,
    render: (_row, index) => (index ?? 0) + 1
  },
  {
    title: $t('portal.carousel.titleLabel'),
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => row.title || $t('portal.carousel.noTitle')
  },
  {
    title: $t('portal.carousel.imagePreview'),
    key: 'imageUrl',
    width: 200,
    render: row => {
      if (row.imageUrl) {
        return h(NImage, {
          src: row.imageUrl,
          width: 60,
          height: 40,
          style: 'object-fit: cover; border-radius: 4px;'
        });
      }
      return '-';
    }
  },
  {
    title: $t('portal.carousel.linkLabel'),
    key: 'linkUrl',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => row.linkUrl || '-'
  },
  {
    title: $t('portal.carousel.linkModeLabel'),
    key: 'target',
    width: 100,
    render: row => (row.target === '_blank' ? $t('portal.carousel.openModeNew') : $t('portal.carousel.openModeCurrent'))
  },
  {
    title: $t('portal.carousel.sortLabel'),
    key: 'sortOrder',
    width: 80,
    render: row => row.sortOrder ?? 0
  },
  {
    title: $t('portal.carousel.statusLabel'),
    key: 'status',
    width: 100,
    render: row => {
      return h(
        NTag,
        {
          type: row.status === 1 ? 'success' : 'default'
        },
        { default: () => (row.status === 1 ? $t('dict.sys_show_hide.show') : $t('dict.sys_show_hide.hide')) }
      );
    }
  },
  {
    title: $t('portal.carousel.createTimeLabel'),
    key: 'createTime',
    width: 180,
    render: row => row.createTime || '-'
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        {},
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                onClick: () => emit('edit', row)
              },
              { default: () => $t('common.edit') }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'warning',
                onClick: () => emit('toggle-status', row)
              },
              { default: () => (row.status === 1 ? $t('portal.carousel.disable') : $t('portal.carousel.enable')) }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'error',
                onClick: () => emit('delete', row)
              },
              { default: () => $t('common.delete') }
            )
          ]
        }
      );
    }
  }
]);

function handlePageChange(page: number) {
  emit('page-change', page);
}

function handlePageSizeChange(pageSize: number) {
  emit('page-size-change', pageSize);
}
</script>

<template>
  <NDataTable
    :loading="loading"
    :columns="columns"
    :data="data"
    :pagination="pagination"
    :scroll-x="1100"
    :row-key="(row: HomeCarousel) => row.id ?? ''"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
  />
</template>
