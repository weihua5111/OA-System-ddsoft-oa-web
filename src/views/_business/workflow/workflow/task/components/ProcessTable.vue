/** * ProcessTable - 流程表格组件 * @description 流程列表展示组件，支持筛选、分页、排序 */
<script setup lang="ts">
import { computed, h, onMounted, ref, watch } from 'vue';
import type { VNode } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NIcon,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';

// 导入h和VNode
import { getLocale } from '@/utils/format';

const props = withDefaults(
  defineProps<{
    /** 任务类型: 1=待办, 2=已办 */
    taskType?: number;
    /** 流程ID */
    procId?: string;
    /** 步骤ID */
    stepId?: string;
    /** 是否显示筛选栏 */
    showScreen?: boolean;
    /** 步骤标志 */
    stepFlag?: boolean;
    /** 列表标志 */
    listFlag?: boolean;
    /** Tab标志 */
    tabFlag?: boolean;
    /** 自定义列 */
    customColumns?: string[];
    /** 是否加载中 */
    loading?: boolean;
    /** 表格数据 */
    data?: ProcessListItem[];
    /** 总数 */
    total?: number;
  }>(),
  {
    taskType: 1,
    showScreen: true,
    loading: false,
    data: () => [],
    total: 0
  }
);

const emit = defineEmits<{
  (e: 'search', params: QueryParams): void;
  (e: 'refresh'): void;
  (e: 'handle', row: ProcessListItem): void;
  (e: 'seemore', row: ProcessListItem): void;
  (e: 'transfer', row: ProcessListItem): void;
  (e: 'entrust', row: ProcessListItem): void;
  (e: 'backPrevStep', row: ProcessListItem): void;
  (e: 'linkBtn', value: string, row: ProcessListItem): void;
  (e: 'pageChange', page: number): void;
  (e: 'pageSizeChange', pageSize: number): void;
}>();

defineOptions({ name: 'ProcessTable' });

/** 流程列表项 */
export interface ProcessListItem {
  id?: string;
  instId?: string;
  procId?: string;
  stepId?: string;
  name?: string;
  sn?: string;
  userName?: string;
  startDate?: string;
  status?: string;
  urgency?: string;
  curStep?: string;
  curHandler?: string;
  abstractInfo?: string;
  deleteStatus?: number;
  isru?: boolean;
  linkageButton?: Array<{ button: string; value: string }>;
  appConventionButton?: Array<{ label: string; value: boolean }>;
  timingSubmitValue?: string;
  [key: string]: unknown;
}

/** 状态选项 */
const statusOptions = [
  { label: '申请', value: '1' },
  { label: '办理中', value: '2' },
  { label: '已结束', value: '3' }
];

/** 紧急程度选项 */
const urgencyOptions = [
  { label: '一般', value: '一般' },
  { label: '紧急', value: '紧急' }
];

const message = useMessage();

// 查询参数
const queryParams = ref<QueryParams>({
  name: '',
  sn: '',
  status: undefined,
  fromDate: undefined,
  toDate: undefined,
  pageNo: 1,
  pageSize: 20
});

// 搜索关键词
const searchKeyword = ref('');

// 分页配置
const pagination = computed<PaginationProps>(() => ({
  page: queryParams.value.pageNo,
  pageSize: queryParams.value.pageSize,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  onUpdatePage: page => {
    queryParams.value.pageNo = page;
    emit('pageChange', page);
  },
  onUpdatePageSize: pageSize => {
    queryParams.value.pageSize = pageSize;
    queryParams.value.pageNo = 1;
    emit('pageSizeChange', pageSize);
  }
}));

// 表格列配置
const columns = computed<DataTableColumns<ProcessListItem>>(() => [
  {
    title: '#',
    key: '_index',
    width: 60,
    // naive-ui 2.45.3 的列 type 仅支持 expand/selection，序号列用 render 实现
    render: (_row: ProcessListItem, index: number) => index + 1
  },
  {
    title: '流水号',
    key: 'sn',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'name',
    width: 300,
    ellipsis: { tooltip: true }
  },
  {
    title: '新建人',
    key: 'userName',
    width: 100
  },
  {
    title: '新建日期',
    key: 'startDate',
    width: 160
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      // 20260803-统一状态映射：与 approval/index.vue 对齐
      const statusMap: Record<string, { type: 'success' | 'warning' | 'info' | 'error' | 'default'; text: string }> = {
        '1': { type: 'info', text: '进行中' },
        '2': { type: 'warning', text: '办理中' },
        '3': { type: 'success', text: '已完成' },
        '9': { type: 'error', text: '已结束' },
        '99': { type: 'error', text: '已作废' }
      };
      const config = statusMap[row.status || ''] || { type: 'info', text: '进行中' };
      return h(NTag, { type: config.type, size: 'small' }, () => config.text);
    }
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 100,
    render: row => {
      const color = row.urgency === '紧急' ? 'error' : 'info';
      return h(NTag, { type: color, size: 'small' }, () => row.urgency || '-');
    }
  },
  {
    title: '当前环节',
    key: 'curStep',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '当前办理人',
    key: 'curHandler',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      // 自定义按钮
      if (row.linkageButton?.length) {
        row.linkageButton.forEach((btn, index) => {
          buttons.push(
            h(
              NButton,
              {
                key: `link-${index}`,
                size: 'small',
                text: true,
                type: 'primary',
                onClick: () => emit('linkBtn', btn.value, row)
              },
              () => btn.button
            )
          );
        });
      }

      // 常规按钮
      if (row.isru) {
        buttons.push(
          h(
            NButton,
            {
              key: 'handle',
              size: 'small',
              type: 'primary',
              onClick: () => emit('handle', row)
            },
            () => '办理'
          )
        );

        // 加签
        buttons.push(
          h(
            NButton,
            {
              key: 'transfer',
              size: 'small',
              onClick: () => emit('transfer', row)
            },
            () => '加签'
          )
        );

        // 委托
        buttons.push(
          h(
            NButton,
            {
              key: 'entrust',
              size: 'small',
              onClick: () => emit('entrust', row)
            },
            () => '委托'
          )
        );
      }

      // 收回按钮
      if (props.taskType === 2 && row.deleteStatus !== 1) {
        buttons.push(
          h(
            NButton,
            {
              key: 'back',
              size: 'small',
              onClick: () => emit('backPrevStep', row)
            },
            () => '收回'
          )
        );
      }

      // 查看按钮
      if (!row.isru) {
        buttons.push(
          h(
            NButton,
            {
              key: 'seemore',
              size: 'small',
              onClick: () => emit('seemore', row)
            },
            () => '查看'
          )
        );
      }

      return h(NSpace, { size: 8 }, { default: () => buttons });
    }
  }
]);

// 加载数据
function loadData() {
  emit('search', queryParams.value);
}

// 搜索
function handleSearch() {
  queryParams.value.pageNo = 1;
  loadData();
}

// 重置
function handleReset() {
  queryParams.value = {
    name: '',
    sn: '',
    status: undefined,
    fromDate: undefined,
    toDate: undefined,
    pageNo: 1,
    pageSize: 20
  };
  loadData();
}

// 刷新
function handleRefresh() {
  loadData();
  emit('refresh');
}

// 格式化日期
function formatDate(date: number[] | null): string {
  if (!date || date.length < 2) return '';
  const [start, end] = date;
  return `${formatTimestamp(start)} - ${formatTimestamp(end)}`;
}

function formatTimestamp(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString(getLocale());
}

// 监听props变化
watch(
  () => props.data,
  () => {
    // 数据更新
  },
  { immediate: true }
);

// 生命周期
onMounted(() => {
  loadData();
});

/** 查询参数接口 */
export interface QueryParams {
  name?: string;
  sn?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  /** 日期范围选择器绑定值（时间戳元组），变更后拆分为 fromDate/toDate */
  dateRange?: [number, number] | null;
  pageNo: number;
  pageSize: number;
}
</script>

<template>
  <NCard :bordered="false" class="process-table-card">
    <!-- 筛选工具栏 -->
    <div v-if="showScreen" class="toolbar">
      <NInput
        v-model:value="queryParams.name"
        placeholder="标题"
        clearable
        style="width: 150px"
        @keyup.enter="handleSearch"
      />
      <NInput
        v-model:value="queryParams.sn"
        placeholder="流水号"
        clearable
        style="width: 200px"
        @keyup.enter="handleSearch"
      />
      <NSelect
        v-model:value="queryParams.status"
        :options="statusOptions"
        placeholder="请选择状态"
        clearable
        style="width: 150px"
      />
      <NDatePicker
        v-model:value="queryParams.dateRange"
        type="daterange"
        clearable
        style="width: 240px"
        @update:value="
          (val: [number, number] | null) => {
            if (val) {
              queryParams.fromDate = formatTimestamp(val[0]);
              queryParams.toDate = formatTimestamp(val[1]);
            } else {
              queryParams.fromDate = undefined;
              queryParams.toDate = undefined;
            }
          }
        "
      />
      <NSpace>
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
          查询
        </NButton>
        <NButton @click="handleReset">
          <template #icon>
            <Icon icon="ion:-reload-outlined" aria-hidden="true" />
          </template>
          重置
        </NButton>
      </NSpace>
    </div>

    <!-- 表格 -->
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="data"
        :pagination="pagination"
        :row-key="(row: ProcessListItem) => row.instId || row.id || ''"
        :scroll="{ x: 1200 }"
        striped
      />
      <NEmpty v-if="!loading && !data?.length" description="暂无数据" />
    </NSpin>
  </NCard>
</template>

<style scoped>
.process-table-card {
  background: transparent;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 16px;
}

:deep(.n-data-table) {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
}
</style>
