<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchAnswerCategoryList, fetchAnswerQuestionList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const filterStatus = ref(null);
const filterCategory = ref(null);
const loading = ref(false);
const tableData = ref<any[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page: number) => {
    pagination.page = page;
    loadTableData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    loadTableData();
  }
});

const statusOptions = [
  { label: '待审核', value: 'pending' },
  { label: '已发布', value: 'published' },
  { label: '已关闭', value: 'closed' }
];

const categoryOptions = ref<{ label: string; value: number }[]>([]);

// 审核弹窗
const auditModalVisible = ref(false);
const auditForm = reactive({
  id: null as number | null,
  status: 'published',
  reason: ''
});

const columns = [
  {
    title: '问题信息',
    key: 'questionTitle',
    ellipsis: { tooltip: true },
    render: (row: any) => {
      const tagChildren: ReturnType<typeof h>[] = [];
      if (row.categoryName) {
        tagChildren.push(h(NTag, { size: 'tiny', type: 'info' }, { default: () => row.categoryName }));
      }
      tagChildren.push(
        ...((row.tags as string[]) || []).map((tag: string) =>
          h(NTag, { size: 'tiny', bordered: false }, { default: () => tag })
        )
      );

      return h('div', { class: 'question-cell' }, [
        h('div', { class: 'question-header' }, [
          h(NAvatar, { src: row.userPhoto, size: 'small' }),
          h('span', { class: 'user-name' }, row.userName || '匿名用户')
        ]),
        h('div', { class: 'question-title' }, row.questionTitle),
        h('div', { class: 'question-tags' }, tagChildren)
      ]);
    }
  },
  {
    title: '悬赏',
    key: 'rewardPoints',
    width: 100,
    render: (row: any) => {
      if (row.rewardPoints > 0) {
        return h(
          NTag,
          { type: 'warning', size: 'small' },
          {
            default: () => `${row.rewardPoints} 积分`
          }
        );
      }
      return h('span', { style: { color: '#999' } }, '-');
    }
  },
  {
    title: '回答',
    key: 'answerCount',
    width: 80,
    render: (row: any) => {
      return h('div', { class: 'answer-count' }, [
        h(NIcon, { size: 16, color: '#667eea' }, { default: () => h(ChatboxIcon) }),
        h('span', {}, row.answerCount || 0)
      ]);
    }
  },
  {
    title: '浏览',
    key: 'readCount',
    width: 80
  },
  {
    title: '点赞',
    key: 'likeCount',
    width: 80
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: any) => {
      const statusMap: Record<string, { type: string; text: string }> = {
        pending: { type: 'warning', text: '待审核' },
        published: { type: 'success', text: '已发布' },
        closed: { type: 'default', text: '已关闭' }
      };
      const status = statusMap[row.status] || { type: 'default', text: row.status };
      return h(NTag, { type: status.type as any, size: 'small' }, { default: () => status.text });
    }
  },
  {
    title: '采纳',
    key: 'accepted',
    width: 80,
    render: (row: any) => {
      return row.accepted
        ? h(NTag, { type: 'success', size: 'small' }, { default: () => '已采纳' })
        : h('span', { style: { color: '#999' } }, '未采纳');
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: (row: any) => {
      const btns = [];
      if (row.status === 'pending') {
        btns.push(
          h(
            NButton,
            {
              size: 'tiny',
              type: 'primary',
              onClick: () => handleAudit(row)
            },
            { default: () => '审核' }
          )
        );
      }
      if (row.status === 'published') {
        btns.push(
          h(
            NButton,
            {
              size: 'tiny',
              type: 'warning',
              onClick: () => handleClose(row)
            },
            { default: () => '关闭' }
          )
        );
      }
      btns.push(
        h(
          NButton,
          {
            size: 'tiny',
            onClick: () => handleEdit(row)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'tiny',
            type: 'error',
            onClick: () => handleDelete(row)
          },
          { default: () => '删除' }
        )
      );
      return h(NSpace, null, { default: () => btns });
    }
  }
];

onMounted(() => {
  loadTableData();
  loadCategoryOptions();
});

const loadTableData = async () => {
  loading.value = true;
  try {
    const res = await fetchAnswerQuestionList({
      keyword: searchKeyword.value || undefined,
      categoryId: filterCategory.value || undefined,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    if (res) {
      const data = res as any;
      tableData.value = (data.list || data.records || []).map((item: any) => ({
        ...item,
        status: item.status || 'pending'
      }));
      pagination.page = data.pageNo || 1;
      pagination.pageSize = data.pageSize || 20;
    }
  } catch {
    message.error('加载问题列表失败');
  } finally {
    loading.value = false;
  }
};

const loadCategoryOptions = async () => {
  try {
    const res = await fetchAnswerCategoryList();
    if (res) {
      categoryOptions.value = (res as any[]).map((item: any) => ({
        label: item.name,
        value: Number(item.id)
      }));
    }
  } catch {
    message.error('加载分类失败');
  }
};

const handleSearch = () => {
  pagination.page = 1;
  loadTableData();
};

const handleReset = () => {
  searchKeyword.value = '';
  filterStatus.value = null;
  filterCategory.value = null;
  handleSearch();
};

const handleAdd = () => {
  router.push('/module/qa/add');
};

const handleEdit = (row: any) => {
  router.push(`/module/qa/add?id=${row.id}`);
};

const handleAudit = (row: any) => {
  auditForm.id = row.id as number;
  auditForm.status = 'published';
  auditForm.reason = '';
  auditModalVisible.value = true;
};

const handleAuditConfirm = async () => {
  try {
    await fetch('/api/module/question/audit', {
      method: 'post',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: auditForm.id, status: auditForm.status, reason: auditForm.reason })
    });
    message.success('审核成功');
    auditModalVisible.value = false;
    loadTableData();
  } catch {
    message.error('审核失败');
  }
};

const handleClose = async (row: any) => {
  try {
    await fetch('/api/module/question/status', {
      method: 'post',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, status: 'closed' })
    });
    message.success('问题已关闭');
    loadTableData();
  } catch {
    message.error('操作失败');
  }
};

const handleDelete = async (row: any) => {
  try {
    await fetch(`/api/module/question/delete/${row.id}`, { method: 'delete' });
    message.success('删除成功');
    loadTableData();
  } catch {
    message.error('删除失败');
  }
};
</script>

<template>
  <div class="qa-list-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2>问答管理</h2>
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon aria-hidden="true"><AddIcon /></NIcon>
        </template>
        发布问题
      </NButton>
    </div>

    <!-- 筛选区域 -->
    <NCard class="filter-card" :bordered="false">
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NInput v-model:value="searchKeyword" placeholder="搜索问题标题" clearable @keyup.enter="handleSearch">
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
        </NGi>
        <NGi>
          <NSelect v-model:value="filterStatus" :options="statusOptions" placeholder="问题状态" clearable />
        </NGi>
        <NGi>
          <NSelect v-model:value="filterCategory" :options="categoryOptions" placeholder="问题分类" clearable />
        </NGi>
        <NGi>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 数据表格 -->
    <NCard class="table-card" :bordered="false">
      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: any) => row.id"
      />
    </NCard>

    <!-- 审核弹窗 -->
    <NModal v-model:show="auditModalVisible" preset="card" title="审核问题" style="max-width: 500px">
      <NForm :model="auditForm" label-placement="top">
        <NFormItem label="审核结果">
          <NRadioGroup v-model:value="auditForm.status">
            <NRadio value="published">通过</NRadio>
            <NRadio value="rejected">拒绝</NRadio>
            <NRadio value="closed">关闭</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="审核意见">
          <NInput v-model:value="auditForm.reason" type="textarea" :rows="3" placeholder="请输入审核意见" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NButton @click="auditModalVisible = false">取消</NButton>
        <NButton type="primary" @click="handleAuditConfirm">确定</NButton>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.qa-list-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-header h2 {
  margin: 0;
  font-size: 20px;
  color: var(--text-1);
}

.filter-card {
  margin-bottom: 16px;
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.table-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.question-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.question-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-name {
  font-size: 12px;
  color: var(--text-2);
}

.question-title {
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.4;
}

.question-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}

.answer-count {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-2);
}
</style>
