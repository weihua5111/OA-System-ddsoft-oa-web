<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NInput, NTag, useDialog, useMessage } from 'naive-ui';
import { delComment, getCommentList } from '../api';

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();
const dialog = useDialog();
const loading = ref(false);
const searchKeyword = ref('');
const tableData = ref<Record<string, any>[]>([]);

const columns = [
  { title: '评论内容', key: 'content', ellipsis: true },
  { title: '评论人', key: 'userName', width: 120 },
  { title: '问题标题', key: 'questionTitle', width: 200, ellipsis: true },
  { title: '点赞数', key: 'likeCount', width: 80 },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'action',
    width: 100,
    render: (row: any) => {
      return h(
        NButton,
        {
          size: 'small',
          text: true,
          type: 'error',
          onClick: () => handleDelete(row.id)
        },
        { default: () => '删除' }
      );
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

onMounted(() => {
  loadData();
});

const loadData = async () => {
  loading.value = true;
  try {
    const res = await getCommentList({
      keyword: searchKeyword.value,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    // flat 响应：成功体在 res.data，兼容数组或 { list } 两种分页形状
    if (!res.error && res.data) {
      const data = res.data as Record<string, any>[] | { list?: Record<string, any>[] };
      tableData.value = Array.isArray(data) ? data : data.list || [];
    }
  } catch (error) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pagination.page = 1;
  loadData();
};

const handleDelete = (id: string) => {
  dialog.warning({
    title: '提示',
    content: '是否删除该评论?',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await delComment({ id });
        if (!res.error) {
          message.success('删除成功');
          loadData();
          emit('refresh');
        } else {
          const backendMsg = (res.error.response?.data as { msg?: string; message?: string } | undefined)?.msg
            || (res.error.response?.data as { msg?: string; message?: string } | undefined)?.message;
          message.error(backendMsg || '删除失败');
        }
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
};
</script>

<template>
  <div class="comment-list">
    <div class="toolbar">
      <NInput
        v-model:value="searchKeyword"
        placeholder="搜索评论内容..."
        clearable
        style="max-width: 300px"
        @keyup.enter="handleSearch"
      />
      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </div>

    <NDataTable
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :loading="loading"
      :row-key="(row: any) => row.id"
    />
  </div>
</template>

<style scoped>
.comment-list {
  padding: 16px;
}

.toolbar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  align-items: center;
}
</style>
