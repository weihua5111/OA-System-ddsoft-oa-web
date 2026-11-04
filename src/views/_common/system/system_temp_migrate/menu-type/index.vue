<script setup lang="tsx">
import { computed, ref, shallowRef } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NDivider, NPopconfirm, NTag } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import {
  fetchCopyMenuType,
  fetchDeleteMenuType,
  fetchGetMenuTypeList,
  fetchSetDefaultMenuType
} from '@/service/api/system/menu-admin';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import MenuTypeOperateModal from './modules/MenuTypeOperateModal.vue';

defineOptions({
  name: 'MenuTypeList'
});

useDict('sys_yes_no');

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 搜索参数 */
const searchParams = ref({
  pageNum: 1,
  pageSize: 10,
  name: ''
});

/** 表格数据 */
const tableData = shallowRef<any[]>([]);
const total = shallowRef(0);

/** 加载状态 */
const { loading, startLoading, endLoading } = useLoading();

/** 获取列表数据 */
async function getTableData() {
  startLoading();
  try {
    const res = await fetchGetMenuTypeList(searchParams.value);
    // 兼容数组和分页两种响应格式
    const list = Array.isArray(res) ? res : res?.data || res?.rows || [];
    tableData.value = list;
    total.value = list.length || 0;
  } catch (e) {
    console.error('获取菜单类型列表失败:', e);
    tableData.value = [];
    total.value = 0;
  } finally {
    endLoading();
  }
}

/** 分页变化 */
function handlePageChange(page: number) {
  searchParams.value.pageNum = page;
  getTableData();
}

/** 每页条数变化 */
function handlePageSizeChange(pageSize: number) {
  searchParams.value.pageSize = pageSize;
  searchParams.value.pageNum = 1;
  getTableData();
}

/** 搜索防抖 */
const debouncedSearch = useDebounceFn(() => {
  searchParams.value.pageNum = 1;
  getTableData();
}, 300);

/** 搜索 */
function handleSearch() {
  debouncedSearch();
}

/** 重置搜索 */
function handleReset() {
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    name: ''
  };
  getTableData();
}

/** 获取菜单ID */
function getMenuId(row: any): string | number {
  return row.id || row.menuTypeId || '';
}

/** 列配置 */
const columns = computed(() => [
  {
    type: 'selection',
    align: 'center',
    width: 48
  },
  {
    type: 'index',
    title: $t('common.index'),
    align: 'center',
    width: 64
  },
  {
    key: 'name',
    title: $t('page.system.menuType.name'),
    align: 'center',
    minWidth: 120
  },
  {
    key: 'choose',
    title: $t('page.system.menuType.isDefault'),
    align: 'center',
    minWidth: 100,
    render: (row: any) => {
      const isDefaultTagType = row.choose === 1 ? 'success' : 'default';
      const isDefaultText = row.choose === 1 ? $t('common.yesOrNo.yes') : $t('common.yesOrNo.no');
      return <NTag type={isDefaultTagType}>{isDefaultText}</NTag>;
    }
  },
  {
    key: 'sort',
    title: $t('common.sort'),
    align: 'center',
    minWidth: 80
  },
  {
    key: 'subNameOne',
    title: '副名称',
    align: 'center',
    minWidth: 100
  },
  {
    key: 'createDate',
    title: $t('page.common.createTime'),
    align: 'center',
    minWidth: 160
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 200,
    fixed: 'right',
    render: (row: any) => {
      const buttons: JSX.Element[] = [];
      const menuId = getMenuId(row);

      if (hasAuth('system:menuType:edit')) {
        buttons.push(
          <ButtonIcon
            type="primary"
            text
            icon="material-symbols:drive-file-rename-outline-outline"
            tooltipContent={$t('common.edit')}
            onClick={() => handleEdit(menuId)}
          />
        );
      }

      if (hasAuth('system:menuType:edit') && hasAuth('system:menuType:copy')) {
        buttons.push(<NDivider vertical />);
      }

      if (hasAuth('system:menuType:copy')) {
        buttons.push(
          <ButtonIcon
            type="info"
            text
            icon="material-symbols:content-copy-outline-rounded"
            tooltipContent={$t('page.system.menuType.copy')}
            onClick={() => handleCopy(menuId)}
          />
        );
      }

      if (hasAuth('system:menuType:edit') && hasAuth('system:menuType:setDefault')) {
        if (row.choose !== 1) {
          buttons.push(<NDivider vertical />);
          buttons.push(
            <ButtonIcon
              type="warning"
              text
              icon="material-symbols:star-outline"
              tooltipContent={$t('page.system.menuType.setDefault')}
              onClick={() => handleSetDefault(menuId)}
            />
          );
        }
      }

      if (hasAuth('system:menuType:remove')) {
        if (buttons.length > 0) {
          buttons.push(<NDivider vertical />);
        }
        buttons.push(
          <NPopconfirm onPositiveClick={() => handleDelete(menuId)}>
            {{
              trigger: () => (
                <ButtonIcon
                  type="error"
                  text
                  icon="material-symbols:delete-outline"
                  tooltipContent={$t('common.delete')}
                />
              ),
              default: () => $t('common.confirmDelete')
            }}
          </NPopconfirm>
        );
      }

      return <div class="flex-center gap-8px">{buttons}</div>;
    }
  }
]);

/** 已选择的行 */
const checkedRowKeys = ref<(string | number)[]>([]);

/** 弹窗相关 */
const operateType = ref<NaiveUI.TableOperateType>('add');
const editingId = ref<string | number | null>(null);
const modalVisible = ref(false);

/** 新增 */
function handleAdd() {
  operateType.value = 'add';
  editingId.value = null;
  modalVisible.value = true;
}

/** 编辑 */
function handleEdit(id: string | number) {
  operateType.value = 'edit';
  editingId.value = id;
  modalVisible.value = true;
}

/** 删除 */
async function handleDelete(id: string | number) {
  try {
    const res = await fetchDeleteMenuType(id);
    if (res?.code === '0' || res?.code === 0 || !res?.code) {
      window.$message?.success($t('common.deleteSuccess'));
      getTableData();
    } else {
      window.$message?.error(res?.message || $t('common.deleteFailed'));
    }
  } catch (e: any) {
    window.$message?.error(e?.message || $t('common.deleteFailed'));
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) return;
  try {
    const res = await fetchDeleteMenuType(checkedRowKeys.value as unknown as number);
    if (res?.code === '0' || res?.code === 0 || !res?.code) {
      window.$message?.success($t('common.deleteSuccess'));
      checkedRowKeys.value = [];
      getTableData();
    } else {
      window.$message?.error(res?.message || $t('common.deleteFailed'));
    }
  } catch (e: any) {
    window.$message?.error(e?.message || $t('common.deleteFailed'));
  }
}

/** 复制 */
async function handleCopy(id: string | number) {
  try {
    const res = await fetchCopyMenuType(id);
    if (res?.code === '0' || res?.code === 0 || !res?.code) {
      window.$message?.success($t('common.addSuccess'));
      getTableData();
    } else {
      window.$message?.error(res?.message || $t('common.operationFailed'));
    }
  } catch (e: any) {
    window.$message?.error(e?.message || $t('common.operationFailed'));
  }
}

/** 设置默认 */
async function handleSetDefault(id: string | number) {
  try {
    const res = await fetchSetDefaultMenuType(id);
    if (res?.code === '0' || res?.code === 0 || !res?.code) {
      window.$message?.success($t('common.saveSuccess'));
      getTableData();
    } else {
      window.$message?.error(res?.message || $t('common.saveFailed'));
    }
  } catch (e: any) {
    window.$message?.error(e?.message || $t('common.saveFailed'));
  }
}

/** 弹窗关闭 */
function handleModalClose() {
  modalVisible.value = false;
}

/** 弹窗提交后刷新 */
function handleModalSubmitted() {
  getTableData();
}

/** 移动端分页配置 */
const mobilePagination = computed(() => ({
  page: searchParams.value.pageNum,
  pageSize: searchParams.value.pageSize,
  pageCount: Math.ceil(total.value / searchParams.value.pageSize) || 1,
  pageSizes: [10, 20, 50],
  showSizePicker: !appStore.isMobile,
  showJumper: !appStore.isMobile
}));

const scrollX = computed(() => {
  const minWidth = 900;
  return Math.max(minWidth, window.innerWidth - 200);
});

/** 初始化加载 */
getTableData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-12px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small" class="search-card">
      <NFlex :wrap="false" :size="12">
        <NInput
          v-model:value="searchParams.name"
          :placeholder="$t('page.system.menuType.namePlaceholder')"
          clearable
          class="w-200px"
          @keyup.enter="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <SvgIcon icon="material-symbols:search" />
          </template>
          {{ $t('common.search') }}
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <SvgIcon icon="material-symbols:refresh" />
          </template>
          {{ $t('common.reset') }}
        </NButton>
      </NFlex>
    </NCard>

    <!-- 表格区域 -->
    <NCard :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <NFlex :wrap="false" :size="8">
          <NButton
            v-if="hasAuth('system:menuType:remove')"
            type="error"
            size="small"
            :disabled="checkedRowKeys.length === 0"
            @click="handleBatchDelete"
          >
            <template #icon>
              <SvgIcon icon="material-symbols:delete-outline" />
            </template>
            {{ $t('common.batchDelete') }}
          </NButton>
          <NButton v-if="hasAuth('system:menuType:add')" type="primary" size="small" @click="handleAdd">
            <template #icon>
              <SvgIcon icon="material-symbols:add" />
            </template>
            {{ $t('common.add') }}
          </NButton>
          <NButton size="small" @click="getTableData">
            <template #icon>
              <SvgIcon icon="material-symbols:refresh" />
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NFlex>
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :row-key="(row: any) => getMenuId(row)"
        :pagination="mobilePagination"
        :scroll-x="scrollX"
        :flex-height="!appStore.isMobile"
        size="small"
        class="sm:h-full"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </NCard>

    <!-- 操作弹窗 -->
    <MenuTypeOperateModal
      v-model:visible="modalVisible"
      :operate-type="operateType"
      :editing-id="editingId"
      @submitted="handleModalSubmitted"
      @close="handleModalClose"
    />
  </div>
</template>

<style scoped lang="scss">
/* 20261104-chenweihua：global.css 的「页面级主卡片」规则把 page-host 下 1~3 层的 .n-card 一律 flex:1，
   目的是让表格卡自适应剩余高度，但本页搜索卡也是页面根的直接子级，
   被同一条规则撑到几百 px，输入框只占其中 32px。
   搜索卡改回按内容收缩，剩余高度全部让给下面的表格卡。
   权重：全局那条是 .page-host > div > .n-card（0,2,1），这里 .n-card.search-card 叠加 scoped 属性选择器为 0,3,0，可稳定覆盖。 */
.n-card.search-card {
  flex: 0 1 auto;
}

.card-wrapper {
  flex: 1;
  min-height: 0;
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
</style>
