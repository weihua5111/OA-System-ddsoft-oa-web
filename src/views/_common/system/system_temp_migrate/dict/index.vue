<script setup lang="tsx">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NDivider, NEllipsis, NTooltip } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchBatchDeleteDictData,
  fetchBatchDeleteDictType,
  fetchGetDictDataList,
  fetchGetDictTypeOption,
  fetchRefreshCache
} from '@/service/api/system';
import type { DictType } from '@/service/api/system/types';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { handleCopy } from '@/utils/copy';
import ButtonIcon from '@/components/custom/button-icon.vue';
import { $t } from '@/locales';
import DictTag from '@/components/custom/dict-tag.vue';
import DictDataSearch from './modules/dict-data-search.vue';
import DictDataOperateDrawer from './modules/dict-data-operate-drawer.vue';
import DictTypeOperateDrawer from './modules/dict-type-operate-drawer.vue';

defineOptions({
  name: 'DictList'
});

useDict('sys_user_sex');

const { hasAuth } = useAuth();
const appStore = useAppStore();
const { download } = useDownload();
const route = useRoute();

const selectedKeys = ref<string[]>([]);
const dictTypeData = ref<DictType>();
const dictOperateType = ref<NaiveUI.TableOperateType>('add');
const { bool: dictTypeDrawerVisible, setTrue: openDictTypeDrawer } = useBoolean();

const searchParams = ref<Api.System.DictDataSearchParams>({
  pageNum: 1,
  pageSize: 10,
  dictLabel: null,
  dictType: null,
  params: {}
});

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetDictDataList(searchParams.value),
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
        key: 'dictLabel',
        title: $t('page.system.dict.data.label'),
        align: 'center',
        minWidth: 80,
        resizable: true,
        ellipsis: {
          tooltip: true
        },
        render(row) {
          return <DictTag size="small" dictData={row} />;
        }
      },
      {
        key: 'dictValue',
        title: $t('page.system.dict.data.value'),
        align: 'center',
        minWidth: 80,
        resizable: true,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'dictSort',
        title: $t('page.system.dict.data.dictSort'),
        align: 'center',
        minWidth: 80,
        resizable: true,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'remark',
        title: $t('page.system.dict.data.remark'),
        align: 'center',
        minWidth: 80,
        resizable: true,
        ellipsis: {
          tooltip: true
        }
      },
      {
        key: 'createTime',
        title: $t('page.system.dict.data.createTime'),
        align: 'center',
        minWidth: 80,
        resizable: true,
        ellipsis: {
          tooltip: true
        },
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: any) => formatCellTime(row.createTime)
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 160,
        render: row => {
          const divider = () => {
            if (!hasAuth('system:dict:edit') || !hasAuth('system:dict:remove')) {
              return null;
            }
            return <NDivider vertical />;
          };

          const editBtn = () => {
            if (!hasAuth('system:dict:edit')) {
              return null;
            }
            return (
              <ButtonIcon
                text
                type="primary"
                icon="material-symbols:drive-file-rename-outline-outline"
                tooltipContent={$t('common.edit')}
                onClick={() => edit(row.dictCode!)}
              />
            );
          };

          const deleteBtn = () => {
            if (!hasAuth('system:dict:remove')) {
              return null;
            }
            return (
              <ButtonIcon
                text
                type="error"
                icon="material-symbols:delete-outline"
                tooltipContent={$t('common.delete')}
                popconfirmContent={$t('common.confirmDelete')}
                onPositiveClick={() => handleDelete(row.dictCode!)}
              />
            );
          };

          return (
            <div class="flex-center gap-8px">
              {editBtn()}
              {divider()}
              {deleteBtn()}
            </div>
          );
        }
      }
    ]
  });

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, checkedRowKeys, onBatchDeleted, onDeleted } =
  useTableOperate(data, 'dictCode', getData);

async function handleBatchDelete() {
  // request
  const { error } = await fetchBatchDeleteDictData(checkedRowKeys.value);
  if (error) return;
  onBatchDeleted();
}

async function handleDelete(dictCode: CommonType.IdType) {
  // request
  const { error } = await fetchBatchDeleteDictData([dictCode]);
  if (error) return;
  onDeleted();
}

async function edit(dictCode: CommonType.IdType) {
  handleEdit(dictCode);
}

async function handleExport() {
  download('/system/dict/data/export', searchParams.value, `字典数据_${new Date().getTime()}.xlsx`);
}

async function handleResetSearch() {
  searchParams.value.dictLabel = null;
  selectedKeys.value = [];
  await getDataByPage();
}

async function handleRefreshCache() {
  const { error } = await fetchRefreshCache();
  if (error) return;
  window.$message?.success($t('page.system.dict.refreshCacheSuccess'));
  await getData();
}

const { loading: treeLoading, startLoading: startTreeLoading, endLoading: endTreeLoading } = useLoading();
const dictPattern = ref<string>();
const dictData = ref<DictType[]>([]);

function dictFilter(pattern: string, node: TreeOption) {
  const dictName = node.dictName as string;
  const dictType = node.dictType as string;
  return dictName.includes(pattern) || dictType.includes(pattern);
}

async function getTreeData() {
  startTreeLoading();
  const { data: tree, error } = await fetchGetDictTypeOption();
  if (!error) {
    dictData.value = tree;
    handleClickTree(route.query.dictType ? [route.query.dictType as string] : []);
  }
  endTreeLoading();
}

getTreeData();

function handleClickTree(keys: string[]) {
  const dictType = keys.length ? keys[0] : null;
  selectedKeys.value = keys;
  searchParams.value.dictType = dictType;
  window.history.pushState(null, '', `${route.path}${dictType ? `?dictType=${dictType}` : ''}`);
  checkedRowKeys.value = [];
  getDataByPage();
}

function handleResetTreeData() {
  dictPattern.value = '';
  getTreeData();
}

function renderLabel({ option }: { option: TreeOption }) {
  return (
    <NTooltip placement="left">
      {{
        trigger: () => (
          <div class="flex gap-6px overflow-hidden text-ellipsis whitespace-nowrap w-200px">
            <span>{option.dictName}</span>
            <span class="text-12px text-gray-500">( {option.dictType} )</span>
          </div>
        ),
        default: () => (
          <div class="flex-col">
            <span>
              {option.dictName} {option.dictType}
            </span>
            {option.remark ? <span>( {option.remark} )</span> : null}
            <span>{option.createTime}</span>
          </div>
        )
      }}
    </NTooltip>
  );
}

function renderSuffix({ option }: { option: TreeOption }) {
  return (
    <div class="flex-center gap-12px">
      <ButtonIcon
        text
        type="primary"
        icon="material-symbols:drive-file-rename-outline-outline"
        tooltip-content={$t('common.edit')}
        onClick={(event: Event) => {
          event.stopPropagation();
          handleEditType(option as DictType);
        }}
      />
      <ButtonIcon
        text
        type="error"
        icon="material-symbols:delete-outline"
        tooltip-content={$t('common.delete')}
        popconfirm-content={`${$t('page.system.dict.confirmDeleteDictType')} ${option.dictType} ?`}
        onClick={(event: Event) => event.stopPropagation()}
        onPositiveClick={() => handleDeleteType(option as DictType)}
      />
    </div>
  );
}

function handleAddType() {
  dictTypeData.value = undefined;
  dictOperateType.value = 'add';
  openDictTypeDrawer();
}

function handleEditType(dictType: DictType) {
  dictTypeData.value = dictType;
  dictOperateType.value = 'edit';
  openDictTypeDrawer();
}

async function handleDeleteType(dictType: DictType) {
  const { error } = await fetchBatchDeleteDictType([dictType.dictId as CommonType.IdType]);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  getTreeData();
}

async function handleExportType() {
  download(
    '/system/dict/type/export',
    searchParams.value,
    `${$t('page.system.dict.dictType')}_${new Date().getTime()}.xlsx`
  );
}

const selectable = computed(() => {
  return !loading.value;
});

const tableTitle = computed(() => {
  const dictType = dictData.value.find(item => item.dictType === searchParams.value.dictType);
  return dictType ? (
    <NEllipsis lineClamp={2} class="flex">
      <span>{dictType.dictName}</span>
      <span class="cursor-copy" onClick={async () => await handleCopy(dictType.dictType)}>
        {` (${dictType.dictType} )`}
      </span>
    </NEllipsis>
  ) : (
    <div>{$t('page.system.dict.title')}</div>
  );
});
</script>

<template>
  <TableSiderLayout :sider-title="$t('page.system.dict.dictTypeTitle')">
    <template #header-extra>
      <div class="flex-center gap-4px">
        <!-- 20261016-chenweihua：新建用带文案按钮而非纯图标，纯图标在侧栏里难以被识别为入口 -->
        <NButton v-if="hasAuth('system:dict:add')" size="tiny" type="primary" @click.stop="handleAddType">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols-add-rounded" /></NIcon>
          </template>
          {{ $t('page.system.dict.newDictType') }}
        </NButton>
        <ButtonIcon
          v-if="hasAuth('system:dict:export')"
          size="small"
          icon="material-symbols:download-rounded"
          class="h-18px text-icon"
          :tooltip-content="$t('page.system.dict.exportDictType')"
          @click.stop="() => handleExportType()"
        />
        <ButtonIcon
          size="small"
          icon="material-symbols:refresh-rounded"
          class="h-18px text-icon"
          :tooltip-content="$t('page.system.dict.refreshDictType')"
          @click.stop="() => handleResetTreeData()"
        />
      </div>
    </template>
    <template #sider>
      <NInput v-model:value="dictPattern" clearable :placeholder="$t('common.keywordSearch')" />
      <NSpin class="dict-tree" :show="treeLoading">
        <NTree
          v-model:selected-keys="selectedKeys"
          block-node
          show-line
          :data="dictData as []"
          :show-irrelevant-nodes="false"
          :pattern="dictPattern"
          :filter="dictFilter"
          class="infinite-scroll h-full min-h-200px py-3"
          key-field="dictType"
          label-field="dictName"
          virtual-scroll
          :selectable="selectable"
          :render-label="renderLabel"
          :render-suffix="renderSuffix"
          @update:selected-keys="handleClickTree"
        >
          <template #empty>
            <NEmpty :description="$t('page.system.dict.dictTypeIsEmpty')" class="h-full min-h-200px justify-center" />
          </template>
        </NTree>
      </NSpin>
    </template>
    <div class="h-full flex-col-stretch gap-12px overflow-hidden lt-sm:overflow-auto">
      <TableRowCheckAlert v-model:checked-row-keys="checkedRowKeys" />
      <!-- 20261104-chenweihua：筛选条移入卡片内容区第一行，头部只留 tableTitle（computed VNode，用 component :is 渲染） -->
      <NCard :bordered="false" size="small" class="list-card card-wrapper sm:flex-1-hidden">
        <template #header>
          <div class="dict-title-slot"><component :is="tableTitle" /></div>
        </template>
        <template #header-extra>
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :disabled-delete="checkedRowKeys.length === 0"
            :disable-add="!searchParams.dictType"
            :loading="loading"
            :show-add="hasAuth('system:user:add')"
            :show-delete="hasAuth('system:user:remove')"
            :show-export="hasAuth('system:user:export')"
            @add="handleAdd"
            @delete="handleBatchDelete"
            @refresh="getData"
            @export="handleExport"
          >
            <template #prefix>
              <NButton ghost size="small" @click="handleRefreshCache">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-refresh-rounded" /></NIcon>
                </template>
                {{ $t('page.system.dict.refreshCache') }}
              </NButton>
            </template>
          </TableHeaderOperation>
        </template>
        <DictDataSearch v-model:model="searchParams" @reset="handleResetSearch" @search="getDataByPage" />
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :columns="columns as DataTableColumns<any>"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="row => row.dictCode"
          :pagination="mobilePagination"
          class="h-full"
        />
        <DictDataOperateDrawer
          v-model:visible="drawerVisible"
          :operate-type="operateType"
          :row-data="editingData"
          :dict-type="searchParams.dictType || ''"
          @submitted="getData"
        />
        <DictTypeOperateDrawer
          v-model:visible="dictTypeDrawerVisible"
          :operate-type="dictOperateType"
          :row-data="dictTypeData"
          @submitted="getTreeData"
        />
      </NCard>
    </div>
  </TableSiderLayout>
</template>

<style scoped lang="scss">
.dict-tree {
  .n-button {
    --n-padding: 8px !important;
  }

  :deep(.n-tree__empty) {
    height: 100%;
    justify-content: center;
  }

  :deep(.n-spin-content) {
    height: 100%;
  }

  :deep(.infinite-scroll) {
    height: calc(100vh - 228px - var(--calc-footer-height, 0px)) !important;
    max-height: calc(100vh - 228px - var(--calc-footer-height, 0px)) !important;
  }

  @media screen and (max-width: 1024px) {
    :deep(.infinite-scroll) {
      height: calc(100vh - 227px - var(--calc-footer-height, 0px)) !important;
      max-height: calc(100vh - 227px - var(--calc-footer-height, 0px)) !important;
    }
  }

  :deep(.n-tree-node) {
    height: 30px;
  }

  :deep(.n-tree-node-switcher) {
    height: 30px;
  }

  :deep(.n-tree-node-switcher__icon) {
    font-size: 16px !important;
    height: 16px !important;
    width: 16px !important;
  }
}

:deep(.n-data-table-wrapper),
:deep(.n-data-table-base-table),
:deep(.n-data-table-base-table-body) {
  height: 100%;
}

@media screen and (max-width: 800px) {
  :deep(.n-data-table-base-table-body) {
    max-height: calc(100vh - 400px - var(--calc-footer-height, 0px));
  }
}

@media screen and (max-width: 802px) {
  :deep(.n-data-table-base-table-body) {
    max-height: calc(100vh - 473px - var(--calc-footer-height, 0px));
  }
}

:deep(.n-card-header__main) {
  min-width: 180px !important;
}

/* 20261016-chenweihua：header 槽自定义后 .n-card-header__main 不再生效，
   用等价约束保证「字典类型标题」区有下限宽度、可被 NEllipsis 正常截断，不挤压右侧筛选行 */
.dict-title-slot {
  min-width: 180px;
  max-width: 320px;
  overflow: hidden;
}
</style>
