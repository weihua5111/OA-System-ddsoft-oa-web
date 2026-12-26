<script setup lang="ts">
/**
 * 活动列表页面
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NForm,
  NFormItem,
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
import { request } from '@/service/request';

/** 活动列表项（/fe/vote/activity 演示契约） */
interface ActivityItem {
  infoId: number | string;
  articleTitle?: string;
  activityStartDate?: string;
  activityEndDate?: string;
  status?: number;
  applyList?: string[];
}

const message = useMessage();
const loading = ref(false);
const tableData = ref<ActivityItem[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount?: number }) => h('span', null, `共 ${itemCount ?? 0} 条`)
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
const columns: DataTableColumns<ActivityItem> = [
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
        { default: () => (row.status === 1 ? '进行中' : '已结束') }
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
      return h(
        NSpace,
        { size: 'small' },
        {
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
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该活动吗？'
              }
            )
          ]
        }
      );
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await request<{ rows?: ActivityItem[]; list?: ActivityItem[]; total?: number }>({
      url: '/fe/vote/activity/list',
      method: 'post',
      data: {
        keyword: searchForm.keyword || undefined,
        status: searchForm.status ?? undefined,
        pageNo: pagination.page,
        pageSize: pagination.pageSize
      }
    });
    if (error) throw error;
    tableData.value = data?.rows ?? data?.list ?? [];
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
async function handleEnd(id: number | string) {
  try {
    const { error } = await request({ url: '/fe/vote/activity/over', method: 'post', data: { infoId: id } });
    if (error) throw error;
    message.success('结束成功');
    loadData();
  } catch {
    message.error('结束失败');
  }
}

// 删除
async function handleDelete(id: number | string) {
  try {
    const { error } = await request({ url: '/fe/vote/activity/delete', method: 'post', data: { infoId: id } });
    if (error) throw error;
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

<template>
  <div class="activity-list-container">
    <NCard :bordered="false" class="activity-list-card">
      <NSpace vertical :size="16">
        <!-- 搜索表单 -->
        <NForm :model="searchForm" inline label-placement="left" @submit="handleSearch">
          <NFormItem label="活动名称" path="keyword">
            <NInput
              v-model:value="searchForm.keyword"
              placeholder="请输入活动名称"
              clearable
              style="width: 200px"
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="状态" path="status">
            <NSelect
              v-model:value="searchForm.status"
              :options="statusOptions"
              placeholder="请选择"
              clearable
              style="width: 140px"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon>
                  <NIcon aria-hidden="true"><SearchIcon /></NIcon>
                </template>
                搜索
              </NButton>
              <NButton @click="handleReset">重置</NButton>
            </NSpace>
          </NFormItem>
        </NForm>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: ActivityItem) => row.infoId"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </NSpace>
    </NCard>

    <!-- 详情弹窗 -->
    <NModal
      v-model:show="showDetailModal"
      preset="card"
      title="活动详情"
      style="width: 90%; max-width: 800px"
      :bordered="false"
    >
      <NDescriptions :column="2" label-placement="left" bordered>
        <NDescriptionsItem label="活动名称">
          {{ currentDetail?.articleTitle || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag :type="currentDetail?.status === 1 ? 'success' : 'warning'" size="small">
            {{ currentDetail?.status === 1 ? '进行中' : '已结束' }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="开始时间">
          {{ currentDetail?.activityStartDate || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="结束时间">
          {{ currentDetail?.activityEndDate || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="报名人员" :span="2">
          {{ currentDetail?.applyList?.join('、') || '-' }}
        </NDescriptionsItem>
      </NDescriptions>
    </NModal>
  </div>
</template>

<style scoped>
.activity-list-container {
  padding: 16px;
}

.activity-list-card {
  border-radius: 8px;
}
</style>
