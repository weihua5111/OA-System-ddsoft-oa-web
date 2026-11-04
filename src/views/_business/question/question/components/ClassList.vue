<script setup lang="ts">
import { h, onMounted, ref } from 'vue';
import { NButton, NDataTable, useDialog, useMessage } from 'naive-ui';
import { SvgIcon } from '@/components/common';
import { delClass, getListClass, moduleNameOf } from '../api';
import type { KnowledgeClass } from '../api';
import AddClassModal from './AddClassModal.vue';

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const loading = ref(false);
const showModal = ref(false);
const currentEdit = ref<any>(null);
const tableData = ref<KnowledgeClass[]>([]);

const columns = [
  { title: '栏目名称', key: 'columnName' },
  // 20261104-chenweihua：后端只存 module_id，模块名统一由前端字典换算
  { title: '模块', key: 'moduleId', render: (row: any) => moduleNameOf(row.moduleId) },
  { title: '类型名称', key: 'name' },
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
    title: '操作',
    key: 'action',
    width: 180,
    render: (row: any) => {
      return [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => copyUrl(row)
          },
          { default: () => '复制链接' }
        ),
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

// 20261104-chenweihua：接口一次性返回全量，这里不传 page，翻页/改每页条数由 NDataTable 内部维护；
// 原来写的 onUpdate / onUpdatePageSize 不是 naive-ui 的分页回调名，翻页时根本不会触发
const pagination = {
  pageSize: 20,
  pageSizes: [20, 30, 40],
  showSizePicker: true,
  showQuickJumper: true
};

const dialog = useDialog();

onMounted(() => {
  loadData();
});

const loadData = async () => {
  loading.value = true;
  // 20261104-chenweihua：flat request 返回 { data, error }，一次取全量，
  // 分页交给 NDataTable 在本地切片（栏目/分类是配置数据，量级很小）
  const { data, error } = await getListClass();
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
      const { error } = await delClass({ id });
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

const copyUrl = (row: any) => {
  const url = `${window.location.host}/question/class/detail?id=${row.id}&title=${row.name}`;
  navigator.clipboard.writeText(url).then(() => {
    message.success('复制成功');
    window.open(`/question/class/detail?id=${row.id}&title=${row.name}`, '_blank');
  });
};

const handleSuccess = () => {
  loadData();
  emit('refresh');
};
</script>

<template>
  <div class="class-list">
    <div class="toolbar">
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <SvgIcon icon="material-symbols:add" />
        </template>
        新建类型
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

    <AddClassModal v-model:show="showModal" :edit-data="currentEdit" @success="handleSuccess" />
  </div>
</template>

<style scoped>
.class-list {
  /* 外层 tab-content 已统一 16px padding，子组件不再叠加 */
}

.toolbar {
  margin-bottom: 16px;
  text-align: right;
}
</style>
