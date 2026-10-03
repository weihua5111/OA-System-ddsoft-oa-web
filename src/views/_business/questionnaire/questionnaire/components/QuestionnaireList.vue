<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NIcon,
  NInput,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  closeQuestionnaire,
  deleteQuestionnaire,
  getQuestionnaireDetail,
  getQuestionnaireList,
  publishQuestionnaire
} from '@/service/api/questionnaire';
import { getLocale } from '@/utils/format';
import QuestionnairePreview from './QuestionnairePreview.vue';

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'open-add'): void;
  (e: 'open-preview'): void;
}>();

const message = useMessage();
const dialog = useDialog();
const loading = ref(false);
const listMode = ref('all');
const showPreview = ref(false);
const previewData = ref<any>(null);
const tableData = ref<any[]>([]);
const startTime = ref<number | null>(null);
const endTime = ref<number | null>(null);

const searchForm = reactive({
  title: '',
  state: null as number | null,
  startTime: '',
  endTime: ''
});

const stateOptions = [
  { label: '未发布', value: 1 },
  { label: '已发布', value: 2 },
  { label: '已开始', value: 3 },
  { label: '已结束', value: 4 }
];

const columns = [
  { title: '问卷标题', key: 'title', width: 200, ellipsis: true },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render: (row: any) => {
      const stateMap: Record<number, { type: string; label: string }> = {
        1: { type: 'error', label: '未发布' },
        2: { type: 'info', label: '已发布' },
        3: { type: 'warning', label: '已开始' },
        4: { type: 'success', label: '已结束' }
      };
      const state = stateMap[row.state] || { type: 'default', label: '未知' };
      return h(NTag, { type: state.type, size: 'small' }, { default: () => state.label });
    }
  },
  {
    title: '题目数',
    key: 'questionCount',
    width: 100,
    render: (row: any) => {
      return (row.singleChoice || 0) + (row.multipleChoice || 0);
    }
  },
  { title: '创建人', key: 'createUserName', width: 120 },
  { title: '开始时间', key: 'startTime', width: 180 },
  { title: '结束时间', key: 'endTime', width: 180 },
  {
    title: '操作',
    key: 'action',
    width: 280,
    render: (row: any) => {
      return h('div', { class: 'action-buttons' }, [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handlePreview(row)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            disabled: row.state === 3 || row.state === 4,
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
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            disabled: row.state !== 1,
            onClick: () => handleUpdateState(row.id, 2)
          },
          { default: () => '发布' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            disabled: row.state === 4,
            onClick: () => handleUpdateState(row.id, 4)
          },
          { default: () => '结束' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            disabled: row.state !== 4,
            onClick: () => handleExport(row)
          },
          { default: () => '导出' }
        )
      ]);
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
    const res = await getQuestionnaireList({
      keyword: searchForm.title,
      state: searchForm.state || undefined,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });

    if (res) {
      tableData.value = res.list || [];
      pagination.page = res.pageNo || 1;
      pagination.pageSize = res.pageSize || 10;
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

const handleModeChange = () => {
  pagination.page = 1;
  loadData();
};

const handleStartTimeChange = (value: number | null) => {
  searchForm.startTime = value ? new Date(value).toLocaleString(getLocale()) : '';
};

const handleEndTimeChange = (value: number | null) => {
  searchForm.endTime = value ? new Date(value).toLocaleString(getLocale()) : '';
};

const handleAdd = () => {
  emit('open-add');
};

const handleEdit = async (row: any) => {
  try {
    const res = await getQuestionnaireDetail(row.id);
    if (res) {
      // 打开编辑弹窗
      message.info('加载问卷数据成功，请编辑');
    }
  } catch (error) {
    message.error('加载问卷数据失败');
  }
};

const handlePreview = async (row: any) => {
  try {
    const res = await getQuestionnaireDetail(row.id);
    if (res) {
      previewData.value = res;
      showPreview.value = true;
    }
  } catch (error) {
    message.error('加载预览数据失败');
  }
};

const handleDelete = (id: string) => {
  dialog.warning({
    title: '提示',
    content: '是否删除?',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteQuestionnaire(id);
        message.success('删除成功');
        loadData();
        emit('refresh');
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
};

const handleUpdateState = async (id: string, state: number) => {
  try {
    if (state === 2) {
      await publishQuestionnaire(id);
    } else if (state === 4) {
      await closeQuestionnaire(id);
    }
    message.success('操作成功');
    loadData();
    emit('refresh');
  } catch (error) {
    message.error('操作失败');
  }
};

const handleExport = async (row: any) => {
  try {
    message.success('导出功能开发中');
  } catch (error) {
    message.error('导出失败');
  }
};
</script>

<template>
  <div class="questionnaire-list">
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
        <NSelect
          v-model:value="searchForm.state"
          :options="stateOptions"
          placeholder="请选择状态"
          clearable
          style="width: 150px"
        />
        <NButton type="primary" @click="handleSearch">搜索</NButton>
      </NSpace>
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon aria-hidden="true"><AddIcon /></NIcon>
        </template>
        新建问卷
      </NButton>
    </div>

    <NRadioGroup v-model:value="listMode" class="mode-switch" @update:value="handleModeChange">
      <NRadioButton value="all">全部</NRadioButton>
      <NRadioButton value="my">我新建的</NRadioButton>
    </NRadioGroup>

    <NDataTable
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :loading="loading"
      :row-key="(row: any) => row.id"
    />

    <!-- 预览弹窗 -->
    <QuestionnairePreview v-model:show="showPreview" :questionnaire-data="previewData" />
  </div>
</template>

<style scoped>
.questionnaire-list {
  padding: 16px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 12px;
}

.mode-switch {
  margin-bottom: 16px;
}

.action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
