<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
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
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import { fetchWikiCategoryList, fetchWikiEntryList, fetchWikiVersionList } from '@/service/api/market';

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
  { label: '已拒绝', value: 'rejected' }
];

const categoryOptions = ref<{ label: string; value: number }[]>([]);

// 审核弹窗
const auditModalVisible = ref(false);
const auditForm = reactive({
  id: null as number | null,
  status: 'published',
  reason: ''
});

// 版本历史弹窗
const versionModalVisible = ref(false);
const versionList = ref<any[]>([]);
const currentVersion = ref(1);

const columns = [
  {
    title: '词条标题',
    key: 'entryTitle',
    ellipsis: { tooltip: true },
    render: (row: any) => {
      return h('div', { class: 'entry-title-cell' }, [
        h('span', { class: 'entry-title' }, row.entryTitle),
        h('span', { class: 'entry-version' }, `v${row.version || 1}`)
      ]);
    }
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 120
  },
  {
    title: '编辑者',
    key: 'userName',
    width: 120
  },
  {
    title: '浏览量',
    key: 'readCount',
    width: 100
  },
  {
    title: '收藏',
    key: 'favoriteCount',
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
        rejected: { type: 'error', text: '已拒绝' }
      };
      const status = statusMap[row.status] || { type: 'default', text: row.status };
      return h(NTag, { type: status.type as any, size: 'small' }, { default: () => status.text });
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
    width: 220,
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
            onClick: () => handleShowVersion(row)
          },
          { default: () => '版本' }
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
    const res = await fetchWikiEntryList({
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
    message.error('加载词条列表失败');
  } finally {
    loading.value = false;
  }
};

const loadCategoryOptions = async () => {
  try {
    const res = await fetchWikiCategoryList();
    if (res) {
      categoryOptions.value = (res as any[]).map((item: any) => ({
        label: item.categoryName,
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
  router.push('/module/encyclopedia/add');
};

const handleEdit = (row: any) => {
  router.push(`/module/encyclopedia/add?id=${row.id}`);
};

const handleAudit = (row: any) => {
  auditForm.id = row.id as number;
  auditForm.status = 'published';
  auditForm.reason = '';
  auditModalVisible.value = true;
};

const handleAuditConfirm = async () => {
  try {
    await fetch('/api/module/entry/audit', {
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

const handleShowVersion = async (row: any) => {
  try {
    const res = await fetchWikiVersionList(row.id);
    if (res) {
      versionList.value = res as any[];
      currentVersion.value = row.version || 1;
      versionModalVisible.value = true;
    }
  } catch {
    message.error('加载版本历史失败');
  }
};

const handleDelete = async (row: any) => {
  try {
    await fetch(`/api/module/entry/delete/${row.id}`, { method: 'delete' });
    message.success('删除成功');
    loadTableData();
  } catch {
    message.error('删除失败');
  }
};
</script>

<template>
  <div class="encyclopedia-list-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2>百科词条管理</h2>
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon aria-hidden="true"><AddIcon /></NIcon>
        </template>
        创建词条
      </NButton>
    </div>

    <!-- 筛选区域 -->
    <NCard class="filter-card" :bordered="false">
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NInput v-model:value="searchKeyword" placeholder="搜索词条标题" clearable @keyup.enter="handleSearch">
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
        </NGi>
        <NGi>
          <NSelect v-model:value="filterStatus" :options="statusOptions" placeholder="词条状态" clearable />
        </NGi>
        <NGi>
          <NSelect v-model:value="filterCategory" :options="categoryOptions" placeholder="词条分类" clearable />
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
    <NModal v-model:show="auditModalVisible" preset="card" title="审核词条" style="max-width: 500px">
      <NForm :model="auditForm" label-placement="top">
        <NFormItem label="审核结果">
          <NRadioGroup v-model:value="auditForm.status">
            <NRadio value="published">通过</NRadio>
            <NRadio value="rejected">拒绝</NRadio>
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

    <!-- 版本历史弹窗 -->
    <NModal v-model:show="versionModalVisible" preset="card" title="版本历史" style="max-width: 600px">
      <NTimeline v-if="versionList.length > 0">
        <NTimelineItem
          v-for="item in versionList"
          :key="item.id"
          :type="item.version === currentVersion ? 'success' : 'default'"
          :title="`版本 v${item.version}`"
          :content="item.changeContent || '无修改说明'"
          :time="item.createTime"
        />
      </NTimeline>
      <NEmpty v-else description="暂无版本历史" />
    </NModal>
  </div>
</template>

<style scoped>
.encyclopedia-list-container {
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

.entry-title-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.entry-title {
  font-weight: 500;
  color: var(--text-1);
}

.entry-version {
  font-size: 12px;
  color: #667eea;
}
</style>
