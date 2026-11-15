<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchMarketAppList } from '@/service/api/market';

interface AppItem {
  id: string | number;
  appName: string;
  appDesc?: string;
  appIcon?: string;
  categoryId?: string;
  categoryName?: string;
  version?: string;
  downloadCount?: number;
  rating?: number;
  status?: string;
  createTime?: string;
  installTime?: string;
}

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const appList = ref<AppItem[]>([]);
const searchKeyword = ref('');
const filterStatus = ref<string | null>(null);
const detailVisible = ref(false);
const currentApp = ref<AppItem | null>(null);

// 状态选项
const statusOptions = [
  { label: '已安装', value: 'installed' },
  { label: '试用中', value: 'trial' },
  { label: '待审核', value: 'pending' },
  { label: '已上架', value: 'published' },
  { label: '已下架', value: 'offline' }
];

// 分页
const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50],
  onChange: (page: number) => {
    pagination.page = page;
    loadAppList();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    loadAppList();
  }
});

// 表格列
const columns: DataTableColumns<AppItem> = [
  {
    title: '应用图标',
    key: 'appIcon',
    width: 80,
    render: row => {
      return h(NAvatar, {
        size: 40,
        src: row.appIcon,
        onError: handleImgError
      });
    }
  },
  {
    title: '应用名称',
    key: 'appName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '版本',
    key: 'version',
    width: 100,
    render: row => `v${row.version || '1.0.0'}`
  },
  {
    title: '下载量',
    key: 'downloadCount',
    width: 100,
    render: row => formatCount(row.downloadCount)
  },
  {
    title: '安装时间',
    key: 'installTime',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const type = getStatusType(row.status);
      const text = getStatusText(row.status);
      return h(NTag, { type, size: 'small' }, () => text);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () => handleViewDetail(row)
          },
          { icon: () => h(NIcon, { component: EyeOutline }), default: () => '详情' }
        ),
        row.status === 'published'
          ? h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'warning',
                onClick: () => handleUnpublish(row)
              },
              { default: () => '下架' }
            )
          : row.status === 'offline'
            ? h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  type: 'primary',
                  onClick: () => handlePublish(row)
                },
                { default: () => '上架' }
              )
            : null,
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleUninstall(row)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  type: 'error'
                },
                { icon: () => h(NIcon, { component: TrashOutline }), default: () => '卸载' }
              ),
            default: () => '确定要卸载该应用吗？'
          }
        )
      ]);
    }
  }
];

// 方法
const loadAppList = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    if (searchKeyword.value) {
      params.keyword = searchKeyword.value;
    }
    if (filterStatus.value) {
      params.status = filterStatus.value;
    }
    const res = await fetchMarketAppList(params);
    appList.value = res?.data?.records || res?.list || [];
  } catch (e) {
    message.error('加载应用列表失败');
    appList.value = [];
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pagination.page = 1;
  loadAppList();
};

const handleFilterChange = () => {
  pagination.page = 1;
  loadAppList();
};

const handleRefresh = () => {
  loadAppList();
  message.success('已刷新');
};

const handleViewDetail = (app: AppItem) => {
  currentApp.value = app;
  detailVisible.value = true;
};

const handlePublish = (app: AppItem) => {
  dialog.warning({
    title: '上架应用',
    content: `确定要将「${app.appName}」上架到应用市场吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const index = appList.value.findIndex(item => item.id === app.id);
      if (index !== -1) {
        appList.value[index].status = 'published';
      }
      message.success('应用已上架');
    }
  });
};

const handleUnpublish = (app: AppItem) => {
  dialog.warning({
    title: '下架应用',
    content: `确定要将「${app.appName}」从应用市场下架吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const index = appList.value.findIndex(item => item.id === app.id);
      if (index !== -1) {
        appList.value[index].status = 'offline';
      }
      message.success('应用已下架');
    }
  });
};

const handleUninstall = (app: AppItem) => {
  const index = appList.value.findIndex(item => item.id === app.id);
  if (index !== -1) {
    appList.value.splice(index, 1);
  }
  message.success(`「${app.appName}」已卸载`);
};

const getStatusType = (status?: string): 'success' | 'warning' | 'info' | 'error' | 'default' => {
  const map: Record<string, 'success' | 'warning' | 'info' | 'error' | 'default'> = {
    installed: 'success',
    trial: 'warning',
    pending: 'info',
    published: 'success',
    offline: 'default'
  };
  return map[status || ''] || 'default';
};

const getStatusText = (status?: string): string => {
  const map: Record<string, string> = {
    installed: '已安装',
    trial: '试用',
    pending: '待审核',
    published: '已上架',
    offline: '已下架'
  };
  return map[status || ''] || status || '未知';
};

const formatCount = (count?: number): string => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return String(count);
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=App';
};

onMounted(() => {
  loadAppList();
});
</script>

<template>
  <div class="app-management-container">
    <NCard :bordered="false" class="page-card">
      <template #header>
        <div class="card-header">
          <span class="page-title">我的应用</span>
          <NSpace>
            <NSelect
              v-model:value="filterStatus"
              :options="statusOptions"
              placeholder="筛选状态"
              clearable
              style="width: 120px"
              @update:value="handleFilterChange"
            />
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索应用名称..."
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>
            <NButton type="primary" @click="handleSearch">
              <template #icon><NIcon :component="SearchOutline" aria-hidden="true" /></template>
              搜索
            </NButton>
            <NButton @click="handleRefresh">
              <template #icon><NIcon :component="RefreshOutline" aria-hidden="true" /></template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="appList"
          :pagination="pagination"
          :row-key="(row: AppItem) => row.id"
          :loading="loading"
        />
      </NSpin>
    </NCard>

    <!-- 应用详情弹窗 -->
    <NModal v-model:show="detailVisible" preset="card" :title="currentApp?.appName" style="width: 600px">
      <div v-if="currentApp" class="app-detail">
        <div class="detail-header">
          <NAvatar :size="64" :src="currentApp.appIcon" @error="handleImgError" />
          <div class="detail-info">
            <h3>{{ currentApp.appName }}</h3>
            <p class="detail-version">v{{ currentApp.version || '1.0.0' }}</p>
            <NTag :type="getStatusType(currentApp.status)">
              {{ getStatusText(currentApp.status) }}
            </NTag>
          </div>
        </div>
        <div class="detail-body">
          <div class="detail-item">
            <span class="label">分类</span>
            <span class="value">{{ currentApp.categoryName || '未分类' }}</span>
          </div>
          <div class="detail-item">
            <span class="label">下载量</span>
            <span class="value">{{ formatCount(currentApp.downloadCount) }}</span>
          </div>
          <div class="detail-item">
            <span class="label">安装时间</span>
            <span class="value">{{ currentApp.installTime || currentApp.createTime || '-' }}</span>
          </div>
          <div class="detail-item">
            <span class="label">应用描述</span>
            <span class="value">{{ currentApp.appDesc || '暂无描述' }}</span>
          </div>
        </div>
        <div class="detail-footer">
          <NSpace justify="end">
            <NButton @click="detailVisible = false">关闭</NButton>
            <NButton v-if="currentApp.status === 'published'" type="warning" @click="handleUnpublish(currentApp)">
              下架
            </NButton>
            <NButton v-if="currentApp.status === 'offline'" type="primary" @click="handlePublish(currentApp)">
              上架
            </NButton>
            <NButton type="error" @click="handleUninstall(currentApp)">卸载</NButton>
          </NSpace>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.app-management-container {
  padding: 16px;
  max-width: 1400px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
}

.page-card {
  border-radius: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

/* 详情弹窗样式 */
.app-detail {
  padding: 8px 0;
}

.detail-header {
  display: flex;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
}

.detail-info {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.detail-info h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.detail-version {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-item {
  display: flex;
  gap: 12px;
}

.detail-item .label {
  width: 80px;
  color: var(--text-3);
  font-size: 13px;
}

.detail-item .value {
  flex: 1;
  color: var(--text-1);
  font-size: 13px;
}

.detail-footer {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>
