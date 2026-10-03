<script setup lang="ts">
/**
 * 面板设置列表组件
 */
import { h, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NDataTable, NIcon, NInput, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';

const emit = defineEmits<{
  (e: 'edit', record: any): void;
  (e: 'delete', id: string): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const searchKeyword = ref('');
const typeFilter = ref<string | null>(null);
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0
});

// 表格数据
const tableData = ref([
  {
    id: '1',
    name: '快捷应用面板',
    type: 'appPanel',
    typeText: '应用面板',
    userName: '管理员',
    createDate: '2026-04-01'
  },
  {
    id: '2',
    name: '待办任务面板',
    type: 'apptodoPanel',
    typeText: '应用待办面板',
    userName: '管理员',
    createDate: '2026-04-02'
  },
  {
    id: '3',
    name: '新闻动态面板',
    type: 'columnPanel',
    typeText: '栏目面板',
    userName: '管理员',
    createDate: '2026-04-03'
  },
  {
    id: '4',
    name: '统计指数面板',
    type: 'dataPanel',
    typeText: '动态数据面板',
    userName: '管理员',
    createDate: '2026-04-04'
  },
  {
    id: '5',
    name: '用户信息面板',
    type: 'avatarPanel',
    typeText: '头像面板',
    userName: '管理员',
    createDate: '2026-04-05'
  },
  {
    id: '6',
    name: '产品图册面板',
    type: 'atlasPanel',
    typeText: '图册面板',
    userName: '管理员',
    createDate: '2026-04-06'
  },
  {
    id: '7',
    name: '日程安排面板',
    type: 'calendarPanel',
    typeText: '日历面板',
    userName: '管理员',
    createDate: '2026-04-07'
  },
  {
    id: '8',
    name: '消息通知面板',
    type: 'messagePanel',
    typeText: '消息面板',
    userName: '管理员',
    createDate: '2026-04-08'
  },
  {
    id: '9',
    name: '综合展示面板',
    type: 'composePanel',
    typeText: '组合面板',
    userName: '管理员',
    createDate: '2026-04-09'
  }
]);

// 类型映射
const typeMap: Record<string, string> = {
  appPanel: '应用面板',
  apptodoPanel: '应用待办面板',
  columnPanel: '栏目面板',
  dataPanel: '动态数据面板',
  avatarPanel: '头像面板',
  atlasPanel: '图册面板',
  calendarPanel: '日历面板',
  messagePanel: '消息面板',
  composePanel: '组合面板'
};

// 类型颜色映射
const typeColors: Record<string, string> = {
  appPanel: 'info',
  apptodoPanel: 'success',
  columnPanel: 'warning',
  dataPanel: 'error',
  avatarPanel: 'default',
  atlasPanel: 'info',
  calendarPanel: 'success',
  messagePanel: 'warning',
  composePanel: 'error'
};

// 筛选后的数据
const filteredData = ref([...tableData.value]);

// 表格列
const columns = [
  { title: '名称', key: 'name', filter: true },
  {
    title: '类型',
    key: 'type',
    filter: true,
    filterOptions: [
      { label: '应用面板', value: 'appPanel' },
      { label: '应用待办面板', value: 'apptodoPanel' },
      { label: '栏目面板', value: 'columnPanel' },
      { label: '动态数据面板', value: 'dataPanel' },
      { label: '头像面板', value: 'avatarPanel' },
      { label: '图册面板', value: 'atlasPanel' },
      { label: '日历面板', value: 'calendarPanel' },
      { label: '消息面板', value: 'messagePanel' },
      { label: '组合面板', value: 'composePanel' }
    ],
    render: (row: any) => {
      return h(
        NTag,
        {
          type: (typeColors[row.type] as any) || 'default',
          size: 'small'
        },
        () => typeMap[row.type] || row.type
      );
    }
  },
  { title: '创建人', key: 'userName', width: 100 },
  { title: '创建时间', key: 'createDate', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    render: (row: any) => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => emit('edit', row)
          },
          () => [h(NIcon, { component: CreateOutline, size: 14 }), ' 编辑']
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => {
              emit('delete', row.id);
            }
          },
          {
            trigger: () =>
              h(NButton, { size: 'small', text: true, type: 'error' }, () => [
                h(NIcon, { component: TrashOutline, size: 14 }),
                ' 删除'
              ]),
            default: () => '确定删除该设置?'
          }
        )
      ]);
    }
  }
];

// resize处理函数 - 用于性能优化
let resizeHandler: (() => void) | null = null;

// 方法
function loadData() {
  loading.value = true;
  // 模拟加载
  setTimeout(() => {
    applyFilters();
    pagination.value.total = filteredData.value.length;
    loading.value = false;
  }, 300);
}

// 应用筛选
function applyFilters() {
  let result = [...tableData.value];

  // 关键词筛选
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      item => item.name.toLowerCase().includes(keyword) || item.userName.toLowerCase().includes(keyword)
    );
  }

  // 类型筛选
  if (typeFilter.value) {
    result = result.filter(item => item.type === typeFilter.value);
  }

  filteredData.value = result;
}

// 搜索处理
function handleSearch() {
  applyFilters();
  pagination.value.page = 1;
  pagination.value.total = filteredData.value.length;
}

// 类型筛选处理
function handleTypeFilter(value: string | null) {
  typeFilter.value = value;
  applyFilters();
  pagination.value.page = 1;
  pagination.value.total = filteredData.value.length;
}

// 清除筛选
function clearFilters() {
  searchKeyword.value = '';
  typeFilter.value = null;
  applyFilters();
  pagination.value.page = 1;
  pagination.value.total = filteredData.value.length;
}

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  loadData();
}

onMounted(() => {
  loadData();

  // 性能优化：保存resize处理函数
  resizeHandler = () => {
    // 触发表格重新计算
    loading.value = false;
    loading.value = true;
    setTimeout(() => {
      loading.value = false;
    }, 100);
  };

  window.addEventListener('resize', resizeHandler);
});

// 性能优化：在组件销毁时清理事件监听器
onBeforeUnmount(() => {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
});
</script>

<template>
  <div class="setting-list">
    <!-- 筛选工具栏 -->
    <div class="filter-toolbar">
      <div class="filter-left">
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索名称/创建人..."
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
        <NButton size="small" @click="handleSearch">搜索</NButton>
        <NButton v-if="searchKeyword || typeFilter" size="small" quaternary @click="clearFilters">清除筛选</NButton>
      </div>
      <div class="filter-right">
        <span v-if="searchKeyword || typeFilter" class="filter-tip">
          已筛选 {{ filteredData.length }} / {{ tableData.length }} 条
        </span>
      </div>
    </div>

    <!-- 快速类型筛选 -->
    <div class="type-filter-bar">
      <span class="filter-label">快速筛选：</span>
      <NButton size="tiny" :type="typeFilter === null ? 'primary' : 'default'" @click="handleTypeFilter(null)">
        全部
      </NButton>
      <NButton
        v-for="(label, key) in typeMap"
        :key="key"
        size="tiny"
        :type="typeFilter === key ? 'primary' : 'tertiary'"
        ghost
        @click="handleTypeFilter(key as string)"
      >
        {{ label }}
      </NButton>
    </div>

    <NDataTable
      :columns="columns"
      :data="filteredData"
      :loading="loading"
      :row-key="(row: any) => row.id"
      :pagination="{
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: pagination.total,
        showSizePicker: true,
        pageSizes: [10, 20, 30, 50],
        onUpdatePage: handlePageChange,
        onUpdatePageSize: handlePageSizeChange
      }"
    />
  </div>
</template>

<style scoped>
.setting-list {
  min-height: 300px;
}

.filter-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.filter-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-right {
  display: flex;
  align-items: center;
}

.filter-tip {
  font-size: 12px;
  color: #0088fe;
}

.type-filter-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 12px;
  color: #666;
  margin-right: 4px;
}
</style>
