<script setup lang="tsx">
/**
 * 系统设计 - 主页
 * 包含右键菜单功能配置、页面设计器、组件拖拽配置等功能
 */
import { computed, ref, shallowRef } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchBatchDeleteSystemDesign,
  fetchCreateSystemDesign,
  fetchDeleteSystemDesign,
  fetchGetSystemDesignList,
  fetchUpdateSystemDesign
} from '@/service/api/system-design';
import type { FlatResponseData } from '@sa/axios';
import type { SystemDesignApi } from '@/service/api/system-design';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import ButtonIcon from '@/components/custom/button-icon.vue';
import StatusSwitch from '@/components/custom/status-switch.vue';
import DesignConfig from './components/DesignConfig.vue';
import PageLayout from './components/PageLayout.vue';
import ComponentDrag from './components/ComponentDrag.vue';
import StyleConfig from './components/StyleConfig.vue';
import PreviewModal from './components/PreviewModal.vue';

defineOptions({
  name: 'SystemDesign'
});

/** 系统设计数据项 */
interface FlowDesignItem {
  id?: number;
  name: string;
  code: string;
  type: number;
  description?: string;
  status?: number;
  createTime?: string;
  config?: {
    layout?: string;
    components?: ComponentConfig[];
    styles?: Record<string, string>;
    menuItems?: MenuItemConfig[];
  };
}

/** 组件配置 */
interface ComponentConfig {
  id: string;
  name: string;
  type: string;
  icon?: string;
  props?: Record<string, unknown>;
  style?: Record<string, string>;
}

/** 菜单项配置 */
interface MenuItemConfig {
  id?: number;
  name: string;
  code: string;
  icon?: string;
  action?: string;
  url?: string;
  orderNum?: number;
  children?: MenuItemConfig[];
}

/** 搜索表单参数（表单清空时为 null，service 查询契约为可选 string/number） */
interface SystemDesignSearchParams {
  pageNum: number;
  pageSize: number;
  name: string | null;
  code: string | null;
  type: number | null;
  status: number | null;
}

const appStore = useAppStore();
const { hasAuth } = useAuth();
const message = useMessage();

useDict('sys_normal_disable');

// 设计类型映射
const designTypeMap: Record<number, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
  1: { label: '右键菜单', type: 'info' },
  2: { label: '页面设计', type: 'success' },
  3: { label: '组件配置', type: 'warning' }
};

// 当前激活的设计类型
const activeDesignType = ref<number>(1);

// 搜索参数
const searchParams = ref<SystemDesignSearchParams>({
  pageNum: 1,
  pageSize: 10,
  name: null,
  code: null,
  type: null,
  status: null
});

// 表格列和数据
const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () =>
      fetchGetSystemDesignList({
        ...searchParams.value,
        type: activeDesignType.value
      } as SystemDesignApi.SearchParams),
    transform: response =>
      defaultTransform(
        response as unknown as FlatResponseData<
          any,
          Api.Common.PaginatingQueryRecord<SystemDesignApi.SystemDesign>
        >
      ),
    onPaginationParamsChange: params => {
      searchParams.value.pageNum = params.page ?? 1;
      searchParams.value.pageSize = params.pageSize ?? 10;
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
        title: '名称',
        align: 'center',
        minWidth: 120,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'code',
        title: '编码',
        align: 'center',
        minWidth: 120,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'type',
        title: '类型',
        align: 'center',
        width: 100,
        render: row => {
          const typeInfo = designTypeMap[row.type] || { label: '未知', type: 'default' };
          return (
            <NTag type={typeInfo.type} size="small">
              {typeInfo.label}
            </NTag>
          );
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
        key: 'status',
        title: '状态',
        align: 'center',
        width: 80,
        render: (row: FlowDesignItem) => (
          <StatusSwitch
            v-model:value={row.status}
            disabled={!hasAuth('system:systemDesign:edit')}
            info={row.code}
            onSubmitted={(value: Api.Common.EnableStatus, callback: (success: boolean) => void) =>
              handleStatusChange(row, value, callback)
            }
          />
        )
      },
      {
        key: 'createTime',
        title: '创建时间',
        align: 'center',
        minWidth: 160
      },
      {
        key: 'operate',
        title: '操作',
        align: 'center',
        width: 200,
        render: (row: FlowDesignItem) => {
          const editBtn = () => {
            if (!hasAuth('system:systemDesign:edit')) return null;
            return (
              <ButtonIcon
                text
                type="primary"
                icon="material-symbols:drive-file-rename-outline-outline"
                tooltipContent="编辑"
                onClick={() => handleEdit(row as unknown as Parameters<typeof handleEdit>[0])}
              />
            );
          };

          const designBtn = () => {
            return (
              <ButtonIcon
                text
                type="info"
                icon="material-symbols:design-services-outline"
                tooltipContent="设计"
                onClick={() => handleDesign(row)}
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
            if (!hasAuth('system:systemDesign:remove')) return null;
            return (
              <ButtonIcon
                text
                type="error"
                icon="material-symbols:delete-outline"
                tooltipContent="删除"
                popconfirmContent="确定要删除吗？"
                onPositiveClick={() => {
                  if (row.id) handleDelete(row.id);
                }}
              />
            );
          };

          return (
            <div class="flex-center gap-8px">
              {editBtn()}
              {designBtn()}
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
const previewModalVisible = ref(false);
const previewData = shallowRef<FlowDesignItem | null>(null);

// 设计抽屉
const designDrawerVisible = ref(false);
const currentDesignData = shallowRef<FlowDesignItem | null>(null);

// 子组件各自声明了同名但结构略有差异的 FlowDesignItem/PreviewData，
// 这里按子组件 props 契约做精确边界转换（运行时对象不变）。
type DesignConfigData = InstanceType<typeof DesignConfig>['$props']['data'];
const designConfigData = computed(
  () => currentDesignData.value as unknown as DesignConfigData
);
type PreviewModalData = InstanceType<typeof PreviewModal>['$props']['data'];
const previewModalData = computed(() => previewData.value as unknown as PreviewModalData);

function handleDesign(row: FlowDesignItem) {
  currentDesignData.value = row;
  designDrawerVisible.value = true;
}

function handlePreview(row: FlowDesignItem) {
  previewData.value = row;
  previewModalVisible.value = true;
}

async function handleStatusChange(
  row: FlowDesignItem,
  value: Api.Common.EnableStatus,
  callback: (success: boolean) => void
) {
  if (!row.id) {
    callback(false);
    return;
  }
  // StatusSwitch 产出 '0' | '1'，后端 SystemDesign.status 为 number，提交时归一为数字
  const status = Number(value);
  const { error } = await fetchUpdateSystemDesign(row.id, { status });
  if (!error) {
    row.status = status;
    message.success('状态更新成功');
    callback(true);
  } else {
    callback(false);
  }
}

async function handleDelete(id: number) {
  const { error } = await fetchDeleteSystemDesign(id);
  if (error) return;
  message.success('删除成功');
  onDeleted();
}

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteSystemDesign(checkedRowKeys.value.map(Number));
  if (error) return;
  message.success('批量删除成功');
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
    type: null,
    status: null
  };
  getDataByPage();
}

// 设计类型切换
function handleTypeChange(type: number) {
  activeDesignType.value = type;
  handleReset();
}

// 刷新数据
function refreshData() {
  getData();
}
</script>

<template>
  <div class="h-full flex-col-stretch gap-12px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small">
      <NGrid :cols="4" :x-gap="16" :y-gap="16" item-responsive>
        <NGridItem span="4 600:2 900:1">
          <NFormItem label="名称" path="name">
            <NInput v-model:value="searchParams.name" placeholder="请输入名称" clearable @keyup.enter="handleSearch" />
          </NFormItem>
        </NGridItem>
        <NGridItem span="4 600:2 900:1">
          <NFormItem label="编码" path="code">
            <NInput v-model:value="searchParams.code" placeholder="请输入编码" clearable @keyup.enter="handleSearch" />
          </NFormItem>
        </NGridItem>
        <NGridItem span="4 600:2 900:1">
          <NFormItem label="状态" path="status">
            <NSelect
              v-model:value="searchParams.status"
              placeholder="请选择状态"
              clearable
              :options="[
                { label: '正常', value: 0 },
                { label: '停用', value: 1 }
              ]"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem span="4 600:2 900:1">
          <NSpace justify="end">
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <icon-material-symbols:search class="text-icon" />
              </template>
              查询
            </NButton>
            <NButton @click="handleReset">重置</NButton>
          </NSpace>
        </NGridItem>
      </NGrid>
    </NCard>

    <!-- 设计类型切换 -->
    <NCard :bordered="false" size="small">
      <NTabs :value="activeDesignType" type="line" @update:value="handleTypeChange">
        <NTabPane :name="1" tab="右键菜单配置" />
        <NTabPane :name="2" tab="页面设计器" />
        <NTabPane :name="3" tab="组件配置" />
      </NTabs>
    </NCard>

    <!-- 表格区域 -->
    <NCard :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <NSpace align="center">
          <NButton v-if="hasAuth('system:systemDesign:add')" type="primary" size="small" @click="handleAdd">
            <template #icon>
              <icon-material-symbols:add class="text-icon" />
            </template>
            新增
          </NButton>
          <NButton
            v-if="hasAuth('system:systemDesign:remove')"
            type="error"
            size="small"
            :disabled="checkedRowKeys.length === 0"
            @click="handleBatchDelete"
          >
            <template #icon>
              <icon-material-symbols:delete-outline class="text-icon" />
            </template>
            批量删除
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="(row: FlowDesignItem) => row.id ?? ''"
        :pagination="mobilePagination"
        class="h-full"
      />
    </NCard>

    <!-- 设计配置抽屉 -->
    <NDrawer v-model:show="designDrawerVisible" :width="1000" :mask-closable="false" show-bar>
      <NDrawerContent title="设计配置" closable>
        <DesignConfig v-if="currentDesignData" :data="designConfigData" @refresh="refreshData" />
      </NDrawerContent>
    </NDrawer>

    <!-- 预览弹窗 -->
    <PreviewModal v-model:visible="previewModalVisible" :data="previewModalData" />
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
