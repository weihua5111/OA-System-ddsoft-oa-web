<script setup lang="ts">
import { h, reactive, ref, shallowRef } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NAlert, NButton, NCard, NEmpty, NInput, NModal, NPopconfirm, NSpace, NSwitch, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  type AppClassify,
  type BusinessType,
  fetchBatchDeleteAppClassifies,
  fetchDeleteAppClassify,
  fetchExportClassifyConfig,
  fetchGetAllAppClassifyList,
  fetchGetBusinessTypeList,
  fetchUpdateAppClassifyShowInApps,
  fetchUpdateAppClassifySort,
  fetchUpdateAppClassifyStatus
} from '@/service/api/app-classify';
import { useAppStore } from '@/store/modules/app';
import { useDict } from '@/hooks/business/dict';
import { useAuth } from '@/hooks/business/auth';
import { handleTree } from '@/utils/common';
import { $t } from '@/locales';
import SvgIcon from '@/components/custom/svg-icon.vue';
// 20261105-chenweihua：分类图标支持「本地上传/图标库/在线图标」三来源（单字段编码），
// SvgIcon 只认 iconify 图标名，图片类图标会显示成空白，列表统一改用 SmartIcon 渲染
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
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

/**
 * 20261105-chenweihua：分页改成受控对象。
 * 原先写死 `:pagination="{ pageSize: 100 }"`，既没有页码条也没有每页条数下拉，
 * 十几条数据全挤在一页里，看起来就是「分页不生效」。
 * 注意：树形表格的分页只作用于顶级行，子节点跟随父节点所在页，不会出现父子分家。
 */
const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100]
});

/** 切换页码 */
function handlePageChange(page: number) {
  pagination.page = page;
}

/** 切换每页条数：回到第 1 页，避免落在一个不存在的页码上 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
}

/** 获取分类列表 */
async function fetchClassifyList() {
  startLoading();
  // 20261105-chenweihua：改用不分页的 GET 接口取全量分类。
  // 原先的 POST /list 是分页接口（后端默认 pageSize=10），只会返回第 1 页，
  // 分类超过 10 条时其余数据根本看不到；而且父级一旦落到第 2 页，
  // 子级就会因为找不到父节点被顶成一级栏目，树结构直接错乱。
  const { data, error } = await fetchGetAllAppClassifyList();
  if (error) {
    endLoading();
    return;
  }
  const list = Array.isArray(data) ? data : [];

  const normalizedList = list.map((item: Record<string, unknown>) => ({
    ...item,
    id: item.id != null ? String(item.id) : undefined,
    parentId: item.parentId != null ? String(item.parentId) : undefined,
    sort: Number(item.sort) || 0,
    status: Number(item.status) || 0
  }));

  // 20261105-chenweihua：GET 全量接口不支持条件查询，搜索改成本地过滤。
  // 必须把命中节点的祖先一并保留，否则过滤后子节点会失去父级、被当成根节点展示。
  const keyword = (searchName.value ?? '').trim().toLowerCase();
  let filterList = normalizedList;
  if (keyword) {
    // id -> parentId（空串代表没有父级）
    const parentMap = new Map<string, string>();
    const keepIds = new Set<string>();
    normalizedList.forEach(item => {
      const id = item.id || '';
      if (!id) return;
      parentMap.set(id, item.parentId || '');
      const name = String(item.name ?? '').toLowerCase();
      if (name.includes(keyword)) keepIds.add(id);
    });
    // 从命中节点沿 parentId 向上补齐祖先，保证结果仍是一棵完整的子树
    keepIds.forEach(id => {
      let parentId = parentMap.get(id);
      while (parentId && !keepIds.has(parentId)) {
        keepIds.add(parentId);
        parentId = parentMap.get(parentId);
      }
    });
    filterList = normalizedList.filter(item => item.id && keepIds.has(item.id));
  }

  // 转换为树结构
  const { tree } = handleTree(filterList, { idField: 'id', pidField: 'parentId' });
  treeData.value = tree as Api.AppClassify[];

  // 默认全部折叠（不展开）
  expandedRowKeys.value = [];

  endLoading();
}

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  fetchClassifyList();
}, 300);

/** 搜索变化 */
function handleSearchChange() {
  // 20261105-chenweihua：搜索结果条数会变，回到第 1 页，否则可能停在一个空页上
  pagination.page = 1;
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
  pagination.page = 1;
  fetchClassifyList();
}

/** 弹窗提交后刷新 */
function handleSubmitted() {
  pagination.page = 1;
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
  return h(SmartIcon, { icon: row.icon, size: 20 });
}

/** 渲染排序列 */
function renderSort(row: Api.AppClassify) {
  return h('span', null, { default: () => String(row.sort ?? '-') });
}

/** 渲染状态列 */
function renderStatus(row: Api.AppClassify) {
  return h(DictTag, { size: 'small', value: row.status, dictCode: 'sys_normal_disable' });
}

/**
 * 切换「在应用页面显示」：/wecom/apps-standalone 只读取开启的分类，关闭后其下应用也不会被拉取。
 * 只改本地行，不重新请求以保留展开状态；失败回滚开关并由请求层统一报错。
 */
async function handleShowInAppsChange(row: AppClassify, checked: boolean) {
  const next = checked ? '1' : '0';
  const prev = row.showInApps;
  const applyLocal = () => {
    // treeData 是 shallowRef，行对象不是响应式的，必须换数组引用才能触发表格重绘
    treeData.value = [...treeData.value];
  };
  row.showInApps = next;
  applyLocal();
  const { error } = await fetchUpdateAppClassifyShowInApps(row, next);
  if (error) {
    row.showInApps = prev;
    applyLocal();
    return;
  }
  window.$message?.success($t('common.updateSuccess'));
}

/** 渲染应用页显示开关列：同名多业务类型的分组按行生效，需逐行开启 */
function renderShowInApps(row: AppClassify) {
  return h(NTooltip, null, {
    trigger: () =>
      h(NSwitch, {
        size: 'small',
        value: row.showInApps === '1',
        disabled: !hasAuth('system:appClassify:add'),
        onUpdateValue: (checked: boolean) => handleShowInAppsChange(row, checked)
      }),
    default: () =>
      tr(
        '开启后该分类及其下应用才会出现在 /wecom/apps-standalone 等应用页',
        'Enabled classifies appear on the app page'
      )
  });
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

  // 20261105-chenweihua：操作列改用内联样式排布。原先的 `flex-center gap-16px` 工具类在
  // 固定右列（.n-data-table-td--fixed-right）里会被浏览器算成 table-cell，flex 和 gap 全部失效，
  // 导致按钮文字挤在一起；内联样式优先级最高，能确保横向间距稳定生效。
  return h(
    'div',
    { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '0 8px' } },
    buttons
  );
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
    title: tr('应用页显示', 'Show in Apps'),
    key: 'showInApps',
    width: 110,
    align: 'center',
    render: renderShowInApps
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
    // 20261105-chenweihua：5 个按钮文字约 154px + 4 个 24px 间距 + 左右 8px 内边距 ≈ 266px，272 留余量保证不折行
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
        :pagination="pagination"
        :row-key="rowKey"
        :expanded-row-keys="expandedRowKeys"
        :default-expand-all="false"
        size="small"
        class="sm:h-full"
        scroll-x="1320"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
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
