<template>
  <div class="activity-selector-container">
    <n-modal
      v-model:show="showModal"
      preset="card"
      title="选择活动"
      style="width: 80%; max-width: 900px"
      :bordered="false"
    >
      <n-space vertical :size="16">
        <!-- 搜索 -->
        <n-form-item label="搜索活动">
          <n-input
            v-model:value="keyword"
            placeholder="请输入活动名称搜索"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <n-icon aria-hidden="true"><SearchIcon /></n-icon>
            </template>
          </n-input>
        </n-form-item>

        <!-- 活动列表 -->
        <n-data-table
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :pagination="false"
          :row-key="(row: ActivityItem) => row.infoId"
          @click:row="handleRowClick"
          :row-class-name="() => 'clickable-row'"
        />

        <!-- 分页 -->
        <div class="pagination-wrapper">
          <n-pagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-count="pagination.totalPage"
            simple
            @update:page="handlePageChange"
          />
        </div>
      </n-space>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
/**
 * 活动选择器组件
 * @author chenweihua
 */
import { ref, reactive, watch } from 'vue';
import {
  NModal,
  NSpace,
  NFormItem,
  NInput,
  NIcon,
  NDataTable,
  NPagination,
  NTag,
  useMessage
} from 'naive-ui';
;
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';

defineOptions({ name: 'ActivitySelector' });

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
        { default: () => row.status === 1 ? '进行中' : '已结束' }
      );
    }
  }
];

watch(() => props.visible, (val) => {
  showModal.value = val;
  if (val) {
    loadData();
  }
}, { immediate: true });

watch(showModal, (val) => {
  emit('update:visible', val);
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await request.post<{ rows?: ActivityItem[]; list?: ActivityItem[]; total?: number }>('/fe/vote/activity/list', {
      keyword: keyword.value || undefined,
      pageNo: pagination.pageNo,
      pageSize: pagination.pageSize
    });
    tableData.value = res.rows || res.list || [];
    pagination.total = res.total || 0;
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

<script lang="ts">
import { h } from 'vue';
export default {
  inheritAttrs: false
};
</script>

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
