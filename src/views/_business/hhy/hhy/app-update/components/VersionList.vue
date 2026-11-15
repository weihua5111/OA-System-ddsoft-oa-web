<script setup lang="ts">
import { h, onMounted, reactive, ref, watch } from 'vue';
import { NAvatar, NBadge, NButton, NDataTable, NIcon, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';

interface VersionItem {
  id: string | number;
  versionCode: string;
  versionName: string;
  platform: string;
  minVersion?: string;
  downloadUrl?: string;
  changelog?: string;
  isForce: boolean;
  isLatest: boolean;
  status: string;
  fileSize?: string;
  createTime: string;
  createBy?: string;
}

const props = defineProps<{
  platform?: string;
  keyword?: string;
}>();

const emit = defineEmits<{
  (e: 'edit', record: VersionItem): void;
  (e: 'delete', record: VersionItem): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();
const loading = ref(false);
const dataList = ref<VersionItem[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    loadData();
  }
});

const platformMap: Record<string, string> = {
  android: 'Android',
  ios: 'iOS',
  windows: 'Windows',
  mac: 'macOS'
};

const columns: DataTableColumns<VersionItem> = [
  {
    title: '版本号',
    key: 'versionCode',
    width: 120,
    render: row => {
      return h('div', { class: 'version-cell' }, [
        h('span', { class: 'version-name' }, `v${row.versionName}`),
        row.isLatest ? h(NTag, { type: 'success', size: 'tiny' }, () => '最新') : null,
        row.isForce ? h(NTag, { type: 'error', size: 'tiny' }, () => '强制') : null
      ]);
    }
  },
  {
    title: '平台',
    key: 'platform',
    width: 100,
    render: row => {
      const typeMap: Record<string, 'default' | 'success' | 'warning' | 'info'> = {
        android: 'success',
        ios: 'info',
        windows: 'default',
        mac: 'warning'
      };
      return h(
        NTag,
        { type: typeMap[row.platform] || 'default', size: 'small' },
        () => platformMap[row.platform] || row.platform
      );
    }
  },
  {
    title: '最低版本',
    key: 'minVersion',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '文件大小',
    key: 'fileSize',
    width: 100
  },
  {
    title: '更新说明',
    key: 'changelog',
    ellipsis: { tooltip: true },
    render: row => row.changelog || '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row => {
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
        published: 'success',
        draft: 'warning',
        disabled: 'error'
      };
      const textMap: Record<string, string> = {
        published: '已发布',
        draft: '草稿',
        disabled: '已禁用'
      };
      return h(
        NTag,
        { type: typeMap[row.status] || 'default', size: 'small' },
        () => textMap[row.status] || row.status
      );
    }
  },
  {
    title: '发布时间',
    key: 'createTime',
    width: 160,
    ellipsis: { tooltip: true }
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
            onClick: () => handleView(row)
          },
          { icon: () => h(NIcon, { component: EyeOutline }), default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'primary',
            onClick: () => emit('edit', row)
          },
          { icon: () => h(NIcon, { component: CreateOutline }), default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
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
                { icon: () => h(NIcon, { component: TrashOutline }), default: () => '删除' }
              ),
            default: () => '确定要删除该版本吗？'
          }
        )
      ]);
    }
  }
];

const loadData = async () => {
  loading.value = true;
  try {
    const params: any = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    if (props.platform && props.platform !== 'all') {
      params.platform = props.platform;
    }
    if (props.keyword) {
      params.keyword = props.keyword;
    }

    // Mock data
    dataList.value = generateMockData();
  } catch (e) {
    message.error('加载版本列表失败');
    dataList.value = [];
  } finally {
    loading.value = false;
  }
};

const generateMockData = (): VersionItem[] => {
  const platforms = ['android', 'ios', 'windows', 'mac'];
  const statuses = ['published', 'draft', 'disabled'];
  const versions = [
    { name: '3.2.1', code: '321' },
    { name: '3.2.0', code: '320' },
    { name: '3.1.9', code: '319' },
    { name: '3.1.8', code: '318' },
    { name: '3.1.7', code: '317' }
  ];

  return Array.from({ length: 15 }, (_, i) => {
    const version = versions[i % versions.length];
    const platform = platforms[i % platforms.length];
    const status = statuses[i % statuses.length];
    return {
      id: `version_${i + 1}`,
      versionCode: version.code,
      versionName: version.name,
      platform,
      minVersion: i === 0 ? '-' : versions[(i % versions.length) + 1]?.name || '3.1.0',
      downloadUrl: '/download/app.apk',
      changelog:
        i === 0
          ? '1. 优化性能，提升启动速度\n2. 修复已知问题\n3. 新增深色模式'
          : i === 1
            ? '1. 全新界面改版\n2. 支持多语言'
            : '1. 修复Bug\n2. 体验优化',
      isForce: i === 0,
      isLatest: i === 0,
      status,
      fileSize: `${(Math.random() * 100 + 20).toFixed(1)} MB`,
      createTime: new Date(Date.now() - i * 86400000 * 7).toLocaleString(getLocale()),
      createBy: '管理员'
    };
  });
};

const handleView = (record: VersionItem) => {
  message.info(`查看版本 v${record.versionName} 详情`);
};

const handleDelete = (record: VersionItem) => {
  message.success(`版本 v${record.versionName} 已删除`);
  emit('delete', record);
};

const reload = () => {
  pagination.page = 1;
  loadData();
};

defineExpose({ reload });

onMounted(() => {
  loadData();
});

watch(
  () => [props.platform, props.keyword],
  () => {
    reload();
  }
);
</script>

<template>
  <div class="version-list">
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="dataList"
        :pagination="pagination"
        :row-key="(row: VersionItem) => row.id"
        :loading="loading"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.version-list {
  margin-top: 16px;
}

.version-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.version-name {
  font-weight: 600;
  color: var(--text-1);
}
</style>
