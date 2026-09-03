<script setup lang="tsx">
/**
 * 核心文件管理主页面
 * 整合左侧菜单、文件列表、上传、右键菜单等功能
 */
import { ref, computed, onMounted, watch } from 'vue';
import {
  NLayout,
  NLayoutSider,
  NLayoutContent,
  NButton,
  NIcon,
  NSpace,
  NInput,
  NInputGroup,
  NDropdown,
  NDropdownOption,
  NEmpty,
  NSpin,
  NText,
  NBreadcrumb,
  NBreadcrumbItem,
  NModal,
  NCheckbox,
  NTag,
  useMessage,
  useDialog
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  RefreshOutline,
  TrashOutline,
  CreateOutline,
  AddOutline,
  DownloadOutline
} from '@vicons/ionicons5';;;
import LeftSideMenu from './components/LeftSideMenu.vue';
import FileUploader from './components/FileUploader.vue';
import ContextMenu from './components/ContextMenu.vue';
import ShareModal from './components/ShareModal.vue';
import RecycleBin from '@/views/_business/file-library/file-library/document/components/RecycleBin.vue';
import RecentFiles from '@/views/_business/file-library/file-library/document/components/RecentFiles.vue';
import FavoriteFiles from '@/views/_business/file-library/file-library/document/components/FavoriteFiles.vue';
import {
  fetchGetRoot,
  fetchGetFileInfoById,
  fetchRename,
  fetchCreateFile,
  fetchDel,
  fetchGetRecycleList,
  fetchRestoreRecycle,
  fetchDeleteRecycle,
  fetchGetMeShareFile,
  fetchGetToMeShare,
  fetchGetFileUserRecently,
  fetchGetFileInCollect,
  fetchGetFileInCommonUse,
  fetchAddFileInCommonUse,
  fetchAddFileInCollect,
  fetchAddFileUserRecently
} from '@/service/api/file';
import type { FileItem, FileAuthRel, PathCrumbItem } from '@/types/api/file';
// 20260831-修复：本文件在 setup 中使用 useRoute / useRouter，但此前未从 'vue-router' 导入，
// 导致进入 /file/file/document 时抛 ReferenceError: useRoute is not defined，
// 组件 setup 直接抛错 -> 渲染出 undefined vnode -> 页面白屏。
import { useRouter, useRoute } from 'vue-router';

defineOptions({
  name: 'DocumentPage'
});

// 路由
const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// Props
interface Props {
  /** 初始文件ID */
  fileId?: string;
}

const props = defineProps<Props>();

// 状态
const loading = ref(false);
const fileList = ref<FileItem[]>([]);
const currentShowPath = ref<PathCrumbItem[]>([]);
const currentAuth = ref<FileAuthRel>({
  readAuth: true,
  downAuth: true,
  editAuth: true,
  delAuth: true,
  createAuth: true,
  ownerAuth: true,
  loggerAuth: true
});
const rootId = ref<string | number>('');
const rootPath = ref<string>('');

// 显示模式
const showType = ref<'box' | 'list'>('box');

// 排序类型
const sortType = ref<'按修改时间' | '按创建时间' | '按名字'>('按修改时间');
const sortOrder = ref<boolean>(true); // true-升序，false-降序

// 选中状态
const checkedList = ref<FileItem[]>([]);
const halfChecked = ref(false);

// 左侧菜单选中
const leftMenuKey = ref<string>('all-files');

// 搜索关键字
const searchKeyword = ref('');

// 新建文件夹
const showAddFolder = ref(false);
const newFolderName = ref('');
const newFolderInputRef = ref<HTMLInputElement | null>(null);

// 右键菜单
const contextMenuVisible = ref(false);
const contextMenuPosition = ref({ x: 0, y: 0 });
const contextMenuTarget = ref<FileItem | null>(null);

// 分享弹窗
const shareModalVisible = ref(false);
const shareFile = ref<FileItem | null>(null);

// 回收站弹窗
const recycleBinVisible = ref(false);

// 重命名
const renameModalVisible = ref(false);
const renameInput = ref('');

// 删除确认
const deleteConfirmVisible = ref(false);
const deleteIdList = ref<(string | number)[]>([]);

// 常用文件列表
const commonUseList = ref<FileItem[]>([]);

// 计算属性
const sortedFileList = computed(() => {
  let list = [...fileList.value];
  
  // 过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(f => 
      f.fileShowName.toLowerCase().includes(keyword)
    );
  }
  
  // 排序
  const isAsc = sortOrder.value;
  list.sort((a, b) => {
    switch (sortType.value) {
      case '按修改时间':
        return isAsc 
          ? new Date(a.updateDate).getTime() - new Date(b.updateDate).getTime()
          : new Date(b.updateDate).getTime() - new Date(a.updateDate).getTime();
      case '按创建时间':
        return isAsc
          ? new Date(a.createDate).getTime() - new Date(b.createDate).getTime()
          : new Date(b.createDate).getTime() - new Date(a.createDate).getTime();
      case '按名字':
        return isAsc
          ? a.fileShowName.localeCompare(b.fileShowName)
          : b.fileShowName.localeCompare(a.fileShowName);
      default:
        return 0;
    }
  });
  
  // 文件夹排在前面
  const dirs = list.filter(f => f.fileType === 'dir');
  const files = list.filter(f => f.fileType !== 'dir');
  return [...dirs, ...files];
});

// 表格列定义（列表模式）
const listColumns: DataTableColumns<FileItem> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '名称',
    key: 'fileShowName',
    render: (row) => (
      <div class="file-name-cell">
        <img src={getFileIcon(row)} class="file-icon" alt="" />
        <span>{row.fileShowName}</span>
      </div>
    )
  },
  {
    title: '大小',
    key: 'fileSize',
    width: 100,
    render: (row) => row.fileType === 'dir' ? '-' : formatFileSize(row.fileSize)
  },
  {
    title: '修改时间',
    key: 'updateDate',
    width: 180,
    render: (row) => formatDateTime(row.updateDate)
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: (row) => (
      <NSpace size="small">
        <NButton size="small" text onClick={() => handleFileDownload(row)}>
          <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
        </NButton>
        <NDropdown
          trigger="click"
          options={getFileActions(row)}
          onSelect={(key: string) => handleFileAction(key, row)}
        >
          <NButton size="small" text>
            <Icon icon="ion:-more-vertical-outline" aria-hidden="true" />
          </NButton>
        </NDropdown>
      </NSpace>
    )
  }
];

// 获取文件图标
function getFileIcon(file: FileItem): string {
  if (file.fileType === 'dir') return '/png/filesystem/wenjianjia.svg';
  
  const ext = file.fileShowName.split('.').pop()?.toLowerCase() || '';
  
  // 图片
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return '/png/filesystem/picture.png';
  }
  // Word
  if (['doc', 'docx'].includes(ext)) return '/png/filesystem/Word.png';
  // Excel
  if (['xls', 'xlsx', 'et'].includes(ext)) return '/png/filesystem/excel.png';
  // PPT
  if (['ppt', 'pptx'].includes(ext)) return '/png/filesystem/ppt.png';
  // PDF
  if (ext === 'pdf') return '/png/filesystem/PDF.png';
  // 压缩包
  if (['zip', 'rar', '7z'].includes(ext)) return '/png/filesystem/rar.png';
  // 视频
  if (['mp4', 'avi', 'mkv', 'mov'].includes(ext)) return '/png/filesystem/video2.png';
  // 音频
  if (['mp3', 'wav', 'flac'].includes(ext)) return '/png/filesystem/voice.png';
  // 文本
  if (['txt', 'md', 'log'].includes(ext)) return '/png/filesystem/txt.png';
  
  return '/png/filesystem/Unknow.png';
}

// 格式化文件大小
function formatFileSize(size: number): string {
  if (size >= 1024 * 1024 * 1024) {
    return (size / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }
  if (size >= 1024 * 1024) {
    return (size / (1024 * 1024)).toFixed(1) + ' MB';
  }
  if (size >= 1024) {
    return (size / 1024).toFixed(0) + ' KB';
  }
  return size + ' B';
}

// 格式化日期时间
function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}

// 获取文件操作菜单
function getFileActions(file: FileItem): NDropdownOption[] {
  return [
    { label: '重命名', key: 'rename', icon: () => <NIcon aria-hidden="true"><CreateOutline /></NIcon> },
    { label: '分享', key: 'share', icon: () => <Icon icon="ion:-share-outline" aria-hidden="true" /> },
    { label: '删除', key: 'delete', icon: () => <NIcon aria-hidden="true"><TrashOutline /></NIcon> }
  ];
}

// 加载根目录
async function loadRootFiles() {
  loading.value = true;
  try {
    const res = await fetchGetRoot();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data.fileDatas || [];
      rootId.value = res.data.rootId;
      rootPath.value = res.data.rootPath;
      currentAuth.value = res.data.authRel || currentAuth.value;
      currentShowPath.value = [];
    } else {
      message.error(res.message || res.msg || '加载文件列表失败');
    }
  } catch (error) {
    console.error('加载文件列表失败:', error);
    message.error('加载文件列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载文件夹内容
async function loadFolderFiles(folderId: string | number) {
  loading.value = true;
  try {
    const res = await fetchGetFileInfoById({ fileId: folderId });
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data.fileDatas || [];
      currentAuth.value = res.data.authRel || currentAuth.value;
      // 更新面包屑
      const parents = res.data.allParents || [];
      currentShowPath.value = parents.map((p: any) => ({
        id: p.id,
        name: p.fileShowName,
        requestPath: p.fileHref
      }));
    } else {
      message.error(res.message || res.msg || '加载文件夹失败');
    }
  } catch (error) {
    console.error('加载文件夹失败:', error);
    message.error('加载文件夹失败');
  } finally {
    loading.value = false;
  }
}

// 刷新文件列表
function refreshFileList() {
  if (currentShowPath.value.length === 0) {
    loadRootFiles();
  } else {
    const lastFolder = currentShowPath.value[currentShowPath.value.length - 1];
    loadFolderFiles(lastFolder.id);
  }
}

// 处理左侧菜单切换
function handleMenuChange(key: string) {
  leftMenuKey.value = key;
  checkedList.value = [];
  
  switch (key) {
    case 'all-files':
      loadRootFiles();
      break;
    case 'shared-by-me':
      loadSharedByMe();
      break;
    case 'shared-to-me':
      loadSharedToMe();
      break;
    case 'recycle-bin':
      recycleBinVisible.value = true;
      break;
    case 'recent-files':
      loadRecentFiles();
      break;
    case 'favorite-files':
      loadFavoriteFiles();
      break;
  }
}

// 加载我分享的文件
async function loadSharedByMe() {
  loading.value = true;
  try {
    const res = await fetchGetMeShareFile();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data.fileDatas.map((item: any) => item.fileManager) || [];
    }
  } catch (error) {
    console.error('加载我分享的文件失败:', error);
  } finally {
    loading.value = false;
  }
}

// 加载分享给我的文件
async function loadSharedToMe() {
  loading.value = true;
  try {
    const res = await fetchGetToMeShare();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data.fileDatas.map((item: any) => item.fileManager) || [];
    }
  } catch (error) {
    console.error('加载分享给我的文件失败:', error);
  } finally {
    loading.value = false;
  }
}

// 加载最近文件
async function loadRecentFiles() {
  loading.value = true;
  try {
    const res = await fetchGetFileUserRecently();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载最近文件失败:', error);
  } finally {
    loading.value = false;
  }
}

// 加载收藏文件
async function loadFavoriteFiles() {
  loading.value = true;
  try {
    const res = await fetchGetFileInCollect();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      fileList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载收藏文件失败:', error);
  } finally {
    loading.value = false;
  }
}

// 加载常用文件
async function loadCommonUseFiles() {
  try {
    const res = await fetchGetFileInCommonUse();
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      commonUseList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载常用文件失败:', error);
  }
}

// 双击进入文件夹
function handleFolderDoubleClick(file: FileItem) {
  if (file.fileType === 'dir') {
    loadFolderFiles(file.id);
  } else {
    // 打开文件预览
    window.open(`/file-library/preview?fileId=${file.id}`, '_blank');
    // 记录最近使用
    fetchAddFileUserRecently({ fileId: file.id });
  }
}

// 点击面包屑
function handleBreadcrumbClick(index: number) {
  if (index < 0) {
    // 返回根目录
    loadRootFiles();
  } else {
    const folder = currentShowPath.value[index];
    loadFolderFiles(folder.id);
  }
}

// 新建文件夹
function handleAddFolder() {
  showAddFolder.value = true;
  nextTick(() => {
    newFolderInputRef.value?.focus();
  });
}

// 确认新建文件夹
async function confirmAddFolder() {
  const name = newFolderName.value.trim();
  if (!name) {
    message.warning('文件夹名称不能为空');
    return;
  }
  
  try {
    const parentId = currentShowPath.value.length > 0 
      ? currentShowPath.value[currentShowPath.value.length - 1].id 
      : rootId.value;
    
    const res = await fetchCreateFile({ 
      name,
      parentId: parentId || undefined,
      parentPath: currentShowPath.value.length > 0 
        ? currentShowPath.value[currentShowPath.value.length - 1].requestPath 
        : rootPath.value
    });
    
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      message.success('创建文件夹成功');
      refreshFileList();
    } else {
      message.error(res.message || res.msg || '创建失败');
    }
  } catch (error) {
    console.error('创建文件夹失败:', error);
    message.error('创建文件夹失败');
  }
  
  showAddFolder.value = false;
  newFolderName.value = '';
}

// 取消新建文件夹
function cancelAddFolder() {
  showAddFolder.value = false;
  newFolderName.value = '';
}

// 文件操作
function handleFileAction(key: string, file: FileItem) {
  switch (key) {
    case 'rename':
      handleRename(file);
      break;
    case 'share':
      handleShare(file);
      break;
    case 'delete':
      handleDelete([file]);
      break;
    case 'download':
      handleFileDownload(file);
      break;
  }
}

// 重命名
function handleRename(file: FileItem) {
  contextMenuTarget.value = file;
  const nameParts = file.fileShowName.split('.');
  if (file.fileType === 'dir') {
    renameInput.value = file.fileShowName;
  } else {
    nameParts.pop();
    renameInput.value = nameParts.join('.');
  }
  renameModalVisible.value = true;
}

// 确认重命名
async function confirmRename() {
  if (!contextMenuTarget.value || !renameInput.value.trim()) return;
  
  try {
    const res = await fetchRename({
      fileId: contextMenuTarget.value.id,
      newName: renameInput.value.trim()
    });
    
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      message.success('重命名成功');
      refreshFileList();
    } else {
      message.error(res.message || res.msg || '重命名失败');
    }
  } catch (error) {
    console.error('重命名失败:', error);
    message.error('重命名失败');
  }
  
  renameModalVisible.value = false;
  renameInput.value = '';
  contextMenuTarget.value = null;
}

// 分享
function handleShare(file: FileItem) {
  shareFile.value = file;
  shareModalVisible.value = true;
}

// 删除
function handleDelete(files: FileItem[]) {
  deleteIdList.value = files.map(f => f.id);
  deleteConfirmVisible.value = true;
}

// 确认删除
async function confirmDelete() {
  try {
    const res = await fetchDel({ 
      path: deleteIdList.value.map(id => String(id)) 
    });
    
    if (res.code === 0 || res.code === '0' || res.code === 200 || res.code === '200' || res.code == null) {
      message.success('文件已移入回收站');
      refreshFileList();
    } else {
      message.error(res.message || res.msg || '删除失败');
    }
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
  
  deleteConfirmVisible.value = false;
  deleteIdList.value = [];
}

// 下载文件
function handleFileDownload(file: FileItem) {
  const url = `/api${file.fileHref}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileShowName;
  link.click();
}

// 右键菜单
function handleContextMenu(e: MouseEvent, file: FileItem) {
  e.preventDefault();
  contextMenuTarget.value = file;
  contextMenuPosition.value = { x: e.clientX, y: e.clientY };
  contextMenuVisible.value = true;
}

// 关闭右键菜单
function closeContextMenu() {
  contextMenuVisible.value = false;
}

// 排序切换
function handleSortChange(type: '按修改时间' | '按创建时间' | '按名字') {
  if (sortType.value === type) {
    sortOrder.value = !sortOrder.value;
  } else {
    sortType.value = type;
    sortOrder.value = true;
  }
}

// 全选切换
function handleCheckAll(checked: boolean) {
  if (checked) {
    checkedList.value = [...sortedFileList.value];
  } else {
    checkedList.value = [];
  }
}

// 监听路由参数
watch(() => props.fileId, (newVal) => {
  if (newVal) {
    loadFolderFiles(newVal);
  }
}, { immediate: true });

// 生命周期
onMounted(() => {
  loadRootFiles();
  loadCommonUseFiles();
});
</script>

<template>
  <NLayout has-sider class="document-page">
    <!-- 左侧菜单 -->
    <NLayoutSider
      v-if="leftMenuKey === 'all-files'"
      :width="200"
      :collapsed-width="64"
      :native-scrollbar="false"
      bordered
      class="left-sider"
    >
      <LeftSideMenu
        :commonUseList="commonUseList"
        @menu-change="handleMenuChange"
        @getIntoFolder="loadFolderFiles"
        @click="refreshFileList"
      />
    </NLayoutSider>

    <!-- 主内容区 -->
    <NLayoutContent class="main-content">
      <div class="content-wrapper">
        <!-- 工具栏 -->
        <div class="toolbar">
          <NSpace align="center">
            <!-- 新建文件夹 -->
            <NButton
              v-if="leftMenuKey === 'all-files' && currentAuth.createAuth"
              type="primary"
              size="small"
              @click="handleAddFolder"
            >
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              新建文件夹
            </NButton>

            <!-- 上传组件 -->
            <FileUploader
              v-if="leftMenuKey === 'all-files' && currentAuth.createAuth"
              :parentId="currentShowPath.length > 0 ? currentShowPath[currentShowPath.length - 1].id : rootId"
              :path="currentShowPath.length > 0 ? currentShowPath[currentShowPath.length - 1].requestPath : rootPath"
              text="上传"
              :showButton="true"
              :showUploadList="false"
              @success="refreshFileList"
            />

            <!-- 刷新 -->
            <NButton size="small" @click="refreshFileList">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
            </NButton>

            <!-- 回收站 -->
            <NButton 
              v-if="leftMenuKey === 'all-files'" 
              size="small" 
              @click="recycleBinVisible = true"
            >
              <template #icon>
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </template>
              回收站
            </NButton>
          </NSpace>

          <!-- 搜索框 -->
          <NInputGroup style="width: 200px;">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索文件..."
              clearable
              size="small"
            >
              <template #prefix>
                <Icon icon="ion:-search" aria-hidden="true" />
              </template>
            </NInput>
          </NInputGroup>
        </div>

        <!-- 面包屑 -->
        <div v-if="leftMenuKey === 'all-files'" class="breadcrumb-wrapper">
          <NBreadcrumb>
            <NBreadcrumbItem @click="handleBreadcrumbClick(-1)">
              全部文件
            </NBreadcrumbItem>
            <NBreadcrumbItem
              v-for="(item, index) in currentShowPath"
              :key="item.id"
              @click="handleBreadcrumbClick(index)"
            >
              <span :class="{ 'current-crumb': index === currentShowPath.length - 1 }">
                {{ item.name }}
              </span>
            </NBreadcrumbItem>
          </NBreadcrumb>
          
          <div class="file-count">
            共 {{ sortedFileList.length }} 项
          </div>
        </div>

        <!-- 特殊页面 -->
        <template v-if="leftMenuKey === 'recent-files'">
          <RecentFiles @view="handleFolderDoubleClick" />
        </template>
        
        <template v-else-if="leftMenuKey === 'favorite-files'">
          <FavoriteFiles @view="handleFolderDoubleClick" />
        </template>

        <!-- 文件列表 -->
        <template v-else>
          <!-- 列表模式 -->
          <div v-if="showType === 'list'" class="file-list-container">
            <NDataTable
              :columns="listColumns"
              :data="sortedFileList"
              :loading="loading"
              :row-key="(row: FileItem) => row.id"
              :row-props="(row: FileItem) => ({
                onDblclick: () => handleFolderDoubleClick(row),
                onContextmenu: (e: MouseEvent) => handleContextMenu(e, row)
              })"
              :pagination="false"
              :bordered="false"
            />
          </div>

          <!-- 网格模式 -->
          <div v-else class="file-grid-container">
            <!-- 新建文件夹 -->
            <div
              v-if="showAddFolder"
              class="file-grid-item new-folder"
            >
              <img :src="'/png/filesystem/wenjianjia.svg'" class="file-icon" alt="" />
              <input
                ref="newFolderInputRef"
                v-model="newFolderName"
                class="folder-name-input"
                placeholder="文件夹名称"
                @keyup.enter="confirmAddFolder"
                @blur="cancelAddFolder"
              />
            </div>

            <!-- 文件列表 -->
            <div
              v-for="file in sortedFileList"
              :key="file.id"
              class="file-grid-item"
              :class="{ 'is-selected': checkedList.some(f => f.id === file.id) }"
              @dblclick="handleFolderDoubleClick(file)"
              @contextmenu.prevent="handleContextMenu($event, file)"
              @click.ctrl="() => {}"
            >
              <img :src="getFileIcon(file)" class="file-icon" alt="" />
              <div class="file-name" :title="file.fileShowName">
                {{ file.fileShowName }}
              </div>
            </div>

            <!-- 空状态 -->
            <NEmpty
              v-if="!loading && sortedFileList.length === 0 && !showAddFolder"
              description="暂无文件"
              class="empty-state"
            />
          </div>

          <!-- 加载状态 -->
          <NSpin v-if="loading" class="loading-state" />
        </template>
      </div>
    </NLayoutContent>

    <!-- 分享弹窗 -->
    <ShareModal
      :visible="shareModalVisible"
      :file="shareFile"
      @update:visible="shareModalVisible = $event"
      @success="refreshFileList"
    />

    <!-- 回收站弹窗 -->
    <RecycleBin
      :visible="recycleBinVisible"
      @update:visible="recycleBinVisible = $event"
      @restore="refreshFileList"
      @delete="refreshFileList"
      @clear="refreshFileList"
    />

    <!-- 重命名弹窗 -->
    <NModal
      v-model:show="renameModalVisible"
      preset="card"
      title="重命名"
      :style="{ width: '400px' }"
    >
      <NInput
        v-model:value="renameInput"
        placeholder="请输入新名称"
        @keyup.enter="confirmRename"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="renameModalVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmRename">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 删除确认弹窗 -->
    <NModal
      v-model:show="deleteConfirmVisible"
      preset="card"
      title="确认删除"
      :style="{ width: '400px' }"
    >
      <NText>确定要删除这 {{ deleteIdList.length }} 个文件吗？删除后文件将移入回收站。</NText>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="deleteConfirmVisible = false">取消</NButton>
          <NButton type="error" @click="confirmDelete">删除</NButton>
        </NSpace>
      </template>
    </NModal>
  </NLayout>
</template>

<style scoped lang="scss">
.document-page {
  height: 100%;
  
  .left-sider {
    background: rgb(var(--container-bg-color));
    border-radius: 12px;
  }
  
  .main-content {
    padding: 16px;
    
    .content-wrapper {
      height: 100%;
      display: flex;
      flex-direction: column;
      background: rgb(var(--container-bg-color));
      border-radius: 12px;
      padding: 16px;
      
      .toolbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 12px;
        border-bottom: 1px solid #f0f0f0;
      }
      
      .breadcrumb-wrapper {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 0;
        
        .file-count {
          color: #999;
          font-size: 13px;
        }
        
        .current-crumb {
          color: #333;
          font-weight: 500;
        }
      }
      
      .file-list-container {
        flex: 1;
        overflow: auto;
      }
      
      .file-grid-container {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
        gap: 16px;
        padding: 16px 0;
        overflow: auto;
        align-content: flex-start;
        
        .file-grid-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 16px 8px;
          border-radius: 8px;
          cursor: pointer;
          transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
          border: 2px solid transparent;
          
          &:hover {
            background: var(--hover-bg-color);
          }
          
          &.is-selected {
            background: #e8f4fd;
            border-color: #2080f0;
          }
          
          &.new-folder {
            border: 1px dashed #d9d9d9;
            background: var(--hover-bg-color);
            
            &:hover {
              border-color: #2080f0;
            }
            
            .folder-name-input {
              width: 100%;
              margin-top: 8px;
              padding: 4px 8px;
              border: 1px solid #d9d9d9;
              border-radius: 4px;
              text-align: center;
              font-size: 13px;
            }
          }
          
          .file-icon {
            width: 48px;
            height: 48px;
            object-fit: contain;
          }
          
          .file-name {
            margin-top: 8px;
            font-size: 13px;
            color: #333;
            text-align: center;
            width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
        
        .empty-state {
          grid-column: 1 / -1;
          padding: 48px 0;
        }
        
        .loading-state {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
        }
      }
    }
  }
}

.file-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  
  .file-icon {
    width: 24px;
    height: 24px;
    object-fit: contain;
  }
}
</style>
