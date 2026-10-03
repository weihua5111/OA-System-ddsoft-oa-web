<script setup lang="ts">
/**
 * 问卷列表管理页面
 * FlowEngine 社区问卷模块
 * 功能：问卷列表展示、搜索、分页、创建/编辑/删除/发布/结束
 */
import { defineOptions } from 'vue';
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  closeQuestionnaire,
  deleteQuestionnaire,
  fetchQuestionnaireList,
  publishQuestionnaire
} from '@/service/api/community';
import type { CommunityQuestionnaire } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'CommunityQuestionnaireList' });

const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const tableData = ref<CommunityQuestionnaire[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 搜索
const searchKeyword = ref('');
const searchState = ref<number | undefined>(undefined);

// 状态选项
const stateOptions = [
  { label: '全部状态', value: undefined },
  { label: '草稿', value: 0 },
  { label: '收集中', value: 1 },
  { label: '已结束', value: 2 }
];

// ==================== 表格列定义 ====================
const columns: DataTableColumns<CommunityQuestionnaire> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: '问卷标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render: row => {
      const stateMap: Record<string, { type: 'default' | 'success' | 'warning'; text: string }> = {
        draft: { type: 'default', text: '草稿' },
        0: { type: 'default', text: '草稿' },
        published: { type: 'success', text: '收集中' },
        1: { type: 'success', text: '收集中' },
        closed: { type: 'warning', text: '已结束' },
        2: { type: 'warning', text: '已结束' }
      };
      const config = stateMap[String(row.state)] || stateMap.draft;
      return h(NTag, { type: config.type, size: 'small' }, () => config.text);
    }
  },
  {
    title: '参与人数',
    key: 'submittedCount',
    width: 100,
    render: row => row.submittedCount || 0
  },
  {
    title: '截止时间',
    key: 'endTime',
    width: 170,
    ellipsis: { tooltip: true },
    render: row => (row.endTime ? new Date(row.endTime).toLocaleString(getLocale()) : '无限制')
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, () => '编辑'),
        h(NButton, { size: 'small', type: 'info', onClick: () => handlePreview(row) }, () => '预览'),
        row.state === 0 || row.state === 'draft'
          ? h(NButton, { size: 'small', type: 'success', onClick: () => handlePublish(row) }, () => '发布')
          : row.state === 1 || row.state === 'published'
            ? h(NButton, { size: 'small', type: 'warning', onClick: () => handleClose(row) }, () => '结束')
            : null,
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '删除'),
            default: () => '确定删除该问卷吗？'
          }
        )
      ])
  }
];

// ==================== 方法 ====================

/** 加载问卷列表 */
async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchKeyword.value || undefined,
      state: searchState.value
    };

    const res = await fetchQuestionnaireList(params);
    tableData.value = res.data?.list || res.data || [];
    total.value = res.data?.total || tableData.value.length;
  } catch (error) {
    console.error('加载问卷列表失败:', error);
    message.error('加载问卷列表失败');
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置 */
function handleReset() {
  searchKeyword.value = '';
  searchState.value = undefined;
  pagination.page = 1;
  loadData();
}

/** 新增问卷 */
function handleAdd() {
  router.push('/community/questionnaire/create');
}

/** 编辑问卷 */
function handleEdit(row: CommunityQuestionnaire) {
  router.push({
    path: '/community/questionnaire/create',
    query: { id: String(row.id) }
  });
}

/** 预览问卷 */
function handlePreview(row: CommunityQuestionnaire) {
  router.push({
    path: '/community/questionnaire/preview',
    query: { id: String(row.id) }
  });
}

/** 发布问卷 */
async function handlePublish(row: CommunityQuestionnaire) {
  try {
    await publishQuestionnaire(row.id);
    message.success('发布成功');
    loadData();
  } catch (error) {
    message.error('发布失败');
  }
}

/** 结束问卷 */
async function handleClose(row: CommunityQuestionnaire) {
  try {
    await closeQuestionnaire(row.id);
    message.success('问卷已结束');
    loadData();
  } catch (error) {
    message.error('操作失败');
  }
}

/** 删除问卷 */
async function handleDelete(row: CommunityQuestionnaire) {
  try {
    await deleteQuestionnaire(row.id);
    message.success('删除成功');
    loadData();
  } catch (error) {
    message.error('删除失败');
  }
}

/** 刷新 */
function handleRefresh() {
  loadData();
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="questionnaire-list-container">
    <NCard :bordered="false" class="list-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">问卷管理</span>
          <NSpace>
            <NButton type="primary" @click="handleAdd">
              <template #icon>
                <Icon icon="material-symbols:add" aria-hidden="true" />
              </template>
              创建问卷
            </NButton>
            <NButton @click="handleRefresh">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 搜索栏 -->
      <div class="search-bar">
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索问卷标题..."
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>
        <NSelect
          v-model:value="searchState"
          :options="stateOptions"
          placeholder="问卷状态"
          style="width: 140px"
          clearable
        />
        <NSpace>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: CommunityQuestionnaire) => row.id"
        :scroll-x="1200"
        striped
      />
    </NCard>
  </div>
</template>

<style scoped>
.questionnaire-list-container {
  padding: 16px;
}

.list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
}

.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
</style>
