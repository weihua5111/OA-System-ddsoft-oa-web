<script setup lang="ts">
/**
 * FlowEngine 用户表格组件
 * 企业级通讯录-用户列表组件
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NDataTable, NImage, NImageGroup, NPagination, NPopconfirm } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import type { UserInfo } from '../types';
import { resolveImStaticUrl } from '../../utils/media-url';

interface Props {
  /** 用户列表数据 */
  data: UserInfo[];
  /** 总数 */
  total: number;
  /** 是否加载中 */
  loading?: boolean;
  /** 当前页码 */
  page?: number;
  /** 每页数量 */
  pageSize?: number;
  /** 岗位映射 */
  positionMap?: Record<string, string>;
}

interface EmitProps {
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', pageSize: number): void;
  (e: 'row-click', row: UserInfo): void;
  (e: 'edit', row: UserInfo): void;
  (e: 'delete', row: UserInfo): void;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  total: 0,
  loading: false,
  page: 1,
  pageSize: 30,
  positionMap: () => ({})
});

const emit = defineEmits<EmitProps>();

/** 默认头像 */
const defaultAvatar = '/image/touxiang.svg';

/** 表格列定义 */
const columns: DataTableColumns<UserInfo> = [
  {
    title: '姓名',
    key: 'name',
    width: 180,
    render(row) {
      return {
        type: 'div',
        props: { class: 'user-name-cell' },
        children: [
          {
            type: NAvatar,
            props: {
              src: row.photo ? resolveImStaticUrl(row.photo) : defaultAvatar,
              size: 36,
              round: true,
              style: { flexShrink: 0 },
              onError: () => {
                // 头像加载失败使用默认头像
              }
            }
          },
          {
            type: 'span',
            props: { class: 'user-name-text' },
            children: row.name || '-'
          }
        ]
      };
    }
  },
  {
    title: '部门',
    key: 'officeName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '副部门',
    key: 'viceOfficeName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '邮箱',
    key: 'email',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '电话',
    key: 'phone',
    width: 120
  },
  {
    title: '手机',
    key: 'mobile',
    width: 120
  },
  {
    title: '岗位',
    key: 'position',
    width: 100,
    render(row) {
      return props.positionMap[row.position as string] || row.positionName || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    align: 'center',
    render(row) {
      return {
        type: 'div',
        props: { class: 'action-buttons' },
        children: [
          {
            type: NButton,
            props: {
              text: true,
              type: 'primary',
              size: 'small',
              onClick: (e: Event) => {
                e.stopPropagation();
                emit('edit', row);
              }
            },
            children: '编辑'
          },
          {
            type: NPopconfirm,
            props: {
              onPositiveClick: () => emit('delete', row)
            },
            children: [
              {
                type: NButton,
                props: {
                  text: true,
                  type: 'error',
                  size: 'small',
                  onClick: (e: Event) => e.stopPropagation()
                },
                children: '删除'
              }
            ]
          }
        ]
      };
    }
  }
];

/** 分页配置 */
const pagination = computed<PaginationProps>(() => ({
  page: props.page,
  pageSize: props.pageSize,
  pageSizes: [10, 20, 30, 50, 100],
  showSizePicker: true,
  showQuickJumper: true,
  suffix: ({ itemCount }) => `共 ${itemCount} 条`
}));

/** 处理行点击 */
function handleRowClick(row: UserInfo) {
  emit('row-click', row);
}

/** 处理分页变化 */
function handlePageChange(page: number) {
  emit('page-change', page);
}

/** 处理每页数量变化 */
function handlePageSizeChange(pageSize: number) {
  emit('page-size-change', pageSize);
}

/** 头像加载失败处理 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  if (target.src !== defaultAvatar) {
    target.src = defaultAvatar;
  }
}
</script>

<template>
  <div class="user-table-container">
    <NDataTable
      :columns="columns"
      :data="props.data"
      :loading="props.loading"
      :pagination="pagination"
      :row-key="(row: UserInfo) => row.id"
      :scroll-x="1000"
      :row-props="
        (row: UserInfo) => ({
          onClick: () => handleRowClick(row),
          style: 'cursor: pointer'
        })
      "
      striped
    />
  </div>
</template>

<style scoped>
.user-table-container {
  width: 100%;
}

:deep(.user-name-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.user-name-text) {
  font-weight: 600;
  color: var(--text-1);
}

:deep(.action-buttons) {
  display: flex;
  gap: 8px;
  justify-content: center;
}
</style>
