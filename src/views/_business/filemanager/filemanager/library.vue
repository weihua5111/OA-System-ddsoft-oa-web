<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { Document, Folder, Loading, MoreFilled, Plus, Search, UploadFilled } from '@element-plus/icons-vue';
import * as libraryApi from '@/service/api/filemanager';
import {
  DeptFileViewer,
  KkFileViewPreview,
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  resolvePreviewFileUrl
} from '@/components/file-viewer';

const message = useMessage();
const dialog = useDialog();

const libraryList = ref<any[]>([]);
const columnList = ref<any[]>([]);
const libraryFiles = ref<any[]>([]);

const showCreateDialog = ref(false);
const showColumnDialog = ref(false);
const showColumnCreate = ref(false);
const showIntegrityDialog = ref(false);
const showDetailDrawer = ref(false);

// 权限相关状态
const showLibraryAuthDialog = ref(false);
const showAddAuthDialog = ref(false);
const libraryAuthList = ref<any[]>([]);
const authForm = ref({
  authType: 'user',
  targetId: 0,
  permissions: [] as string[]
});

// 搜索相关状态
const searchKeyword = ref('');
const searchResult = ref<any[]>([]);

// 上传相关状态
const uploadRef = ref();
const uploadColumnId = ref<number>();
const uploadUrl = '/fe/file-manager/library/upload';
const uploading = ref(false);
const uploadProgress = ref(0);

// 预览相关状态（kk → file-viewer → 旧 iframe）
const previewVisible = ref(false);
const previewFile = ref<any>(null);
const previewUrl = ref('');
const previewType = ref<'image' | 'pdf' | 'office' | 'unsupported'>('unsupported');
const previewLoading = ref(false);
const previewKkFailed = ref(false);
const previewFlyfishFailed = ref(false);

const previewFileDisplayName = computed(
  () => previewFile.value?.fileName || previewFile.value?.fileShowName || previewFile.value?.file_name || 'file'
);

const previewCanFlyfish = computed(() => {
  if (!isFileViewerEnabled() || !previewFile.value) return false;
  return isFlyfishOfficePreviewable(previewFileDisplayName.value);
});

const previewShowKk = computed(() => {
  return Boolean(previewFile.value) && previewType.value !== 'image' && !previewKkFailed.value;
});

const previewShowFlyfish = computed(() => {
  return Boolean(previewFile.value) && previewKkFailed.value && !previewFlyfishFailed.value && previewCanFlyfish.value;
});

const previewShowLegacy = computed(() => {
  if (!previewFile.value || previewType.value === 'image') return false;
  if (!previewKkFailed.value) return false;
  if (previewCanFlyfish.value && !previewFlyfishFailed.value) return false;
  return previewType.value === 'pdf' || previewType.value === 'office';
});

function handlePreviewKkFallback() {
  previewKkFailed.value = true;
}

function handlePreviewFlyfishFallback() {
  previewFlyfishFailed.value = true;
}

const editingLibrary = ref<any>(null);
const editingColumn = ref<any>(null);
const selectedLibrary = ref<any>(null);

const libraryForm = ref({
  fileName: '',
  description: ''
});

const columnForm = ref({
  fileName: ''
});

const integrityResult = ref<any>(null);
const checking = ref(false);

const drawerWidth = computed(() => {
  return window.innerWidth * 0.85;
});

// 下拉菜单处理
const handleDropdownSelect = (key: any, lib: any) => {
  switch (key) {
    case 'edit':
      editLibrary(lib);
      break;
    case 'manage':
      manageColumns(lib);
      break;
    case 'auth':
      showLibraryAuth(lib);
      break;
    case 'delete':
      deleteLibrary(lib);
      break;
  }
};

// 栏目表格列定义
const columnTableColumns = [
  { title: 'ID', key: 'id', width: 80 },
  { title: '栏目名称', key: 'fileName' },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render(row: any) {
      return [
        h(
          'n-button',
          { size: 'small', type: 'primary', onClick: () => editColumn(row), style: 'margin-right: 8px' },
          { default: () => '编辑' }
        ),
        h('n-button', { size: 'small', type: 'error', onClick: () => deleteColumn(row) }, { default: () => '删除' })
      ];
    }
  }
];

// 权限表格列定义
const authTableColumns = [
  {
    title: '权限类型',
    key: 'authType',
    width: 120,
    render(row: any) {
      return row.authType === 'user' ? '用户' : row.authType === 'dept' ? '部门' : '角色';
    }
  },
  { title: '授权对象', key: 'targetName' },
  { title: '权限', key: 'permission', width: 120 },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render(row: any) {
      return h(
        'n-button',
        { size: 'small', type: 'error', onClick: () => removeLibraryAuth(row) },
        { default: () => '移除' }
      );
    }
  }
];

// 文件表格列定义
const fileTableColumns = [
  { title: '文件名', key: 'fileName' },
  { title: '类型', key: 'fileType', width: 100 },
  {
    title: '大小',
    key: 'fileSize',
    width: 120,
    render(row: any) {
      return formatSize(row.fileSize);
    }
  },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    render(row: any) {
      return [
        h(
          'n-button',
          { size: 'small', type: 'primary', onClick: () => handlePreviewFile(row), style: 'margin-right: 8px' },
          { default: () => '预览' }
        ),
        h(
          'n-button',
          { size: 'small', type: 'success', onClick: () => handleDownloadFile(row), style: 'margin-right: 8px' },
          { default: () => '下载' }
        ),
        h('n-button', { size: 'small', type: 'error', onClick: () => handleDeleteFile(row) }, { default: () => '删除' })
      ];
    }
  }
];

// 权限类型选项
const authTypeOptions = [
  { label: '用户', value: 'user' },
  { label: '部门', value: 'dept' },
  { label: '角色', value: 'role' }
];

// 栏目选择选项
const columnSelectOptions = computed(() => {
  return (selectedLibrary.value?.columns || []).map((col: any) => ({
    label: col.fileName,
    value: col.id
  }));
});

// 获取文库列表
const loadLibraryList = async () => {
  try {
    const res = await libraryApi.libraryGetFullInfo({ haoFileManagerId: 0, tabPageSize: 1000 });
    if (res.code === 200) {
      libraryList.value = res.data?.dirs || res.data || [];
    } else {
      message.error(res.msg || '获取文库列表失败');
    }
  } catch (error: any) {
    message.error(`获取文库列表失败: ${error.message}`);
  }
};

// 保存文库
const handleSaveLibrary = async () => {
  if (!libraryForm.value.fileName) {
    message.warning('请输入文库名称');
    return;
  }

  try {
    const res = await libraryApi.librarySettingAdd({
      haoFileManagerId: editingLibrary.value?.id || 0,
      libraryName: libraryForm.value.fileName,
      libraryCategory: '',
      cover: '',
      title: '',
      color: '',
      fontSize: 14,
      titleBackground: '0',
      backgroundColor: '',
      backgroundImageUrl: '',
      layout: '0',
      tabNum: 12,
      description: libraryForm.value.description
    });

    if (res.code === 200) {
      message.success(editingLibrary.value ? '更新成功' : '创建成功');
      showCreateDialog.value = false;
      libraryForm.value = { fileName: '', description: '' };
      editingLibrary.value = null;
      await loadLibraryList();
    } else {
      message.error(res.msg || '操作失败');
    }
  } catch (error: any) {
    message.error(`操作失败: ${error.message}`);
  }
};

const editLibrary = async (lib: any) => {
  editingLibrary.value = lib;
  libraryForm.value = {
    fileName: lib.fileName,
    description: lib.description || ''
  };
  showCreateDialog.value = true;
};

// 删除文库
const deleteLibrary = async (lib: any) => {
  dialog.warning({
    title: '提示',
    content: `确定要删除文库"${lib.fileName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await libraryApi.librarySettingDelete({ haoFileManagerId: lib.id });
        if (res.code === 200) {
          message.success('删除成功');
          await loadLibraryList();
        } else {
          message.error(res.msg || '删除失败');
        }
      } catch (error: any) {
        message.error(`删除失败: ${error.message}`);
      }
    }
  });
};

// 选择文库
const selectLibrary = async (lib: any) => {
  selectedLibrary.value = lib;

  try {
    const res = await libraryApi.libraryGetFullInfo({
      haoFileManagerId: lib.id,
      tabPageSize: 12,
      needCovers: false
    });
    if (res.code === 200) {
      selectedLibrary.value = {
        ...lib,
        ...res.data,
        columns: res.data.dirs || [],
        files: res.data.tabFiles || []
      };
      libraryFiles.value = res.data.tabFiles || [];
      showDetailDrawer.value = true;
    } else {
      message.error(res.msg || '获取详情失败');
    }
  } catch (error: any) {
    message.error(`获取详情失败: ${error.message}`);
  }
};

// 管理栏目
const manageColumns = async (lib: any) => {
  selectedLibrary.value = lib;
  showColumnDialog.value = true;

  try {
    const res = await libraryApi.libraryGetChildDirs({ haoFileManagerId: lib.id });
    if (res.code === 200) {
      columnList.value = res.data?.rows || res.data || [];
    } else {
      message.error(res.msg || '获取栏目列表失败');
    }
  } catch (error: any) {
    message.error(`获取栏目列表失败: ${error.message}`);
  }
};

const handleSaveColumn = async () => {
  if (!columnForm.value.fileName) {
    message.warning('请输入栏目名称');
    return;
  }

  try {
    let res;
    if (editingColumn.value) {
      res = await libraryApi.columnUpdate({
        columnId: editingColumn.value.id,
        columnName: columnForm.value.fileName
      });
    } else {
      res = await libraryApi.columnCreate({
        libraryId: selectedLibrary.value.id,
        columnName: columnForm.value.fileName
      });
    }

    if (res.code === 200) {
      message.success(editingColumn.value ? '更新成功' : '创建成功');
      showColumnCreate.value = false;
      columnForm.value = { fileName: '' };
      editingColumn.value = null;
      await manageColumns(selectedLibrary.value);
    } else {
      message.error(res.msg || '操作失败');
    }
  } catch (error: any) {
    message.error(`操作失败: ${error.message}`);
  }
};

const editColumn = (col: any) => {
  editingColumn.value = col;
  columnForm.value = { fileName: col.fileName };
  showColumnCreate.value = true;
};

const deleteColumn = async (col: any) => {
  dialog.warning({
    title: '提示',
    content: `确定要删除栏目"${col.fileName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await libraryApi.columnDelete({ columnId: col.id });
        if (res.code === 200) {
          message.success('删除成功');
          await manageColumns(selectedLibrary.value);
        } else {
          message.error(res.msg || '删除失败');
        }
      } catch (error: any) {
        message.error(`删除失败: ${error.message}`);
      }
    }
  });
};

const handleCheckAll = async () => {
  checking.value = true;
  integrityResult.value = null;

  try {
    const res = await libraryApi.integrityCheckAll();
    if (res.code === 200) {
      integrityResult.value = res.data;
    } else {
      message.error(res.msg || '检查失败');
    }
  } catch (error: any) {
    message.error(`检查失败: ${error.message}`);
  } finally {
    checking.value = false;
  }
};

const handleDeleteMissing = async () => {
  if (!integrityResult.value?.missingFileIds?.length) {
    return;
  }

  dialog.warning({
    title: '提示',
    content: `确定要删除 ${integrityResult.value.missingFileIds.length} 个缺失文件记录吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await libraryApi.integrityDeleteMissing({
          missingFileIds: integrityResult.value.missingFileIds
        });
        if (res.code === 200) {
          message.success(`已删除 ${res.data} 个记录`);
          await handleCheckAll();
        } else {
          message.error(res.msg || '删除失败');
        }
      } catch (error: any) {
        message.error(`删除失败: ${error.message}`);
      }
    }
  });
};

const handleCleanOrphaned = async () => {
  try {
    const res = await libraryApi.integrityCleanOrphaned({ days: 30 });
    if (res.code === 200) {
      message.success(`已清理 ${res.data} 条孤立记录`);
    } else {
      message.error(res.msg || '清理失败');
    }
  } catch (error: any) {
    message.error(`清理失败: ${error.message}`);
  }
};

// 文库文件上传
const handleBeforeUpload = (file: any) => {
  uploading.value = true;
  uploadProgress.value = 0;
  return true;
};

const handleUploadProgress = ({ percent }: any) => {
  uploadProgress.value = Math.round(percent || 0);
};

const handleUploadSuccess = (response: any) => {
  uploading.value = false;
  uploadProgress.value = 100;
  if (response.code === 200) {
    message.success('文件上传成功');
    if (selectedLibrary.value) {
      selectLibrary(selectedLibrary.value);
    }
  } else {
    message.error(response.msg || '文件上传失败');
  }
};

const handleUploadError = (error: any) => {
  uploading.value = false;
  message.error(`文件上传失败: ${error.message}`);
};

// 文库文件搜索
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }
  if (!selectedLibrary.value?.id) {
    message.warning('请先选择一个文库');
    return;
  }

  try {
    const res = await libraryApi.librarySearchFiles({
      haoFileManagerId: selectedLibrary.value.id,
      fileName: searchKeyword.value
    });
    if (res.code === 200) {
      searchResult.value = res.data?.rows || res.data || [];
      if (searchResult.value.length === 0) {
        message.info('未找到匹配的文件');
      }
    } else {
      message.error(res.msg || '搜索失败');
    }
  } catch (error: any) {
    message.error(`搜索失败: ${error.message}`);
  }
};

const handleSearchClear = () => {
  searchResult.value = [];
  searchKeyword.value = '';
};

// 文库文件预览
const handlePreviewFile = async (file: any) => {
  previewFile.value = file;
  previewKkFailed.value = false;
  previewFlyfishFailed.value = false;
  previewLoading.value = true;
  previewVisible.value = true;

  try {
    const name = file.fileName || file.fileShowName || '';
    const ext = name.includes('.') ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : '';

    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
      previewType.value = 'image';
    } else if (ext === 'pdf') {
      previewType.value = 'pdf';
    } else if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) {
      previewType.value = 'office';
    } else {
      previewType.value = 'unsupported';
    }

    // 尽量拿到直链，供图片 / file-viewer / 旧 iframe 使用
    previewUrl.value = file.fileHref || file.fileUrl || '';
    try {
      const res: any = await libraryApi.libraryFilePreview({ fileId: file.id });
      const data = res?.data ?? res;
      if (data?.previewUrl) {
        previewUrl.value = data.previewUrl;
      } else if (data?.fileUrl) {
        previewUrl.value = data.fileUrl;
      }
      if (data?.previewType === 'image' || data?.previewType === 'pdf' || data?.previewType === 'office') {
        previewType.value = data.previewType;
      }
    } catch {
      // 忽略文库预览接口失败，后续走 kk / file-viewer 降级
    }

    if (!previewUrl.value) {
      previewUrl.value = file.fileHref || `/fe/file-manager/file/${file.id}`;
    }
  } catch (error: any) {
    previewType.value = 'unsupported';
    message.error(`获取预览信息失败: ${error.message}`);
  } finally {
    previewLoading.value = false;
  }
};

// 文库文件下载
const handleDownloadFile = (file: any) => {
  libraryApi.libraryFileDownload(file.id);
  message.success('正在下载文件...');
};

// 文库文件删除
const handleDeleteFile = async (file: any) => {
  dialog.warning({
    title: '提示',
    content: `确定要删除文件"${file.fileName}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await libraryApi.libraryFileDelete({ fileIds: [file.id] });
        if (res.code === 200) {
          message.success('删除成功');
          if (selectedLibrary.value) {
            selectLibrary(selectedLibrary.value);
          }
          if (searchResult.value.length > 0) {
            searchResult.value = searchResult.value.filter(f => f.id !== file.id);
          }
        } else {
          message.error(res.msg || '删除失败');
        }
      } catch (error: any) {
        message.error(`删除失败: ${error.message}`);
      }
    }
  });
};

// 文库权限设置
const showLibraryAuth = async (lib: any) => {
  selectedLibrary.value = lib;
  showLibraryAuthDialog.value = true;

  try {
    const res = await libraryApi.libraryAuthList({ libraryId: lib.id });
    if (res.code === 200) {
      libraryAuthList.value = res.data || [];
    } else {
      message.error(res.msg || '获取权限列表失败');
    }
  } catch (error: any) {
    message.error(`获取权限列表失败: ${error.message}`);
  }
};

const handleAddLibraryAuth = async () => {
  if (!selectedLibrary.value?.id) {
    message.warning('请先选择一个文库');
    return;
  }
  if (!authForm.value.targetId) {
    message.warning('请输入授权对象ID');
    return;
  }
  if (authForm.value.permissions.length === 0) {
    message.warning('请至少选择一个权限');
    return;
  }

  try {
    const res = await libraryApi.libraryAuthBatchGrant({
      libraryId: selectedLibrary.value.id,
      authTypes: [authForm.value.authType],
      targetIds: [String(authForm.value.targetId)],
      permissions: authForm.value.permissions,
      granted: true
    });
    if (res.code === 200) {
      message.success('权限设置成功');
      showAddAuthDialog.value = false;
      authForm.value = { authType: 'user', targetId: 0, permissions: [] };
      await showLibraryAuth(selectedLibrary.value);
    } else {
      message.error(res.msg || '权限设置失败');
    }
  } catch (error: any) {
    message.error(`权限设置失败: ${error.message}`);
  }
};

const removeLibraryAuth = async (auth: any) => {
  dialog.warning({
    title: '提示',
    content: '确定要移除该权限吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await libraryApi.libraryAuthBatchGrant({
          libraryId: selectedLibrary.value.id,
          authTypes: [auth.authType],
          targetIds: [auth.targetId],
          permissions: [auth.permission],
          granted: false
        });
        if (res.code === 200) {
          message.success('权限移除成功');
          await showLibraryAuth(selectedLibrary.value);
        } else {
          message.error(res.msg || '权限移除失败');
        }
      } catch (error: any) {
        message.error(`权限移除失败: ${error.message}`);
      }
    }
  });
};

const formatSize = (size: number) => {
  if (!size) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(2)} ${units[i]}`;
};

onMounted(() => {
  loadLibraryList();
});
</script>

<template>
  <div class="library-container">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NButton type="primary" @click="showCreateDialog = true">创建文库</NButton>
      <NButton @click="loadLibraryList">刷新</NButton>
      <NButton @click="showIntegrityDialog = true">文件完整性检查</NButton>
    </div>

    <!-- 文库列表 -->
    <div class="library-grid">
      <NCard v-for="lib in libraryList" :key="lib.id" class="library-card" hoverable @click="selectLibrary(lib)">
        <template #header>
          <div class="card-header">
            <span>{{ lib.fileName }}</span>
            <NDropdown trigger="click" @select="(key: any) => handleDropdownSelect(key, lib)">
              <NButton quaternary circle size="small">
                <template #icon>
                  <NIcon aria-hidden="true"><MoreFilled /></NIcon>
                </template>
              </NButton>
              <template #dropdown>
                <NDropdownMenu>
                  <NDropdownItem key="edit">编辑</NDropdownItem>
                  <NDropdownItem key="manage">栏目管理</NDropdownItem>
                  <NDropdownItem key="auth">权限设置</NDropdownItem>
                  <NDropdownItem key="delete">删除</NDropdownItem>
                </NDropdownMenu>
              </template>
            </NDropdown>
          </div>
        </template>
        <div class="card-body">
          <p class="description">{{ lib.description || '暂无描述' }}</p>
          <div class="stats">
            <span>
              <NIcon aria-hidden="true"><Folder /></NIcon>
              {{ lib.fileCount || 0 }} 个文件
            </span>
            <span>
              <NIcon aria-hidden="true"><Document /></NIcon>
              {{ lib.columnCount || 0 }} 个栏目
            </span>
          </div>
        </div>
      </NCard>

      <!-- 创建文库卡片 -->
      <NCard class="library-card add-card" hoverable @click="showCreateDialog = true">
        <div class="add-content">
          <NIcon aria-hidden="true"><Plus /></NIcon>
          <span>创建文库</span>
        </div>
      </NCard>
    </div>

    <!-- 创建/编辑文库对话框 -->
    <NModal v-model:show="showCreateDialog" preset="dialog" :title="editingLibrary ? '编辑文库' : '创建文库'">
      <NForm :model="libraryForm" label-placement="left" label-width="100px">
        <NFormItem label="文库名称">
          <NInput v-model:value="libraryForm.fileName" placeholder="请输入文库名称" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput
            v-model:value="libraryForm.description"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 5 }"
            placeholder="请输入描述"
          />
        </NFormItem>
      </NForm>
      <template #action>
        <NButton @click="showCreateDialog = false">取消</NButton>
        <NButton type="primary" @click="handleSaveLibrary">确定</NButton>
      </template>
    </NModal>

    <!-- 栏目管理对话框 -->
    <NModal v-model:show="showColumnDialog" preset="dialog" title="栏目管理" style="width: 700px">
      <div class="column-toolbar">
        <NButton type="primary" @click="showColumnCreate = true">创建栏目</NButton>
      </div>
      <NDataTable :columns="columnTableColumns" :data="columnList" :bordered="true" />

      <!-- 创建/编辑栏目对话框 -->
      <NModal
        v-model:show="showColumnCreate"
        preset="dialog"
        :title="editingColumn ? '编辑栏目' : '创建栏目'"
        style="width: 400px"
      >
        <NForm :model="columnForm" label-placement="left" label-width="80px">
          <NFormItem label="栏目名称">
            <NInput v-model:value="columnForm.fileName" placeholder="请输入栏目名称" />
          </NFormItem>
        </NForm>
        <template #action>
          <NButton @click="showColumnCreate = false">取消</NButton>
          <NButton type="primary" @click="handleSaveColumn">确定</NButton>
        </template>
      </NModal>
    </NModal>

    <!-- 文库权限设置对话框 -->
    <NModal v-model:show="showLibraryAuthDialog" preset="dialog" title="文库权限设置" style="width: 700px">
      <div class="auth-toolbar">
        <NButton type="primary" @click="showAddAuthDialog = true">添加权限</NButton>
      </div>
      <NDataTable :columns="authTableColumns" :data="libraryAuthList" :bordered="true" />
      <template #action>
        <NButton @click="showLibraryAuthDialog = false">关闭</NButton>
      </template>
    </NModal>

    <!-- 添加权限对话框 -->
    <NModal v-model:show="showAddAuthDialog" preset="dialog" title="添加权限" style="width: 500px">
      <NForm :model="authForm" label-placement="left" label-width="100px">
        <NFormItem label="权限类型">
          <NSelect v-model:value="authForm.authType" :options="authTypeOptions" placeholder="请选择" />
        </NFormItem>
        <NFormItem label="授权对象ID">
          <NInputNumber v-model:value="authForm.targetId" placeholder="请输入用户/部门/角色ID" style="width: 100%" />
        </NFormItem>
        <NFormItem label="权限">
          <NCheckboxGroup v-model:value="authForm.permissions">
            <NCheckbox value="read">读取</NCheckbox>
            <NCheckbox value="write">写入</NCheckbox>
            <NCheckbox value="delete">删除</NCheckbox>
            <NCheckbox value="share">分享</NCheckbox>
          </NCheckboxGroup>
        </NFormItem>
      </NForm>
      <template #action>
        <NButton @click="showAddAuthDialog = false">取消</NButton>
        <NButton type="primary" @click="handleAddLibraryAuth">确定</NButton>
      </template>
    </NModal>

    <!-- 文件完整性检查对话框 -->
    <NModal v-model:show="showIntegrityDialog" preset="dialog" title="文件完整性检查" style="width: 600px">
      <div class="integrity-toolbar">
        <NButton type="primary" @click="handleCheckAll">检查所有文件</NButton>
        <NButton @click="handleCleanOrphaned">清理孤立记录</NButton>
      </div>

      <div v-if="integrityResult" class="integrity-result">
        <NAlert
          :type="integrityResult.success ? 'success' : 'warning'"
          :title="integrityResult.message"
          :closable="false"
        />
        <NDescriptions :column="3" bordered class="result-stats">
          <NDescriptionsItem label="总文件数">{{ integrityResult.totalCount }}</NDescriptionsItem>
          <NDescriptionsItem label="正常文件">{{ integrityResult.normalCount }}</NDescriptionsItem>
          <NDescriptionsItem label="缺失文件">{{ integrityResult.missingCount }}</NDescriptionsItem>
          <NDescriptionsItem label="损坏文件">{{ integrityResult.corruptedCount }}</NDescriptionsItem>
        </NDescriptions>

        <div v-if="integrityResult.missingFileIds?.length > 0" class="missing-files">
          <h4>缺失文件列表</h4>
          <NButton type="error" size="small" @click="handleDeleteMissing">批量删除缺失文件记录</NButton>
          <ul>
            <li v-for="id in integrityResult.missingFileIds" :key="id">文件ID: {{ id }}</li>
          </ul>
        </div>
      </div>

      <div v-if="checking" class="checking">
        <NIcon class="is-loading" aria-hidden="true"><Loading /></NIcon>
        <span>检查中...</span>
      </div>
    </NModal>

    <!-- 文库详情抽屉 -->
    <NDrawer v-model:show="showDetailDrawer" :title="selectedLibrary?.fileName" :width="drawerWidth">
      <NDrawerContent>
        <div class="library-detail">
          <div class="detail-header">
            <span>文件数：{{ selectedLibrary?.fileCount || 0 }}</span>
            <span>栏目数：{{ selectedLibrary?.columnCount || 0 }}</span>
            <span style="margin-left: auto">
              <!-- 搜索框 -->
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索文件名"
                style="width: 200px; margin-right: 10px"
                clearable
                @clear="handleSearchClear"
                @keyup.enter="handleSearch"
              >
                <template #suffix>
                  <NButton quaternary size="small" @click="handleSearch">
                    <template #icon>
                      <NIcon aria-hidden="true"><Search /></NIcon>
                    </template>
                  </NButton>
                </template>
              </NInput>
            </span>
          </div>

          <!-- 文件上传区域 -->
          <div class="upload-section">
            <h4>文件上传</h4>
            <div class="upload-controls">
              <NSelect
                v-model:value="uploadColumnId"
                :options="columnSelectOptions"
                placeholder="选择栏目"
                clearable
                style="width: 200px; margin-right: 10px"
              />
              <NUpload
                ref="uploadRef"
                class="library-uploader"
                drag
                :action="uploadUrl"
                :data="{ libraryId: selectedLibrary?.id, columnId: uploadColumnId }"
                :on-success="handleUploadSuccess"
                :on-error="handleUploadError"
                :on-progress="handleUploadProgress"
                :before-upload="handleBeforeUpload"
                multiple
                :show-file-list="false"
              >
                <NIcon class="upload-icon" aria-hidden="true"><UploadFilled /></NIcon>
                <div class="upload-text">
                  拖拽文件到此处，或
                  <em>点击上传</em>
                </div>
              </NUpload>
              <div v-if="uploading" class="upload-progress">
                <NProgress
                  type="line"
                  :percentage="uploadProgress"
                  :status="uploadProgress === 100 ? 'success' : 'default'"
                />
              </div>
            </div>
          </div>

          <!-- 栏目列表 -->
          <div v-if="selectedLibrary?.columns?.length > 0" class="columns-section">
            <h4>栏目</h4>
            <div class="column-chips">
              <NTag
                v-for="col in selectedLibrary.columns"
                :key="col.id"
                closable
                class="column-tag"
                @close="deleteColumn(col)"
              >
                {{ col.fileName }}
              </NTag>
            </div>
          </div>

          <!-- 搜索结果列表 -->
          <div v-if="searchResult.length > 0" class="search-result-section">
            <h4>搜索结果</h4>
            <NDataTable :columns="fileTableColumns" :data="searchResult" :bordered="true" />
          </div>

          <!-- 文件列表 -->
          <div v-if="libraryFiles.length > 0" class="files-section">
            <h4>文件列表</h4>
            <NDataTable :columns="fileTableColumns" :data="libraryFiles" :bordered="true" />
          </div>

          <!-- 空状态 -->
          <NEmpty v-if="libraryFiles.length === 0 && searchResult.length === 0" description="暂无文件" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 文件预览对话框：kk → file-viewer → 旧 iframe / 下载 -->
    <NModal v-model:show="previewVisible" preset="dialog" title="文件预览" style="width: 80%; top: 5vh">
      <div class="preview-container" style="min-height: 70vh">
        <template v-if="previewLoading">
          <div class="preview-loading">
            <NIcon class="is-loading" aria-hidden="true"><Loading /></NIcon>
            <span>加载中...</span>
          </div>
        </template>

        <template v-else-if="previewType === 'image'">
          <NImage :src="resolvePreviewFileUrl(previewUrl) || previewUrl" fit="contain" style="max-height: 70vh" />
        </template>

        <KkFileViewPreview
          v-else-if="previewShowKk && previewFile"
          :file-id="previewFile.id"
          :file-info="{
            fileShowName: previewFileDisplayName,
            fileName: previewFileDisplayName,
            fileHref: previewFile.fileHref || previewUrl
          }"
          height="70vh"
          @fallback="handlePreviewKkFallback"
        />

        <DeptFileViewer
          v-else-if="previewShowFlyfish && previewFile"
          :url="previewFile.fileHref || previewUrl"
          :file-name="previewFileDisplayName"
          height="70vh"
          @error="handlePreviewFlyfishFallback"
          @unsupported="handlePreviewFlyfishFallback"
        />

        <template v-else-if="previewShowLegacy && (previewType === 'pdf' || previewType === 'office')">
          <iframe
            :src="resolvePreviewFileUrl(previewUrl) || previewUrl"
            style="width: 100%; height: 70vh; border: none"
          />
        </template>

        <template v-else>
          <div class="preview-unsupported">
            <NIcon :size="60" aria-hidden="true"><Document /></NIcon>
            <p>该文件类型暂不支持预览</p>
            <NButton type="primary" @click="handleDownloadFile(previewFile)">下载文件</NButton>
          </div>
        </template>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.library-container {
  padding: 20px;
}

.toolbar {
  margin-bottom: 20px;
}

.toolbar .n-button {
  margin-right: 10px;
}

.library-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.library-card {
  cursor: pointer;
  transition: transform 0.2s;
}

.library-card:hover {
  transform: translateY(-5px);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-body .description {
  color: #909399;
  font-size: 14px;
  margin-bottom: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-body .stats {
  display: flex;
  gap: 15px;
  font-size: 14px;
  color: #606266;
}

.card-body .stats span {
  display: flex;
  align-items: center;
  gap: 5px;
}

.add-card {
  border: 2px dashed #dcdfe6;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 150px;
}

.add-card:hover {
  border-color: #409eff;
}

.add-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #909399;
  font-size: 14px;
}

.add-content .n-icon {
  font-size: 32px;
}

.column-toolbar,
.integrity-toolbar {
  margin-bottom: 20px;
}

.integrity-result {
  margin-top: 20px;
}

.result-stats {
  margin-top: 15px;
}

.missing-files {
  margin-top: 20px;
}

.missing-files h4 {
  margin-bottom: 10px;
}

.missing-files ul {
  margin-top: 10px;
  padding-left: 20px;
  max-height: 200px;
  overflow-y: auto;
}

.checking {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px;
  color: #409eff;
}

.library-detail .detail-header {
  display: flex;
  gap: 30px;
  margin-bottom: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.columns-section,
.files-section {
  margin-top: 20px;
}

.columns-section h4,
.files-section h4 {
  margin-bottom: 15px;
}

.column-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.upload-section {
  margin-top: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.upload-section h4 {
  margin-bottom: 15px;
}

.upload-controls {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.library-uploader {
  width: 100%;
}

.upload-icon {
  font-size: 48px;
  color: #409eff;
  margin-bottom: 10px;
}

.upload-text {
  color: #606266;
  font-size: 14px;
}

.upload-text em {
  color: #409eff;
  font-style: normal;
}

.upload-progress {
  margin-top: 10px;
}

.search-result-section {
  margin-top: 20px;
}

.search-result-section h4 {
  margin-bottom: 15px;
}

.auth-toolbar {
  margin-bottom: 15px;
}

.preview-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.preview-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #409eff;
}

.preview-unsupported {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
  color: #909399;
}

.preview-unsupported .n-icon {
  color: #c0c4cc;
}

.column-tag {
  cursor: pointer;
}

.column-tag:hover {
  opacity: 0.8;
}

.is-loading {
  animation: loading 1s linear infinite;
}

@keyframes loading {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
