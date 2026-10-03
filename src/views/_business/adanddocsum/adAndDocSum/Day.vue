<script setup lang="ts">
/**
 * 日工作纪实组件
 * j前端参考: 旧tr/src/views/adAndDocSum/components/Day.vue
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NIcon,
  NInput,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';
import { type DocSumItem, type DocSumQuery, getDayAdAndDocSumList } from '@/service/api/adAndDocSum';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getLocale } from '@/utils/format';

const message = useMessage();

const loading = ref(false);
const data = ref<DocSumItem[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0
});

const searchForm = reactive<DocSumQuery>({
  userName: '',
  dept: '',
  company: '',
  startDate: undefined,
  endDate: undefined,
  type: undefined
});

const typeOptions = [
  { label: '正常上班', value: '1' },
  { label: '迟到', value: '2' },
  { label: '早退', value: '3' },
  { label: '请假', value: '4' },
  { label: '出差', value: '5' },
  { label: '加班', value: '6' }
];

const columns: DataTableColumns<DocSumItem> = [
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
    align: 'center'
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
    width: 180,
    align: 'center',
    render: row => {
      if (!row.clockInDate) return '-';
      return new Date(row.clockInDate).toLocaleString(getLocale(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  },
  {
    title: '考勤类型',
    key: 'typeName',
    width: 120,
    align: 'center',
    render: row => {
      if (!row.typeName) return '-';
      return h(NTag, { size: 'small', type: 'info' }, { default: () => row.typeName });
    }
  },
  {
    title: '日工作纪实',
    key: 'content',
    minWidth: 300,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.content) return h('span', { style: { color: '#999' } }, '暂无内容');
      const text = row.content.replace(/\n/g, '<br />');
      return h('div', {
        innerHTML: sanitizeRichTextHtml(text),
        style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' }
      });
    }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const params: DocSumQuery = {
      ...searchForm,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };

    const res = await getDayAdAndDocSumList(params);
    if (res.code === 0) {
      data.value = res.data || [];
      pagination.itemCount = res.totalCount || 0;
    } else {
      message.error(res.msg || '加载数据失败');
    }
  } catch (error) {
    console.error('Load day doc sum error:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  loadData();
}

function handleReset() {
  searchForm.userName = '';
  searchForm.dept = '';
  searchForm.company = '';
  searchForm.startDate = undefined;
  searchForm.endDate = undefined;
  searchForm.type = undefined;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

function onDateChange(dates: [number, number] | null) {
  if (dates) {
    searchForm.startDate = new Date(dates[0]).toISOString().split('T')[0];
    searchForm.endDate = new Date(dates[1]).toISOString().split('T')[0];
  } else {
    searchForm.startDate = undefined;
    searchForm.endDate = undefined;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="day-container">
    <NCard :bordered="false" class="search-card">
      <NSpace :size="16" wrap>
        <NInput
          v-model:value="searchForm.userName"
          placeholder="姓名"
          clearable
          style="width: 140px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchForm.dept"
          placeholder="部门"
          clearable
          style="width: 140px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchForm.company"
          placeholder="公司"
          clearable
          style="width: 140px"
          @keyup.enter="handleSearch"
        />
        <NDatePicker type="daterange" clearable style="width: 280px" @update:value="onDateChange" />
        <NSelect
          v-model:value="searchForm.type"
          placeholder="考勤类型"
          :options="typeOptions"
          clearable
          style="width: 140px"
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
              <Icon icon="ion:-reload-outline" aria-hidden="true" />
            </template>
            重置
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard :bordered="false" class="table-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && data.length === 0" description="暂无数据" />
        <NDataTable
          v-else
          :columns="columns"
          :data="data"
          :row-key="(row: DocSumItem) => row.id"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            pageSizes: [10, 20, 50],
            showSizePicker: true,
            showQuickJumper: true,
            itemCount: pagination.itemCount
          }"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.day-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-card {
  border-radius: 8px;
}

.table-card {
  border-radius: 8px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
