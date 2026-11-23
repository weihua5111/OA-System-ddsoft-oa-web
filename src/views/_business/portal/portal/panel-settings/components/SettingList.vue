<script setup lang="ts">
/**
 * 面板设置列表组件
 */
import { computed, h, onBeforeUnmount, onMounted, ref } from 'vue';
import { NButton, NDataTable, NIcon, NInput, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import { CreateOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';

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
  pageSize: 10
});

// 表格数据
const tableData = computed(() => [
  {
    id: '1',
    name: $t('portal.panel.mock.quickAppPanel'),
    type: 'appPanel',
    typeText: $t('portal.panel.type.appPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-01'
  },
  {
    id: '2',
    name: $t('portal.panel.mock.todoPanel'),
    type: 'apptodoPanel',
    typeText: $t('portal.panel.type.apptodoPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-02'
  },
  {
    id: '3',
    name: $t('portal.panel.mock.newsPanel'),
    type: 'columnPanel',
    typeText: $t('portal.panel.type.columnPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-03'
  },
  {
    id: '4',
    name: $t('portal.panel.mock.statPanel'),
    type: 'dataPanel',
    typeText: $t('portal.panel.type.dataPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-04'
  },
  {
    id: '5',
    name: $t('portal.panel.mock.userPanel'),
    type: 'avatarPanel',
    typeText: $t('portal.panel.type.avatarPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-05'
  },
  {
    id: '6',
    name: $t('portal.panel.mock.atlasPanel'),
    type: 'atlasPanel',
    typeText: $t('portal.panel.type.atlasPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-06'
  },
  {
    id: '7',
    name: $t('portal.panel.mock.calendarPanel'),
    type: 'calendarPanel',
    typeText: $t('portal.panel.type.calendarPanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-07'
  },
  {
    id: '8',
    name: $t('portal.panel.mock.messagePanel'),
    type: 'messagePanel',
    typeText: $t('portal.panel.type.messagePanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-08'
  },
  {
    id: '9',
    name: $t('portal.panel.mock.composePanel'),
    type: 'composePanel',
    typeText: $t('portal.panel.type.composePanel'),
    userName: $t('portal.panel.mock.admin'),
    createDate: '2026-04-09'
  }
]);

// 类型映射
const typeMap = computed<Record<string, string>>(() => ({
  appPanel: $t('portal.panel.type.appPanel'),
  apptodoPanel: $t('portal.panel.type.apptodoPanel'),
  columnPanel: $t('portal.panel.type.columnPanel'),
  dataPanel: $t('portal.panel.type.dataPanel'),
  avatarPanel: $t('portal.panel.type.avatarPanel'),
  atlasPanel: $t('portal.panel.type.atlasPanel'),
  calendarPanel: $t('portal.panel.type.calendarPanel'),
  messagePanel: $t('portal.panel.type.messagePanel'),
  composePanel: $t('portal.panel.type.composePanel')
}));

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
const filteredData = computed(() => {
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

  return result;
});

// 表格列
const columns = computed(() => [
  { title: $t('portal.panel.nameLabel'), key: 'name', filter: true },
  {
    title: $t('portal.panel.typeLabel'),
    key: 'type',
    filter: true,
    filterOptions: [
      { label: $t('portal.panel.type.appPanel'), value: 'appPanel' },
      { label: $t('portal.panel.type.apptodoPanel'), value: 'apptodoPanel' },
      { label: $t('portal.panel.type.columnPanel'), value: 'columnPanel' },
      { label: $t('portal.panel.type.dataPanel'), value: 'dataPanel' },
      { label: $t('portal.panel.type.avatarPanel'), value: 'avatarPanel' },
      { label: $t('portal.panel.type.atlasPanel'), value: 'atlasPanel' },
      { label: $t('portal.panel.type.calendarPanel'), value: 'calendarPanel' },
      { label: $t('portal.panel.type.messagePanel'), value: 'messagePanel' },
      { label: $t('portal.panel.type.composePanel'), value: 'composePanel' }
    ],
    render: (row: any) => {
      return h(
        NTag,
        {
          type: (typeColors[row.type] as any) || 'default',
          size: 'small'
        },
        () => typeMap.value[row.type] || row.type
      );
    }
  },
  { title: $t('portal.panel.creatorLabel'), key: 'userName', width: 100 },
  { title: $t('portal.panel.createTimeLabel'), key: 'createDate', width: 180 },
  {
    title: $t('common.operate'),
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
          () => [h(NIcon, { component: CreateOutline, size: 14 }), ` ${$t('common.edit')}`]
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
                ` ${$t('common.delete')}`
              ]),
            default: () => $t('portal.panel.confirmDelete')
          }
        )
      ]);
    }
  }
]);

// resize处理函数 - 用于性能优化
let resizeHandler: (() => void) | null = null;

// 方法
function loadData() {
  loading.value = true;
  // 模拟加载
  setTimeout(() => {
    loading.value = false;
  }, 300);
}

// 应用筛选
function applyFilters() {
  pagination.value.page = 1;
}

// 搜索处理
function handleSearch() {
  applyFilters();
}

// 类型筛选处理
function handleTypeFilter(value: string | null) {
  typeFilter.value = value;
  applyFilters();
}

// 清除筛选
function clearFilters() {
  searchKeyword.value = '';
  typeFilter.value = null;
  applyFilters();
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
          :placeholder="$t('portal.panel.searchPlaceholder')"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
        <NButton size="small" @click="handleSearch">{{ $t('common.search') }}</NButton>
        <NButton v-if="searchKeyword || typeFilter" size="small" quaternary @click="clearFilters">
          {{ $t('portal.panel.clearFilter') }}
        </NButton>
      </div>
      <div class="filter-right">
        <span v-if="searchKeyword || typeFilter" class="filter-tip">
          {{ $t('portal.panel.filteredCount', { count: filteredData.length, total: tableData.length }) }}
        </span>
      </div>
    </div>

    <!-- 快速类型筛选 -->
    <div class="type-filter-bar">
      <span class="filter-label">{{ $t('portal.panel.quickFilter') }}</span>
      <NButton size="tiny" :type="typeFilter === null ? 'primary' : 'default'" @click="handleTypeFilter(null)">
        {{ $t('common.all') }}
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
        total: filteredData.length,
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
  color: rgb(var(--primary-color));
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
  color: var(--text-2);
  margin-right: 4px;
}
</style>
