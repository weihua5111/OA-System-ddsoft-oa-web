<script setup lang="tsx">
import { computed, ref, shallowRef } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NButton,
  NCard,
  NCol,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NInput,
  NInputGroup,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns, NUploadFile } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { fetchDeleteFileLibrary, fetchGetFileLibraryDetail, fetchGetFileLibraryList } from '@/service/api/file-library';
import type { FileLibraryItem } from '@/service/api/file-library';
import { useAuth } from '@/hooks/business/auth';
import { useRouterPush } from '@/hooks/common/router';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import AddLibraryModal from './modules/add-library-modal.vue';
import { FILE_LIBRARY_PERMS } from './perms';

defineOptions({
  name: 'FileLibrary'
});

const { routerPushByKey } = useRouterPush();
const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer } = useBoolean();
const { loading: detailLoading, startLoading: startDetailLoading, endLoading: endDetailLoading } = useLoading();

const searchName = ref<string>();
const currentLibrary = shallowRef<FileLibraryItem | null>(null);
const libraryData = shallowRef<FileLibraryItem[]>([]);
const checkedRowKeys = ref<(string | number)[]>([]);
const currentLibraryId = ref<string | number | null>(null);

const pagination = computed(() => ({
  page: 1,
  pageSize: 12,
  pageSizes: [12, 24, 36, 48],
  showSizePicker: true,
  showQuickJumper: true,
  onUpdatePageSize: (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    fetchLibraryList();
  },
  onUpdatePage: (page: number) => {
    pagination.value.page = page;
    fetchLibraryList();
  }
}));

async function fetchLibraryList() {
  startLoading();
  const { data, error } = await fetchGetFileLibraryList({
    pageNum: pagination.value.page,
    pageSize: pagination.value.pageSize,
    libraryName: searchName.value
  });
  if (error) {
    endLoading();
    return;
  }
  libraryData.value = data?.rows || [];
  endLoading();
}

const debouncedSearch = useDebounceFn(() => {
  pagination.value.page = 1;
  fetchLibraryList();
}, 300);

function handleSearchChange() {
  debouncedSearch();
}

function handleReset() {
  searchName.value = undefined;
  debouncedSearch();
}

function handleAdd() {
  currentLibraryId.value = null;
  openDrawer();
}

function handleEdit(row: FileLibraryItem) {
  currentLibraryId.value = row.haoFileManagerId;
  openDrawer();
}

async function handleDelete(row: FileLibraryItem) {
  const { error } = await fetchDeleteFileLibrary(row.haoFileManagerId);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  await fetchLibraryList();
}

async function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) return;
  const { error } = await fetchDeleteFileLibrary(checkedRowKeys.value[0]);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  checkedRowKeys.value = [];
  await fetchLibraryList();
}

function handleViewDetail(row: FileLibraryItem) {
  routerPushByKey('file-library_detail', { query: { id: String(row.haoFileManagerId) } });
}

function handleIntegrityCheck() {
  routerPushByKey('file-library_integrity-check');
}

function getLibraryCover(cover: string) {
  if (!cover) return null;
  const covers = cover.split(',').filter(Boolean);
  return covers[0];
}

function getBackgroundStyle(row: FileLibraryItem) {
  if (!row.backgroundImageUrl) {
    return { background: row.color || '#f5f5f5' };
  }
  const images = row.backgroundImageUrl.split(',').filter(Boolean);
  return {
    background: `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${images[0]}) center/cover no-repeat`
  };
}

const columns: DataTableColumns<FileLibraryItem> = [
  {
    type: 'selection',
    width: 48,
    align: 'center'
  },
  {
    title: $t('common.index'),
    key: 'index',
    width: 64,
    align: 'center',
    render: (_, index) => index + 1 + (pagination.value.page - 1) * pagination.value.pageSize
  },
  {
    title: '文件库名称',
    key: 'libraryName',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '封面',
    key: 'cover',
    width: 100,
    align: 'center',
    render: row => {
      const cover = getLibraryCover(row.cover);
      if (cover) {
        return <NImage width={60} height={60} src={cover} object-fit="cover" />;
      }
      return <NText depth={3}>无封面</NText>;
    }
  },
  {
    title: '布局',
    key: 'layout',
    width: 80,
    align: 'center',
    render: row => (
      <NTag size="small" type={row.layout === '1' ? 'success' : 'default'}>
        {row.layout === '1' ? '宫格' : '列表'}
      </NTag>
    )
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 180,
    align: 'center'
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 180,
    align: 'center',
    render: row => {
      const editBtn = () => {
        if (!hasAuth(FILE_LIBRARY_PERMS.edit.code)) return null;
        return (
          <ButtonIcon
            text
            type="primary"
            icon="material-symbols:edit-outline"
            tooltipContent={$t('common.edit')}
            onClick={() => handleEdit(row)}
          />
        );
      };

      const deleteBtn = () => {
        if (!hasAuth(FILE_LIBRARY_PERMS.delete.code)) return null;
        return (
          <NPopconfirm onPositiveClick={() => handleDelete(row)}>
            {{
              trigger: () => (
                <ButtonIcon
                  text
                  type="error"
                  icon="material-symbols:delete-outline"
                  tooltipContent={$t('common.delete')}
                />
              ),
              default: () => $t('common.confirmDelete')
            }}
          </NPopconfirm>
        );
      };

      const viewBtn = () => (
        <ButtonIcon
          text
          type="info"
          icon="material-symbols:visibility-outline"
          tooltipContent="查看详情"
          onClick={() => handleViewDetail(row)}
        />
      );

      return (
        <NSpace justify="center" size="small">
          {viewBtn()}
          {editBtn()}
          {deleteBtn()}
        </NSpace>
      );
    }
  }
];

fetchLibraryList();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <!-- 搜索栏 -->
    <NCard :bordered="false" size="small">
      <NSpace vertical size="large">
        <NGrid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
          <NGi>
            <NInputGroup>
              <NInput
                v-model:value="searchName"
                placeholder="请输入文件库名称"
                clearable
                @update:value="handleSearchChange"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:search" /></NIcon>
                </template>
              </NInput>
            </NInputGroup>
          </NGi>
          <NGi>
            <NSpace>
              <NButton type="primary" @click="fetchLibraryList">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:search" /></NIcon>
                </template>
                查询
              </NButton>
              <NButton @click="handleReset">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:refresh" /></NIcon>
                </template>
                重置
              </NButton>
            </NSpace>
          </NGi>
        </NGrid>
      </NSpace>
    </NCard>

    <!-- 表格区域 -->
    <NCard title="文件库列表" :bordered="false" size="small" class="flex-1-hidden">
      <template #header-extra>
        <NSpace>
          <NButton v-if="hasAuth(FILE_LIBRARY_PERMS.upload.code)" type="primary" size="small" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
            </template>
            新增文件库
          </NButton>
          <NButton
            v-if="hasAuth(FILE_LIBRARY_PERMS.upload.code)"
            type="warning"
            size="small"
            @click="handleIntegrityCheck"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols:verified-outline" /></NIcon>
            </template>
            完整性校验
          </NButton>
          <NButton
            v-if="hasAuth(FILE_LIBRARY_PERMS.delete.code) && checkedRowKeys.length > 0"
            type="error"
            size="small"
            @click="handleBatchDelete"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols:delete-outline" /></NIcon>
            </template>
            批量删除
          </NButton>
        </NSpace>
      </template>

      <NSpin :show="loading">
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :columns="columns"
          :data="libraryData"
          :row-key="row => row.haoFileManagerId"
          :pagination="pagination"
          :scroll-x="800"
          striped
        />
      </NSpin>
    </NCard>

    <!-- 添加/编辑文件库弹窗 -->
    <AddLibraryModal v-model:visible="drawerVisible" :library-id="currentLibraryId" @submitted="fetchLibraryList" />
  </div>
</template>

<style scoped lang="scss">
.library-card {
  border-radius: 12px;
  overflow: hidden;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  cursor: pointer;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }

  .card-cover {
    height: 120px;
    background-size: cover;
    background-position: center;
    position: relative;
  }

  .card-content {
    padding: 12px;

    .library-name {
      font-size: 14px;
      font-weight: 600;
      color: #333;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .library-desc {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
  }
}

:deep(.n-card-header) {
  padding-bottom: 8px;
}
</style>
