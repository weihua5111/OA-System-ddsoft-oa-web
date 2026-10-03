<script setup lang="ts">
/**
 * 周工作纪实组件
 * j前端参考: 旧tr/src/views/adAndDocSum/components/Week.vue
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
import { type DocSumItem, type DocSumQuery, getWeekAdAndDocSumList } from '@/service/api/adAndDocSum';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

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
  year: undefined,
  moth: undefined,
  zhou: undefined
});

const weekOptions = [
  { label: '第一周', value: '1' },
  { label: '第二周', value: '2' },
  { label: '第三周', value: '3' },
  { label: '第四周', value: '4' },
  { label: '第五周', value: '5' }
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
    title: '所属年',
    key: 'year',
    width: 100,
    align: 'center',
    render: row => {
      if (!row.year) return '-';
      return h('span', {}, `${row.year}年`);
    }
  },
  {
    title: '所属月',
    key: 'moth',
    width: 100,
    align: 'center',
    render: row => {
      if (!row.moth) return '-';
      return h('span', {}, `${row.moth}月`);
    }
  },
  {
    title: '所属周',
    key: 'zhou',
    width: 100,
    align: 'center',
    render: row => {
      if (!row.zhou) return '-';
      return h(NTag, { size: 'small', type: 'success' }, { default: () => `第${row.zhou}周` });
    }
  },
  {
    title: '周工作纪实',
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

    const res = await getWeekAdAndDocSumList(params);
    if (res.code === 0) {
      data.value = res.data || [];
      pagination.itemCount = res.totalCount || 0;
    } else {
      message.error(res.msg || '加载数据失败');
    }
  } catch (error) {
    console.error('Load week doc sum error:', error);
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
  searchForm.year = undefined;
  searchForm.moth = undefined;
  searchForm.zhou = undefined;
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

function onMonthChange(date: number | null) {
  if (date) {
    const d = new Date(date);
    searchForm.year = d.getFullYear().toString();
    searchForm.moth = (d.getMonth() + 1).toString();
    searchForm.zhou = '1';
  } else {
    searchForm.year = undefined;
    searchForm.moth = undefined;
    searchForm.zhou = undefined;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="week-container">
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
        <NDatePicker
          type="month"
          clearable
          placeholder="请选择年月"
          style="width: 140px"
          @update:value="onMonthChange"
        />
        <NSelect
          v-model:value="searchForm.zhou"
          placeholder="请选择周"
          :options="weekOptions"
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
.week-container {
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
