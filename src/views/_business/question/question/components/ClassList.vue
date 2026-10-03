<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NIcon, NTag, useDialog, useMessage } from 'naive-ui';
import { delClass, getListClass } from '../api';
import AddClassModal from './AddClassModal.vue';

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const loading = ref(false);
const showModal = ref(false);
const currentEdit = ref<any>(null);
const tableData = ref([]);

const columns = [
  { title: '栏目名称', key: 'columnName' },
  { title: '模块', key: 'moduleName' },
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

const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [20, 30, 40],
  showSizePicker: true,
  showQuickJumper: true,
  onUpdate: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});

const dialog = useDialog();

onMounted(() => {
  loadData();
});

const loadData = async () => {
  loading.value = true;
  try {
    const res = await getListClass({
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    if (res.code === 0) {
      tableData.value = res.data || [];
    }
  } catch (error) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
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
      try {
        const res = await delClass({ id });
        if (res.code === 0) {
          message.success('删除成功');
          loadData();
          emit('refresh');
        } else {
          message.error(res.message || '删除失败');
        }
      } catch (error) {
        message.error('删除失败');
      }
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
          <NIcon aria-hidden="true"><AddIcon /></NIcon>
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
