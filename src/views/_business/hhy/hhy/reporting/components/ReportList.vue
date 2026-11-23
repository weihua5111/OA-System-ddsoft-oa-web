<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NAvatar, NButton, NDataTable, NIcon, NImage, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ConstructOutline, CopyOutline, CreateOutline, EyeOutline, TrashOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

interface ReportItem {
  ureportId: string | number;
  ureportName: string;
  ureportType: string;
  ureportTypeName?: string;
  description?: string;
  imagesUrl?: string;
  previewUrl?: string;
  ureportUrl?: string;
  createTime: string;
  createUser?: string;
  userNames?: string[];
  likeCount?: number;
  viewCount?: number;
}

const props = defineProps<{
  keyword?: string | null;
  type?: string | null;
  selectedRows?: any[];
}>();

const emit = defineEmits<{
  (e: 'selection-change', rows: any[]): void;
  (e: 'edit', record: ReportItem): void;
  (e: 'delete', record: ReportItem): void;
  (e: 'preview', record: ReportItem): void;
  (e: 'copy', record: ReportItem): void;
  (e: 'designer', record: ReportItem): void;
}>();

const message = useMessage();
const tableRef = ref();
const loading = ref(false);
const dataList = ref<ReportItem[]>([]);
const selectedKeys = ref<(string | number)[]>([]);

const rowSelection = computed(() => ({
  checkedRowKeys: selectedKeys.value,
  onUpdateCheckedRowKeys: (keys: (string | number)[]) => {
    selectedKeys.value = keys;
    const selected = dataList.value.filter(item => keys.includes(item.ureportId));
    emit('selection-change', selected);
  }
}));

const pagination = reactive({
  page: 1,
  pageSize: 12,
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

const reportTypeMap: Record<string, string> = {
  sales: '销售报表',
  finance: '财务报表',
  operation: '运营报表',
  hr: '人力资源',
  analysis: '数据分析'
};

const columns: DataTableColumns<ReportItem> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '报表名称',
    key: 'ureportName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '报表描述',
    key: 'description',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.description) return '-';
      return h('span', { innerHTML: sanitizeRichTextHtml(row.description), style: { maxWidth: '200px' } });
    }
  },
  {
    title: '报表分类',
    key: 'ureportType',
    width: 120,
    render: row => {
      return h(NTag, { size: 'small', type: 'info' }, () => reportTypeMap[row.ureportType] || row.ureportType);
    }
  },
  {
    title: '封面图',
    key: 'imagesUrl',
    width: 100,
    render: row => {
      if (!row.imagesUrl) return h('span', { style: { color: '#999' } }, '无');
      return h(NImage, {
        src: row.imagesUrl,
        width: 60,
        height: 40,
        objectFit: 'cover',
        style: { borderRadius: '4px' },
        previewDisabled: false
      });
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '使用人员',
    key: 'userNames',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.userNames || row.userNames.length === 0) return '-';
      return h('span', {}, row.userNames.slice(0, 2).join(', ') + (row.userNames.length > 2 ? '...' : ''));
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () => emit('preview', row)
          },
          { icon: () => h(NIcon, { component: EyeOutline }), default: () => '预览' }
        ),
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () => emit('copy', row)
          },
          { icon: () => h(NIcon, { component: CopyOutline }), default: () => '复制' }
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
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'warning',
            onClick: () => emit('designer', row)
          },
          { icon: () => h(NIcon, { component: ConstructOutline }), default: () => '设计' }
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
            default: () => '确定要删除该报表吗？'
          }
        )
      ]);
    }
  }
];

const loadData = async () => {
  loading.value = true;
  try {
    // Mock data
    dataList.value = generateMockData();
  } catch (e) {
    message.error('加载报表列表失败');
    dataList.value = [];
  } finally {
    loading.value = false;
  }
};

const generateMockData = (): ReportItem[] => {
  const types = ['sales', 'finance', 'operation', 'hr', 'analysis'];
  return Array.from({ length: 20 }, (_, i) => {
    const type = types[i % types.length];
    return {
      ureportId: `report_${i + 1}`,
      ureportName: `${reportTypeMap[type]} ${i + 1}`,
      ureportType: type,
      description: i % 3 === 0 ? `<p>这是${reportTypeMap[type]}的详细描述，包含关键指标和分析维度。</p>` : '',
      imagesUrl: i % 2 === 0 ? `https://placehold.co/200x150/667eea/ffffff?text=${reportTypeMap[type]}` : undefined,
      previewUrl: `/report/preview/${i + 1}`,
      ureportUrl: `/report/designer/${i + 1}`,
      createTime: new Date(Date.now() - i * 86400000 * 3).toLocaleString(getLocale()),
      createUser: '管理员',
      userNames: i % 2 === 0 ? ['张三', '李四', '王五'] : ['赵六'],
      likeCount: Math.floor(Math.random() * 100),
      viewCount: Math.floor(Math.random() * 1000)
    };
  });
};

const handleDelete = (record: ReportItem) => {
  message.success(`报表「${record.ureportName}」已删除`);
  emit('delete', record);
};

const handleSelection = (keys: (string | number)[]) => {
  selectedKeys.value = keys;
  const selected = dataList.value.filter(item => keys.includes(item.ureportId));
  emit('selection-change', selected);
};

const reload = () => {
  pagination.page = 1;
  loadData();
};

const clearSelection = () => {
  selectedKeys.value = [];
};

defineExpose({ reload, clearSelection });

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="report-list">
    <NSpin :show="loading">
      <NDataTable
        ref="tableRef"
        :columns="columns"
        :data="dataList"
        :pagination="pagination"
        :row-key="(row: ReportItem) => row.ureportId"
        :loading="loading"
        :row-selection="rowSelection"
        @update:checkbox-row-keys="handleSelection"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.report-list {
  margin-top: 16px;
}
</style>
