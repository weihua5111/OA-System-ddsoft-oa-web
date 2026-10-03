<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDatePicker, NInput, NSpace, NTag, useMessage } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { findMyAlreadyInvolved } from '../api';
import QuestionnairePreview from './QuestionnairePreview.vue';

const message = useMessage();
const loading = ref(false);
const tableData = ref<any[]>([]);
const showPreview = ref(false);
const previewData = ref<any>(null);
const startTime = ref<number | null>(null);
const endTime = ref<number | null>(null);

const searchForm = reactive({
  title: '',
  startTime: '',
  endTime: ''
});

const columns = [
  { title: '问卷标题', key: 'title', width: 200, ellipsis: true },
  {
    title: '状态',
    key: 'submitState',
    width: 100,
    render: (row: any) => {
      return h(NTag, { type: 'success', size: 'small' }, { default: () => '已提交' });
    }
  },
  { title: '创建人', key: 'createUserName', width: 120 },
  { title: '开始时间', key: 'startTime', width: 180 },
  { title: '结束时间', key: 'endTime', width: 180 },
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
          type: 'primary',
          onClick: () => handleView(row)
        },
        { default: () => '查看' }
      );
    }
  }
];

const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 40],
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
    const params = {
      ...searchForm,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    const res = await findMyAlreadyInvolved(params);
    if (res.code === 0) {
      tableData.value = res.data || [];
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

const handleStartTimeChange = (value: number | null) => {
  searchForm.startTime = value ? new Date(value).toLocaleString(getLocale()) : '';
};

const handleEndTimeChange = (value: number | null) => {
  searchForm.endTime = value ? new Date(value).toLocaleString(getLocale()) : '';
};

const handleView = async (row: any) => {
  previewData.value = row;
  showPreview.value = true;
};
</script>

<template>
  <div class="participation-list">
    <div class="toolbar">
      <NSpace>
        <NInput
          v-model:value="searchForm.title"
          placeholder="请输入问卷名称"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <NDatePicker
          v-model:value="startTime"
          type="datetime"
          placeholder="开始时间"
          clearable
          style="width: 200px"
          @update:value="handleStartTimeChange"
        />
        <NDatePicker
          v-model:value="endTime"
          type="datetime"
          placeholder="结束时间"
          clearable
          style="width: 200px"
          @update:value="handleEndTimeChange"
        />
        <NButton type="primary" @click="handleSearch">搜索</NButton>
      </NSpace>
    </div>

    <NDataTable
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :loading="loading"
      :row-key="(row: any) => row.id"
    />

    <!-- 问卷预览 -->
    <QuestionnairePreview v-model:show="showPreview" :questionnaire-data="previewData" />
  </div>
</template>

<style scoped>
.participation-list {
  padding: 16px;
}

.toolbar {
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
