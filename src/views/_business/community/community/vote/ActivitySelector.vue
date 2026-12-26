<script setup lang="ts">
/**
 * 活动选择器组件
 * @author chenweihua
 */
import { h, reactive, ref, watch } from 'vue';
import { NDataTable, NFormItem, NIcon, NInput, NModal, NPagination, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
defineOptions({
  name: 'ActivitySelector',
  inheritAttrs: false
});
</script>

<script lang="ts">
/** 活动项接口 */
interface ActivityItem {
  infoId: string | number;
  articleTitle?: string;
  activityStartDate?: string;
  activityEndDate?: string;
  status?: number;
  [key: string]: unknown;
}

const props = defineProps<{
  visible: boolean;
  value?: ActivityItem;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', value: ActivityItem): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

const showModal = ref(false);
const keyword = ref('');
const loading = ref(false);
const tableData = ref<ActivityItem[]>([]);
const selectedRow = ref<ActivityItem | null>(null);

const pagination = reactive({
  pageNo: 1,
  pageSize: 10,
  total: 0,
  totalPage: 1
});

const columns: DataTableColumns<ActivityItem> = [
  {
    title: '活动名称',
    key: 'articleTitle',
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
  }
];

watch(
  () => props.visible,
  val => {
    showModal.value = val;
    if (val) {
      loadData();
    }
  },
  { immediate: true }
);

watch(showModal, val => {
  emit('update:visible', val);
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await request<{ rows?: ActivityItem[]; list?: ActivityItem[]; total?: number }>({
      url: '/fe/vote/activity/list',
      method: 'post',
      data: {
        keyword: keyword.value || undefined,
        pageNo: pagination.pageNo,
        pageSize: pagination.pageSize
      }
    });
    if (error) throw error;
    tableData.value = data?.rows ?? data?.list ?? [];
    pagination.total = data?.total ?? 0;
    pagination.totalPage = Math.ceil(pagination.total / pagination.pageSize);
  } catch {
    message.error('加载活动列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.pageNo = 1;
  loadData();
}

// 分页
function handlePageChange(page: number) {
  pagination.pageNo = page;
  loadData();
}

// 行点击
function handleRowClick(row: ActivityItem) {
  selectedRow.value = row;
}

// 确认选择
function handleConfirm() {
  if (!selectedRow.value) {
    message.warning('请选择一个活动');
    return;
  }
  emit('confirm', selectedRow.value);
  showModal.value = false;
}

// 取消
function handleCancel() {
  emit('cancel');
  showModal.value = false;
}
</script>

<template>
  <div class="activity-selector-container">
    <NModal
      v-model:show="showModal"
      preset="card"
      title="选择活动"
      style="width: 80%; max-width: 900px"
      :bordered="false"
    >
      <NSpace vertical :size="16">
        <!-- 搜索 -->
        <NFormItem label="搜索活动">
          <NInput v-model:value="keyword" placeholder="请输入活动名称搜索" clearable @keyup.enter="handleSearch">
            <template #prefix>
              <NIcon aria-hidden="true"><SearchIcon /></NIcon>
            </template>
          </NInput>
        </NFormItem>

        <!-- 活动列表 -->
        <NDataTable
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="false"
          :row-key="(row: ActivityItem) => row.infoId"
          :row-class-name="() => 'clickable-row'"
          @click:row="handleRowClick"
        />

        <!-- 分页 -->
        <div class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-count="pagination.totalPage"
            simple
            @update:page="handlePageChange"
          />
        </div>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
.activity-selector-container {
  /* styles */
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

:deep(.clickable-row) {
  cursor: pointer;
}

:deep(.clickable-row:hover) {
  background-color: #f0f9ff;
}
</style>
