<script setup lang="ts">
/**
 * 数据选择器（DataSelector）- 关联业务数据到流程步骤。
 *
 * 20260722-重构：完整实现真实业务模块对接。
 *
 * === 业务流程（对齐旧前端 tr dataSelector）===
 * 1. 用户点击"相关数据"区的"选择数据"按钮 → detail.vue 打开本组件
 * 2. 用户从左侧模块列表选择一个业务模块（如会议/合同/项目等）
 * 3. 右侧显示该模块的数据列表（分页加载，支持关键字搜索）
 * 4. 用户点击选中一条记录 → 点击"确认"
 * 5. emit('ok', { module, id, dataContent }) 回调 detail.vue
 * 6. detail.vue onDataSelectorOk() 保存到后端 fetchSaveRelatedData
 *
 * === 模块化设计 ===
 * 模块注册表（MODULE_REGISTRY）：每个模块定义：
 * - moduleCode: 模块唯一标识
 * - moduleName: 模块中文名（显示在左侧列表）
 * - icon: 图标
 * - searchApi: 搜索数据的 API 函数（前端调用）
 * - searchParams: 搜索参数转换（前端数据 → 后端参数）
 * - itemLabel: 单条记录的显示字段（用于 dataContent）
 * - itemLink: 是否生成可点击链接
 *
 * === 安全考虑 ===
 * - dataContent 长度限制 4000 字符
 * - moduleName 长度限制 50 字符
 * - HTML 属性值全部转义（防 XSS）
 * - 空模块/无数据时显示友好提示
 *
 * @see 旧前端 tr/src/views/flow/DataSelector.vue
 * @see detail.vue onDataSelectorOk() 回调处理
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NDataTable, NEmpty, NInput, NModal, NSpace, NSpin, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { fetchMeetingList } from '@/service/api/project';
import { fetchNoticeList } from '@/service/api/notification';
import { fetchContractList, fetchProjectList, fetchTaskList } from '@/service/api/oa';
import { fetchEmployeePage } from '@/service/api/modules/personnel';

const props = defineProps<{
  visible: boolean;
  /** 可选的外部注入模块列表（默认使用 MODULE_REGISTRY 全部模块） */
  moduleOptions?: ModuleOption[];
  /** 当前已选中的模块（用于回显） */
  defaultModule?: string;
  /** 当前已选中的数据 ID（用于回显） */
  defaultId?: string;
}>();

const emit = defineEmits<{
  'update:visible': [val: boolean];
  /**
   * 确认选择事件。
   * 对齐 detail.vue onDataSelectorOk({ module, id?, dataContent }) 接口契约。
   */
  ok: [data: SelectedData];
  cancel: [];
}>();

defineOptions({ name: 'DataSelector' });

// ============================================================
// 类型定义
// ============================================================

/** 模块配置选项 */
interface ModuleOption {
  moduleCode: string;
  moduleName: string;
}

/** 单条搜索结果 */
interface SearchResultItem {
  id: string | number;
  name?: string;
  title?: string;
  content?: string;
  createTime?: string;
  [key: string]: any;
}

/** 选中的数据 */
interface SelectedData {
  module: string;
  id?: string;
  dataContent: string;
}

// ============================================================
// 常量定义
// ============================================================

/**
 * 业务模块注册表。
 * 每个模块定义其搜索 API 和显示逻辑。
 * 可按需扩展新的业务模块。
 */
const MODULE_REGISTRY: Record<
  string,
  {
    moduleName: string;
    icon: string;
    placeholder: string;
    /** 搜索函数 */
    search: (params: { keyword?: string; page?: number; pageSize?: number }) => Promise<{
      list: SearchResultItem[];
      total?: number;
      totalCount?: number;
    }>;
    /** 从搜索结果中提取记录 ID */
    getId: (item: SearchResultItem) => string;
    /** 从搜索结果中提取显示名称 */
    getLabel: (item: SearchResultItem) => string;
  }
> = {
  /**
   * 会议管理
   * 后端：OaMeetingController - GET /oa/meeting/page
   */
  meeting: {
    moduleName: '会议',
    icon: 'mdi:calendar-clock',
    placeholder: '搜索会议主题...',
    search: async params => {
      const res = await fetchMeetingList({
        title: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.id ?? ''),
    getLabel: item => item.title || item.name || `会议 #${item.id}`
  },

  /**
   * 公告通知
   * 后端：SysNoticeController / FeNoticeController - GET /system/notice/page
   */
  notice: {
    moduleName: '公告',
    icon: 'mdi:bullhorn',
    placeholder: '搜索公告标题...',
    search: async params => {
      const res = await fetchNoticeList({
        noticeTitle: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.noticeId ?? item.id ?? ''),
    getLabel: item => item.noticeTitle || item.title || `公告 #${item.id}`
  },

  /**
   * 项目管理
   * 后端：OaProjectController - GET /oa/project/page
   */
  project: {
    moduleName: '项目',
    icon: 'mdi:folder-project',
    placeholder: '搜索项目名称...',
    search: async params => {
      const res = await fetchProjectList({
        projectName: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.projectId ?? item.id ?? ''),
    getLabel: item => item.projectName || item.name || `项目 #${item.id}`
  },

  /**
   * 任务管理
   * 后端：OaTaskController - GET /oaproject/task/page
   */
  task: {
    moduleName: '任务',
    icon: 'mdi:checkbox-marked-auto-outline',
    placeholder: '搜索任务名称...',
    search: async params => {
      const res = await fetchTaskList({
        taskName: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.taskId ?? item.id ?? ''),
    getLabel: item => item.taskName || item.name || `任务 #${item.id}`
  },

  /**
   * 合同管理
   * 后端：ContractController - GET /system/contract/page
   */
  contract: {
    moduleName: '合同',
    icon: 'mdi:file-document',
    placeholder: '搜索合同名称...',
    search: async params => {
      const res = await fetchContractList({
        contractName: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.contractId ?? item.id ?? ''),
    getLabel: item => item.contractName || item.name || `合同 #${item.id}`
  },

  /**
   * 人员管理
   * 后端：PersonnelController - GET /fe/personnel/page → fetchEmployeePage
   */
  personnel: {
    moduleName: '人员',
    icon: 'mdi:account-supervisor',
    placeholder: '搜索人员姓名...',
    search: async params => {
      const res = await fetchEmployeePage({
        name: params.keyword,
        pageNum: params.page || 1,
        pageSize: params.pageSize || 10
      } as any);
      return {
        list: (res?.data?.records || res?.data?.list || []) as SearchResultItem[],
        totalCount: res?.data?.total || res?.data?.totalCount
      };
    },
    getId: item => String(item.id ?? ''),
    getLabel: item => item.name || item.employeeName || `人员 #${item.id}`
  }
};

// ============================================================
// 响应式状态
// ============================================================

const message = useMessage();

/** 当前选中的模块 */
const selectedModule = ref<string>(props.defaultModule || '');
const searchKeyword = ref('');
const dataList = ref<SearchResultItem[]>([]);
const selectedRowKeys = ref<Array<string | number>>([]);
const currentPage = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const loading = ref(false);
const confirmLoading = ref(false);

/** 实际使用的模块列表 */
const moduleList = computed<ModuleOption[]>(() => {
  if (props.moduleOptions && props.moduleOptions.length > 0) {
    return props.moduleOptions;
  }
  return Object.entries(MODULE_REGISTRY).map(([code, cfg]) => ({
    moduleCode: code,
    moduleName: cfg.moduleName
  }));
});

/** 当前模块的配置 */
const currentModuleConfig = computed(() => {
  if (!selectedModule.value) return null;
  return MODULE_REGISTRY[selectedModule.value] || null;
});

// ============================================================
// 数据表格列定义
// ============================================================

const columns: DataTableColumns<SearchResultItem> = [
  {
    title: '记录名称',
    key: 'name',
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    ellipsis: { tooltip: true }
  }
];

// ============================================================
// 业务逻辑
// ============================================================

/**
 * HTML 属性/文本安全转义（防 XSS）。
 * 虽然 detail.vue 侧显示 dataContent 使用 v-html，
 * 但这里对属性值做转义（最小化风险）。
 */
function escapeHtmlAttr(input: string): string {
  if (!input) return '';
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * 加载模块数据列表（分页 + 搜索）。
 */
async function loadData() {
  if (!selectedModule.value || !currentModuleConfig.value) {
    dataList.value = [];
    return;
  }

  loading.value = true;
  try {
    const result = await currentModuleConfig.value.search({
      keyword: searchKeyword.value,
      page: currentPage.value,
      pageSize: pageSize.value
    });
    dataList.value = result.list || [];
    totalCount.value = result.totalCount || result.total || dataList.value.length;
  } catch (e: any) {
    console.error('[DataSelector] 加载数据失败:', e);
    message.error(`加载数据失败：${e?.message || '未知错误'}`);
    dataList.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索框回车或点击搜索按钮时触发。
 */
function handleSearch() {
  currentPage.value = 1;
  selectedRowKeys.value = [];
  loadData();
}

/**
 * 分页变化时重新加载。
 */
function handlePageChange(page: number) {
  currentPage.value = page;
  loadData();
}

/**
 * 每页条数变化时重新加载。
 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  currentPage.value = 1;
  loadData();
}

/**
 * 行选中变化时更新已选 key。
 */
function handleRowKeysChange(keys: Array<string | number>) {
  // 仅允许单选
  if (keys.length > 1) {
    selectedRowKeys.value = [keys[keys.length - 1]];
  } else {
    selectedRowKeys.value = keys;
  }
}

/**
 * 点击确认按钮：构建 dataContent 并回调。
 */
async function handleConfirm() {
  if (!selectedModule.value) {
    message.warning('请先选择一个业务模块');
    return;
  }
  if (selectedRowKeys.value.length === 0) {
    message.warning('请选择一条记录');
    return;
  }

  confirmLoading.value = true;
  try {
    const cfg = currentModuleConfig.value!;
    const selectedItem = dataList.value.find(item => String(cfg.getId(item)) === String(selectedRowKeys.value[0]));
    if (!selectedItem) {
      message.error('未找到选中的记录');
      return;
    }

    const id = cfg.getId(selectedItem);
    const label = cfg.getLabel(selectedItem);

    // 长度限制（防止 DB 列超限或前端渲染卡顿）
    const MAX_MODULE = 50;
    const MAX_CONTENT = 4000;
    const safeModule = selectedModule.value.slice(0, MAX_MODULE);
    const safeLabel = escapeHtmlAttr(label).slice(0, MAX_CONTENT);

    // dataContent 生成：可点击的链接形式
    const dataContent = `<a href="javascript:void(0);" data-module="${safeModule}" data-id="${escapeHtmlAttr(id)}">${safeLabel}</a>`;

    emit('ok', {
      module: safeModule,
      id,
      dataContent
    });
    emit('update:visible', false);
    reset();
  } finally {
    confirmLoading.value = false;
  }
}

function handleCancel() {
  emit('cancel');
  emit('update:visible', false);
  reset();
}

function reset() {
  selectedModule.value = props.defaultModule || '';
  searchKeyword.value = '';
  dataList.value = [];
  selectedRowKeys.value = [];
  currentPage.value = 1;
  totalCount.value = 0;
}

// ============================================================
// 监听器
// ============================================================

/** 模块变化时重新加载数据 */
watch(selectedModule, () => {
  currentPage.value = 1;
  selectedRowKeys.value = [];
  if (selectedModule.value) {
    loadData();
  } else {
    dataList.value = [];
    totalCount.value = 0;
  }
});

/** 弹窗打开时回显已选数据 */
watch(
  () => props.visible,
  v => {
    if (v) {
      selectedModule.value = props.defaultModule || '';
      selectedRowKeys.value = props.defaultId ? [props.defaultId] : [];
      searchKeyword.value = '';
      currentPage.value = 1;
      if (selectedModule.value) {
        loadData();
      }
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    title="选择关联数据"
    style="width: 800px; max-width: 90vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <div class="data-selector-wrap">
      <!-- 左侧：模块列表 -->
      <div class="module-list">
        <div class="module-list-header">业务模块</div>
        <NSpin :show="false">
          <div
            v-for="mod in moduleList"
            :key="mod.moduleCode"
            class="module-item"
            :class="{ active: selectedModule === mod.moduleCode }"
            role="button"
            tabindex="0"
            @click="selectedModule = mod.moduleCode"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <Icon
              :icon="MODULE_REGISTRY[mod.moduleCode]?.icon || 'mdi:database'"
              class="module-icon"
              aria-hidden="true"
            />
            <span class="module-name">{{ mod.moduleName }}</span>
          </div>
        </NSpin>
      </div>

      <!-- 右侧：数据列表 -->
      <div class="data-list">
        <!-- 未选模块时的提示 -->
        <NEmpty v-if="!selectedModule" description="请从左侧选择业务模块" style="margin-top: 80px" />

        <template v-else>
          <!-- 搜索栏 -->
          <div class="search-bar">
            <NInput
              v-model:value="searchKeyword"
              :placeholder="currentModuleConfig?.placeholder || '搜索...'"
              clearable
              @keyup.enter="handleSearch"
            />
            <NButton type="primary" @click="handleSearch">搜索</NButton>
          </div>

          <!-- 数据表格（单选） -->
          <NSpin :show="loading">
            <NDataTable
              :columns="columns"
              :data="dataList"
              :row-key="
                (row: SearchResultItem) => (currentModuleConfig ? currentModuleConfig.getId(row) : String(row.id))
              "
              :row-props="
                (row: SearchResultItem) => ({
                  style: 'cursor: pointer',
                  onClick: () => {
                    const id = currentModuleConfig ? currentModuleConfig.getId(row) : String(row.id);
                    const exists = selectedRowKeys.includes(id);
                    if (exists) {
                      selectedRowKeys = selectedRowKeys.filter(k => k !== id);
                    } else {
                      selectedRowKeys = [id];
                    }
                  }
                })
              "
              :selected-row-keys="selectedRowKeys"
              :pagination="{
                page: currentPage,
                pageSize: pageSize,
                pageSizes: [5, 10, 20, 50],
                itemCount: totalCount,
                onUpdate: (p: number, ps: number) => {
                  if (p !== currentPage) handlePageChange(p);
                  if (ps !== pageSize) handlePageSizeChange(ps);
                }
              }"
              :row-class-name="
                (_row: SearchResultItem, index: number) => {
                  const id = currentModuleConfig ? currentModuleConfig.getId(_row) : String(_row.id);
                  return selectedRowKeys.includes(id) ? 'selected-row' : '';
                }
              "
              @update:selected-row-keys="handleRowKeysChange"
            >
              <!-- 自定义 name 列渲染 -->
              <template #name="{ row }">
                <span class="record-name">
                  {{ currentModuleConfig ? currentModuleConfig.getLabel(row) : row.name || row.title || `#${row.id}` }}
                </span>
              </template>
            </NDataTable>

            <!-- 无数据提示 -->
            <NEmpty v-if="!loading && dataList.length === 0" description="暂无数据" style="margin: 40px 0" />

            <!-- API 错误提示 -->
            <NAlert
              v-if="!loading && dataList.length === 0 && selectedModule"
              type="warning"
              style="margin-top: 12px"
              show-icon
            >
              该模块暂无可用数据，或后端接口尚未对接。 如需接入新模块，请联系管理员配置。
            </NAlert>
          </NSpin>
        </template>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton
          type="primary"
          :loading="confirmLoading"
          :disabled="!selectedModule || selectedRowKeys.length === 0"
          @click="handleConfirm"
        >
          确认
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.data-selector-wrap {
  display: flex;
  gap: 16px;
  min-height: 420px;

  /* 左侧模块列表 */
  .module-list {
    width: 140px;
    flex-shrink: 0;
    border-right: 1px solid var(--line-color);
    padding-right: 12px;

    .module-list-header {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-2);
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--line-color);
    }

    .module-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 0.2s;
      margin-bottom: 4px;

      &:hover {
        background: #f5f9ff;
      }

      &.active {
        background: rgb(var(--primary-color) / 0.06);
        color: rgb(var(--primary-color));
        font-weight: 500;
      }

      .module-icon {
        font-size: 18px;
        color: inherit;
        flex-shrink: 0;
      }

      .module-name {
        font-size: 13px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  }

  /* 右侧数据列表 */
  .data-list {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;

    .search-bar {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;

      .n-input {
        flex: 1;
      }
    }

    .record-name {
      font-size: 13px;
    }
  }
}

/* 选中行样式 */
:deep(.selected-row) {
  background: rgb(var(--primary-color) / 0.06) !important;

  td {
    background: rgb(var(--primary-color) / 0.06) !important;
  }
}
</style>
