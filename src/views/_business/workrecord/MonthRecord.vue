<script setup lang="ts">
/**
 * MonthRecord 月工作纪实组件
 * 对应j前端 adAndDocSum/components/Month.vue
 *
 * 功能:
 * 1. 月工作纪实列表展示
 * 2. 搜索筛选（姓名、部门、公司、年月）
 * 3. 分页查询
 */
import { defineOptions } from 'vue';
import { ref, reactive, onMounted, h } from 'vue';
import { NCard, NForm, NFormItem, NInput, NButton, NSpace, NDatePicker, NDataTable, NIcon, NPagination, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
// 20260825-修复：lucide-vue-next 未安装（漏装依赖导致冷启动依赖解析失败），改用项目标准图标库 @vicons/antd
import { SearchOutlined as Search, ReloadOutlined as Refresh } from '@vicons/antd';
import {
  fetchMonthWorkRecordList
} from '@/service/api/workRecord';
import type {
  MonthWorkRecord,
  MonthRecordSearchParams
} from '@/types/api/workRecord';
import dayjs from 'dayjs';

defineOptions({ name: 'MonthRecord' });

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 搜索表单 */
const searchForm = reactive<MonthRecordSearchParams>({
  userName: '',
  dept: '',
  company: '',
  year: undefined,
  moth: undefined,
  pageNo: 1,
  pageSize: 10
});

/** 年月选择器值 */
const monthPickerValue = ref<number | null>(null);

/** 数据列表 */
const dataList = ref<MonthWorkRecord[]>([]);

/** 总记录数 */
const totalCount = ref(0);

/** 表格列定义 */
const columns: DataTableColumns<MonthWorkRecord> = [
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
    render: (row: MonthWorkRecord) => (row.year ? `${row.year}年` : '-')
  },
  {
    title: '所属月',
    key: 'moth',
    width: 100,
    align: 'center',
    render: (row: MonthWorkRecord) => (row.moth ? `${row.moth}月` : '-')
  },
  {
    title: '月工作纪实',
    key: 'content',
    minWidth: 300,
    ellipsis: { tooltip: false },
    render: (row: MonthWorkRecord) => {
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
    const params: MonthRecordSearchParams = {
      ...searchForm,
      pageNo: searchForm.pageNo,
      pageSize: searchForm.pageSize
    };
    const result = await fetchMonthWorkRecordList(params);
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
  searchForm.year = undefined;
  searchForm.moth = undefined;
  monthPickerValue.value = null;
  searchForm.pageNo = 1;
  loadDataList();
}

/**
 * 年月选择变化处理
 */
function handleMonthChange(value: number | null) {
  if (value) {
    const date = dayjs(value);
    searchForm.year = date.year();
    searchForm.moth = date.month() + 1;
  } else {
    searchForm.year = undefined;
    searchForm.moth = undefined;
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
  loadDataList();
});
</script>

<template>
  <div class="month-record">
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

        <NFormItem label="年月" path="monthPicker">
          <NDatePicker
            v-model:value="monthPickerValue"
            type="month"
            placeholder="请选择月份"
            clearable
            style="width: 150px"
            @update:value="handleMonthChange"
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
        :row-key="(row: MonthWorkRecord) => row.id"
        :scroll-x="800"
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
.month-record {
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
