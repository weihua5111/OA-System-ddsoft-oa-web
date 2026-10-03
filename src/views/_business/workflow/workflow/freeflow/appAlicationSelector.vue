<script setup lang="ts">
/**
 * 应用选择器弹窗
 * @description 用于在各种场景下选择应用，支持单选和多选
 */
import { defineOptions } from 'vue';
import { computed, h, ref, watch } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NInput,
  NModal,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type AppGroup, type Application, fetchAppGroupTree, fetchApplicationList } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  multiple: false,
  value: () => []
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowApplicationSelector' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  /** 是否多选模式 */
  multiple?: boolean;
  /** 初始选中的应用ID列表 */
  value?: string[];
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', selectedApps: Application[]): void;
}

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 当前选中的分类 */
const currentGroupId = ref('');

/** 应用列表 */
const appList = ref<Application[]>([]);

/** 分类列表 */
const groupList = ref<AppGroup[]>([]);

/** 已选中的应用ID（用于多选模式） */
const selectedAppIds = ref<string[]>([]);

/** 已选中的应用（用于单选模式） */
const selectedApp = ref<Application | null>(null);

// ==================== 表格列定义 ====================
const columns = computed<DataTableColumns<Application>>(() => [
  ...(props.multiple
    ? [
        {
          title: '选择',
          key: 'selection',
          width: 60,
          render: row =>
            h(NCheckbox, {
              checked: selectedAppIds.value.includes(row.id!),
              onUpdateChecked: (checked: boolean) => {
                if (checked) {
                  if (!selectedAppIds.value.includes(row.id!)) {
                    selectedAppIds.value.push(row.id!);
                  }
                } else {
                  selectedAppIds.value = selectedAppIds.value.filter(id => id !== row.id);
                }
              }
            })
        }
      ]
    : []),
  {
    title: '应用图标',
    key: 'webIcon',
    width: 80,
    render: row =>
      h(NAvatar, {
        src: row.webIcon?.startsWith('http') ? row.webIcon : `/api${row.webIcon}`,
        size: 'small',
        round: true,
        fallbackSrc: '/placeholder.png'
      })
  },
  {
    title: '应用名称',
    key: 'appName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '应用名词',
    key: 'appNoun',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'num',
    width: 80,
    render: row =>
      h(NBadge, {
        value: row.num || 0,
        max: 99,
        show: Boolean(row.num)
      })
  }
]);

// ==================== 计算属性 ====================

/** 过滤后的应用列表 */
const filteredAppList = computed(() => {
  let list = appList.value;

  // 按分类过滤
  if (currentGroupId.value) {
    list = list.filter(app => app.appGroup?.includes(currentGroupId.value));
  }

  // 按关键词过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      app => app.appName?.toLowerCase().includes(keyword) || app.appNoun?.toLowerCase().includes(keyword)
    );
  }

  return list;
});

/** 分类选项 */
const groupOptions = computed(() => [
  { label: '全部分类', value: '' },
  ...groupList.value.map(group => ({
    label: group.title || group.key || '',
    value: group.key || ''
  }))
]);

// ==================== 方法 ====================

/**
 * 加载应用列表
 */
async function loadAppList() {
  loading.value = true;
  try {
    const res = await fetchApplicationList({ pageNo: 1, pageSize: 999 });
    appList.value = res.data || [];
  } catch {
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载分类列表
 */
async function loadGroupList() {
  try {
    const res = await fetchAppGroupTree({ typeStatus: 1 });
    groupList.value = res.data || [];
  } catch {
    console.error('加载分类列表失败');
  }
}

/**
 * 处理行点击（单选模式）
 */
function handleRowClick(row: Application) {
  if (props.multiple) return;
  selectedApp.value = row;
}

/**
 * 行样式类
 */
function getRowClassName(row: Application): string {
  if (!props.multiple && selectedApp.value?.id === row.id) {
    return 'selected-row';
  }
  return '';
}

/**
 * 确认选择
 */
function handleConfirm() {
  if (props.multiple) {
    const selectedApps = appList.value.filter(app => selectedAppIds.value.includes(app.id!));
    emit('confirm', selectedApps);
  } else {
    if (!selectedApp.value) {
      message.warning('请选择一个应用');
      return;
    }
    emit('confirm', [selectedApp.value]);
  }
  handleClose();
}

/**
 * 关闭弹窗
 */
function handleClose() {
  searchKeyword.value = '';
  currentGroupId.value = '';
  selectedAppIds.value = [];
  selectedApp.value = null;
  emit('update:visible', false);
}

/**
 * 清空选择
 */
function clearSelection() {
  selectedAppIds.value = [];
  selectedApp.value = null;
}

// ==================== 监听器 ====================

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      // 初始化已选中的应用
      selectedAppIds.value = [...props.value];
      loadAppList();
      loadGroupList();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="选择应用"
    :style="{ width: '850px', maxHeight: '80vh' }"
    @update:show="handleClose"
  >
    <NSpin :show="loading">
      <!-- 工具栏 -->
      <div class="mb-4 flex items-center justify-between">
        <NSelect
          v-model:value="currentGroupId"
          :options="groupOptions"
          placeholder="选择分类"
          style="width: 150px"
          clearable
        />

        <NInput v-model:value="searchKeyword" placeholder="搜索应用名称/名词" clearable style="width: 220px" />

        <NSpace v-if="multiple">
          <NText depth="3">已选: {{ selectedAppIds.length }} 个</NText>
          <NButton size="small" @click="clearSelection">清空</NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        :columns="columns"
        :data="filteredAppList"
        :row-key="(row: Application) => row.id"
        :row-props="
          (row: Application) => ({
            style: 'cursor: pointer',
            onClick: () => handleRowClick(row)
          })
        "
        :row-class-name="getRowClassName"
        :scroll-x="800"
        striped
      />

      <NEmpty v-if="!loading && filteredAppList.length === 0" description="暂无应用" class="mt-8" />
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">
          {{ multiple ? `确认选择 (${selectedAppIds.length})` : '确认' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-8 {
  margin-top: 32px;
}

:deep(.selected-row) {
  background-color: var(--primary-color-disabled, #e6f4ff) !important;
}
</style>
