<script setup lang="ts">
import { ref, computed, watch, onMounted, h } from 'vue';
import { NModal, NCard, NButton, NInput, NSelect, NSpace, NDataTable, NAvatar, NTag, NEmpty, NSpin, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;

defineOptions({
  name: 'AppSelector'
});

interface AppItem {
  id: string | number;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
  appGroup?: string | number;
}

interface ClassifyItem {
  id: string | number;
  groupName: string;
  children?: ClassifyItem[];
}

interface TreeSelectOption {
  label: string;
  value: string | number;
  children?: TreeSelectOption[];
}

const props = withDefaults(defineProps<{
  visible: boolean;
  limit?: number;
  mode?: 'single' | 'multiple';
  classifyId?: string | number | null;
  appList?: AppItem[];
}>(), {
  limit: 1,
  mode: 'multiple',
  classifyId: null,
  appList: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void;
  (e: 'confirm', apps: AppItem[]): void;
}>();

const message = useMessage();

const loading = ref(false);
const selectedClassifyId = ref<string | number | null>(null);
const searchKeyword = ref('');
const allAppList = ref<AppItem[]>([]);
const selectedApps = ref<AppItem[]>([]);
const classifyOptions = ref<TreeSelectOption[]>([]);

// 表格列定义
const columns: DataTableColumns<AppItem> = [
  {
    title: '应用图标',
    key: 'webIcon',
    width: 70,
    render(row) {
      return h(NAvatar, {
        size: 'small',
        src: row.webIcon,
        shape: 'square',
        fallbackSrc: 'https://placeholder.com/48'
      });
    }
  },
  {
    title: '应用名称',
    key: 'appName',
    ellipsis: { tooltip: true }
  },
  {
    title: '待办数量',
    key: 'num',
    width: 90,
    align: 'center',
    render(row) {
      if (row.num && row.num > 0) {
        return h(NTag, { type: 'error', size: 'small' }, () => row.num);
      }
      return '-';
    }
  }
];

// 是否单选模式
const isSingleMode = computed(() => props.mode === 'single');

// 过滤后的应用列表
const filteredApps = computed(() => {
  let result = allAppList.value;

  // 按分类筛选
  if (selectedClassifyId.value) {
    result = result.filter(app => String(app.appGroup) === String(selectedClassifyId.value));
  }

  // 按关键词筛选
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(app =>
      app.appName?.toLowerCase().includes(keyword) ||
      app.appNoun?.toLowerCase().includes(keyword)
    );
  }

  return result;
});

// 检查应用是否已选中
function isSelected(app: AppItem) {
  return selectedApps.value.some(s => String(s.id) === String(app.id));
}

// 加载分类列表
async function loadClassifyList() {
  try {
    const res = await fetch('/api/application/groupTreeData?typeStatus=1');
    const data = await res.json();
    if (data.code === 0 && data.data) {
      classifyOptions.value = transformToTreeOptions(data.data);
    }
  } catch {
    message.error('加载分类失败');
  }
}

// 转换分类数据为树形选项
function transformToTreeOptions(list: ClassifyItem[]): TreeSelectOption[] {
  return list.map(item => ({
    label: item.groupName || '',
    value: item.id,
    children: item.children ? transformToTreeOptions(item.children) : undefined
  }));
}

// 加载应用列表
async function loadAppList() {
  loading.value = true;
  try {
    const res = await fetch('/api/application/findList');
    const data = await res.json();
    if (data.code === 0 && data.data) {
      allAppList.value = data.data;
    }
  } catch {
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

// 分类选择变化
function handleClassifyChange(value: string | number | null) {
  selectedClassifyId.value = value;
}

// 切换选择
function toggleSelect(app: AppItem) {
  if (isSingleMode.value) {
    if (isSelected(app)) {
      selectedApps.value = [];
    } else {
      selectedApps.value = [app];
    }
  } else {
    if (isSelected(app)) {
      selectedApps.value = selectedApps.value.filter(s => String(s.id) !== String(app.id));
    } else {
      if (props.limit > 0 && selectedApps.value.length >= props.limit) {
        message.warning(`最多只能选择 ${props.limit} 个应用`);
        return;
      }
      selectedApps.value.push(app);
    }
  }
}

// 确认选择
function handleConfirm() {
  emit('confirm', [...selectedApps.value]);
  handleClose();
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 清空选择
function clearSelection() {
  selectedApps.value = [];
}

// 监听 visible 变化
watch(() => props.visible, (val) => {
  if (val) {
    loadClassifyList();
    loadAppList();
    selectedApps.value = [];
    searchKeyword.value = '';
    selectedClassifyId.value = null;
  }
});

onMounted(() => {
  if (props.visible) {
    loadClassifyList();
    loadAppList();
  }
});
function flattenOptions(options: any[], prefix = ''): { label: string; value: any }[] {
  const result: { label: string; value: any }[] = [];
  for (const option of options) {
    result.push({
      label: prefix ? `${prefix} / ${option.label}` : option.label,
      value: option.value
    });
    if (option.children) {
      result.push(...flattenOptions(option.children, prefix ? `${prefix} / ${option.label}` : option.label));
    }
  }
  return result;
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="isSingleMode ? '选择应用' : '选择应用（多选）'"
    :style="{ width: '900px' }"
    :bordered="false"
    @update:show="(val) => emit('update:visible', val)"
  >
    <div class="app-selector">
      <!-- 搜索筛选区 -->
      <div class="filter-bar mb-16px">
        <NSelect
          v-model:value="selectedClassifyId"
          :options="[{ label: '全部分类', value: null }, ...flattenOptions(classifyOptions)]"
          placeholder="按分类筛选"
          clearable
          style="width: 200px"
          @update:value="handleClassifyChange"
        />
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索应用名称"
          clearable
          style="width: 200px"
        >
          <template #prefix>
            <span class="i-ant-design-search-outlined" />
          </template>
        </NInput>
        <NSpace v-if="limit > 0 && !isSingleMode">
          <NTag type="info">已选 {{ selectedApps.length }}/{{ limit }}</NTag>
          <NButton size="small" quaternary @click="clearSelection">清空</NButton>
        </NSpace>
      </div>

      <!-- 应用列表 -->
      <NSpin :show="loading">
        <div v-if="filteredApps.length === 0" class="py-48px">
          <NEmpty description="暂无应用" />
        </div>
        <NDataTable
          v-else
          :columns="columns"
          :data="filteredApps"
          :pagination="{ pageSize: 10 }"
          :row-key="(row: AppItem) => String(row.id)"
          :row-class-name="() => 'clickable-row'"
          @row-click="(row: AppItem) => toggleSelect(row)"
        />
      </NSpin>

      <!-- 已选应用展示 -->
      <div v-if="selectedApps.length > 0" class="selected-apps mt-16px">
        <div class="selected-title">已选应用：</div>
        <div class="selected-list">
          <NTag
            v-for="app in selectedApps"
            :key="app.id"
            closable
            @close="toggleSelect(app)"
          >
            {{ app.appName }}
          </NTag>
        </div>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm" :disabled="selectedApps.length === 0">
          确认{{ selectedApps.length > 0 ? `（${selectedApps.length}）` : '' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>


<style scoped>
.app-selector {
  min-height: 400px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

@media (max-width: 600px) {
  .app-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.app-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  position: relative;
}

.app-item:hover {
  border-color: var(--n-primary-color);
  background-color: var(--n-color);
}

.app-item.selected {
  border-color: var(--n-primary-color);
  background-color: var(--n-primary-color-suppliance);
}

.app-icon {
  position: relative;
  flex-shrink: 0;
}

.app-badge {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  font-size: 10px;
}

.app-info {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
}

.app-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.app-noun {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.check-icon {
  position: absolute;
  top: 8px;
  right: 8px;
}

:deep(.clickable-row) {
  cursor: pointer;
}

:deep(.clickable-row:hover) {
  background-color: var(--n-color-hover);
}

:deep(.n-data-table-tr--selected) {
  background-color: var(--n-primary-color-suppliance) !important;
}

.selected-apps {
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.selected-title {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin-bottom: 8px;
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
