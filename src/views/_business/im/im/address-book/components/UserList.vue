<script setup lang="ts">
/**
 * FlowEngine IM 用户列表组件
 * 通讯录用户表格展示组件
 * @author chenweihua
 */
import { computed } from 'vue';
import { NAvatar, NButton, NDataTable, NDropdown, NIcon, NImage, NPagination, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import { resolveImStaticUrl } from '../../utils/media-url';

interface AddressUser {
  id: string;
  name: string;
  photo?: string;
  mobile?: string;
  phone?: string;
  email?: string;
  wechatId?: string;
  officeName?: string;
  viceOfficeName?: string;
  companyName?: string;
  roleName?: string;
  position?: { name?: string };
  address?: string;
  post?: { name?: string };
}

interface Props {
  users: AddressUser[];
  loading: boolean;
  total: number;
  page: number;
  pageSize: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'view', user: AddressUser): void;
  (e: 'edit', user: AddressUser): void;
  (e: 'delete', user: AddressUser): void;
  (e: 'chat', user: AddressUser): void;
  (e: 'page-change', page: number): void;
  (e: 'page-size-change', size: number): void;
}>();

const message = useMessage();

// 默认头像
const defaultAvatar = '/image/touxiang.svg';

// 头像加载失败
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = defaultAvatar;
}

// 表格列定义
const columns: DataTableColumns<AddressUser> = [
  {
    title: '姓名',
    key: 'name',
    width: 200,
    render(row) {
      return {
        type: 'component',
        component: {
          type: 'div',
          props: { style: 'display: flex; align-items: center; gap: 12px; cursor: pointer;' },
          onClick: () => emit('view', row),
          children: [
            {
              type: 'component',
              component: NImage,
              props: {
                src: row.photo ? resolveImStaticUrl(row.photo) : defaultAvatar,
                width: 36,
                height: 36,
                round: true,
                'img-props': { onerror: handleAvatarError }
              }
            },
            {
              type: 'text',
              text: row.name,
              props: { style: 'font-weight: 600; color: var(--text-1);' }
            }
          ]
        }
      };
    }
  },
  {
    title: '部门',
    key: 'officeName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '副部门',
    key: 'viceOfficeName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '手机',
    key: 'mobile',
    width: 120
  },
  {
    title: '电话',
    key: 'phone',
    width: 120
  },
  {
    title: '邮箱',
    key: 'email',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '岗位',
    key: 'positionName',
    width: 100,
    render(row) {
      return row.position?.name || row.post?.name || '-';
    }
  },
  {
    title: '公司',
    key: 'companyName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      return {
        type: 'component',
        component: NSpace,
        props: { size: 'small' },
        children: [
          {
            type: 'component',
            component: NButton,
            props: {
              size: 'small',
              type: 'primary',
              onClick: (e: Event) => {
                e.stopPropagation();
                emit('chat', row);
              }
            },
            children: [{ type: 'text', text: '发起聊天' }]
          },
          {
            type: 'component',
            component: NButton,
            props: {
              size: 'small',
              onClick: (e: Event) => {
                e.stopPropagation();
                emit('edit', row);
              }
            },
            children: [{ type: 'text', text: '编辑' }]
          },
          {
            type: 'component',
            component: NButton,
            props: {
              size: 'small',
              type: 'error',
              onClick: (e: Event) => {
                e.stopPropagation();
                emit('delete', row);
              }
            },
            children: [{ type: 'text', text: '删除' }]
          }
        ]
      };
    }
  }
];

// 分页变化
function handlePageChange(page: number) {
  emit('page-change', page);
}

function handlePageSizeChange(size: number) {
  emit('page-size-change', size);
}
</script>

<template>
  <div class="user-list-container">
    <NDataTable
      :columns="columns"
      :data="users"
      :loading="loading"
      :pagination="false"
      :scroll-x="1200"
      :row-key="(row: AddressUser) => row.id"
      striped
    />

    <div class="pagination-wrapper">
      <NPagination
        :page="page"
        :page-size="pageSize"
        :page-sizes="[10, 20, 30, 50, 100]"
        :item-count="total"
        :page-slot="5"
        show-quick-jumper
        show-size-picker
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped>
.user-list-container {
  background: rgb(var(--container-bg-color));
  border-radius: 0 0 8px 8px;
  padding: 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
