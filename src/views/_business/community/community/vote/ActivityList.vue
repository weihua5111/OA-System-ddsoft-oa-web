<template>
  <div class="activity-list-container">
    <n-card :bordered="false" class="activity-list-card">
      <n-space vertical :size="16">
        <!-- 搜索表单 -->
        <n-form :model="searchForm" inline label-placement="left" @submit="handleSearch">
          <n-form-item label="活动名称" path="keyword">
            <n-input
              v-model:value="searchForm.keyword"
              placeholder="请输入活动名称"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
          </n-form-item>
          <n-form-item label="状态" path="status">
            <n-select
              v-model:value="searchForm.status"
              :options="statusOptions"
              placeholder="请选择"
              clearable
              style="width: 140px"
            />
          </n-form-item>
          <n-form-item>
            <n-space>
              <n-button type="primary" @click="handleSearch">
                <template #icon>
                  <n-icon aria-hidden="true"><SearchIcon /></n-icon>
                </template>
                搜索
              </n-button>
              <n-button @click="handleReset">重置</n-button>
            </n-space>
          </n-form-item>
        </n-form>

        <!-- 数据表格 -->
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: ActivityItem) => row.infoId"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </n-space>
    </n-card>

    <!-- 详情弹窗 -->
    <n-modal
      v-model:show="showDetailModal"
      preset="card"
      title="活动详情"
      style="width: 90%; max-width: 800px"
      :bordered="false"
    >
      <n-descriptions :column="2" label-placement="left" bordered>
        <n-descriptions-item label="活动名称">
          {{ currentDetail?.articleTitle || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="状态">
          <n-tag :type="currentDetail?.status === 1 ? 'success' : 'warning'" size="small">
            {{ currentDetail?.status === 1 ? '进行中' : '已结束' }}
          </n-tag>
        </n-descriptions-item>
        <n-descriptions-item label="开始时间">
          {{ currentDetail?.activityStartDate || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="结束时间">
          {{ currentDetail?.activityEndDate || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="报名人员" :span="2">
          {{ currentDetail?.applyList?.join('、') || '-' }}
        </n-descriptions-item>
      </n-descriptions>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
/**
 * 活动列表页面
 * @author chenweihua
 */
import { ref, reactive, onMounted, h } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NDataTable,
  NTag,
  NSelect,
  NIcon,
  NModal,
  NDescriptions,
  NDescriptionsItem,
  NPopconfirm,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount: number }) => `共 ${itemCount} 条`
});

const searchForm = reactive({
  keyword: '',
  status: null as number | null
});

const statusOptions = [
  { label: '进行中', value: 1 },
  { label: '已结束', value: 2 }
];

// 弹窗状态
const showDetailModal = ref(false);
const currentDetail = ref<ActivityItem | null>(null);

// 表格列定义
const columns: DataTableColumns<ActivityItem>[] = [
  {
    title: '活动名称',
    key: 'articleTitle',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '开始时间',
    key: 'activityStartDate',
    width: 180
  },
  {
    title: '结束时间',
    key: 'activityEndDate',
    width: 180
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row: ActivityItem) {
      return h(
        NTag,
        { type: row.status === 1 ? 'success' : 'warning', size: 'small', bordered: false },
        { default: () => row.status === 1 ? '进行中' : '已结束' }
      );
    }
  },
  {
    title: '报名人员',
    key: 'applyList',
    width: 300,
    ellipsis: { tooltip: true },
    render(row: ActivityItem) {
      return row.applyList?.join('、') || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row: ActivityItem) {
      return h(NSpace, { size: 'small' }, {
        default: () => [
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handleDetail(row) },
            { default: () => '详情' }
          ),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          row.status === 1
            ? h(
                NButton,
                { size: 'small', text: true, type: 'warning', onClick: () => handleEnd(row.infoId) },
                { default: () => '结束' }
              )
            : h(NTag, { size: 'small', bordered: false, type: 'default' }, { default: () => '结束' }),
          h(NTag, { size: 'small', bordered: false }, { default: () => '|' }),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row.infoId)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  { size: 'small', text: true, type: 'error' },
                  { default: () => '删除' }
                ),
              default: () => '确定删除该活动吗？'
            }
          )
        ]
      });
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await request.post<{ rows?: ActivityItem[]; list?: ActivityItem[]; total?: number }>('/fe/vote/activity/list', {
      keyword: searchForm.keyword || undefined,
      status: searchForm.status ?? undefined,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    tableData.value = res.rows || res.list || [];
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  loadData();
}

// 重置
function handleReset() {
  searchForm.keyword = '';
  searchForm.status = null;
  handleSearch();
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

// 详情
function handleDetail(row: ActivityItem) {
  currentDetail.value = row;
  showDetailModal.value = true;
}

// 结束
async function handleEnd(id: number) {
  try {
    await request.post('/fe/vote/activity/over', { infoId: id });
    message.success('结束成功');
    loadData();
  } catch {
    message.error('结束失败');
  }
}

// 删除
async function handleDelete(id: number) {
  try {
    await request.post('/fe/vote/activity/delete', { infoId: id });
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.activity-list-container {
  padding: 16px;
}

.activity-list-card {
  border-radius: 8px;
}
</style>
