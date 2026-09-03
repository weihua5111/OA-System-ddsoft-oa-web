<script setup lang="ts">
/**
 * QuarterRecord 季度工作纪实组件
 * 对应j前端 adAndDocSum/components/Quarter.vue
 *
 * 功能:
 * 1. 季度工作纪实列表展示
 * 2. 搜索筛选（姓名、部门、公司、年份、季度）
 * 3. 分页查询
 */
import { defineOptions } from 'vue';
import { ref, reactive, onMounted, h } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSelect,
  NSpace,
  NDatePicker,
  NDataTable,
  NIcon,
  NPagination,
  useMessage,
  type DataTableColumns,
  type SelectOption
} from 'naive-ui';
;
import {
  fetchQuarterWorkRecordList
} from '@/service/api/workRecord';
import type {
  QuarterWorkRecord,
  QuarterRecordSearchParams
} from '@/types/api/workRecord';
import dayjs from 'dayjs';

defineOptions({ name: 'QuarterRecord' });

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 是否显示年份选择器 */
const showYearPicker = ref(false);

/** 搜索表单 */
const searchForm = reactive<QuarterRecordSearchParams>({
  userName: '',
  dept: '',
  company: '',
  year: '',
  quarter: undefined,
  pageNo: 1,
  pageSize: 10
});

/** 年份选择器值 */
const yearPickerValue = ref<number | null>(null);

/** 季度选项 */
const quarterOptions: SelectOption[] = [
  { label: '第一季度', value: '1' },
  { label: '第二季度', value: '2' },
  { label: '第三季度', value: '3' },
  { label: '第四季度', value: '4' }
];

/** 数据列表 */
const dataList = ref<QuarterWorkRecord[]>([]);

/** 总记录数 */
const totalCount = ref(0);

/** 表格列定义 */
const columns: DataTableColumns<QuarterWorkRecord> = [
  {
    title: '公司',
    key: 'companyName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '部门',
    key: 'detName',
    width: 120,
    align: 'center',
    ellipsis: { tooltip: true }
  },
  {
    title: '姓名',
    key: 'userName',
    width: 100,
    align: 'center'
  },
  {
    title: '所属年',
    key: 'year',
    width: 100,
    align: 'center',
    render: (row: QuarterWorkRecord) => (row.year ? `${row.year}年` : '-')
  },
  {
    title: '所属季度',
    key: 'quarter',
    width: 120,
    align: 'center',
    render: (row: QuarterWorkRecord) => {
      if (!row.quarter) return '-';
      const quarterMap: Record<string, string> = {
        '1': '第一季度',
        '2': '第二季度',
        '3': '第三季度',
        '4': '第四季度'
      };
      return quarterMap[row.quarter] || row.quarter;
    }
  },
  {
    title: '季度工作纪实',
    key: 'content',
    minWidth: 300,
    ellipsis: { tooltip: false },
    render: (row: QuarterWorkRecord) => {
      if (!row.content) {
        return h('span', { style: { color: '#909399' } }, '-');
      }
      const formattedContent = row.content.replace(/\n/g, '<br/>');
      return h('div', {
        innerHTML: formattedContent,
        style: {
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          maxHeight: '100px',
          overflow: 'hidden'
        }
      });
    }
  }
];

/**
 * 加载数据列表
 */
async function loadDataList() {
  loading.value = true;
  try {
    const params: QuarterRecordSearchParams = {
      ...searchForm,
      pageNo: searchForm.pageNo,
      pageSize: searchForm.pageSize
    };
    const result = await fetchQuarterWorkRecordList(params);
    if (result.code === '0') {
      dataList.value = result.data || [];
      totalCount.value = result.totalCount || 0;
    } else {
      message.error(result.msg || '加载数据失败');
    }
  } catch (error: any) {
    message.error(error.message || '加载数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索处理
 */
function handleSearch() {
  searchForm.pageNo = 1;
  loadDataList();
}

/**
 * 重置搜索条件
 */
function handleReset() {
  searchForm.userName = '';
  searchForm.dept = '';
  searchForm.company = '';
  searchForm.year = '';
  searchForm.quarter = undefined;
  yearPickerValue.value = null;
  searchForm.pageNo = 1;
  loadDataList();
}

/**
 * 年份面板变化处理
 */
function handleYearPanelChange(value: number | null) {
  showYearPicker.value = false;
  if (value) {
    yearPickerValue.value = value;
    searchForm.year = dayjs(value).format('YYYY');
    searchForm.quarter = searchForm.quarter || '1';
  } else {
    yearPickerValue.value = null;
    searchForm.year = '';
    searchForm.quarter = undefined;
  }
}

/**
 * 年份选择器展开变化
 */
function handleYearOpenChange(open: boolean) {
  showYearPicker.value = open;
}

/**
 * 分页变化处理
 */
function handlePageChange(page: number) {
  searchForm.pageNo = page;
  loadDataList();
}

/**
 * 每页大小变化处理
 */
function handlePageSizeChange(pageSize: number) {
  searchForm.pageSize = pageSize;
  searchForm.pageNo = 1;
  loadDataList();
}

onMounted(() => {
  loadDataList();
});
</script>

<template>
  <div class="quarter-record">
    <!-- 搜索区域 -->
    <NCard class="search-card" size="small">
      <NForm
        :model="searchForm"
        :show-feedback="false"
        label-placement="left"
        inline
      >
        <NFormItem label="姓名" path="userName">
          <NInput
            v-model:value="searchForm.userName"
            placeholder="请输入姓名"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem label="部门" path="dept">
          <NInput
            v-model:value="searchForm.dept"
            placeholder="请输入部门"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem label="公司" path="company">
          <NInput
            v-model:value="searchForm.company"
            placeholder="请输入公司"
            clearable
            style="width: 150px"
          />
        </NFormItem>

        <NFormItem label="年份" path="year">
          <NDatePicker
            v-model:value="yearPickerValue"
            type="year"
            placeholder="请选择年份"
            clearable
            style="width: 177px"
            @panel-update:value="handleYearPanelChange"
            @update:open="handleYearOpenChange"
          />
        </NFormItem>

        <NFormItem label="季度" path="quarter">
          <NSelect
            v-model:value="searchForm.quarter"
            :options="quarterOptions"
            placeholder="请选择季度"
            clearable
            style="width: 177px"
          />
        </NFormItem>

        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
              查询
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              重置
            </NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <!-- 表格区域 -->
    <NCard class="table-card" size="small">
      <NDataTable
        :columns="columns"
        :data="dataList"
        :loading="loading"
        :row-key="(row: QuarterWorkRecord) => row.id"
        :scroll-x="900"
        size="small"
      />

      <!-- 分页 -->
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="searchForm.pageNo"
          v-model:page-size="searchForm.pageSize"
          :page-count="Math.ceil(totalCount / searchForm.pageSize!) || 1"
          :page-sizes="[10, 20, 50, 100]"
          :show-size-picker="true"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.quarter-record {
  display: flex;
  flex-direction: column;
  gap: 16px;
  height: 100%;
}

.search-card {
  flex-shrink: 0;
  border-radius: 8px;
}

.table-card {
  flex: 1;
  border-radius: 8px;
  overflow: hidden;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
