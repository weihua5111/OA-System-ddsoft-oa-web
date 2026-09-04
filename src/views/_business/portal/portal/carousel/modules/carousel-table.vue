<script setup lang="ts">
import { h } from 'vue';
import { NDataTable, NTag, NSpace, NButton, NImage } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';


import type { HomeCarousel } from '@/types/api/carousel';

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

const columns: DataTableColumns<HomeCarousel> = [
  {
    title: '序号',
    type: 'index',
    width: 60
  },
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => row.title || '无标题'
  },
  {
    title: '图片预览',
    key: 'imageUrl',
    width: 200,
    render: (row) => {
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
    title: '跳转链接',
    key: 'linkUrl',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => row.linkUrl || '-'
  },
  {
    title: '跳转方式',
    key: 'target',
    width: 100,
    render: (row) => row.target === '_blank' ? '新窗口' : '当前窗口'
  },
  {
    title: '排序',
    key: 'sortOrder',
    width: 80,
    render: (row) => row.sortOrder ?? 0
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      return h(
        NTag,
        {
          type: row.status === 1 ? 'success' : 'default'
        },
        { default: () => row.status === 1 ? '显示' : '隐藏' }
      );
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 180,
    render: (row) => row.createTime || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: (row) => {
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
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'warning',
                onClick: () => emit('toggle-status', row)
              },
              { default: () => row.status === 1 ? '禁用' : '启用' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'error',
                onClick: () => emit('delete', row)
              },
              { default: () => '删除' }
            )
          ]
        }
      );
    }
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
    :loading="loading"
    :columns="columns"
    :data="data"
    :pagination="pagination"
    :scroll-x="1100"
    :row-key="(row: HomeCarousel) => row.id"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
  />
</template>
