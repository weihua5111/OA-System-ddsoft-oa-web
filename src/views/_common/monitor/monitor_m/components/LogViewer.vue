<script setup lang="ts">
/**
 * 日志文件查看组件 - Log Viewer
 *
 * 功能：* 1. 日志文件列表展示
 * 2. 目录浏览
 * 3. 日志文件下载
 * 4. 日志内容预览（可选）
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, watch } from 'vue';
import { NAlert, NButton, NCard, NDataTable, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CloudDownloadOutline, DocumentOutline, FolderOutline, HomeOutline, RefreshOutline } from '@vicons/ionicons5';
import type { ProjectType } from '@/service/api/monitor';
import type { AlertProjectKey, LogFile } from '@/service/api/monitor/alert';
import { downloadLogFile, fetchLogFiles } from '@/service/api/monitor/alert';

const props = defineProps<{
  currentProject?: ProjectType;
  modalVisible?: boolean;
}>();

const emit = defineEmits<{
  'update:modalVisible': [value: boolean];
}>();

defineOptions({ name: 'LogViewer' });

/** alert.ts 仅支持 srjeeping/flowsvc；父级可能传入 monitor 项目键，未知值按 service 默认 srjeeping 归一 */
const asMonitorProject = (project: string | undefined): AlertProjectKey =>
  project === 'flowsvc' ? 'flowsvc' : 'srjeeping';

const message = useMessage();

// 状态
const loading = ref(false);
const logsPath = ref('');
const currentPath = ref('');
const currentLogContent = ref('');
const showContent = ref(false);

// 日志文件列表
const logFiles = ref<LogFile[]>([]);

// 表格列定义
const columns: DataTableColumns<LogFile> = [
  {
    title: '类型',
    key: 'type',
    width: 60,
    render: row => {
      return h(
        NTag,
        {
          size: 'small',
          type: row.isDirectory ? 'info' : 'default'
        },
        () => h(NIcon, { size: 14 }, { default: () => h(row.isDirectory ? FolderOutline : DocumentOutline) })
      );
    }
  },
  {
    title: '文件名',
    key: 'name',
    ellipsis: { tooltip: true },
    render: row => {
      return h(
        'a',
        {
          href: 'javascript:void(0)',
          class: row.isDirectory ? 'folder-link' : 'file-link',
          onClick: () => handleFileClick(row)
        },
        row.name
      );
    }
  },
  {
    title: '大小',
    key: 'sizeText',
    width: 120,
    render: row => (row.isDirectory ? '-' : row.sizeText || '-')
  },
  {
    title: '修改时间',
    key: 'lastModified',
    width: 180,
    render: row => formatTime(row.lastModified)
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: row => {
      if (row.isDirectory) {
        return h(NTag, { size: 'small', type: 'info' }, () => '文件夹');
      }
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleDownload(row)
        },
        {
          icon: () => h(NIcon, null, { default: () => h(CloudDownloadOutline) }),
          default: () => '下载'
        }
      );
    }
  }
];

// 格式化时间
function formatTime(timestamp: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

// 获取路径导航
const pathBreadcrumbs = computed(() => {
  if (!currentPath.value) return [];
  const parts = currentPath.value.split('/').filter(Boolean);
  const breadcrumbs = [{ name: 'root', path: '' }];
  let accumulatedPath = '';
  for (const part of parts) {
    accumulatedPath += `/${part}`;
    breadcrumbs.push({ name: part, path: accumulatedPath });
  }
  return breadcrumbs;
});

// 加载日志文件列表
async function loadLogFiles(path?: string) {
  loading.value = true;
  try {
    const res = await fetchLogFiles(asMonitorProject(props.currentProject), path);
    if (res) {
      const data = res as any;
      logFiles.value = (data.files || []).filter((f: LogFile) => f.exists !== false);
      logsPath.value = data.logsPath || '';
      currentPath.value = data.currentPath || '';
    }
  } catch (error) {
    console.error('获取日志文件列表失败:', error);
    message.error('获取日志文件列表失败');
    useMockData();
  } finally {
    loading.value = false;
  }
}

// 使用模拟数据
function useMockData() {
  logsPath.value = '/app/logs';
  currentPath.value = '';
  logFiles.value = [
    {
      name: 'sys-info.log',
      path: '/app/logs/sys-info.log',
      size: 1024 * 1024 * 2.5,
      sizeText: '2.5 MB',
      lastModified: Date.now() - 3600000,
      isDirectory: false,
      exists: true
    },
    {
      name: 'error.log',
      path: '/app/logs/error.log',
      size: 1024 * 512,
      sizeText: '512 KB',
      lastModified: Date.now() - 7200000,
      isDirectory: false,
      exists: true
    },
    {
      name: 'access.log',
      path: '/app/logs/access.log',
      size: 1024 * 1024 * 10,
      sizeText: '10 MB',
      lastModified: Date.now() - 1800000,
      isDirectory: false,
      exists: true
    },
    {
      name: 'old',
      path: '/app/logs/old',
      size: 0,
      sizeText: '-',
      lastModified: Date.now() - 86400000 * 7,
      isDirectory: true,
      exists: true
    }
  ];
}

// 处理文件/文件夹点击
function handleFileClick(file: LogFile) {
  if (file.isDirectory) {
    loadLogFiles(file.path);
  } else {
    handleDownload(file);
  }
}

// 返回上级目录
function handleGoBack() {
  const parts = currentPath.value.split('/').filter(Boolean);
  if (parts.length > 0) {
    parts.pop();
    const newPath = parts.length > 0 ? `/${parts.join('/')}` : '';
    loadLogFiles(newPath);
  }
}

// 导航到指定路径
function navigateTo(path: string) {
  loadLogFiles(path);
}

// 下载日志文件
async function handleDownload(file: LogFile) {
  try {
    const res = await downloadLogFile(asMonitorProject(props.currentProject), file.path);
    if (res) {
      const blob = new Blob([res as any]);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      message.success(`下载成功: ${file.name}`);
    }
  } catch (error) {
    console.error('下载失败:', error);
    message.error('下载失败');
  }
}

// 刷新列表
function handleRefresh() {
  loadLogFiles(currentPath.value);
}

// 监听对话框显示状态
watch(
  () => props.modalVisible,
  newVal => {
    if (newVal && !currentPath.value) {
      loadLogFiles();
    }
  }
);
</script>

<template>
  <NCard title="日志文件查看" size="small">
    <template #header-extra>
      <NSpace>
        <NButton v-if="currentPath" size="tiny" @click="handleGoBack">
          <template #icon>
            <NIcon aria-hidden="true"><HomeOutline /></NIcon>
          </template>
          返回上级
        </NButton>
        <NButton size="tiny" :loading="loading" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <!-- 日志目录 -->
      <NAlert type="info" class="mb-4">
        <template #header>日志目录</template>
        <span class="logs-path">{{ logsPath || '/app/logs' }}</span>
      </NAlert>

      <!-- 路径导航 -->
      <div v-if="pathBreadcrumbs.length > 0" class="path-breadcrumbs mb-4">
        <span v-for="(crumb, index) in pathBreadcrumbs" :key="crumb.path" class="breadcrumb-item">
          <a v-if="index < pathBreadcrumbs.length - 1" href="javascript:void(0)" @click="navigateTo(crumb.path)">
            {{ crumb.name === 'root' ? '根目录' : crumb.name }}
          </a>
          <span v-else>{{ crumb.name === 'root' ? '根目录' : crumb.name }}</span>
          <span v-if="index < pathBreadcrumbs.length - 1" class="breadcrumb-sep">/</span>
        </span>
      </div>

      <!-- 文件列表 -->
      <NDataTable
        :columns="columns"
        :data="logFiles"
        :pagination="{ pageSize: 10 }"
        :scroll-x="600"
        size="small"
        striped
        :loading="loading"
      />

      <!-- 空状态-->
      <div v-if="logFiles.length === 0 && !loading" class="empty-state">
        <p>当前目录为空</p>
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.logs-path {
  font-family: var(--font-mono);
  font-size: 13px;
}

.path-breadcrumbs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  font-size: 13px;
}

.breadcrumb-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.breadcrumb-item a {
  color: rgb(var(--primary-color));
  text-decoration: none;
}

.breadcrumb-item a:hover {
  text-decoration: underline;
}

.breadcrumb-sep {
  color: var(--text-3);
  margin: 0 4px;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
}

:deep(.folder-link) {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

:deep(.folder-link:hover) {
  text-decoration: underline;
}

:deep(.file-link) {
  color: var(--text-1);
  cursor: pointer;
}

:deep(.file-link:hover) {
  color: rgb(var(--primary-color));
}
</style>
