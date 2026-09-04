<script setup lang="ts">
/**
 * DayRecord 日工作纪实组件
 * 对应j前端 adAndDocSum/components/Day.vue
 *
 * 功能:
 * 1. 日工作纪实列表展示
 * 2. 搜索筛选（姓名、部门、公司、日期范围、考勤类型）
 * 3. 分页查询
 */
import { defineOptions } from 'vue';
import { ref, reactive, onMounted, h } from 'vue';
import { NCard, NForm, NFormItem, NInput, NButton, NSelect, NSpace, NDatePicker, NDataTable, NIcon, NPagination, useMessage } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';


;;;
// 20260825-修复：lucide-vue-next 未安装（漏装依赖导致冷启动依赖解析失败），改用项目标准图标库 @vicons/antd
import { SearchOutlined as Search, ReloadOutlined as Refresh } from '@vicons/antd';
import { $t } from '@/locales';
import {
  fetchDayWorkRecordList,
  fetchCheckinType
} from '@/service/api/workRecord';
import type {
  DayWorkRecord,
  DayRecordSearchParams,
  CheckinTypeOption
} from '@/types/api/workRecord';
import dayjs from 'dayjs';

defineOptions({ name: 'DayRecord' });

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 搜索表单 */
const searchForm = reactive<DayRecordSearchParams>({
  userName: '',
  dept: '',
  company: '',
  startDate: '',
  endDate: '',
  type: undefined,
  pageNo: 1,
  pageSize: 10
});

/** 日期范围 */
const dateRange = ref<[number, number] | null>(null);

/** 考勤类型选项 */
const checkinTypeOptions = ref<SelectOption[]>([]);

/** 数据列表 */
const dataList = ref<DayWorkRecord[]>([]);

/** 总记录数 */
const totalCount = ref(0);

/** 表格列定义 */
const columns: DataTableColumns<DayWorkRecord> = [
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
    title: '日期',
    key: 'clockInDate',
    width: 150,
    align: 'center',
    render: (row: DayWorkRecord) => {
      return row.clockInDate
        ? dayjs(row.clockInDate).format('YYYY-MM-DD')
        : '-';
    }
  },
  {
    title: '考勤类型',
    key: 'typeName',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true }
  },
  {
    title: '日工作纪实',
    key: 'content',
    minWidth: 300,
    ellipsis: { tooltip: false },
    render: (row: DayWorkRecord) => {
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
 * 加载考勤类型选项
 */
async function loadCheckinTypes() {
  try {
    const result = await fetchCheckinType();
    checkinTypeOptions.value = result.map((item: CheckinTypeOption) => ({
      label: item.dictLabel,
      value: item.dictValue
    }));
  } catch (error) {
    message.error('加载考勤类型失败');
  }
}

/**
 * 加载数据列表
 */
async function loadDataList() {
  loading.value = true;
  try {
    const params: DayRecordSearchParams = {
      ...searchForm,
      pageNo: searchForm.pageNo,
      pageSize: searchForm.pageSize
    };
    const result = await fetchDayWorkRecordList(params);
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
  searchForm.type = undefined;
  dateRange.value = null;
  searchForm.startDate = '';
  searchForm.endDate = '';
  searchForm.pageNo = 1;
  loadDataList();
}

/**
 * 日期范围变化处理
 */
function handleDateRangeChange(value: [number, number] | null) {
  if (value) {
    searchForm.startDate = dayjs(value[0]).format('YYYY-MM-DD');
    searchForm.endDate = dayjs(value[1]).format('YYYY-MM-DD');
  } else {
    searchForm.startDate = '';
    searchForm.endDate = '';
  }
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
  loadCheckinTypes();
  loadDataList();
});
</script>

<template>
  <div class="day-record">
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

        <NFormItem label="日期范围" path="dateRange">
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            style="width: 240px"
            @update:value="handleDateRangeChange"
          />
        </NFormItem>

        <NFormItem label="考勤类型" path="type">
          <NSelect
            v-model:value="searchForm.type"
            :options="checkinTypeOptions"
            placeholder="请选择考勤类型"
            clearable
            style="width: 177px"
          />
        </NFormItem>

        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <NIcon :component="Search" aria-hidden="true" />
              </template>
              查询
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <NIcon :component="Refresh" aria-hidden="true" />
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
        :row-key="(row: DayWorkRecord) => row.id"
        :scroll-x="1000"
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
.day-record {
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
