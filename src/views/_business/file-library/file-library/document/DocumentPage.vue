<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  fetchAddFileInCollect,
  fetchAddFileInCommonUse,
  fetchCreateFile,
  fetchDeleteRecycle,
  fetchGetFileInCollect,
  fetchGetFileInCommonUse,
  fetchGetFileInfoById,
  fetchGetFileUserRecently,
  fetchGetMeShareFile,
  fetchGetRecycleList,
  fetchGetRoot,
  fetchGetSystemConfig,
  fetchGetToMeShare,
  fetchReadShareDir,
  fetchRename,
  fetchRestoreRecycle,
  fetchSearchFile
} from '@/service/api/file';
// 20261110-chenweihua：Excel筛选阅读接口随「统一预览」收敛，从旧的 preview/file-preview-api
// 迁到 @/service/api/file-library（旧预览页已删除，接口本身与页面无关）。
import { type CreateLinkFileParams, fetchCreateLinkFile, fetchUserFileFilteringRule } from '@/service/api/file-library';
import { useFileStore } from '@/store/modules/file';
import { type DeleteProgress, smartDelete } from '@/utils/batchDelete';
import { getSessionToken } from '@/utils/auth/tokenStore';
import folderIcon from '@/assets/images/png/filesystem/wenjianjia.svg';
import type { FileItem, PathCrumbItem, SortType } from '@/types/api/file';

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
import { isOnlyOfficeEditable, openFilePreview, syncOnlyOfficeStatusFromBackend } from '@/components/file-viewer';

// 组件导入
import LeftSideMenu from './components/LeftSideMenu.vue';
import DocumentHeader from './components/DocumentHeader.vue';
import FileBox from './components/FileBox.vue';
import FileList from './components/FileList.vue';
import ContextMenu from './components/ContextMenu.vue';
import ContextNotOnFile from './components/ContextNotOnFile.vue';
import LogCpn from './components/LogCpn.vue';
import DirLogCpn from './components/DirLogCpn.vue';
import AuthorityCpn from './components/AuthorityCpn.vue';
import ShareCpn from './components/ShareCpn.vue';
import SortTypeCpn from './components/SortTypeCpn.vue';
import ShowTypeCpn from './components/ShowTypeCpn.vue';
import DeleteProgressModal from './components/DeleteProgressModal.vue';

// Props 定义
const props = defineProps<{
  fileId?: string;
}>();

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - Worker排序阈值
const WORKER_SORT_THRESHOLD = 1000;

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - Web Worker实例
let sortWorkerInstance: Worker | null = null;

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - Worker排序结果缓存
const workerSortedCache = ref<Map<string, FileItem[]>>(new Map());

/**
 * 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】
 * 获取或创建排序Worker实例
 */
function getSortWorker(): Worker | null {
  if (!sortWorkerInstance) {
    try {
      sortWorkerInstance = new Worker(new URL('../../../workers/sortWorker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
      console.error('[SortWorker] 创建Worker失败:', error);
      return null;
    }
  }
  return sortWorkerInstance;
}

/**
 * 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】
 * 使用Worker进行文件排序
 * @param list 文件列表
 * @param sortKey 排序类型
 * @param ascending 是否升序
 * @returns 排序后的文件列表
 */
async function sortWithWorker(list: FileItem[], sortKey: SortType, ascending: boolean): Promise<FileItem[]> {
  return new Promise((resolve, reject) => {
    const worker = getSortWorker();
    if (!worker) {
      reject(new Error('Worker创建失败'));
      return;
    }

    const requestId = Date.now();

    const handleMessage = (event: MessageEvent) => {
      const { type, requestId: respId, result, error } = event.data;

      if (type === 'SORT_RESULT' && respId === requestId) {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        resolve(result);
      } else if (type === 'SORT_ERROR' && respId === requestId) {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
        reject(new Error(error || '排序失败'));
      }
    };

    const handleError = (error: ErrorEvent) => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
      reject(new Error(error.message || 'Worker执行错误'));
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    worker.postMessage({
      type: 'SORT',
      requestId,
      data: {
        list: JSON.parse(JSON.stringify(list)),
        sortKey,
        ascending
      }
    });
  });
}

/**
 * 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】
 * 主线程排序函数（文件数量较少时使用）
 */
function sortFilesMainThread(list: FileItem[], sortKey: SortType, ascending: boolean): FileItem[] {
  const deduplicatedList = deduplicateById(list);

  let sorted: FileItem[];

  switch (sortKey) {
    case '按修改时间':
      sorted = [...deduplicatedList].sort((a, b) => {
        return new Date(a.updateDate).getTime() - new Date(b.updateDate).getTime();
      });
      break;
    case '按创建时间':
      sorted = [...deduplicatedList].sort((a, b) => {
        return new Date(a.createDate).getTime() - new Date(b.createDate).getTime();
      });
      break;
    case '按名字':
      sorted = [...deduplicatedList].sort((a, b) => {
        return a.fileShowName.localeCompare(b.fileShowName);
      });
      break;
    default:
      sorted = deduplicatedList;
  }

  if (sortKey !== '按创建时间' ? !ascending : ascending) {
    sorted.reverse();
  }

  const dirList = sorted.filter(item => item.fileType === 'dir');
  const fileList = sorted.filter(item => item.fileType !== 'dir');

  return [...dirList, ...fileList];
}

// Store
const fileStore = useFileStore();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

// 状态
const allFileList = ref<FileItem[]>([]);
const showAddFolder = ref(false);
const newFolderName = ref('');
const rootId = ref<string | number>('');
const scrollBarStatus = ref<'hidden' | 'overlay'>('hidden');
const timer = ref<ReturnType<typeof setTimeout> | null>(null);
const logShowFlag = ref(false);
const authorityShowFlag = ref(false);
const unReadDirList = ref<any[]>([]);
const listLoadingFlag = ref(false);
const shareModalShowFlag = ref(false);
const deleteConfirmFlag = ref(false);
const delIdList = ref<(string | number)[]>([]);
const reuploadFlag = ref(false);
const dirLogDrawerShowFlag = ref(false);
const onlineForm = ref<Record<string, any>>({});
const commonUseList = ref<FileItem[]>([]);
const newFolderInputRef = ref<any>(null);
// 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:重新上传功能】
// 隐藏的文件输入框，用于触发文件选择（重新上传时使用）
const hiddenFileInputRef = ref<HTMLInputElement | null>(null);

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
// 删除进度相关状态
const deleteProgressVisible = ref(false);
const deleteProgress = ref<DeleteProgress>({
  total: 0,
  deleted: 0,
  failed: 0,
  isCompleted: false,
  hasError: false
});

// 禁止字符
const forbiddenList = ['/', '\\', '*'];

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/VirtualList.vue:虚拟滚动】
// 虚拟滚动启用阈值，超过此数量时启用虚拟滚动
const VIRTUAL_SCROLL_THRESHOLD = 500;

// 是否启用虚拟滚动
const useVirtualScroll = computed(() => {
  return sortedFileList.value.length > VIRTUAL_SCROLL_THRESHOLD;
});

// 当前页面权限 [读, 下载, 编辑, 删除, 新建, 所有者, 日志]
const currentPageAuth = ref<boolean[]>([false, false, false, false, false, false, false]);

// 计算属性
const currentShowPath = computed(() => fileStore.currentShowPath);
const contextMenuShow = computed(() => fileStore.contextMenuShow);
const contextOtherMenuShow = computed(() => fileStore.contextOtherMenuShow);
const target = computed(() => fileStore.target);
const sortType = computed(() => fileStore.sortType);
const showType = computed(() => fileStore.showType);
const checkedList = computed(() => fileStore.checkedList);
const leftMenuKey = computed(() => fileStore.leftMenuKey);

const leftReloadFlag = computed(() => fileStore.leftReloadFlag);
const needRequest = computed(() => fileStore.needRequest);

const halfChecked = computed(() => {
  return checkedList.value.length > 0 && checkedList.value.length < sortedFileList.value.length;
});

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - Worker排序结果
const workerSortedList = ref<FileItem[]>([]);

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 是否正在Worker排序中
const isWorkerSorting = ref(false);

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 根据文件数量决定使用Worker排序还是主线程排序
const sortedFileList = computed(() => {
  const list = deduplicateById(allFileList.value);

  // 最近使用不需要排序
  if (leftMenuKey.value === 5) {
    return list;
  }

  const [sortKey, ascending] = sortType.value;

  // 文件数量超过阈值时，返回Worker排序结果（如果正在排序则使用主线程排序作为备选）
  if (list.length > WORKER_SORT_THRESHOLD && !isWorkerSorting.value && workerSortedList.value.length > 0) {
    return workerSortedList.value;
  }

  // 文件数量较少或Worker未完成时，使用主线程排序
  return sortFilesMainThread(list, sortKey, ascending);
});

// 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 触发Worker排序
async function triggerWorkerSort(list: FileItem[]) {
  if (list.length <= WORKER_SORT_THRESHOLD) {
    return; // 文件数量少，不需要Worker排序
  }

  const [sortKey, ascending] = sortType.value;

  isWorkerSorting.value = true;

  try {
    const sorted = await sortWithWorker(list, sortKey, ascending);
    workerSortedList.value = sorted;
  } catch (error) {
    console.error('[SortWorker] Worker排序失败，回退到主线程排序:', error);
    // 失败时使用主线程排序结果
    workerSortedList.value = [];
  } finally {
    isWorkerSorting.value = false;
  }
}

// 数据去重
function deduplicateById(list: FileItem[]): FileItem[] {
  if (!list || list.length === 0) return [];
  const seen = new Map();
  const result: FileItem[] = [];
  for (const item of list) {
    if (item && item.id && !seen.has(String(item.id))) {
      seen.set(String(item.id), true);
      result.push(item);
    }
  }
  return result;
}

// 获取根目录
async function firstGetFiles() {
  listLoadingFlag.value = true;
  try {
    const res = await fetchGetRoot();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = Object.freeze(res.data.fileDatas) as unknown as FileItem[];
      currentPageAuth.value = [
        res.data.authRel.readAuth,
        res.data.authRel.downAuth,
        res.data.authRel.editAuth,
        res.data.authRel.delAuth,
        res.data.authRel.createAuth,
        res.data.authRel.ownerAuth,
        res.data.authRel.loggerAuth
      ];
      if (!fileStore.rootPath) {
        fileStore.setRootPath(res.data.rootPath);
      }
      if (res.data.rootId) {
        rootId.value = res.data.rootId;
      }
      // 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 触发Worker排序
      triggerWorkerSort(allFileList.value);
    } else {
      message.error(res.msg || res.message || '获取文件列表失败');
    }
  } catch (error) {
    console.error('获取根目录失败:', error);
    message.error('获取根目录失败');
  }
  listLoadingFlag.value = false;
}

// 根据ID获取文件夹内容
async function getFolderFiles(id: string | number) {
  // 清除分享给我的未读状态
  if (leftMenuKey.value === 3) {
    const shareDir = unReadDirList.value.find(e => e.fileShareId === id);
    if (shareDir) {
      await fetchReadShareDir({ shareId: shareDir.id });
    }
  }

  listLoadingFlag.value = true;
  try {
    const res = await fetchGetFileInfoById({ fileId: id });
    if (res.code === 0 || res.code === '0') {
      allFileList.value = Object.freeze(res.data.fileDatas) as unknown as FileItem[];
      currentPageAuth.value = [
        res.data.authRel.readAuth,
        res.data.authRel.downAuth,
        res.data.authRel.editAuth,
        res.data.authRel.delAuth,
        res.data.authRel.createAuth,
        res.data.authRel.ownerAuth,
        res.data.authRel.loggerAuth
      ];

      // 搜索结果页面点击进入文件夹
      if (currentShowPath.value.some(p => p.searchResultCrumb)) {
        fileStore.setTarget({});
        fileStore.setCheckedList([]);
      } else {
        const fullParentInfo: PathCrumbItem[] = res.data.allParents.map((e: any) => ({
          id: e.id,
          name: e.fileShowName,
          requestPath: e.fileHref
        }));
        fileStore.setCurrentShowPath(fullParentInfo);
        fileStore.setTarget({});
        fileStore.setCheckedList([]);
      }
      // 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 触发Worker排序
      triggerWorkerSort(allFileList.value);
    } else {
      message.error(res.msg || res.message || '获取文件夹内容失败');
    }
  } catch (error) {
    console.error('获取文件夹内容失败:', error);
    message.error('获取文件夹内容失败');
  }
  listLoadingFlag.value = false;
}

// 进入文件夹
function handleFolderDoubleClick(id: string | number) {
  allFileList.value = [];
  getFolderFiles(id);
}

// 刷新文件列表
function refreshFileList() {
  if (leftMenuKey.value === 0) {
    if (currentShowPath.value.length === 0) {
      firstGetFiles();
    } else {
      const currentFolderId = currentShowPath.value[currentShowPath.value.length - 1]?.id;
      if (currentFolderId) {
        getFolderFiles(currentFolderId);
      } else {
        firstGetFiles();
      }
    }
  } else if (leftMenuKey.value === 2) {
    handleGetSharedFiles();
  } else if (leftMenuKey.value === 3) {
    handleGetSharedToMe();
  } else if (leftMenuKey.value === 4) {
    handleGetRecycler();
  } else if (leftMenuKey.value === 5) {
    getRecentlyList();
  } else if (leftMenuKey.value === 6) {
    getFileInCollect();
  } else {
    firstGetFiles();
  }
}

// 重命名确认
async function inputNewNameEnter(newName: string) {
  const currentTarget = target.value as FileItem;
  if (!newName || newName.trim() === '') {
    message.warning('文件名不能为空');
    return;
  }

  try {
    const res = await fetchRename({
      fileId: currentTarget.id,
      newName: newName.trim()
    });
    if (res.code === 0 || res.code === '0') {
      message.success(res.msg || res.message || '重命名成功');
      fileStore.needRequestFuc();
    } else {
      message.error(res.msg || res.message || '重命名失败');
    }
  } catch (error) {
    console.error('重命名失败:', error);
    message.error('重命名失败');
  }
}

// 创建文件夹
function handleAddFolder() {
  showAddFolder.value = true;
  nextTick(() => {
    newFolderInputRef.value?.focus();
  });
}

function addFolderInputBlur() {
  setTimeout(() => {
    if (showAddFolder.value) {
      addFolderInputEnter();
    }
  }, 300);
}

async function addFolderInputEnter() {
  const folderName = newFolderName.value.trim();
  if (!folderName) {
    message.warning('文件夹名称不能为空');
    newFolderName.value = '';
    return;
  }

  const parentInfo =
    currentShowPath.value.length === 0
      ? { id: rootId.value, path: fileStore.rootPath }
      : currentShowPath.value[currentShowPath.value.length - 1];

  try {
    const params: any = { name: folderName };
    if (parentInfo?.id) params.parentId = parentInfo.id;
    if (parentInfo?.requestPath) params.parentPath = parentInfo.requestPath;

    const res = await fetchCreateFile(params);
    if (res.code === 0 || res.code === '0') {
      message.success('创建新文件夹成功');
    } else {
      message.error(res.msg || res.message || '创建文件夹失败');
    }
    fileStore.needRequestFuc();
    newFolderName.value = '';
    showAddFolder.value = false;
  } catch (error) {
    console.error('创建文件夹失败:', error);
    message.error('创建文件夹失败');
  }
}

function inputNewNameChange(e: any) {
  const value = e.target?.value || e;
  for (const char of forbiddenList) {
    if (value.includes(char)) {
      message.warning('文件、文件夹命名暂不支持"/""\\""*"');
      newFolderName.value = newFolderName.value.replace(char, '');
      break;
    }
  }
}

// 面包屑点击
function handleCrumbClick(index: number) {
  fileStore.setTarget({});
  fileStore.setCheckedList([]);
  const newPath = currentShowPath.value.slice(0, index + 1);
  fileStore.setCurrentShowPath(newPath);
  getFolderFiles(newPath[newPath.length - 1].id);
}

function handleRootClick() {
  fileStore.setTarget({});
  fileStore.setCurrentShowPath([]);
  fileStore.setCheckedList([]);
  allFileList.value = [];
  unReadDirList.value = [];
  firstGetFiles();
}

function handleEllipsisClick() {
  const index = currentShowPath.value.length - 4;
  handleCrumbClick(index >= 0 ? index : 0);
}

// 全选复选框
function handleCheckBoxClick(checked: boolean) {
  if (checked) {
    fileStore.setCheckedList([...sortedFileList.value]);
  } else {
    fileStore.setCheckedList([]);
  }
}

// 分享文件
async function handleGetSharedFiles() {
  listLoadingFlag.value = true;
  try {
    const res = await fetchGetMeShareFile();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = [];
      res.data.fileDatas.forEach((e: any) => {
        allFileList.value.push(e.fileManager);
      });
    } else {
      message.error(res.msg || res.message || '获取"我分享的文件"失败');
    }
  } catch (error) {
    console.error('获取我分享的文件失败:', error);
    message.error('获取"我分享的文件"失败');
  }
  fileStore.setCurrentShowPath([]);
  listLoadingFlag.value = false;
}

async function handleGetSharedToMe() {
  listLoadingFlag.value = true;
  try {
    const res = await fetchGetToMeShare();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = [];
      unReadDirList.value = [];
      res.data.fileDatas.forEach((e: any) => {
        allFileList.value.push(e.fileManager);
        if (e.shareFileType === 'dir') {
          unReadDirList.value.push(e);
        }
      });
      fileStore.setHasUnRead(res.data.hasUnRead);
    } else {
      message.error(res.msg || res.message || '获取"分享给我的文件"失败');
    }
  } catch (error) {
    console.error('获取分享给我的文件失败:', error);
    message.error('获取"分享给我的文件"失败');
  }
  fileStore.setCurrentShowPath([]);
  listLoadingFlag.value = false;
}

// 滚动条
function handleScrollShow() {
  if (timer.value) clearTimeout(timer.value);
  timer.value = setTimeout(() => {
    if (scrollBarStatus.value !== 'overlay') {
      scrollBarStatus.value = 'overlay';
    }
  }, 100);
}

function handleScrollHide() {
  if (timer.value) clearTimeout(timer.value);
  timer.value = setTimeout(() => {
    if (scrollBarStatus.value !== 'hidden') {
      scrollBarStatus.value = 'hidden';
    }
  }, 100);
}

// 日志
function handleShowLog(file: FileItem) {
  logShowFlag.value = true;
  fileStore.setTarget(file);
}

function handleHideLog() {
  logShowFlag.value = false;
}

// 权限
function handleShowAuthority() {
  authorityShowFlag.value = true;
}

function handleHideAuthority() {
  authorityShowFlag.value = false;
}

// 右键菜单
function handleContainerRightClick(e: MouseEvent) {
  fileStore.showcontextOtherMenu({
    pageX: e.pageX,
    pageY: e.pageY,
    view: { innerHeight: window.innerHeight, innerWidth: window.innerWidth }
  });
  fileStore.setTarget({});
}

function handleContainerLeftClick() {
  if (!listLoadingFlag.value) {
    fileStore.setTarget({});
  }
}

function hideContextMenu() {
  fileStore.hideContextMenu();
}

function viewFileClick() {
  fileStore.setTarget({});
}

// 分享
function showShareSelector() {
  shareModalShowFlag.value = true;
}

// 拖拽上传
function handleDrop(e: DragEvent) {
  e.preventDefault();
  const files = e.dataTransfer?.files;
  if (files && files.length > 0) {
    handleFileUpload({ file: files[0] });
  }
}

function handleDragOver(e: DragEvent) {
  e.preventDefault();
}

function handleFileUpload(file: { file: File }) {
  if (!currentPageAuth.value[4] && !currentPageAuth.value[5]) {
    message.warning('你无权上传文件，上传文件需要"创建"权限或拥有者权限');
    return;
  }

  const token = getSessionToken();
  const tokenValue = token ? JSON.parse(token).value : '';

  let path = '';
  let parentId = '';

  if (currentShowPath.value.length === 0) {
    path = fileStore.rootPath;
    parentId = String(rootId.value);
  } else {
    const parentInfo = currentShowPath.value[currentShowPath.value.length - 1];
    path = parentInfo.requestPath;
    parentId = String(parentInfo.id);
  }

  const formData = new FormData();
  formData.append('upfile', file.file);
  if (parentId) formData.append('parentId', parentId);
  formData.append('path', path);
  formData.append('type', 'normal');

  fetch('/api/fe/file_upload/direct', {
    method: 'POST',
    headers: {
      'Access-Token': tokenValue,
      userAccessToken: tokenValue
    },
    body: formData
  })
    .then(res => res.json())
    .then(res => {
      if (res.code === '0' || res.code === 0) {
        message.success('文件上传成功');
        setTimeout(() => refreshFileList(), 500);
      } else {
        message.error(res.msg || res.message || '上传失败');
      }
    })
    .catch(err => {
      console.error('文件上传失败:', err);
      message.error('文件上传请求失败');
    });
}

// 回收站
async function handleGetRecycler() {
  try {
    const res = await fetchGetRecycleList();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = res.data;
    } else {
      message.error(res.msg || res.message || '获取回收站失败');
    }
  } catch (error) {
    console.error('获取回收站失败:', error);
    message.error('获取回收站失败');
  }
}

function recyclerClear() {
  deleteConfirmFlag.value = true;
  delIdList.value = allFileList.value.map(e => e.id);
}

async function recycle() {
  listLoadingFlag.value = true;
  let fileId: (string | number)[] = [];

  if (checkedList.value.length > 0) {
    fileId = checkedList.value.map(e => e.id);
  } else {
    const currentTarget = target.value as FileItem;
    fileId = [currentTarget.id];
  }

  try {
    const res = await fetchRestoreRecycle({ fileId });
    if (res.code === 0 || res.code === '0') {
      message.success('文件已被还原');
    } else {
      message.error(res.msg || res.message || '还原失败');
    }
    fileStore.needRequestFuc();
  } catch (error) {
    console.error('还原文件失败:', error);
    message.error('还原失败');
  }
  listLoadingFlag.value = false;
}

function recyclerDelete() {
  deleteConfirmFlag.value = true;
  if (checkedList.value.length > 0) {
    delIdList.value = checkedList.value.map(e => e.id);
  } else {
    const currentTarget = target.value as FileItem;
    delIdList.value = [currentTarget.id];
  }
}

async function deleteRecycle(list: (string | number)[]) {
  listLoadingFlag.value = true;
  try {
    const res = await fetchDeleteRecycle({ fileId: list });
    if (res.code === 0 || res.code === '0') {
      message.success('文件已被彻底删除');
    } else {
      message.error(res.msg || res.message || '删除失败');
    }
    fileStore.needRequestFuc();
  } catch (error) {
    console.error('删除文件失败:', error);
    message.error('删除失败');
  }
  listLoadingFlag.value = false;
}

function deleteCancel() {
  deleteConfirmFlag.value = false;
  delIdList.value = [];
}

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
// 使用进度弹窗的删除确认
function confirmDelete() {
  deleteConfirmFlag.value = false;

  const filesToDelete = delIdList.value;
  if (filesToDelete.length === 0) return;

  // 获取要删除的文件路径
  const filePaths = filesToDelete
    .map((id: string | number) => {
      const file = allFileList.value.find(f => f.id === id);
      return file?.fileHref || String(id);
    })
    .filter(Boolean);

  // 显示进度弹窗
  deleteProgressVisible.value = true;
  deleteProgress.value = {
    total: filePaths.length,
    deleted: 0,
    failed: 0,
    isCompleted: false,
    hasError: false
  };

  // 执行批量删除
  smartDelete(filePaths, progress => {
    deleteProgress.value = progress;
  })
    .then(result => {
      if (result.success) {
        message.success(`成功删除 ${result.deletedCount} 个文件`);
      } else {
        message.warning(`删除完成，${result.failedCount} 个文件删除失败`);
      }
      fileStore.needRequestFuc();
    })
    .catch(error => {
      console.error('删除文件失败:', error);
      message.error('删除文件失败');
    });
}

// 处理删除进度弹窗关闭
function handleDeleteProgressClose() {
  deleteProgressVisible.value = false;
  // 重置进度状态
  deleteProgress.value = {
    total: 0,
    deleted: 0,
    failed: 0,
    isCompleted: false,
    hasError: false
  };
}

// 面包屑点击
function handleCompassClick(val: number) {
  if (val === 2) handleGetSharedFiles();
  else if (val === 3) handleGetSharedToMe();
  else if (val === 4) handleGetRecycler();
  else if (val === 5) getRecentlyList();
  else if (val === 6) getFileInCollect();
}

// 重新上传
function reupload() {
  reuploadFlag.value = !reuploadFlag.value;
}

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:重新上传功能】
// 重新上传：切换 reuploadFlag 后，watch 触发隐藏文件输入框点击，选择新文件后覆盖原文件
function handleReuploadFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  if (input.files && input.files.length > 0) {
    handleFileUpload({ file: input.files[0] });
  }
  // 重置 input，确保下次选择同一文件时仍能触发 change
  input.value = '';
  reuploadFlag.value = false;
}

// 监听重新上传标志，触发文件选择
watch(reuploadFlag, newVal => {
  if (newVal) {
    // 触发隐藏的文件输入框点击
    nextTick(() => {
      hiddenFileInputRef.value?.click();
    });
  }
});

// 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:复制文件夹Url和trueView】
// 复制到剪贴板辅助函数
function copyToClipboard(text: string) {
  const input = document.createElement('input');
  input.value = text;
  document.body.appendChild(input);
  input.select();
  document.execCommand('Copy');
  document.body.removeChild(input);
}

// 复制文件夹Url
function handleCopyFolderUrl() {
  const currentTarget = target.value as FileItem;
  const link = `${window.location.host}/file-library?fileId=${currentTarget.id}`;
  copyToClipboard(link);
  message.success('文件夹链接已复制到剪贴板');
}

// 查看真实路径
function trueView() {
  const currentTarget = target.value as FileItem;
  // 显示原始URL路径
  message.info(currentTarget.origUrl || currentTarget.fileHref);
  // 复制完整真实路径到剪贴板
  const realPath = `D:/data/jeespring/upload${currentTarget.fileHref}`;
  copyToClipboard(realPath);
}

// 编辑
async function onEdit() {
  const currentTarget = target.value as FileItem;
  const ext = currentTarget.fileShowName.toLowerCase();

  if (ext.endsWith('.doc') || ext.endsWith('.docx') || ext.endsWith('.xls') || ext.endsWith('.xlsx')) {
    // 20261025-chenweihua：OnlyOffice 启用时，编辑也统一走 OnlyOffice。
    // 【为什么不能直接换掉】原来的 tempOfficeEdit 是独立的老编辑器页；
    //   OnlyOffice 没启用时它仍然是可用的编辑入口，直接换掉等于把编辑功能删了。
    //   所以这里先问一次后台「OnlyOffice 现在能不能用」，能用才切过去。
    // 【为什么还要判可编辑类型】pdf 之类只能看不能改的格式不能进编辑通道。
    const onlyOfficeReady = await syncOnlyOfficeStatusFromBackend();
    if (onlyOfficeReady && isOnlyOfficeEditable(currentTarget.fileShowName)) {
      openFilePreview({
        fileId: currentTarget.id,
        fileName: currentTarget.fileShowName,
        mode: 'edit',
        title: '编辑文档'
      });
      return;
    }
    window.open(`/api/fe/tempOfficeEdit/open?fileUrl=${currentTarget.fileHref}&mode=edit`, '_blank');
  } else if (/\.(jpg|jpeg|png|gif|bmp|webp)$/.test(ext)) {
    window.open(`/api${currentTarget.fileHref}`, '_blank');
  }
}

// 文件夹日志
function dirLog() {
  dirLogDrawerShowFlag.value = true;
}

// 常用文件
async function handleCommonUse() {
  const currentTarget = target.value as FileItem;
  const type = currentTarget.commonUseType === 1 ? 2 : 1;
  try {
    const res = await fetchAddFileInCommonUse({ fileId: currentTarget.id, type });
    if (res.code === 0 || res.code === '0') {
      message.success('操作成功');
      getFileInCommonUse();
    }
  } catch (error) {
    console.error('操作失败:', error);
  }
}

// 收藏
async function handleCollect() {
  const currentTarget = target.value as FileItem;
  const type = currentTarget.collectType === 1 ? 2 : 1;
  try {
    const res = await fetchAddFileInCollect({ fileId: currentTarget.id, type });
    if (res.code === 0 || res.code === '0') {
      message.success('操作成功');
      fileStore.needRequestFuc();
      if (leftMenuKey.value === 6) {
        getFileInCollect();
      }
    }
  } catch (error) {
    console.error('收藏失败:', error);
  }
}

// 最近使用
async function getRecentlyList() {
  try {
    const res = await fetchGetFileUserRecently();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = res.data;
    } else {
      message.error(res.msg || res.message || '获取最近文件失败');
    }
  } catch (error) {
    console.error('获取最近文件失败:', error);
    message.error('获取最近文件失败');
  }
}

// 初始化系统配置
async function initOnlineForm() {
  try {
    const res = await fetchGetSystemConfig();
    if (res.code === 0 || res.code === '0') {
      const data = res.data?.[0];
      if (data) {
        onlineForm.value = {
          previewIp: data.previewIp,
          previewPost: data.previewPost,
          previewSource: data.previewSource
        };
      }
    }
  } catch (error) {
    console.error('获取系统配置失败:', error);
  }
}

// 获取常用文件
async function getFileInCommonUse() {
  try {
    const res = await fetchGetFileInCommonUse();
    if (res.code === 0 || res.code === '0') {
      commonUseList.value = res.data;
    }
  } catch (error) {
    console.error('获取常用文件失败:', error);
  }
}

// 获取收藏文件
async function getFileInCollect() {
  try {
    const res = await fetchGetFileInCollect();
    if (res.code === 0 || res.code === '0') {
      allFileList.value = res.data;
    } else {
      message.error(res.msg || res.message || '获取收藏文件失败');
    }
  } catch (error) {
    console.error('获取收藏文件失败:', error);
    message.error('获取收藏文件失败');
  }
}

/**
 * 【对齐旧tr 旧tr/src/views/file/FileSelectorList.vue:搜索功能】
 * 搜索文件
 */
async function handleSearch(keyword: string) {
  if (!keyword || !keyword.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  listLoadingFlag.value = true;
  searchKeyword.value = keyword;

  try {
    const res = await fetchSearchFile({ keyWord: keyword });
    if (res.code === 0 || res.code === '0') {
      allFileList.value = res.data || [];
      if (allFileList.value.length === 0) {
        message.info('未找到匹配的文件');
      } else {
        message.success(`找到 ${allFileList.value.length} 个匹配的文件`);
      }
    } else {
      message.error(res.msg || res.message || '搜索文件失败');
    }
  } catch (error) {
    console.error('搜索文件失败:', error);
    message.error('搜索文件失败');
  } finally {
    listLoadingFlag.value = false;
  }
}

// 编辑在线文档
function handleUpdateUeditor(file: FileItem) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 实现编辑在线文档功能
}

/**
 * 把后端保存的 Excel 筛选规则（URI 编码的 JSON）转换成 createLinkFile 的入参
 *
 * filterMode 为 column 的进 filterList（按列过滤），为 cell 的进 setValList（按单元格取值）；
 * 取值优先固定值，其次表达式，最后回退为「文件!表!单元格」的引用串。
 */
function buildXlsFilterPayload(rule: any): CreateLinkFileParams {
  const filterList: CreateLinkFileParams['filterList'] = [];
  const setValList: CreateLinkFileParams['setValList'] = [];

  rule.filter.forEach((e: any) => {
    const value = e.fixedVal || e.expression || `${e.fileId}!${e.sheetName}!${e.cell}`;
    if (e.filterMode === 'column') {
      filterList.push({ column: e.modeVal, value });
    } else if (e.filterMode === 'cell') {
      setValList.push({ cell: e.modeVal, value });
    }
  });

  return {
    fileId: rule.file.fileId,
    sheetName: rule.file.sheetName,
    startColumn: rule.file.startColumn,
    endColumn: rule.file.endColumn,
    openFileType: rule.file.openFileType,
    filterList,
    setValList
  };
}

/** 筛选阅读接口的业务信封（后端统一返回 code + message/msg + data） */
type XlsEnvelope<T> = { code: string | number; message?: string; msg?: string; data?: T };

/**
 * 取出筛选阅读接口的业务数据
 *
 * 20261110-chenweihua：service 用的是 flat 请求，业务信封在 res.data 里
 * （原代码直接读 res.code，恒为 undefined，永远走失败分支）。该服务历史上有 0 与 200
 * 两种成功码，这里都认；失败时统一弹 tip（附带后端消息）并返回 null，调用方直接 return。
 */
function takeXlsData<T>(res: { data?: XlsEnvelope<T>; error: unknown }, tip: string): T | null {
  const envelope = res.data;
  if (res.error || !envelope) {
    message.error(tip);
    return null;
  }
  const code = Number(envelope.code);
  if (code !== 0 && code !== 200) {
    message.error(`${tip}，${envelope.message || envelope.msg || '服务无响应'}`);
    return null;
  }
  return envelope.data ?? null;
}

// Excel筛选规则
async function handleOpenXls(id: string | number) {
  listLoadingFlag.value = true;
  try {
    const fallbackName = (target.value as FileItem)?.fileShowName || '文件';

    const ruleData = takeXlsData(await fetchUserFileFilteringRule(id), '请求个人筛选权限信息出错');
    if (!ruleData) return;
    if (!ruleData.fileUrl) {
      message.error('该文件暂无可预览地址');
      return;
    }

    // 无筛选规则：直接预览原文件
    if (!ruleData.filteringRule) {
      openFilePreview({ fileName: ruleData.fileName || fallbackName, fileHref: ruleData.fileUrl });
      return;
    }

    // 有筛选规则：先按规则生成筛选后的文件，再交给统一预览
    const payload = buildXlsFilterPayload(JSON.parse(decodeURI(ruleData.filteringRule)));
    const created = takeXlsData(await fetchCreateLinkFile(payload), '生成筛选文件失败');
    if (!created?.fileUrl) {
      message.error('生成筛选文件失败');
      return;
    }
    openFilePreview({ fileName: created.fileName || fallbackName, fileHref: created.fileUrl });
  } catch (error) {
    message.error('打开筛选文件失败');
    console.error('Excel筛选规则错误:', error);
  } finally {
    listLoadingFlag.value = false;
  }
}

// 属性编辑
function editAttribute() {
  // TODO: 实现属性编辑功能
}

// resize 处理
let resizeTimer: ReturnType<typeof setTimeout> | null = null;
const resizeHandler = () => {
  if (resizeTimer) clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    // 触发重新渲染
  }, 150);
};

// 监听
watch(needRequest, () => {
  if (currentShowPath.value.length === 0 && leftMenuKey.value === 0) {
    firstGetFiles();
  } else if (leftMenuKey.value === 0) {
    getFolderFiles(currentShowPath.value[currentShowPath.value.length - 1].id);
  } else if (leftMenuKey.value === 2) {
    handleGetSharedFiles();
  } else if (leftMenuKey.value === 3) {
    handleGetSharedToMe();
  } else if (leftMenuKey.value === 4) {
    handleGetRecycler();
  } else if (leftMenuKey.value === 5) {
    getRecentlyList();
  } else if (leftMenuKey.value === 6) {
    getFileInCollect();
  }
  fileStore.setCheckedList([]);
  fileStore.setTarget({});
});

watch(leftMenuKey, () => {
  fileStore.setCheckedList([]);
  fileStore.setTarget({});
  allFileList.value = [];

  if (leftMenuKey.value === 0) {
    firstGetFiles();
  } else if (leftMenuKey.value === 2) {
    handleGetSharedFiles();
  } else if (leftMenuKey.value === 3) {
    handleGetSharedToMe();
  } else if (leftMenuKey.value === 4) {
    handleGetRecycler();
  } else if (leftMenuKey.value === 5) {
    getRecentlyList();
  } else if (leftMenuKey.value === 6) {
    getFileInCollect();
  }
});

watch(leftReloadFlag, () => {
  if (leftReloadFlag.value) {
    if (leftMenuKey.value === 0) {
      firstGetFiles();
    } else if (leftMenuKey.value === 2) {
      handleGetSharedFiles();
    } else if (leftMenuKey.value === 3) {
      handleGetSharedToMe();
    } else if (leftMenuKey.value === 4) {
      handleGetRecycler();
    } else if (leftMenuKey.value === 5) {
      getRecentlyList();
    } else if (leftMenuKey.value === 6) {
      getFileInCollect();
    }
  }
  fileStore.setCurrentShowPath([]);
  fileStore.setTarget({});
  fileStore.setCheckedList([]);
  fileStore.setLeftReloadFlag(false);
});

// 生命周期
onMounted(() => {
  // 从路由获取初始显示类型
  const showTypeQuery = route.query.showType;
  if (showTypeQuery && typeof showTypeQuery === 'string') {
    fileStore.changeShowType(showTypeQuery as 'box' | 'list');
  }

  // 初始化系统配置（在线预览地址等）
  initOnlineForm();

  // 获取常用文件
  getFileInCommonUse();

  // 添加 resize 监听
  window.addEventListener('resize', resizeHandler);
});

onBeforeUnmount(() => {
  // 【对齐旧tr 旧tr/src/utils/sortWorker:Web Worker排序】 - 清理Worker实例
  if (sortWorkerInstance) {
    sortWorkerInstance.terminate();
    sortWorkerInstance = null;
  }

  // 清理
  if (resizeTimer) {
    clearTimeout(resizeTimer);
    resizeTimer = null;
  }
  window.removeEventListener('resize', resizeHandler);
});
</script>

<template>
  <NEl class="system-wrapper" @contextmenu.prevent @click="hideContextMenu">
    <NLayout has-sider class="layout-container">
      <!-- 左侧导航菜单 -->
      <NLayoutSider
        v-if="fileId === '-1' || fileId === ''"
        class="left-side"
        bordered
        :width="220"
        :native-scrollbar="false"
      >
        <LeftSideMenu
          class="navigation"
          :common-use-list="commonUseList"
          @get-into-folder="handleFolderDoubleClick"
          @view-file-click="viewFileClick"
        />
      </NLayoutSider>

      <!-- 主内容区域 -->
      <NLayout class="main-content">
        <div class="document-page-wrapper" :class="{ 'no-sider': fileId !== '-1' && fileId !== '' }">
          <!-- 顶部区域 -->
          <div class="compass">
            <!-- 工具栏 -->
            <DocumentHeader
              :current-page-auth="currentPageAuth"
              :reupload-flag="reuploadFlag"
              :left-menu-key="leftMenuKey"
              @add-folder="handleAddFolder"
              @show-log="handleShowLog"
              @show-authority="handleShowAuthority"
              @recycler-delete="recyclerDelete"
              @recycler-clear="recyclerClear"
              @recycle="recycle"
              @show-share-selector="showShareSelector"
              @refresh-file-list="refreshFileList"
              @search="handleSearch"
            />

            <!-- 面包屑和全选 -->
            <div class="compass-top">
              <!-- 全选复选框 -->
              <NCheckbox
                class="checkbox"
                :indeterminate="halfChecked"
                :disabled="!sortedFileList.length"
                :checked="checkedList.length === sortedFileList.length && checkedList.length !== 0"
                @update:checked="handleCheckBoxClick"
              >
                <span v-if="checkedList.length" class="checkbox-info">已选中{{ checkedList.length }}项</span>
                <span v-else>全选</span>
              </NCheckbox>

              <!-- 面包屑导航 -->
              <div v-if="leftMenuKey === 0 && fileId === '-1'" class="compass-name-container">
                <!-- 全部文件 -->
                <span v-if="currentShowPath.length === 0" class="compass-name root">全部文件</span>

                <!-- 路径长度小于4时 -->
                <template v-if="currentShowPath.length > 0 && currentShowPath.length < 4">
                  <span
                    class="compass-name"
                    role="button"
                    tabindex="0"
                    @click="handleRootClick"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    全部文件
                  </span>
                  <template v-for="(item, index) in currentShowPath" :key="item.id">
                    <span class="separator">/</span>
                    <span
                      class="compass-name"
                      :class="{ 'current-path': currentShowPath.length === index + 1 }"
                      :style="{ color: currentShowPath.length === index + 1 ? '#333' : '' }"
                      :title="item.name"
                      role="button"
                      tabindex="0"
                      @click="handleCrumbClick(index)"
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
                    >
                      {{ item.name }}
                    </span>
                  </template>
                </template>

                <!-- 路径长度大于3时（带省略号） -->
                <template v-else-if="currentShowPath.length >= 4">
                  <span
                    class="compass-name"
                    role="button"
                    tabindex="0"
                    @click="handleRootClick"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    全部文件
                  </span>
                  <span class="separator">/</span>
                  <span
                    class="compass-name ellipsis"
                    role="button"
                    tabindex="0"
                    @click="handleEllipsisClick"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    ......
                  </span>
                  <template v-for="(item, index) in currentShowPath.slice(-3)" :key="item.id">
                    <span class="separator">/</span>
                    <span
                      class="compass-name"
                      :class="{ 'current-path': index === 2 }"
                      :title="item.name"
                      role="button"
                      tabindex="0"
                      @click="handleCrumbClick(currentShowPath.length - 3 + index)"
                      @keydown.enter.prevent="$event.currentTarget?.click()"
                      @keydown.space.prevent="$event.currentTarget?.click()"
                    >
                      {{ item.name }}
                    </span>
                  </template>
                </template>
              </div>

              <!-- 分享页面面包屑 -->
              <div v-else-if="leftMenuKey === 2" class="compass-name-container">
                <span
                  class="compass-name root"
                  role="button"
                  tabindex="0"
                  @click="handleCompassClick(2)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  我分享的
                </span>
              </div>
              <div v-else-if="leftMenuKey === 3" class="compass-name-container">
                <span
                  class="compass-name root"
                  role="button"
                  tabindex="0"
                  @click="handleCompassClick(3)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  分享给我
                </span>
              </div>
              <div v-else-if="leftMenuKey === 4" class="compass-name-container">
                <span
                  class="compass-name root"
                  role="button"
                  tabindex="0"
                  @click="handleCompassClick(4)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  回收站
                </span>
              </div>
              <div v-else-if="leftMenuKey === 5" class="compass-name-container">
                <span
                  class="compass-name root"
                  role="button"
                  tabindex="0"
                  @click="handleCompassClick(5)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  最近使用
                </span>
              </div>
              <div v-else-if="leftMenuKey === 6" class="compass-name-container">
                <span
                  class="compass-name root"
                  role="button"
                  tabindex="0"
                  @click="handleCompassClick(6)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  我的收藏
                </span>
              </div>

              <!-- 右侧信息 -->
              <div class="compass-right">
                <SortTypeCpn />
                <NText depth="3" class="load-info">
                  <template v-if="listLoadingFlag">文件加载中...</template>
                  <template v-else>已全部加载，共{{ allFileList.length }}项</template>
                </NText>
                <ShowTypeCpn />
              </div>
            </div>
          </div>

          <!-- 列表模式头部 -->
          <div v-if="showType === 'list' && leftMenuKey === 4" class="title">
            <span class="name">名称</span>
            <span class="time">删除时间</span>
          </div>

          <!-- 加载状态 -->
          <div v-show="listLoadingFlag" class="loading-wrapper">
            <NSpin size="large" />
            <NText>加载中...</NText>
          </div>

          <!-- 内容区域 -->
          <div
            v-show="!listLoadingFlag && (allFileList.length > 0 || showAddFolder)"
            class="file-wrapper"
            @mouseover="handleScrollShow"
            @mouseleave="handleScrollHide"
            @drop.stop="handleDrop"
            @dragover.stop="handleDragOver"
            @contextmenu="handleContainerRightClick"
            @click="handleContainerLeftClick"
          >
            <!-- 平铺模式 -->
            <div v-if="showType === 'box'" class="file-container-box">
              <!-- 新建文件夹 -->
              <div v-show="showAddFolder" class="file-box">
                <div class="pic-box">
                  <img :src="folderIcon" class="file-box-pic" alt="文件夹图标" />
                </div>
                <div class="file-box-name">
                  <NInput
                    ref="newFolderInputRef"
                    v-model:value="newFolderName"
                    placeholder="请输入文件夹名称"
                    @blur="addFolderInputBlur"
                    @keyup.enter="addFolderInputEnter"
                    @change="inputNewNameChange"
                  />
                </div>
              </div>

              <!-- 【对齐旧tr 旧tr/src/components/File/DocumentPage/VirtualList.vue:虚拟滚动】 -->
              <!-- 虚拟滚动模式：文件数量超过500时启用 -->
              <VirtualList
                v-if="useVirtualScroll"
                :list-data="sortedFileList"
                view-type="box"
                :cols="5"
                :item-height="120"
                :buffer-size="5"
                class="file-virtual-list"
                @get-into-folder="handleFolderDoubleClick"
                @show-log="handleShowLog"
              />

              <!-- 普通渲染模式 -->
              <template v-else>
                <FileBox
                  v-for="file in sortedFileList"
                  :key="String(file.id)"
                  :file="file"
                  :online-form="onlineForm"
                  @open-xls="handleOpenXls"
                  @get-into-folder="handleFolderDoubleClick"
                  @input-new-name-enter="inputNewNameEnter"
                  @show-log="handleShowLog"
                  @updade-ueditor="handleUpdateUeditor"
                />
              </template>
            </div>

            <!-- 列表模式 -->
            <div v-if="showType === 'list'" class="file-container-list">
              <!-- 新建文件夹 -->
              <div v-show="showAddFolder" class="file-list">
                <img :src="folderIcon" class="file-list-pic" alt="文件夹图标" />
                <div class="file-list-name">
                  <NInput
                    ref="newFolderInputRef"
                    v-model:value="newFolderName"
                    placeholder="请输入文件夹名称"
                    @blur="addFolderInputBlur"
                    @keyup.enter="addFolderInputEnter"
                    @change="inputNewNameChange"
                  />
                </div>
              </div>

              <!-- 【对齐旧tr 旧tr/src/components/File/DocumentPage/VirtualList.vue:虚拟滚动】 -->
              <!-- 虚拟滚动模式：文件数量超过500时启用 -->
              <VirtualList
                v-if="useVirtualScroll"
                :list-data="sortedFileList"
                view-type="list"
                :item-height="40"
                :buffer-size="5"
                class="file-virtual-list"
                @get-into-folder="handleFolderDoubleClick"
                @show-log="handleShowLog"
              />

              <!-- 普通渲染模式 -->
              <template v-else>
                <FileList
                  v-for="file in sortedFileList"
                  :key="String(file.id)"
                  :file="file"
                  :online-form="onlineForm"
                  class="sorted-file"
                  @open-xls="handleOpenXls"
                  @get-into-folder="handleFolderDoubleClick"
                  @input-new-name-enter="inputNewNameEnter"
                  @show-log="handleShowLog"
                  @updade-ueditor="handleUpdateUeditor"
                />
              </template>
            </div>
          </div>

          <!-- 空数据提示 -->
          <NEmpty
            v-show="!listLoadingFlag && allFileList.length === 0 && !showAddFolder"
            description="暂无数据"
            class="empty"
          />

          <!-- 右键菜单 - 文件 -->
          <ContextMenu
            v-if="contextMenuShow"
            :target="target"
            @show-log="handleShowLog"
            @show-authority="handleShowAuthority"
            @recycler-delete="recyclerDelete"
            @recycler-clear="recyclerClear"
            @recycle="recycle"
            @reupload="reupload"
            @true-view="trueView"
            @dir-log="dirLog"
            @show-share-selector="showShareSelector"
            @on-edit="onEdit"
            @edit-attribute="editAttribute"
            @common-use="handleCommonUse"
            @collect="handleCollect"
            @copy-folder-url="handleCopyFolderUrl"
          />

          <!-- 右键菜单 - 非文件区域 -->
          <ContextNotOnFile
            v-if="contextOtherMenuShow"
            @add-folder="handleAddFolder"
            @recycler-clear="recyclerClear"
            @recycle="recycle"
            @dir-log="dirLog"
          />

          <!-- 操作日志抽屉 -->
          <NDrawer v-model:show="logShowFlag" :width="839" placement="right" :close-on-esc="false">
            <LogCpn v-if="logShowFlag" />
          </NDrawer>

          <!-- 文件夹日志抽屉 -->
          <NDrawer v-model:show="dirLogDrawerShowFlag" :width="532" placement="right" :close-on-esc="false">
            <DirLogCpn v-if="dirLogDrawerShowFlag" />
          </NDrawer>

          <!-- 修改权限抽屉 -->
          <NDrawer v-model:show="authorityShowFlag" :width="670" placement="right" :close-on-esc="false">
            <AuthorityCpn v-if="authorityShowFlag" />
          </NDrawer>

          <!-- 分享设置弹窗 -->
          <NModal
            v-model:show="shareModalShowFlag"
            preset="card"
            title="设置文件分享"
            :style="{ width: '600px' }"
            :mask-closable="false"
          >
            <ShareCpn />
            <template #footer>
              <NButton @click="shareModalShowFlag = false">关闭</NButton>
            </template>
          </NModal>

          <!-- 确认删除弹窗 -->
          <NModal v-model:show="deleteConfirmFlag" preset="card" title="删除文件" :style="{ width: '400px' }">
            <NSpace vertical>
              <NText>确定要完全删除这 {{ delIdList.length }} 项文件？</NText>
              <NText depth="3">
                如果目标为文件夹，此操作将删除该目录下所有文件（包含之前已经删除并放入回收站的文件），
              </NText>
              <NText depth="3">点击确认后，将真实删除这些文件，日后无法恢复</NText>
            </NSpace>
            <template #footer>
              <NSpace justify="end">
                <NButton @click="deleteCancel">取消</NButton>
                <NButton type="error" @click="confirmDelete">确认删除</NButton>
              </NSpace>
            </template>
          </NModal>

          <!-- 【对齐旧tr 旧tr/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】 -->
          <!-- 删除进度弹窗 -->
          <DeleteProgressModal
            :visible="deleteProgressVisible"
            :total-count="deleteProgress.total"
            :deleted-count="deleteProgress.deleted"
            :failed-count="deleteProgress.failed"
            :is-completed="deleteProgress.isCompleted"
            :has-error="deleteProgress.hasError"
            @close="handleDeleteProgressClose"
          />

          <!-- 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:重新上传功能】 -->
          <!-- 隐藏的文件选择输入框，用于重新上传时触发 -->
          <input ref="hiddenFileInputRef" type="file" style="display: none" @change="handleReuploadFileChange" />
        </div>
      </NLayout>
    </NLayout>
  </NEl>
</template>

<style scoped>
.system-wrapper {
  width: 100%;
  height: 100%;
}

.layout-container {
  height: 100%;
}

.left-side {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 10px;
}

.main-content {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.document-page-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  margin-left: 16px;
}

.document-page-wrapper.no-sider {
  margin-left: 0;
}

/* 面包屑区域 */
.compass {
  padding: 6px 12px;
  border-bottom: 1px solid #e5e7eb;
  background: #f9fafb;
}

.compass-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.compass-name-container {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.02);
  max-width: calc(100% - 400px);
  overflow: hidden;
}

.compass-name {
  font-size: 13px;
  color: #2563eb;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compass-name.root {
  color: #111827;
  font-weight: 500;
}

.compass-name:hover {
  text-decoration: underline;
}

.compass-name.current-path {
  color: #333;
  font-size: 14px;
}

.compass-name.ellipsis {
  color: #06a7ff;
}

.separator {
  margin: 0 4px;
  color: #999;
}

.compass-right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.load-info {
  font-size: 12px;
}

/* 列表模式头部 */
.title {
  display: flex;
  font-weight: 500;
  color: #494d5a;
  padding: 10px 20px 10px 50px;
  border-bottom: 1px solid rgba(240, 242, 245, 1);
}

.title .name {
  flex-grow: 1;
}

.title .time {
  width: 150px;
  text-align: center;
  flex-shrink: 0;
}

/* 加载状态 */
.loading-wrapper {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 12px;
  flex-grow: 1;
  padding: 40px;
}

/* 文件列表容器 */
.file-wrapper {
  overflow-y: auto;
  overflow-x: hidden;
  flex-grow: 1;
  padding: 10px;
}

.file-wrapper::-webkit-scrollbar {
  width: 4px;
}

.file-wrapper::-webkit-scrollbar-thumb {
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.2);
}

.file-wrapper::-webkit-scrollbar-track {
  border-radius: 0;
  background: rgba(0, 0, 0, 0.1);
}

/* 平铺模式 */
.file-container-box {
  display: flex;
  flex-wrap: wrap;
  flex-direction: row;
  align-content: flex-start;
}

/* 虚拟列表容器 */
.file-virtual-list {
  width: 100%;
}

/* 列表模式 */
.file-container-list {
  display: flex;
  flex-direction: column;
}

.sorted-file:hover {
  cursor: pointer;
  background-color: #e6f7ff;
}

/* 新建文件夹 */
.file-box {
  display: flex;
  flex-direction: column;
  width: 90px;
  height: 120px;
  margin-bottom: 10px;
  padding: 5px;
  align-items: center;
  user-select: none;
}

.pic-box {
  height: 64px;
  width: 64px;
  display: flex;
  align-items: center;
  justify-content: space-around;
}

.file-box-pic {
  max-height: 64px;
  max-width: 64px;
}

.file-box-name {
  text-align: center;
  width: 70px;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
}

.file-list {
  display: flex;
  flex-direction: row;
  align-items: center;
  user-select: none;
  margin: 5px 0px;
}

.file-list-pic {
  max-height: 20px;
  max-width: 32px;
  padding: 0 3px;
  margin-left: 30px;
  margin-right: 4px;
  flex-shrink: 0;
}

.file-list-name {
  flex-grow: 1;
  overflow: hidden;
  margin-right: 230px;
}

/* 空状态 */
.empty {
  margin-top: 40px;
}

/* 复选框 */
.checkbox {
  flex-shrink: 0;
}

.checkbox-info {
  font-size: 12px;
  color: #666;
}
</style>
