<script setup lang="tsx">
import { computed, ref, shallowRef } from 'vue';
import { NButton, NCard, NDataTable, NDivider, NPopconfirm, NSpace, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchBatchDeleteContextMenu,
  fetchDeleteContextMenu,
  fetchGetContextMenuList
} from '@/service/api/system/context-menu';
import type {
  ContextMenuOperateParams,
  ContextMenuSearchParams as ServiceContextMenuSearchParams
} from '@/service/api/system/context-menu';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import ButtonIcon from '@/components/custom/button-icon.vue';
import StatusSwitch from '@/components/custom/status-switch.vue';
import ContextMenuOperateModal from './modules/ContextMenuOperateModal.vue';
import ContextMenuPreviewModal from './modules/ContextMenuPreviewModal.vue';
import ContextMenuSearch from './modules/ContextMenuSearch.vue';

defineOptions({
  name: 'ContextMenuList'
});

const appStore = useAppStore();
const { hasAuth } = useAuth();

useDict('sys_normal_disable');

// 搜索表单沿用全局查询模型（status 为 EnableStatus 联合，清空用 null）；
// 服务层查询类型 status 为 number|null，仅在 api 调用边界断言。
const searchParams = ref<Api.System.ContextMenuSearchParams>({
  pageNum: 1,
  pageSize: 10,
  name: null,
  code: null,
  status: null
});

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () =>
      fetchGetContextMenuList(searchParams.value as unknown as ServiceContextMenuSearchParams),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.pageNum = params.page;
      searchParams.value.pageSize = params.pageSize;
    },
    columns: () => [
      {
        type: 'selection',
        align: 'center',
        width: 48
      },
      {
        key: 'index',
        title: '序号',
        align: 'center',
        width: 64,
        render: (_, index) => index + 1
      },
      {
        key: 'name',
        title: '菜单名称',
        align: 'center',
        minWidth: 120,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'code',
        title: '菜单编码',
        align: 'center',
        minWidth: 120,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'description',
        title: '描述',
        align: 'center',
        minWidth: 150,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'itemCount',
        title: '菜单条目数量',
        align: 'center',
        width: 100,
        render: row => {
          const count = row.items?.length || 0;
          return (
            <NTooltip
              v-slots={{
                trigger: () => (
                  <NTag type="info" size="small">
                    {count}
                  </NTag>
                ),
                default: () => (
                  <div class="max-w-200px">
                    {count === 0
                      ? '暂无菜单条目'
                      : row.items?.map((item: any) => (
                          <div key={item.id} class="py-4px">
                            {item.name}
                          </div>
                        ))}
                  </div>
                )
              }}
            />
          );
        }
      },
      {
        key: 'status',
        title: '状态',
        align: 'center',
        width: 80,
        render(row: any) {
          return (
            <StatusSwitch
              v-model:value={row.status}
              disabled={!hasAuth('system:contextMenu:edit')}
              info={row.code}
              onSubmitted={(value: Api.Common.EnableStatus, callback: (flag: boolean) => void) =>
                handleStatusChange(row, value, callback)
              }
            />
          );
        }
      },
      {
        key: 'createTime',
        title: '创建时间',
        align: 'center',
        minWidth: 160,
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: any) => formatCellTime(row.createTime)
      },
      {
        key: 'operate',
        title: '操作',
        align: 'center',
        width: 200,
        render: (row: any) => {
          const editBtn = () => {
            if (!hasAuth('system:contextMenu:edit')) return null;
            return (
              <ButtonIcon
                text
                type="primary"
                icon="material-symbols:drive-file-rename-outline-outline"
                tooltipContent="编辑"
                onClick={() => handleEdit(row)}
              />
            );
          };

          const previewBtn = () => {
            return (
              <ButtonIcon
                text
                type="info"
                icon="material-symbols:visibility-outline"
                tooltipContent="预览"
                onClick={() => handlePreview(row)}
              />
            );
          };

          const deleteBtn = () => {
            if (!hasAuth('system:contextMenu:remove')) return null;
            return (
              <ButtonIcon
                text
                type="error"
                icon="material-symbols:delete-outline"
                tooltipContent="删除"
                popconfirmContent="确定要删除吗？"
                onPositiveClick={() => handleDelete(row.id)}
              />
            );
          };

          return (
            <div class="flex-center gap-8px">
              {editBtn()}
              {previewBtn()}
              <NDivider vertical />
              {deleteBtn()}
            </div>
          );
        }
      }
    ]
  });

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, checkedRowKeys, onBatchDeleted, onDeleted } =
  useTableOperate(data, 'id', getData);

// 预览相关
const previewModalVisible = defineModel<boolean>('previewVisible', { default: false });
const previewData = shallowRef<any>(null);

function handlePreview(row: any) {
  previewData.value = row;
  previewModalVisible.value = true;
}

async function handleStatusChange(
  row: any,
  value: Api.Common.EnableStatus,
  callback: (flag: boolean) => void
) {
  const { fetchUpdateContextMenu } = await import('@/service/api/system/context-menu');
  // 状态切换仅提交 status（服务层操作类型要求 name/code 等完整字段），按真实局部更新在边界断言
  const { error } = await fetchUpdateContextMenu(
    row.id,
    { status: value } as unknown as ContextMenuOperateParams
  );
  if (!error) {
    row.status = value;
    window.$message?.success('状态更新成功');
    callback(true);
  } else {
    callback(false);
  }
}

async function handleDelete(id: number) {
  const { error } = await fetchDeleteContextMenu(id);
  if (error) return;
  window.$message?.success('删除成功');
  onDeleted();
}

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteContextMenu(checkedRowKeys.value as unknown as number[]);
  if (error) return;
  window.$message?.success('批量删除成功');
  onBatchDeleted();
}

function handleSearch() {
  getDataByPage();
}

function handleReset() {
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    name: null,
    code: null,
    status: null
  };
  getDataByPage();
}
</script>

<template>
  <div class="h-full flex-col-stretch gap-12px overflow-hidden">
    <!-- 搜索区域 -->
    <ContextMenuSearch v-model:model="searchParams" @search="handleSearch" @reset="handleReset" />

    <!-- 表格区域 -->
    <NCard :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <NSpace align="center">
          <NButton v-if="hasAuth('system:contextMenu:add')" type="primary" size="small" @click="handleAdd">
            <template #icon>
              <NIcon><i class="i-material-symbols-add" /></NIcon>
            </template>
            新增
          </NButton>
          <NButton
            v-if="hasAuth('system:contextMenu:remove')"
            type="error"
            size="small"
            :disabled="checkedRowKeys.length === 0"
            @click="handleBatchDelete"
          >
            <template #icon>
              <NIcon><i class="i-material-symbols:delete-outline" /></NIcon>
            </template>
            批量删除
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns as DataTableColumns<any>"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="(row: any) => row.id"
        :pagination="mobilePagination"
        class="h-full"
      />
    </NCard>

    <!-- 操作窗口 -->
    <ContextMenuOperateModal
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      @submitted="getData"
    />

    <!-- 预览窗口 -->
    <ContextMenuPreviewModal v-model:visible="previewModalVisible" :row-data="previewData" />
  </div>
</template>

<style scoped lang="scss">
.card-wrapper {
  :deep(.n-card__content) {
    padding-bottom: 12px;
  }
}

:deep(.n-data-table-wrapper),
:deep(.n-data-table-base-table),
:deep(.n-data-table-base-table-body) {
  height: 100%;
}
</style>
