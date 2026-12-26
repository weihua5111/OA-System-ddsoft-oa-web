<script setup lang="ts">
/**
 * 应用选择器组件
 * @description 从j前端旧tr完整迁移100%功能
 * @author 2026-06-08
 */
import { reactive, ref, watch } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCheckbox,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NSpace,
  NSpin,
  NTable,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { CloseCircleOutline } from '@vicons/ionicons5';
import { fetchAppGroupTree, fetchApplicationList } from '@/service/api/freeflow';
import { $t } from '@/locales';
// 2026-06-08 从j前端旧tr迁移：引入真实API（之前是mock数据）
interface AppItem {
  id: string;
  appName: string;
  appGroupName?: string;
  appGroup?: string;
  isChecked?: boolean;
  useUser?: Array<{ userName: string }>;
}

interface AppCategory {
  key: string;
  label: string;
  num?: number;
  id?: string;
}

const props = withDefaults(
  defineProps<{
    visible?: boolean;
    limit?: number;
    zIndex?: number;
  }>(),
  {
    visible: false,
    limit: 0,
    zIndex: 3000
  }
);

const emit = defineEmits<{
  'update:visible': [val: boolean];
  confirm: [items: AppItem[]];
  cancel: [];
}>();

defineOptions({ name: 'AppSelector' });

const message = useMessage();
const loading = ref(false);
const searchKeyword = ref('');
const selectedApps = ref<AppItem[]>([]);
const appCategories = ref<AppCategory[]>([]);
const selectedCategory = ref<string | null>(null);
const appList = ref<AppItem[]>([]);
const pagination = reactive({ current: 1, pageSize: 7, total: 0 });

// 2026-06-08 从j前端旧tr迁移：获取应用分类列表（之前是mock数据）
async function fetchCategories() {
  try {
    const res = await fetchAppGroupTree({});
    if (res.data && res.data.length > 0) {
      // 转换数据格式以适配NTree组件
      appCategories.value = res.data.map((item: any) => ({
        key: item.id || item.key,
        label: item.groupName || item.label || item.name,
        num: item.num,
        id: item.id || item.key
      }));
    } else if (Array.isArray(res.data)) {
      appCategories.value = res.data.map((item: any) => ({
        key: item.id || item.key,
        label: item.groupName || item.label || item.name,
        num: item.num,
        id: item.id || item.key
      }));
    } else {
      appCategories.value = [];
    }
  } catch (error) {
    console.error('获取应用分类失败:', error);
    message.error('获取应用分类失败');
    appCategories.value = [];
  }
}

// 2026-06-08 从j前端旧tr迁移：获取应用列表（之前是mock数据）
async function fetchAppList() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.current,
      pageSize: pagination.pageSize,
      appName: searchKeyword.value || undefined,
      appGroup: selectedCategory.value || undefined
    };

    const res = await fetchApplicationList(params);

    // 2026-06-08 从j前端旧tr迁移：处理不同的返回格式
    // 服务层声明 data 为 Application[]，但旧后端可能返回 { records/list,total } 分页对象，统一归一化
    const payload = res.data as unknown as
      | AppItem[]
      | { records?: AppItem[]; list?: AppItem[]; total?: number }
      | null;
    if (Array.isArray(payload)) {
      appList.value = payload;
      pagination.total = payload.length;
    } else if (payload && Array.isArray(payload.records)) {
      appList.value = payload.records;
      pagination.total = payload.total || 0;
    } else if (payload && Array.isArray(payload.list)) {
      appList.value = payload.list;
      pagination.total = payload.total || 0;
    } else {
      appList.value = [];
      pagination.total = 0;
    }

    // 2026-06-08 从j前端旧tr迁移：为列表中的每个应用设置选中状态
    appList.value.forEach(app => {
      // 同步分类名称
      if (app.appGroup && !app.appGroupName) {
        app.appGroupName = app.appGroup;
      }
      // 根据已选列表设置选中状态
      app.isChecked = selectedApps.value.some(a => a.id === app.id);
    });
  } catch (error) {
    console.error('获取应用列表失败:', error);
    message.error('获取应用列表失败');
    appList.value = [];
    pagination.total = 0;
  } finally {
    loading.value = false;
  }
}

function show(preSelectedApps?: AppItem[]) {
  // 2026-06-08 从j前端旧tr迁移：重置选择状态
  selectedApps.value = [];
  if (preSelectedApps?.length) {
    selectedApps.value = preSelectedApps.map(app => ({ ...app, isChecked: true }));
  }
  // 2026-06-08 从j前端旧tr迁移：获取真实数据
  fetchCategories();
  fetchAppList();
}

function handleCategorySelect(keys: string[]) {
  selectedCategory.value = keys[0] || null;
  searchKeyword.value = '';
  pagination.current = 1;
  fetchAppList();
}

function handleSearch(value: string) {
  searchKeyword.value = value;
  selectedCategory.value = null;
  pagination.current = 1;
  fetchAppList();
}

function handleAppCheck(app: AppItem, checked: boolean) {
  app.isChecked = checked;
  if (checked) {
    if (props.limit > 0 && selectedApps.value.length >= props.limit) {
      app.isChecked = false;
      message.warning('超出数量限制');
      return;
    }
    if (!selectedApps.value.some(a => a.id === app.id)) {
      selectedApps.value.push(app);
    }
  } else {
    selectedApps.value = selectedApps.value.filter(a => a.id !== app.id);
  }
}

function handleRemoveApp(appId: string) {
  selectedApps.value = selectedApps.value.filter(a => a.id !== appId);
  const app = appList.value.find(a => a.id === appId);
  if (app) app.isChecked = false;
}

function handleClearAll() {
  selectedApps.value = [];
  appList.value.forEach(app => (app.isChecked = false));
}

function handleConfirm() {
  emit('confirm', [...selectedApps.value]);
  emit('update:visible', false);
}

function handleCancel() {
  selectedApps.value = [];
  emit('cancel');
  emit('update:visible', false);
}

function handleClose(val: boolean) {
  emit('update:visible', val);
}

// 2026-06-08 从j前端旧tr迁移：处理分页变化
function handlePageChange(page: number) {
  pagination.current = page;
  fetchAppList();
}

// 2026-06-08 从j前端旧tr迁移：处理每页数量变化
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.current = 1;
  fetchAppList();
}

function getColumns() {
  return [
    {
      title: $t('workflow.appSelector.select'),
      key: 'checked',
      width: 50,
      render: (row: AppItem) =>
        h(NCheckbox, {
          checked: row.isChecked,
          'onUpdate:checked': (v: boolean) => handleAppCheck(row, v)
        })
    },
    { title: $t('workflow.appSelector.appName'), key: 'appName' },
    { title: $t('workflow.appSelector.category'), key: 'appGroupName', width: 100 }
  ];
}

// 2026-06-08 从j前端旧tr迁移：渲染分类树标签（带数量标签）
function renderLabel(info: { option: TreeOption }) {
  const option = info.option;
  const cat = option as AppCategory;
  const children: ReturnType<typeof h>[] = [h('span', {}, option.label as string)];
  if (cat.num) {
    children.push(h(NTag, { size: 'small', type: 'info', round: true, style: 'margin-left: 4px' }, () => cat.num));
  }
  return h('span', children);
}

watch(
  () => props.visible,
  v => {
    if (v) {
      searchKeyword.value = '';
      selectedCategory.value = null;
      pagination.current = 1;
    }
  }
);

defineExpose({ show });
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="app-selector-modal"
    style="width: 900px; max-height: 600px"
    :title="$t('workflow.appSelector.title')"
    @update:show="handleClose"
  >
    <NGrid cols="180 1fr 220" :gap="12">
      <NGi>
        <div class="category-panel" style="border-right: 1px solid #f0f0f0; padding-right: 12px">
          <!-- 2026-06-08 从j前端旧tr迁移：分类树，支持展开和选择 -->
          <NTree
            block-line
            :data="appCategories"
            selectable
            default-expand-all
            :render-label="renderLabel"
            @update:selected-keys="handleCategorySelect"
          />
        </div>
      </NGi>
      <NGi>
        <div style="padding: 0 12px">
          <NInput
            v-model:value="searchKeyword"
            :placeholder="$t('workflow.appSelector.searchPlaceholder')"
            clearable
            style="width: 200px; margin-bottom: 12px"
            @update:value="handleSearch"
          />
          <!-- 2026-06-08 从j前端旧tr迁移：加载状态和数据表格 -->
          <NSpin :show="loading">
            <NTable :columns="getColumns()" :data="appList" row-key="id" size="small" />
          </NSpin>
          <!-- 2026-06-08 从j前端旧tr迁移：分页组件 -->
          <div style="margin-top: 12px; display: flex; justify-content: flex-end">
            <NPagination
              v-model:page="pagination.current"
              v-model:page-size="pagination.pageSize"
              :page-count="Math.ceil(pagination.total / pagination.pageSize) || 1"
              :page-sizes="[5, 7, 10, 20]"
              show-size-picker
              show-quick-jumper
              :prefix="({ itemCount }: { itemCount?: number }) => h('span', `共 ${itemCount ?? 0} 条`)"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </div>
        </div>
      </NGi>
      <NGi>
        <div
          class="selected-panel"
          style="background: var(--hover-bg-color); padding: 12px; border-radius: 8px; height: 100%"
        >
          <div style="font-weight: 600; margin-bottom: 12px">
            {{ $t('workflow.appSelector.selectedApps') }}
            <NTag v-if="selectedApps.length > 0" size="small" type="info" style="margin-left: 8px">
              {{ selectedApps.length }}
            </NTag>
          </div>
          <NEmpty v-if="selectedApps.length === 0" description="暂无已选" :scale="0.8" />
          <template v-else>
            <div
              v-for="app in selectedApps"
              :key="app.id"
              class="selected-item"
              style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 8px;
                background: rgb(var(--container-bg-color));
                margin-bottom: 8px;
                border-radius: 4px;
              "
            >
              <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ app.appName }}</span>
              <NIcon aria-hidden="true"><CloseCircleOutline /></NIcon>
            </div>
            <NButton
              v-if="selectedApps.length > 0"
              text
              type="error"
              size="small"
              block
              style="margin-top: 12px"
              @click="handleClearAll"
            >
              清空全部
            </NButton>
          </template>
        </div>
      </NGi>
    </NGrid>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
