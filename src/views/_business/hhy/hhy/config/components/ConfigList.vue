<script setup lang="ts">
import { h, onMounted, reactive, ref, watch } from 'vue';
import { NAvatar, NButton, NDataTable, NIcon, NImage, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CreateOutline, TrashOutline } from '@vicons/ionicons5';

interface ConfigItem {
  id: string | number;
  name: string;
  functionClassify: string;
  functionClassifyName?: string;
  functionLink: string;
  content?: string;
  buttonText?: string;
  icon?: string;
  backgroundImage?: string;
  synopsis?: string;
  synopsisColor?: string;
  nameColor?: string;
  userNames?: string;
  deptNames?: string;
  roleNames?: string;
  createTime: string;
}

const props = defineProps<{
  keyword?: string;
}>();

const emit = defineEmits<{
  (e: 'edit', record: ConfigItem): void;
  (e: 'delete', record: ConfigItem): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();
const loading = ref(false);
const dataList = ref<ConfigItem[]>([]);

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

const functionClassOptions = [
  { label: '办公应用', value: 'office' },
  { label: '文档管理', value: 'document' },
  { label: '系统设置', value: 'settings' },
  { label: '流程管理', value: 'workflow' },
  { label: '数据分析', value: 'data' },
  { label: '系统工具', value: 'system' }
];

const functionLinkOptions: Record<string, string> = {
  '1': '链接',
  '2': '栏目',
  '3': '应用',
  '4': '页面',
  '5': '其他'
};

const columns: DataTableColumns<ConfigItem> = [
  {
    title: '应用名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '功能分类',
    key: 'functionClassify',
    width: 120,
    render: row => {
      const option = functionClassOptions.find(opt => opt.value === row.functionClassify);
      return h(NTag, { size: 'small', type: 'info' }, () => option?.label || row.functionClassify);
    }
  },
  {
    title: '功能链接',
    key: 'content',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => {
      const linkType = functionLinkOptions[row.functionLink] || '未知';
      return h('div', {}, [
        h('span', { style: { color: '#999', marginRight: '8px' } }, `[${linkType}]`),
        h('span', {}, row.content || '-')
      ]);
    }
  },
  {
    title: '按钮文案',
    key: 'buttonText',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.buttonText || '-'
  },
  {
    title: '应用图标',
    key: 'icon',
    width: 80,
    render: row => {
      if (!row.icon) return h('span', { style: { color: '#999' } }, '无');
      return h(NAvatar, {
        size: 32,
        src: row.icon,
        onError: handleImgError
      });
    }
  },
  {
    title: '背景图片',
    key: 'backgroundImage',
    width: 100,
    render: row => {
      if (!row.backgroundImage) return h('span', { style: { color: '#999' } }, '无');
      return h(NImage, {
        src: row.backgroundImage,
        width: 60,
        height: 40,
        objectFit: 'cover',
        style: { borderRadius: '4px', cursor: 'pointer' },
        previewDisabled: false
      });
    }
  },
  {
    title: '简介',
    key: 'synopsis',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.synopsis || '-'
  },
  {
    title: '可见人员',
    key: 'userNames',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.userNames || '-'
  },
  {
    title: '可见部门',
    key: 'deptNames',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => row.deptNames || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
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
            default: () => '确定要删除该配置吗？'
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
    message.error('加载配置列表失败');
    dataList.value = [];
  } finally {
    loading.value = false;
  }
};

const generateMockData = (): ConfigItem[] => {
  return [
    {
      id: '1',
      name: '会议管理',
      functionClassify: 'office',
      functionLink: '1',
      content: '/meeting',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/667eea/ffffff?text=会',
      synopsis: '在线预约会议室，支持会议通知和签到',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '全部人员',
      deptNames: '全部部门',
      createTime: '2024-03-01 10:00:00'
    },
    {
      id: '2',
      name: '考勤打卡',
      functionClassify: 'office',
      functionLink: '1',
      content: '/attendance',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/10b981/ffffff?text=考',
      synopsis: '移动端考勤打卡，支持外勤打卡',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '全体员工',
      deptNames: '-',
      createTime: '2024-03-05 14:30:00'
    },
    {
      id: '3',
      name: '审批中心',
      functionClassify: 'workflow',
      functionLink: '1',
      content: '/approval',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/f59e0b/ffffff?text=批',
      synopsis: '统一的审批工作台，支持自定义审批流程',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '管理层',
      deptNames: '-',
      createTime: '2024-03-10 09:15:00'
    },
    {
      id: '4',
      name: '报表中心',
      functionClassify: 'data',
      functionLink: '1',
      content: '/hhy/reporting',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/ec4899/ffffff?text=报',
      synopsis: '可视化数据分析报表',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '数据分析师',
      deptNames: '数据中心',
      createTime: '2024-03-15 11:45:00'
    },
    {
      id: '5',
      name: '表单设计',
      functionClassify: 'document',
      functionLink: '2',
      content: '/form',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/8b5cf6/ffffff?text=表',
      synopsis: '拖拽式表单设计器',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '开发者',
      deptNames: '技术部',
      createTime: '2024-03-20 16:00:00'
    },
    {
      id: '6',
      name: '应用配置',
      functionClassify: 'settings',
      functionLink: '1',
      content: '/hhy/config',
      buttonText: '进入管理',
      icon: 'https://placehold.co/48x48/3b82f6/ffffff?text=配',
      synopsis: '管理中心应用配置',
      synopsisColor: '#85888F',
      nameColor: '#34365F',
      userNames: '管理员',
      deptNames: '-',
      createTime: '2024-03-25 08:30:00'
    }
  ];
};

const handleDelete = (record: ConfigItem) => {
  message.success(`配置「${record.name}」已删除`);
  emit('delete', record);
};

const handleImgError = (e: Event) => {
  const img = e.target as HTMLImageElement;
  img.src = 'https://placehold.co/48x48/e5e7eb/9ca3af?text=App';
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
  () => props.keyword,
  () => {
    reload();
  }
);
</script>

<template>
  <div class="config-list">
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="dataList"
        :pagination="pagination"
        :row-key="(row: ConfigItem) => row.id"
        :loading="loading"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.config-list {
  margin-top: 16px;
}
</style>
