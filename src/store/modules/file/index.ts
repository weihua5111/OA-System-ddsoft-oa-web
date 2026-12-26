/**
 * 文件管理系统 Store 模块
 * 从 trunk 的 Vuex 迁移到 soybean-master 的 Pinia
 * 用于管理文件系统的全局状态
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { FileItem, FileLogItem, LeftMenuKey, PathCrumbItem, ShowType, SortType } from '@/types/api/file';

/**
 * 右键聚焦时在文件项上临时挂的权限标志（由 authRel 拍平而来）。
 * 公共 FileItem 类型未声明这些运行时附加字段，在本 store 内以交叉类型补充，
 * 不修改 src/types/api/file.ts 公共类型。
 */
type FileItemWithAuthFlags = FileItem & {
  isReadAuth?: boolean;
  isDownAuth?: boolean;
  isEditAuth?: boolean;
  isDelAuth?: boolean;
  isCreateAuth?: boolean;
  isAdminAuth?: boolean;
  isReadLog?: boolean;
};

/** 文件右键菜单点击状态 */
interface ContextMenuClickStatus {
  pageX: number;
  pageY: number;
  view: {
    innerHeight: number;
    innerWidth: number;
  };
}

/** 文件系统 Store */
export const useFileStore = defineStore('file', () => {
  // 状态定义

  /** 页面刷新标识 */
  const needRequest = ref<boolean>(false);

  /** 当前目录文件面包屑列表 */
  const currentShowPath = ref<PathCrumbItem[]>([]);

  /** 右键菜单显示标识 */
  const contextMenuShow = ref<boolean>(false);

  /** 非文件区域右键菜单显示标识 */
  const contextOtherMenuShow = ref<boolean>(false);

  /** 右键菜单点击状态 */
  const contextMenuShowClickStatus = ref<ContextMenuClickStatus>({
    pageX: 0,
    pageY: 0,
    view: { innerHeight: 0, innerWidth: 0 }
  });

  /** 根目录地址 */
  const rootPath = ref<string>('');

  /** 复制文件列表 */
  const contextCopyTargetList = ref<FileItem[]>([]);

  /** 剪切文件列表 */
  const contextMoveTargetList = ref<FileItem[]>([]);

  /** 聚焦的目标文件 */
  const target = ref<FileItem | Record<string, never>>({});

  /** 文件重命名标识 */
  const fileChangeNameFlag = ref<boolean>(false);

  /** 文件排序方式 [排序类型, 升序降序] */
  const sortType = ref<[SortType, boolean]>(['按修改时间', false]);

  /** 文件展示方式 */
  const showType = ref<ShowType>('list');

  /** 选中的文件数组 */
  const checkedList = ref<FileItem[]>([]);

  /** 文件日志数组 */
  const logFiles = ref<FileLogItem[]>([]);

  /** 权限面板显示标识 */
  const authorityFlag = ref<boolean>(false);

  /** 左侧菜单当前选中index */
  const leftMenuKey = ref<LeftMenuKey>(0);

  /** "分享给我的"红点出现标识 */
  const hasUnRead = ref<string>('');

  /** 因左右键重命名触发的load标识 */
  const leftReloadFlag = ref<boolean>(false);

  // Getters

  /** 是否全选 */
  const isAllChecked = computed(() => {
    return checkedList.value.length > 0;
  });

  // Actions

  /** 调用页面刷新 */
  function needRequestFuc() {
    needRequest.value = !needRequest.value;
  }

  /** 设置当前目录文件面包屑列表 */
  function setCurrentShowPath(fullList: PathCrumbItem[]) {
    currentShowPath.value = fullList;
  }

  /** 设置右键菜单出现，并关闭非文件对象的右键菜单 */
  function showContexMenu(clickStatus: ContextMenuClickStatus) {
    setTimeout(() => {
      contextMenuShow.value = true;
      contextOtherMenuShow.value = false;
      contextMenuShowClickStatus.value = clickStatus;
    }, 100);
  }

  /** 设置非文件对象的右键菜单出现，并关闭右键菜单 */
  function showcontextOtherMenu(clickStatus: ContextMenuClickStatus) {
    setTimeout(() => {
      contextOtherMenuShow.value = true;
      contextMenuShow.value = false;
      contextMenuShowClickStatus.value = clickStatus;
    }, 100);
  }

  /** 隐藏所有右键菜单 */
  function hideContextMenu() {
    setTimeout(() => {
      contextMenuShow.value = false;
      contextOtherMenuShow.value = false;
    }, 100);
  }

  /** 设置根目录地址 */
  function setRootPath(desc: string) {
    rootPath.value = desc;
  }

  /** 设置复制文件的数组 */
  function setcontextCopyTargetList(target: FileItem[]) {
    contextCopyTargetList.value = target;
  }

  /** 设置剪切文件的数组 */
  function setcontextMoveTargetList(target: FileItem[]) {
    contextMoveTargetList.value = target;
  }

  /** 设置聚焦对象 */
  function setTarget(file: FileItem | Record<string, never>) {
    if (Object.keys(file).length > 0 && (file as FileItem).authRel) {
      const targetFile = file as FileItem;
      const newTarget = { ...targetFile } as FileItemWithAuthFlags;
      if (targetFile.authRel) {
        newTarget.isReadAuth = targetFile.authRel.readAuth;
        newTarget.isDownAuth = targetFile.authRel.downAuth;
        newTarget.isEditAuth = targetFile.authRel.editAuth;
        newTarget.isDelAuth = targetFile.authRel.delAuth;
        newTarget.isCreateAuth = targetFile.authRel.createAuth;
        newTarget.isAdminAuth = targetFile.authRel.ownerAuth;
        newTarget.isReadLog = targetFile.authRel.loggerAuth;
      }
      target.value = newTarget;
    } else {
      target.value = file;
    }
  }

  /** 设置重命名输入标识为真 */
  function setFileChangeNameFlagTrue() {
    fileChangeNameFlag.value = true;
  }

  /** 设置重命名输入标识为假 */
  function setFileChangeNameFlagFalse() {
    fileChangeNameFlag.value = false;
  }

  /** 修改排序方式 */
  function changeSortType(newType: [SortType, boolean]) {
    sortType.value = newType;
  }

  /** 修改展示方式 */
  function changeShowType(newType: ShowType) {
    showType.value = newType;
  }

  /** 设置选中文件数组 */
  function setCheckedList(list: FileItem[]) {
    checkedList.value = list;
  }

  /** 设置日志文件 */
  function setLogFiles(files: FileLogItem[]) {
    logFiles.value = files;
  }

  /** 修改切换权限侧边栏出现 */
  function changeAuthorityFlag() {
    authorityFlag.value = !authorityFlag.value;
  }

  /** 设置左侧选项key */
  function setLeftMenuKey(val: LeftMenuKey) {
    leftMenuKey.value = val;
  }

  /** 设置左侧目录中分享给我的是否有未读标识 */
  function setHasUnRead(val: string) {
    hasUnRead.value = val;
  }

  /** 设置因左右键重命名触发的load标识 */
  function setLeftReloadFlag(val: boolean) {
    leftReloadFlag.value = val;
  }

  /** 重置状态 */
  function resetState() {
    currentShowPath.value = [];
    target.value = {};
    checkedList.value = [];
    contextMenuShow.value = false;
    contextOtherMenuShow.value = false;
  }

  return {
    // 状态
    needRequest,
    currentShowPath,
    contextMenuShow,
    contextOtherMenuShow,
    contextMenuShowClickStatus,
    rootPath,
    contextCopyTargetList,
    contextMoveTargetList,
    target,
    fileChangeNameFlag,
    sortType,
    showType,
    checkedList,
    logFiles,
    authorityFlag,
    leftMenuKey,
    hasUnRead,
    leftReloadFlag,

    // Getters
    isAllChecked,

    // Actions
    needRequestFuc,
    setCurrentShowPath,
    showContexMenu,
    showcontextOtherMenu,
    hideContextMenu,
    setRootPath,
    setcontextCopyTargetList,
    setcontextMoveTargetList,
    setTarget,
    setFileChangeNameFlagTrue,
    setFileChangeNameFlagFalse,
    changeSortType,
    changeShowType,
    setCheckedList,
    setLogFiles,
    changeAuthorityFlag,
    setLeftMenuKey,
    setHasUnRead,
    setLeftReloadFlag,
    resetState
  };
});
