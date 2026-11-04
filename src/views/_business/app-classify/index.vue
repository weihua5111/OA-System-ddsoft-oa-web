<script setup lang="ts">
import { h, ref, shallowRef } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NAlert, NButton, NCard, NEmpty, NInput, NModal, NPopconfirm, NSpace, NSwitch, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  type BusinessType,
  fetchBatchDeleteAppClassifies,
  fetchDeleteAppClassify,
  fetchExportClassifyConfig,
  fetchGetAppClassifyList,
  fetchGetBusinessTypeList,
  fetchUpdateAppClassifySort,
  fetchUpdateAppClassifyStatus
} from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useDict } from '@/hooks/business/dict';
import { useAuth } from '@/hooks/business/auth';
import { handleTree } from '@/utils/common';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
import DictTag from '@/components/custom/dict-tag.vue';
import ClassifyForm from './components/ClassifyForm.vue';
import AppLink from './components/AppLink.vue';

defineOptions({
  name: 'AppClassifyIndex'
});

useDict('sys_normal_disable');

const appStore = useAppStore();
const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();
const { bool: appLinkVisible, setTrue: openAppLink, setFalse: closeAppLink } = useBoolean();

/** 翻译函数 */
function tr(zh: string, en: string) {
  return !appStore.locale || appStore.locale === 'zh-CN' ? zh : en;
}

const editingId = ref<CommonType.IdType | null>(null);
const editingData = shallowRef<Api.AppClassify | null>(null);

/** 搜索参数 */
const searchName = ref<string>();

/** 树形数据 */
const treeData = shallowRef<Api.AppClassify[]>([]);

/** 展开的 keys */
const expandedRowKeys = ref<CommonType.IdType[]>([]);

/** 批量选择 */
const batchSelectedRows = ref<Api.AppClassify[]>([]);
const batchModalVisible = ref(false);

/** 获取分类列表 */
async function fetchClassifyList() {
  startLoading();
  const { data, error } = await fetchGetAppClassifyList({ name: searchName.value });
  if (error) {
    endLoading();
    return;
  }
  const list = Array.isArray(data) ? data : data && data.list ? data.list : data.rows || [];

  const normalizedList = list.map((item: Record<string, unknown>) => ({
    ...item,
    id: item.id != null ? String(item.id) : undefined,
    parentId: item.parentId != null ? String(item.parentId) : undefined,
    sort: Number(item.sort) || 0,
    status: Number(item.status) || 0
  }));

  // 转换为树结构
  const { tree } = handleTree(normalizedList, { idField: 'id', pidField: 'parentId' });
  treeData.value = tree as Api.AppClassify[];

  // 默认全部折叠（不展开）
  const allIds = normalizedList.map((item: Api.AppClassify) => item.id);
  expandedRowKeys.value = [];

  endLoading();
}

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  fetchClassifyList();
}, 300);

/** 搜索变化 */
function handleSearchChange() {
  debouncedSearch();
}

/** 初始加载 */
fetchClassifyList();

/** 20261104-chenweihua：业务类型 编码→名称，列表「业务类型」列用它把 form 这类编码显示成中文 */
const businessTypeNames = ref<Record<string, string>>({});

/** 20261104-chenweihua：加载业务类型字典，只取一次，名称不随分类列表刷新而变化 */
async function loadBusinessTypeNames() {
  const { data } = await fetchGetBusinessTypeList();
  const names: Record<string, string> = {};
  (data || []).forEach((item: BusinessType) => {
    if (item.code) names[item.code] = item.name || item.code;
  });
  businessTypeNames.value = names;
}

loadBusinessTypeNames();

/** 新增分类 */
function handleAdd() {
  editingId.value = null;
  editingData.value = null;
  openDrawer();
}

/** 编辑分类 */
function handleEdit(row: Api.AppClassify) {
  // 确保 id 始终是字符串格式，避免大数字精度丢失
  editingId.value = row.id != null ? String(row.id) : null;
  editingData.value = row;
  openDrawer();
}

/** 删除分类 */
async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteAppClassify(id as number);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  await fetchClassifyList();
}

/** 切换状态 */
async function handleStatusChange(row: Api.AppClassify) {
  const newStatus = row.status === 0 ? 1 : 0;
  const { error } = await fetchUpdateAppClassifyStatus(row.id as number, newStatus);
  if (error) {
    row.status = row.status === 0 ? 1 : 0;
    return;
  }
  window.$message?.success($t('common.updateSuccess'));
}

/** 上移 */
async function handleMoveUp(row: Api.AppClassify, index: number, siblings: Api.AppClassify[]) {
  if (index === 0) return;
  const prevItem = siblings[index - 1];
  const tempSort = row.sort;
  row.sort = prevItem.sort;
  prevItem.sort = tempSort;
  await fetchUpdateAppClassifySort([
    { id: row.id as number, sort: row.sort },
    { id: prevItem.id as number, sort: prevItem.sort }
  ]);
  await fetchClassifyList();
}

/** 下移 */
async function handleMoveDown(row: Api.AppClassify, index: number, siblings: Api.AppClassify[]) {
  if (index === siblings.length - 1) return;
  const nextItem = siblings[index + 1];
  const tempSort = row.sort;
  row.sort = nextItem.sort;
  nextItem.sort = tempSort;
  await fetchUpdateAppClassifySort([
    { id: row.id as number, sort: row.sort },
    { id: nextItem.id as number, sort: nextItem.sort }
  ]);
  await fetchClassifyList();
}

/** 重置 */
function reset() {
  searchName.value = undefined;
  fetchClassifyList();
}

/** 弹窗提交后刷新 */
function handleSubmitted() {
  fetchClassifyList();
}

/** 导出配置 */
async function handleExport() {
  try {
    const res = await fetchExportClassifyConfig();
    const blob = new Blob([res as unknown as BlobPart], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `app-classify-config-${Date.now()}.json`;
    link.click();
    window.URL.revokeObjectURL(url);
    window.$message?.success(tr('导出成功', 'Export Success'));
  } catch {
    window.$message?.error($t('common.operationFailed'));
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (batchSelectedRows.value.length === 0) {
    window.$message?.warning(tr('请先选择要操作的应用', 'Please select apps first'));
    return;
  }

  const ids = batchSelectedRows.value.map(row => row.id as number);
  const { error } = await fetchBatchDeleteAppClassifies(ids);
  if (error) return;

  window.$message?.success($t('common.deleteSuccess'));
  batchModalVisible.value = false;
  batchSelectedRows.value = [];
  await fetchClassifyList();
}

/** 渲染图标列 */
function renderIcon(row: Api.AppClassify) {
  if (!row.icon) return '-';
  return h(SvgIcon, { icon: row.icon, class: 'text-20px' });
}

/** 渲染排序列 */
function renderSort(row: Api.AppClassify) {
  return h('span', null, { default: () => String(row.sort ?? '-') });
}

/** 渲染状态列 */
function renderStatus(row: Api.AppClassify) {
  return h(DictTag, { size: 'small', value: row.status, dictCode: 'sys_normal_disable' });
}

/** 行展开变化 */
function handleExpandedRowKeysChange(keys: CommonType.IdType[]) {
  expandedRowKeys.value = keys;
}

/** 渲染操作列 */
function renderActions(row: Api.AppClassify, index: number, parentSiblings?: Api.AppClassify[]) {
  const buttons: ReturnType<typeof h>[] = [];

  if (hasAuth('system:appClassify:add')) {
    buttons.push(
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              text: true,
              type: 'warning',
              focusable: false,
              onClick: () => {
                editingId.value = null;
                editingData.value = { ...row, id: null, parentId: row.id, name: '', code: '' };
                openDrawer();
              }
            },
            () => tr('子分类', 'Sub')
          ),
        default: () => tr('新建子分类', 'New Sub')
      })
    );
  }

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              text: true,
              type: 'primary',
              focusable: false,
              onClick: () => handleEdit(row)
            },
            () => $t('common.edit')
          ),
        default: () => $t('common.edit')
      })
    );
  }

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              text: true,
              type: 'info',
              focusable: false,
              onClick: () => {
                const siblings = parentSiblings || treeData.value;
                const idx = siblings.findIndex(item => item.id === row.id);
                handleMoveUp(row, idx, siblings);
              }
            },
            () => tr('上移', 'Up')
          ),
        default: () => tr('上移', 'Move Up')
      })
    );
  }

  if (hasAuth('system:appClassify:edit')) {
    buttons.push(
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              text: true,
              type: 'info',
              focusable: false,
              onClick: () => {
                const siblings = parentSiblings || treeData.value;
                const idx = siblings.findIndex(item => item.id === row.id);
                handleMoveDown(row, idx, siblings);
              }
            },
            () => tr('下移', 'Down')
          ),
        default: () => tr('下移', 'Move Down')
      })
    );
  }

  if (hasAuth('system:appClassify:remove')) {
    buttons.push(
      h(
        NPopconfirm,
        { onPositiveClick: () => handleDelete(row.id!) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', focusable: false }, () => tr('删除', 'Del')),
          default: () => $t('common.confirmDelete')
        }
      )
    );
  }

  // 20261104-chenweihua：按钮之间留 16px、整组左右各留 8px，避免文字贴在一起、贴着单元格边线
  return h('div', { class: 'flex-center gap-16px px-8px' }, buttons);
}

/** 列配置 */
const columns: DataTableColumns<Api.AppClassify> = [
  {
    key: 'index',
    width: 64,
    align: 'center',
    title: $t('common.index'),
    render: (_, index) => index + 1
  },
  {
    title: tr('分类名称', 'Name'),
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true },
    tree: true
  },
  {
    title: tr('业务类型', 'Business Type'),
    key: 'businessType',
    width: 120,
    ellipsis: { tooltip: true },
    // 20261104-chenweihua：库里存的是编码（如 form），这里显示对应中文名；字典里没有该编码时回落原值，避免显示空白
    render: (row: Api.AppClassify) => businessTypeNames.value[row.businessType ?? ''] || row.businessType || '-'
  },
  {
    title: tr('分类编码', 'Code'),
    key: 'code',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: tr('排序', 'Sort'),
    key: 'sort',
    width: 100,
    align: 'center',
    render: renderSort
  },
  {
    title: tr('状态', 'Status'),
    key: 'status',
    width: 100,
    align: 'center',
    render: renderStatus
  },
  {
    title: $t('page.common.remark'),
    key: 'remark',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.common.createTime'),
    key: 'createTime',
    width: 170,
    align: 'center',
    render: (row: Api.AppClassify) => (row.createTime ? dayjs(row.createTime).format('YYYY-MM-DD HH:mm') : '-')
  },
  {
    title: $t('common.action'),
    key: 'actions',
    // 20261104-chenweihua：5 个按钮文字约 154px + 4 个 16px 间距 + 左右 8px 内边距 ≈ 234px，272 留余量保证不折行
    width: 272,
    align: 'center',
    fixed: 'right',
    render: (row: Api.AppClassify, index: number) => renderActions(row, index, treeData.value)
  }
];

const rowKey = (row: Api.AppClassify) => row.id as string;
</script>

<template>
  <div class="h-full flex-col-stretch gap-12px overflow-hidden">
    <NCard :bordered="false" size="small" class="sm:flex-1-hidden">
      <template #header>
        <div class="flex items-center justify-between">
          <NSpace :size="12">
            <NInput
              v-model:value="searchName"
              size="small"
              :placeholder="tr('搜索分类', 'Search')"
              clearable
              class="w-160px"
              @update:value="handleSearchChange"
            >
              <template #prefix>
                <SvgIcon icon="material-symbols:search" class="text-16px" />
              </template>
            </NInput>
            <span class="font-semibold">{{ tr('应用分类列表', 'App Classify List') }}</span>
          </NSpace>
          <NSpace :size="8">
            <NButton v-if="hasAuth('system:appClassify:add')" size="small" @click="handleAdd">
              <template #icon>
                <SvgIcon icon="material-symbols:add-rounded" />
              </template>
              {{ tr('新建', 'New') }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="treeData"
        :loading="loading"
        :flex-height="!appStore.isMobile"
        :pagination="{ pageSize: 100 }"
        :row-key="rowKey"
        :expanded-row-keys="expandedRowKeys"
        :default-expand-all="false"
        size="small"
        class="sm:h-full"
        scroll-x="1200"
        @update:expanded-row-keys="handleExpandedRowKeysChange"
      />
    </NCard>

    <!-- 操作弹窗 -->
    <ClassifyForm
      v-model:visible="drawerVisible"
      :editing-id="editingId"
      :editing-data="editingData"
      :tree-data="treeData"
      @submitted="handleSubmitted"
      @close="closeDrawer"
    />

    <!-- 关联应用弹窗 -->
    <AppLink v-model:visible="appLinkVisible" :classify-id="null" @refresh="fetchClassifyList" />

    <!-- 批量删除确认弹窗 -->
    <NModal
      v-model:show="batchModalVisible"
      preset="card"
      :title="tr('批量删除', 'Batch Delete')"
      :style="{ width: '500px' }"
      :bordered="false"
    >
      <div class="py-16px">
        <NAlert type="warning">
          {{
            tr(
              '确定删除选中的分类？此操作不可恢复。',
              'Are you sure to delete the selected classifies? This action cannot be undone.'
            )
          }}
        </NAlert>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="batchModalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="error" :loading="loading" @click="handleBatchDelete">
            {{ $t('common.confirm') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.n-card {
  overflow: hidden;
}

.n-data-table {
  overflow-x: auto;

  :deep(.n-data-table-td) {
    vertical-align: middle;
  }
}
</style>
