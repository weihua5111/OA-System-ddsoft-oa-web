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
  NInputGroup,
  NModal,
  NPagination,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import { fetchCollegeCategoryList, fetchCollegeCourseList } from '@/service/api/market';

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
  { label: '已上线', value: 'published' },
  { label: '已下线', value: 'offline' }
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
    title: '封面',
    key: 'coverImage',
    width: 100,
    render: (row: any) => {
      return h('img', {
        src: row.coverImage || '/placeholder.png',
        style: { width: '60px', height: '40px', objectFit: 'cover', borderRadius: '4px' }
      });
    }
  },
  {
    title: '课程名称',
    key: 'courseName',
    ellipsis: { tooltip: true }
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 120
  },
  {
    title: '栏目',
    key: 'columnName',
    width: 100
  },
  {
    title: '价格',
    key: 'price',
    width: 80,
    render: (row: any) => {
      return row.isFree ? h(NTag, { type: 'success', size: 'small' }, { default: () => '免费' }) : `¥${row.price}`;
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: any) => {
      const statusMap: Record<string, { type: string; text: string }> = {
        pending: { type: 'warning', text: '待审核' },
        published: { type: 'success', text: '已上线' },
        offline: { type: 'default', text: '已下线' }
      };
      const status = statusMap[row.status] || { type: 'default', text: row.status };
      return h(NTag, { type: status.type as any, size: 'small' }, { default: () => status.text });
    }
  },
  {
    title: '学习人数',
    key: 'studentCount',
    width: 100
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
              onClick: () => handleOffline(row)
            },
            { default: () => '下架' }
          )
        );
      }
      if (row.status === 'offline') {
        btns.push(
          h(
            NButton,
            {
              size: 'tiny',
              type: 'success',
              onClick: () => handleOnline(row)
            },
            { default: () => '上架' }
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
    const res = await fetchCollegeCourseList({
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
    message.error('加载课程列表失败');
  } finally {
    loading.value = false;
  }
};

const loadCategoryOptions = async () => {
  try {
    const res = await fetchCollegeCategoryList();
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
  router.push('/module/college/addClass');
};

const handleEdit = (row: any) => {
  router.push(`/module/college/addClass?id=${row.id}`);
};

const handleAudit = (row: any) => {
  auditForm.id = row.id as number;
  auditForm.status = 'published';
  auditForm.reason = '';
  auditModalVisible.value = true;
};

const handleAuditConfirm = async () => {
  try {
    await fetch('/api/module/course/audit', {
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

const handleOnline = async (row: any) => {
  try {
    await fetch(`/api/module/course/status/${row.id}`, {
      method: 'post',
      body: JSON.stringify({ status: 'published' })
    });
    message.success('上架成功');
    loadTableData();
  } catch {
    message.error('上架失败');
  }
};

const handleOffline = async (row: any) => {
  try {
    await fetch(`/api/module/course/status/${row.id}`, {
      method: 'post',
      body: JSON.stringify({ status: 'offline' })
    });
    message.success('下架成功');
    loadTableData();
  } catch {
    message.error('下架失败');
  }
};

const handleDelete = async (row: any) => {
  try {
    await fetch(`/api/module/course/delete/${row.id}`, { method: 'delete' });
    message.success('删除成功');
    loadTableData();
  } catch {
    message.error('删除失败');
  }
};
</script>

<template>
  <div class="college-list-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2>课程管理</h2>
      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon aria-hidden="true"><AddIcon /></NIcon>
        </template>
        新增课程
      </NButton>
    </div>

    <!-- 筛选区域 -->
    <NCard class="filter-card" :bordered="false">
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NInput v-model:value="searchKeyword" placeholder="搜索课程名称" clearable @keyup.enter="handleSearch">
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
        </NGi>
        <NGi>
          <NSelect v-model:value="filterStatus" :options="statusOptions" placeholder="课程状态" clearable />
        </NGi>
        <NGi>
          <NSelect v-model:value="filterCategory" :options="categoryOptions" placeholder="课程分类" clearable />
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
    <NModal v-model:show="auditModalVisible" preset="card" title="审核课程" style="max-width: 500px">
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
  </div>
</template>

<style scoped>
.college-list-container {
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
</style>
