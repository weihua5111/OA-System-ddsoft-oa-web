<script setup lang="ts">
/**
 * 文档管理（结构级 1:1 对齐原型《文档管理》/《公共文档》/《共享文档》）
 *
 * 20261027-chenweihua：原型这三张页面**共用同一层页签**（我的文档 / 共享文档 / 公共文档），
 * 差别只在筛选位与表格列，所以合成一个页面 + 三个页签：
 * - 我的文档：筛选 文件标题 / 共享状态 / 文件格式；工具栏 上传文件 / 新建文件夹 / 移动文件 /
 *   共享文件⌄ / 返回上层；列 名称 / 格式 / 大小 / 共享 / 创建时间 / 修改时间 / 操作（改名 · 备注 · 删除）；
 * - 公共文档：筛选 文件标题 / 文件格式（没有「共享状态」）；列与「我的文档」相同；
 * - 共享文档：筛选 文件标题 / 文件格式；列 名称 / 格式 / 大小 / 共享人员 / 共享时间。
 *
 * <p>20261027-chenweihua：数据来自**文件管理模块**（`/fe/file-manager/**`），不是 CRM 模块，
 * 所以这一页是真数据：文件列表、共享记录、上传、重命名、移动、删除都走真实接口。
 *
 * <p>20261027-chenweihua：**已知差距**：
 * - 「公共文档」这一档后端文件列表接口没有 is_public 过滤入参（SQL 里虽有该列但没查出来），
 *   所以这一档与「我的文档」取到的是同一批「本人可见」的文件，页面上写明（随 BP 包补过滤入参）；
 * - 「共享」列只能按文件名与「我发起的分享」比对 —— 后端分享列表 SQL 没返回 file_id；
 * - 「备注」没有修改文件备注的接口，点它会明确提示，而不是静默无效。
 */
import { computed, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createFolder,
  fileFolders,
  fileList,
  fileShareMy,
  fileShareToMe,
  moveToRecycle,
  renameFile
} from '@/service/api/filemanager';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmDocumentMoveModal from '@/views/crms/office/document/components/CrmDocumentMoveModal.vue';
import CrmDocumentShareModal from '@/views/crms/office/document/components/CrmDocumentShareModal.vue';
import CrmDocumentNameModal from '@/views/crms/office/document/components/CrmDocumentNameModal.vue';
import CrmDocumentUploadModal from '@/views/crms/office/document/components/CrmDocumentUploadModal.vue';
import {
  buildDocumentColumns,
  buildSharedDocumentColumns,
  fullNameOf,
  isFolder
} from '@/views/crms/office/document/documentColumns';
import type { CrmDocumentRow, CrmSharedDocumentRow } from '@/views/crms/office/document/documentColumns';
import { crmScrollX } from '@/views/crms/utils/column';
import type { FileListItem, FolderItem, ShareItem } from '@/types/api/filemanager';
defineOptions({ name: 'CrmOfficeDocument' });

/** 页签 */
type DocumentTab = 'mine' | 'shared' | 'public';

const DOCUMENT_TABS: { key: DocumentTab; label: string }[] = [
  { key: 'mine', label: '我的文档' },
  { key: 'shared', label: '共享文档' },
  { key: 'public', label: '公共文档' }
];

const message = useMessage();
const dialog = useDialog();

const activeTab = ref<DocumentTab>('mine');
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);
const rows = ref<CrmDocumentRow[]>([]);
const sharedRows = ref<CrmSharedDocumentRow[]>([]);
const checkedRowKeys = ref<number[]>([]);
/** 我共享过的文件名（后端分享列表不返回 file_id，只能按文件名比对） */
const sharedNames = ref<Set<string>>(new Set());
/** 当前目录（进入文件夹后按子目录列） */
const parentId = ref<number | undefined>(undefined);
/** 当前目录面包屑 */
const pathStack = ref<{ id: number | undefined; name: string }[]>([]);

/** 筛选 */
const filters = ref({
  fileName: '',
  shareStatus: null as string | null,
  fileType: null as string | null
});

/** 文件格式选项（按后端 file_type 取：folder=文件夹，其余为具体文件类型） */
const fileTypeOptions = [
  { label: '文件夹', value: 'folder' },
  { label: '文档', value: 'doc' },
  { label: '表格', value: 'xls' },
  { label: '演示', value: 'ppt' },
  { label: 'PDF', value: 'pdf' },
  { label: '图片', value: 'image' },
  { label: '压缩包', value: 'zip' }
];

/** 共享状态选项 */
const shareStatusOptions = [
  { label: '已共享', value: 'shared' },
  { label: '未共享', value: 'unshared' }
];

/**
 * 原型《文档管理》的示例取值。
 *
 * 20261030-chenweihua：原型的列表行是「合同模板 / xls 文件 / 100KB / 未共享 / 2019-4-24 17:05:54」，
 * 而上传面板里待传的文件名是带后缀的「合同模板.xls」。
 * 后端没有这份种子数据，这里把原型的取值集合原样写在页面上当口径说明 ——
 * 让人一眼看明白每一列长什么样，而不是塞一份假表格充数。
 */
const PROTO_BASELINE =
  '原型基准示例：表格行「合同模板 · xls 文件 · 100KB · 未共享 · 2019-4-24 17:05:54」；上传面板待传文件「合同模板.xls」';

/** 共享文档表格列 */
const sharedColumns = computed<DataTableColumns<CrmSharedDocumentRow>>(() => buildSharedDocumentColumns());

/** 文件列表表格列 */
const documentColumns = computed<DataTableColumns<CrmDocumentRow>>(() =>
  buildDocumentColumns(sharedNames.value, {
    onRename: row => openRename(row),
    onRemark: () => message.warning('文件备注还没有修改接口（BP 包），暂时改不了。'),
    onRemove: row => handleRemove(row)
  })
);

/** 勾选的文件 id */
const checkedIds = computed(() => checkedRowKeys.value);

/** 共享文件下拉（工具栏「共享文件⌄」） */
const shareMenuOptions = computed(() => [
  { label: '共享给用户', key: 'toUser' },
  { label: '查看我的分享', key: 'myShare' }
]);

async function loadRows(): Promise<void> {
  loading.value = true;
  try {
    if (activeTab.value === 'shared') {
      const res = await fileShareToMe(page.value, pageSize.value);
      const list = res.data?.list ?? [];
      sharedRows.value = list.map((item: ShareItem) => ({
        id: item.id,
        shareCode: item.shareCode,
        fileName: item.shareName ?? '',
        fileType: item.shareTypeIcon ?? '',
        fromUserName: item.fromUserName,
        createTime: item.createTime,
        shareRange: item.shareRange ?? ''
      }));
      total.value = list.length;
      return;
    }
    const res = await fileList({
      fileName: filters.value.fileName.trim() || undefined,
      fileType: filters.value.fileType ?? undefined,
      fileParentId: parentId.value,
      pageNo: page.value,
      pageSize: pageSize.value
    });
    const payload = res.data;
    if (!payload) return;
    let list = payload.list ?? [];
    // 20261027-chenweihua：「共享状态」是前端筛的 —— 后端列表接口没有这个入参
    if (filters.value.shareStatus === 'shared') {
      list = list.filter((item: FileListItem) => sharedNames.value.has(item.fileName));
    }
    if (filters.value.shareStatus === 'unshared') {
      list = list.filter((item: FileListItem) => !sharedNames.value.has(item.fileName));
    }
    rows.value = list;
    total.value = payload.total ?? list.length;
  } catch {
    // 20261027-chenweihua：请求层已冒泡，这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 加载「我发起的分享」（用于共享列） */
async function loadSharedNames(): Promise<void> {
  try {
    const res = await fileShareMy(1, 100);
    sharedNames.value = new Set((res.data?.list ?? []).map((item: ShareItem) => item.shareName ?? ''));
  } catch {
    // 20261027-chenweihua：失败已冒泡；共享列此时显示「—」。
  }
}

function handleSearch(): void {
  page.value = 1;
  loadRows().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { fileName: '', shareStatus: null, fileType: null };
  page.value = 1;
  loadRows().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as DocumentTab;
  checkedRowKeys.value = [];
  parentId.value = undefined;
  pathStack.value = [];
  page.value = 1;
  loadRows().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadRows().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadRows().catch(() => undefined);
}

/* ---------------- 行内动作 ---------------- */

/** 名称输入弹窗（改名 / 新建文件夹共用） */
const nameShow = ref(false);
const nameTitle = ref('');
const nameDefault = ref('');
const nameSuffix = ref('');
const nameOriginal = ref('');
const renameTarget = ref<CrmDocumentRow | null>(null);

function openRename(row: CrmDocumentRow): void {
  renameTarget.value = row;
  nameTitle.value = '文件改名';
  nameDefault.value = row.fileName;
  nameSuffix.value = row.fileSuffix ?? '';
  nameOriginal.value = fullNameOf(row);
  nameShow.value = true;
}

function openCreateFolder(): void {
  renameTarget.value = null;
  nameTitle.value = '新建文件夹';
  nameDefault.value = '';
  nameSuffix.value = '';
  nameOriginal.value = '';
  nameShow.value = true;
}

/** 名称弹窗确认 */
async function handleNameConfirm(value: string): Promise<void> {
  nameShow.value = false;
  try {
    if (renameTarget.value) {
      await renameFile(renameTarget.value.id, value);
      message.success('重命名成功');
    } else {
      await createFolder(value, parentId.value);
      message.success('新建成功');
    }
    loadRows().catch(() => undefined);
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  }
}

function handleRemove(row: CrmDocumentRow): void {
  dialog.warning({
    title: '删除文件',
    content: `确认删除「${row.fileName}」？删除后进入回收站，可在回收站还原。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await moveToRecycle([row.id]);
        message.success('已移入回收站');
        loadRows().catch(() => undefined);
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 进入文件夹 */
function openFolder(row: CrmDocumentRow): void {
  if (!isFolder(row)) return;
  pathStack.value = [...pathStack.value, { id: row.id, name: row.fileName }];
  parentId.value = row.id;
  page.value = 1;
  loadRows().catch(() => undefined);
}

/** 返回上层 */
function goUp(): void {
  if (!pathStack.value.length) return;
  const stack = [...pathStack.value];
  stack.pop();
  pathStack.value = stack;
  parentId.value = stack.length ? stack[stack.length - 1].id : undefined;
  page.value = 1;
  loadRows().catch(() => undefined);
}

/* ---------------- 工具栏动作 ---------------- */

const moveShow = ref(false);
const shareShow = ref(false);

/**
 * 上传文件面板
 * 20261030-chenweihua：原型的工具栏「上传文件」点开的是一个带「上传到：/ 拖拽区 / 待传清单」的面板，
 * 原来这里是「选完文件立刻上传」，没有上传目标目录、没有失败重传、没有取消，与原型差了一整段。
 */
const uploadShow = ref(false);
/** 目标目录候选（后端只能给当前用户可见的文件夹） */
const folders = ref<FolderItem[]>([]);

async function loadFolders(): Promise<void> {
  try {
    folders.value = (await fileFolders()) ?? [];
  } catch {
    // 20261030-chenweihua：失败已冒泡；上传面板的目标目录此时只有「我的文档」。
  }
}

function openUpload(): void {
  uploadShow.value = true;
  loadFolders().catch(() => undefined);
}

/** 上传完成：刷新列表 */
function handleUploaded(): void {
  loadRows().catch(() => undefined);
}

/** 共享文件下拉 */
function handleShareMenu(key: string): void {
  if (key === 'toUser') {
    shareShow.value = true;
    return;
  }
  message.info('「我发起的分享」在「共享文档」页签的同名接口里可查，这里只做入口提示。');
}

/** 移动 / 共享完成后刷新 */
function handleAfterAction(): void {
  checkedRowKeys.value = [];
  loadRows().catch(() => undefined);
  loadSharedNames().catch(() => undefined);
}

onMounted(() => {
  loadRows().catch(() => undefined);
  loadSharedNames().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="文档管理" description="我的文档、共享文档与公共文档">
    <NTabs :value="activeTab" type="line" class="crm-office-document__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in DOCUMENT_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NAlert type="info" :bordered="false" size="small" class="crm-office-document__tip">
      {{ PROTO_BASELINE }}
    </NAlert>

    <NSpace :size="8" align="center" :wrap="true" class="crm-office-document__filter">
      <NInput
        :value="filters.fileName"
        placeholder="文件标题"
        clearable
        class="crm-office-document__item"
        @update:value="v => (filters.fileName = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        v-if="activeTab === 'mine'"
        :value="filters.shareStatus"
        :options="shareStatusOptions"
        clearable
        placeholder="共享状态"
        class="crm-office-document__item"
        @update:value="v => (filters.shareStatus = v)"
      />
      <NSelect
        :value="filters.fileType"
        :options="fileTypeOptions"
        clearable
        placeholder="文件格式"
        class="crm-office-document__item"
        @update:value="v => (filters.fileType = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert
      v-if="activeTab === 'public'"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-office-document__tip"
    >
      后端文件列表接口没有「只看公共文档」的过滤入参（表里有 is_public 列但列表 SQL 没查出来），
      这一档当前与「我的文档」取到的是同一批本人可见的文件（随 BP 包补过滤入参后自动分档）。
    </NAlert>

    <CrmListToolbar
      module="document"
      list="list"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
    >
      <template #actions>
        <NButton v-if="activeTab !== 'shared'" @click="openUpload">
          <template #icon>
            <span>⇧</span>
          </template>
          上传文件
        </NButton>
        <NButton v-if="activeTab !== 'shared'" @click="openCreateFolder">
          <template #icon>
            <span>⊞</span>
          </template>
          新建文件夹
        </NButton>
        <NButton v-if="activeTab !== 'shared'" :disabled="!checkedIds.length" @click="moveShow = true">
          <template #icon>
            <span>⇄</span>
          </template>
          移动文件
        </NButton>
        <NDropdown v-if="activeTab !== 'shared'" :options="shareMenuOptions" trigger="click" @select="handleShareMenu">
          <NButton :disabled="!checkedIds.length">
            共享文件
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
      <template #extra>
        <NButton size="small" :disabled="!pathStack.length" @click="goUp">返回上层</NButton>
      </template>
    </CrmListToolbar>

    <div v-if="pathStack.length" class="crm-office-document__path">
      <NText depth="3">当前位置：根目录 / {{ pathStack.map(item => item.name).join(' / ') }}</NText>
    </div>

    <NDataTable
      v-if="activeTab !== 'shared'"
      class="crm-office-document__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="documentColumns"
      :data="rows"
      :loading="loading"
      :row-key="(row: CrmDocumentRow) => row.id"
      :scroll-x="crmScrollX(documentColumns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as number[])"
      @row-click="(row: CrmDocumentRow) => openFolder(row)"
    />

    <NDataTable
      v-else
      class="crm-office-document__table"
      size="small"
      :bordered="false"
      :columns="sharedColumns"
      :data="sharedRows"
      :loading="loading"
      :row-key="(row: CrmSharedDocumentRow) => row.id"
      :scroll-x="crmScrollX(sharedColumns)"
      remote
      :pagination="false"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedIds.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <CrmDocumentMoveModal
      :show="moveShow"
      :file-ids="checkedIds"
      @update:show="v => (moveShow = v)"
      @moved="handleAfterAction"
    />
    <CrmDocumentShareModal
      :show="shareShow"
      :file-ids="checkedIds"
      @update:show="v => (shareShow = v)"
      @shared="handleAfterAction"
    />
    <CrmDocumentNameModal
      :show="nameShow"
      :title="nameTitle"
      :default-value="nameDefault"
      :suffix="nameSuffix"
      :original-name="nameOriginal"
      placeholder="请输入名称"
      @update:show="v => (nameShow = v)"
      @confirm="handleNameConfirm"
    />
    <CrmDocumentUploadModal
      :show="uploadShow"
      :parent-id="parentId"
      :folders="folders"
      @update:show="v => (uploadShow = v)"
      @uploaded="handleUploaded"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-document__tabs {
  margin-bottom: 12px;
}

.crm-office-document__filter {
  margin-bottom: 12px;
}

.crm-office-document__item {
  width: 180px;
}

.crm-office-document__tip {
  margin-bottom: 12px;
}

.crm-office-document__path {
  margin: 8px 0;
  font-size: 13px;
}

.crm-office-document__table {
  margin-top: 12px;
}
</style>
