<script setup lang="ts">
import { h, onMounted, ref } from 'vue';
import { NButton, NDataTable, useDialog, useMessage } from 'naive-ui';
import { SvgIcon } from '@/components/common';
import { delColumn, getListColumn, moduleNameOf } from '../api';
import type { KnowledgeColumn } from '../api';
import AddColumnModal from './AddColumnModal.vue';

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const dialog = useDialog();
const loading = ref(false);
const showModal = ref(false);
const currentEdit = ref<any>(null);
const tableData = ref<KnowledgeColumn[]>([]);

const columns = [
  { title: '栏目名称', key: 'name' },
  // 20261104-chenweihua：后端只存 module_id，模块名统一由前端字典换算
  { title: '模块', key: 'moduleId', render: (row: any) => moduleNameOf(row.moduleId) },
  {
    title: '可发布权限人员',
    key: 'releaseUsers',
    render: (row: any) => {
      const users =
        row.userList
          ?.filter((u: any) => u.type === 1)
          .map((u: any) => u.user?.name)
          .join('、') || '-';
      return users;
    }
  },
  {
    title: '可查看人员',
    key: 'viewUsers',
    render: (row: any) => {
      const users =
        row.userList
          ?.filter((u: any) => u.type === 2)
          .map((u: any) => u.user?.name)
          .join('、') || '-';
      return users;
    }
  },
  {
    title: '管理人员',
    key: 'managerUsers',
    render: (row: any) => {
      const users =
        row.userList
          ?.filter((u: any) => u.type === 3)
          .map((u: any) => u.user?.name)
          .join('、') || '-';
      return users;
    }
  },
  { title: '排序', key: 'sort' },
  {
    title: 'PC链接',
    key: 'pcLink',
    render: (row: any) => {
      // 20261104-chenweihua：moduleId 后端按字符串返回，比较前先归一化，避免类型不一致导致链接列恒为 '-'
      if (String(row.moduleId) === '1') {
        return `/DiszBodyPath?columnId=${row.id}`;
      }
      return '-';
    }
  },
  {
    title: '手机链接',
    key: 'mobileLink',
    render: (row: any) => {
      // 20261104-chenweihua：moduleId 后端按字符串返回，比较前先归一化，避免类型不一致导致链接列恒为 '-'
      if (String(row.moduleId) === '1') {
        return `/#/InformationHomeArticle/${row.name}`;
      }
      return '-';
    }
  },
  {
    title: '操作',
    key: 'action',
    width: 120,
    render: (row: any) => {
      return [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'error',
            onClick: () => handleDelete(row.id)
          },
          { default: () => '删除' }
        )
      ];
    }
  }
];

// 20261104-chenweihua：接口一次性返回全量，不传 page，翻页由 NDataTable 内部维护；
// 原来的 onUpdate / onUpdatePageSize 不是 naive-ui 的分页回调名，翻页不会触发
const pagination = {
  pageSize: 10,
  pageSizes: [10, 20, 30, 40],
  showSizePicker: true,
  showQuickJumper: true
};

onMounted(() => {
  loadData();
});

const loadData = async () => {
  loading.value = true;
  const { data, error } = await getListColumn();
  loading.value = false;
  if (error) {
    message.error('加载数据失败');
    return;
  }
  tableData.value = data || [];
};

const handleAdd = () => {
  currentEdit.value = null;
  showModal.value = true;
};

const handleEdit = (row: any) => {
  currentEdit.value = row;
  showModal.value = true;
};

const handleDelete = (id: string) => {
  dialog.warning({
    title: '提示',
    content: '是否删除?',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await delColumn({ id });
      if (error) {
        message.error('删除失败');
        return;
      }
      message.success('删除成功');
      loadData();
      emit('refresh');
    }
  });
};

const handleSuccess = () => {
  loadData();
  emit('refresh');
};
</script>

<template>
  <div class="column-list">
    <div class="toolbar">
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <SvgIcon icon="material-symbols:add" />
        </template>
        新建栏目
      </NButton>
    </div>

    <NDataTable
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :loading="loading"
      :row-key="(row: any) => row.id"
      :scroll-x="1200"
    />

    <AddColumnModal v-model:show="showModal" :edit-data="currentEdit" @success="handleSuccess" />
  </div>
</template>

<style scoped>
.column-list {
  /* 外层 tab-content 已统一 16px padding，子组件不再叠加 */
}

.toolbar {
  margin-bottom: 16px;
  text-align: right;
}
</style>
