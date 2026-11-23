<script setup lang="ts">
import { computed, h, reactive, watch } from 'vue';
import { NButton, NDataTable, NIcon, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CreateOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import { db, removeVersion } from '../store';
import type { AppVersionConfig } from '../data';

const props = defineProps<{
  platform?: string;
  keyword?: string;
}>();

const emit = defineEmits<{
  (e: 'edit', record: AppVersionConfig): void;
  (e: 'delete', record: AppVersionConfig): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 30, 50],
  onChange: (page: number) => {
    pagination.page = page;
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
  }
});

const platformMap: Record<string, string> = {
  android: 'Android',
  ios: 'iOS',
  windows: 'Windows',
  mac: 'macOS'
};

const handleView = (record: AppVersionConfig) => {
  message.info(`查看版本 v${record.versionName} 详情`);
};

const handleDelete = (record: AppVersionConfig) => {
  removeVersion(record.id);
  message.success(`版本 v${record.versionName} 已删除`);
  emit('delete', record);
};

const columns: DataTableColumns<AppVersionConfig> = [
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

const filteredList = computed(() => {
  const keyword = (props.keyword || '').trim().toLowerCase();
  const platform = props.platform || 'all';
  return db.versions
    .filter(item => {
      const platformMatch = platform === 'all' || item.platform === platform;
      const keywordMatch =
        !keyword ||
        item.versionName.includes(keyword) ||
        item.platform.includes(keyword) ||
        (platformMap[item.platform] || '').toLowerCase().includes(keyword);
      return platformMatch && keywordMatch;
    })
    .sort((a, b) => b.createTime.localeCompare(a.createTime) || b.versionCode - a.versionCode);
});

const reload = () => {
  pagination.page = 1;
};

defineExpose({ reload });

watch(
  () => [props.platform, props.keyword],
  () => {
    reload();
  }
);

/** 删除记录后当前页可能已越界，回落到最后一页，避免表格显示空页 */
watch(
  () => filteredList.value.length,
  total => {
    const lastPage = Math.max(1, Math.ceil(total / pagination.pageSize));
    if (pagination.page > lastPage) pagination.page = lastPage;
  }
);
</script>

<template>
  <div class="version-list">
    <NDataTable
      :columns="columns"
      :data="filteredList"
      :pagination="pagination"
      :row-key="(row: AppVersionConfig) => row.id"
    />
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
