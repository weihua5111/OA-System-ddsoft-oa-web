<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSpace,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, CreateOutline, EyeOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5';

interface Question {
  id: string;
  title: string;
  category: string;
  status: string;
  answerCount: number;
  createTime: string;
}

const router = useRouter();
const message = useMessage();

// Mock 数据
const mockQuestions = ref<Question[]>([
  {
    id: '1',
    title: 'Flowable流程变量如何跨节点传递？',
    category: 'IT技术',
    status: '已采纳',
    answerCount: 3,
    createTime: '2026-03-28'
  },
  {
    id: '2',
    title: 'PostgreSQL 锁等待超时如何排查？',
    category: '数据分析',
    status: '已回答',
    answerCount: 2,
    createTime: '2026-03-25'
  },
  {
    id: '3',
    title: 'Vue3 项目首屏加载优化方案',
    category: 'IT技术',
    status: '待回答',
    answerCount: 0,
    createTime: '2026-03-20'
  }
]);

// 状态
const activeTab = ref('all');
const searchKeyword = ref('');
const pageNo = ref(1);
const pageSize = ref(10);
const loading = ref(false);
const showDeleteModal = ref(false);
const currentDeleteId = ref<string | null>(null);

// 根据状态获取标签类型
const getStatusType = (status: string): 'success' | 'info' | 'warning' => {
  switch (status) {
    case '已采纳':
      return 'success';
    case '已回答':
      return 'info';
    case '待回答':
      return 'warning';
    default:
      return 'info';
  }
};

// 表格列定义
const columns: DataTableColumns<Question> = [
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'question-title', style: { cursor: 'pointer', color: '#667eea' } }, row.title);
    }
  },
  {
    title: '分类',
    key: 'category',
    width: 100
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      return h(NTag, { type: getStatusType(row.status), size: 'small' }, () => row.status);
    }
  },
  {
    title: '回答数',
    key: 'answerCount',
    width: 80,
    align: 'center'
  },
  {
    title: '发布时间',
    key: 'createTime',
    width: 120
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    align: 'center',
    render(row) {
      return h(NSpace, { size: 'small', justify: 'center' }, () => [
        h(
          NButton,
          {
            size: 'small',
            quaternary: true,
            onClick: () => handleView(row)
          },
          () => [h(NIcon, () => h(EyeOutline))]
        ),
        h(
          NButton,
          {
            size: 'small',
            quaternary: true,
            onClick: () => handleEdit(row)
          },
          () => [h(NIcon, () => h(CreateOutline))]
        ),
        h(
          NButton,
          {
            size: 'small',
            quaternary: true,
            type: 'error',
            onClick: () => handleDelete(row)
          },
          () => [h(NIcon, () => h(TrashOutline))]
        )
      ]);
    }
  }
];

// 过滤后的问题列表
const filteredQuestions = computed(() => {
  let result = mockQuestions.value;

  // Tab 过滤
  if (activeTab.value !== 'all') {
    const statusMap: Record<string, string> = {
      pending: '待回答',
      answered: '已回答',
      accepted: '已采纳'
    };
    result = result.filter(q => q.status === statusMap[activeTab.value]);
  }

  // 搜索过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(q => q.title.toLowerCase().includes(keyword) || q.category.toLowerCase().includes(keyword));
  }

  return result;
});

// 分页后的问题列表
const paginatedQuestions = computed(() => {
  const start = (pageNo.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredQuestions.value.slice(start, end);
});

// 总页数
const totalPages = computed(() => Math.ceil(filteredQuestions.value.length / pageSize.value));

// Tab 切换
const handleTabChange = () => {
  pageNo.value = 1;
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 查看问题
const handleView = (row: Question) => {
  router.push(`/market/answer/detail/${row.id}`);
};

// 编辑问题
const handleEdit = (row: Question) => {
  router.push(`/market/answer/edit/${row.id}`);
};

// 删除问题
const handleDelete = (row: Question) => {
  currentDeleteId.value = row.id;
  showDeleteModal.value = true;
};

// 确认删除
const confirmDelete = () => {
  if (currentDeleteId.value) {
    mockQuestions.value = mockQuestions.value.filter(q => q.id !== currentDeleteId.value);
    message.success('删除成功');
    showDeleteModal.value = false;
    currentDeleteId.value = null;
  }
};

// 新建问题
const handleCreate = () => {
  router.push('/market/answer/ask');
};
</script>

<template>
  <div class="my-question-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">我的提问</h1>
      <NButton type="primary" @click="handleCreate">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </NIcon>
        </template>
        发起提问
      </NButton>
    </div>

    <!-- Tabs 切换 -->
    <div class="tabs-section">
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTab name="all">全部</NTab>
        <NTab name="pending">待回答</NTab>
        <NTab name="answered">已回答</NTab>
        <NTab name="accepted">已采纳</NTab>
      </NTabs>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <NCard :bordered="false">
        <NSpace align="center" justify="space-between">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索我的问题..."
            clearable
            style="width: 300px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </NIcon>
            </template>
          </NInput>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
        </NSpace>
      </NCard>
    </div>

    <!-- 问题列表 -->
    <div class="list-section">
      <NCard v-loading="loading" :bordered="false">
        <NEmpty v-if="!loading && filteredQuestions.length === 0" description="暂无相关问题">
          <template #extra>
            <NButton size="small" type="primary" @click="handleCreate">立即提问</NButton>
          </template>
        </NEmpty>

        <NDataTable
          v-else
          :columns="columns"
          :data="paginatedQuestions"
          :bordered="false"
          :row-key="(row: Question) => row.id"
        />

        <!-- 分页 -->
        <div v-if="filteredQuestions.length > 0" class="pagination">
          <NPagination
            v-model:page="pageNo"
            :page-count="totalPages"
            :page-slot="5"
            show-quick-jumper
            @update:page="handlePageChange"
          />
        </div>
      </NCard>
    </div>

    <!-- 删除确认弹窗 -->
    <NModal
      v-model:show="showDeleteModal"
      preset="dialog"
      title="确认删除"
      content="确定要删除这个问题吗？删除后无法恢复。"
      positive-text="确定删除"
      negative-text="取消"
      @positive-click="confirmDelete"
      @negative-click="showDeleteModal = false"
    />
  </div>
</template>

<style scoped>
.my-question-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
}

.tabs-section {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 0 20px;
  margin-bottom: 16px;
}

.tabs-section :deep(.n-tabs-nav) {
  padding: 12px 0;
}

.search-section {
  margin-bottom: 16px;
}

.search-section :deep(.n-card) {
  border-radius: 12px;
}

.list-section :deep(.n-card) {
  border-radius: 12px;
}

.question-title:hover {
  text-decoration: underline;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>
