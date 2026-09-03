<script setup lang="ts">
/**
 * 外部使用 - 外部任务首页
 * 功能：显示外部可发起的流程列表，支持分类筛选、搜索、列表/宫格切换
 */
import { defineOptions } from 'vue';
import { useRouter } from 'vue-router';
import { reactive, ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NButton,
  NInput,
  NSpin,
  NEmpty,
  NTag,
  NImage,
  NImageGroup,
  NIcon,
  NPagination,
  useMessage,
  NText,
  NDataTable,
  NPopover,
  NTooltip,
  NSpace
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  SearchOutline,
  ListOutline,
  GridOutline,
  ReloadOutline
} from '@vicons/ionicons5';
import { $t } from '@/locales';
import {
  fetchCategoryTree,
  fetchLoadProcs,
  fetchStartProcess
} from '@/service/api/workflow';
import type { FlowDefinition, FlowCategory } from '@/service/api/workflow/types';

defineOptions({ name: 'WorkflowExternalIndex' });

const router = useRouter();
const message = useMessage();

// ==================== 视图模式 ====================
type ViewMode = 'grid' | 'list';
const viewMode = ref<ViewMode>('list');

// ==================== 状态 ====================
const loading = ref(false);
const treeLoading = ref(false);
const directStartLoading = ref(false);

// 流程列表
const flowList = ref<FlowDefinition[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 12,
  showSizePicker: true,
  pageSizes: [12, 24, 36],
  onChange: (page: number) => {
    pagination.page = page;
    loadFlowList();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadFlowList();
  }
});
const total = ref(0);

// 分类树
const categoryTree = ref<FlowCategory[]>([]);
const selectedCategoryId = ref<string | null>(null);

// 搜索
const searchKeyword = ref('');
const searchPopoverVisible = ref(false);

// ==================== 计算属性 ====================
/** 分类选项（包含"全部"选项） */
const categoryOptions = computed(() => {
  const allOption = {
    id: null,
    name: '全部流程',
    icon: 'apps-outline',
    children: [] as FlowCategory[]
  };
  return [allOption, ...categoryTree.value];
});

/** 当前选中的分类名称 */
const selectedCategoryName = computed(() => {
  if (!selectedCategoryId.value) return '全部流程';
  const findCategory = (categories: FlowCategory[]): string | null => {
    for (const cat of categories) {
      if (cat.id === selectedCategoryId.value) return cat.name;
      if (cat.children?.length) {
        const found = findCategory(cat.children);
        if (found) return found;
      }
    }
    return null;
  };
  return findCategory(categoryTree.value) || '全部流程';
});

/** 列表模式表格列 */
const tableColumns: DataTableColumns<FlowDefinition> = [
  {
    title: '流程名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { style: { fontWeight: 600 } }, row.name)
  },
  {
    title: '描述',
    key: 'description',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (row) =>
      h(NButton, { size: 'small', type: 'primary', onClick: () => handleStartFlow(row) }, () => '在线办理')
  }
];

// ==================== 方法 ====================

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryTree();
    categoryTree.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载流程列表 */
async function loadFlowList() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      page: pagination.page,
      size: pagination.pageSize
    };
    if (searchKeyword.value) params.name = searchKeyword.value;
    if (selectedCategoryId.value) params.cateId = selectedCategoryId.value;

    const res = await fetchLoadProcs(params);
    if (res.data) {
      flowList.value = res.data.list || [];
      total.value = res.data.totalCount || 0;
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 打开搜索弹窗 */
function openSearch() {
  searchPopoverVisible.value = true;
}

/** 执行搜索 */
function handleSearch() {
  pagination.page = 1;
  loadFlowList();
  searchPopoverVisible.value = false;
}

/** 重置搜索 */
function handleReset() {
  searchKeyword.value = '';
  selectedCategoryId.value = null;
  pagination.page = 1;
  searchPopoverVisible.value = false;
  loadFlowList();
}

/** 选择分类 */
function handleCategorySelect(id: string | null) {
  selectedCategoryId.value = id;
  pagination.page = 1;
  loadFlowList();
}

/** 发起流程 */
function handleStartFlow(flow: FlowDefinition) {
  // 引导发起状态：1=启用引导，跳到引导页；0=不启用直接发起
  const bootCreateStatus = (flow as any).bootCreateStatus;
  if (Number(bootCreateStatus) === 1) {
    router.push({ path: `/workflow/guide/${flow.id}` });
    return;
  }
  handleDirectStart(flow);
}

/**
 * 直接发起流程（不弹框）
 */
async function handleDirectStart(flow: FlowDefinition) {
  directStartLoading.value = true;
  try {
    const res = await fetchStartProcess({
      procId: flow.id ?? '',
      procKey: flow.key ?? undefined,
      title: flow.name,
      urgency: (flow.defaultUrgency as 'general' | 'urgent' | 'very_urgent') || 'general'
    });

    message.success($t('workflow.form.submitSuccess'));

    // 发起后新开页进入办理详情，保留当前发起列表上下文。
    // definitionId 使用 res.data.procId（即 model_xxx:2:yyy 格式），不是 flow.id。
    if (res.data?.instId) {
      const instanceId = res.data.instId;
      const definitionId = res.data.procId || flow.id;
      window.open(
        `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}` +
          `?instanceId=${encodeURIComponent(instanceId)}` +
          `&procId=${encodeURIComponent(definitionId)}` +
          `&stepId=&taskId=&view=true`,
        '_blank'
      );
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    directStartLoading.value = false;
  }
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadCategoryTree();
  loadFlowList();
});
</script>

<template>
  <div class="external-task-page">
    <NSpin :show="loading || treeLoading">
      <!-- 搜索和筛选区域 -->
      <NCard :bordered="false" class="mb-4">
        <!-- 第一行：分类标签 + 重置 + 搜索按钮 -->
        <div class="filter-row">
          <!-- 分类标签 -->
          <div class="category-tags">
            <NTag
              v-for="cat in categoryOptions"
              :key="cat.id"
              :type="selectedCategoryId === cat.id ? 'primary' : 'default'"
              :closable="false"
              checkable
              :checked="selectedCategoryId === cat.id"
              @click="handleCategorySelect(cat.id)"
            >
              {{ cat.name }}
            </NTag>
          </div>

          <!-- 操作按钮 -->
          <div class="filter-actions">
            <NButton size="small" quaternary @click="handleReset">
              <template #icon>
                <NIcon aria-hidden="true"><ReloadOutline /></NIcon>
              </template>
              重置
            </NButton>

            <!-- 搜索弹窗 -->
            <NPopover
              v-model:show="searchPopoverVisible"
              trigger="click"
              placement="bottom-end"
              :width="320"
              content-class="search-popover"
            >
              <template #trigger>
                <NButton type="primary" size="small">
                  <template #icon>
                    <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                  </template>
                  搜索
                </NButton>
              </template>
              <div class="search-panel">
                <NInput
                  v-model:value="searchKeyword"
                  :placeholder="$t('workflow.form.title') + '、流程KEY'"
                  clearable
                  autofocus
                  @keyup.enter="handleSearch"
                />
                <div class="search-panel-btns">
                  <NButton type="primary" @click="handleSearch">搜索</NButton>
                </div>
              </div>
            </NPopover>
          </div>
        </div>
      </NCard>

      <!-- 流程列表区域 -->
      <NCard :bordered="false">
        <template #header>
          <div class="card-header">
            <span>{{ selectedCategoryName }}</span>
            <NText depth="3">({{ total }})</NText>
            <NSpace :size="8" no-wrap>
              <NTooltip>
                <template #trigger>
                  <NButton
                    text
                    :type="viewMode === 'list' ? 'primary' : undefined"
                    size="small"
                    @click="viewMode = 'list'"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><ListOutline /></NIcon>
                    </template>
                  </NButton>
                </template>
                列表模式
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <NButton
                    text
                    :type="viewMode === 'grid' ? 'primary' : undefined"
                    size="small"
                    @click="viewMode = 'grid'"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><GridOutline /></NIcon>
                    </template>
                  </NButton>
                </template>
                宫格模式
              </NTooltip>
            </NSpace>
          </div>
        </template>

        <!-- 流程列表 -->
        <NSpin :show="loading">
          <!-- 宫格模式 -->
          <div v-if="viewMode === 'grid'" class="grid-view">
            <div v-if="flowList.length > 0" class="flow-grid">
              <NCard
                v-for="flow in flowList"
                :key="flow.id"
                class="flow-card"
                hoverable
                @click="handleStartFlow(flow)"
              >
                <div class="flow-card-content">
                  <!-- 流程图标 -->
                  <div class="flow-icon">
                    <NImageGroup>
                      <NImage
                        v-if="flow.icon"
                        width="48"
                        height="48"
                        :src="flow.icon"
                        :preview-src="flow.icon"
                        fallback-src="/placeholder-icon.png"
                      />
                      <div
                        v-else
                        class="icon-default"
                        :style="{ backgroundColor: flow.color || '#1890ff' }"
                      >
                        {{ flow.name?.charAt(0) || 'W' }}
                      </div>
                    </NImageGroup>
                  </div>
                  <!-- 流程信息 -->
                  <div class="flow-info">
                    <div class="flow-name" :title="flow.name">{{ flow.name }}</div>
                    <div class="flow-key">{{ flow.key }}</div>
                    <div v-if="flow.description" class="flow-desc">{{ flow.description }}</div>
                  </div>
                  <!-- 标签 -->
                  <div class="flow-tags">
                    <NTag v-if="flow.defaultUrgency" size="small" type="warning">
                      {{ getUrgencyTagProps(flow.defaultUrgency).label }}
                    </NTag>
                    <NTag size="small" :type="getStatusTagProps(flow.status).type">
                      {{ getStatusTagProps(flow.status).label }}
                    </NTag>
                  </div>
                </div>
                <template #footer>
                  <div class="flow-actions">
                    <NButton text type="primary" size="small" @click.stop="handleStartFlow(flow)">
                      <template #icon>
                        <NIcon aria-hidden="true"><AddOutline /></NIcon>
                      </template>
                      发起
                    </NButton>
                  </div>
                </template>
              </NCard>
            </div>
            <NEmpty v-else-if="!loading" description="暂无可发起的流程">
              <template #extra>
                <NButton v-if="searchKeyword || selectedCategoryId" type="primary" @click="handleReset">
                  清空筛选
                </NButton>
              </template>
            </NEmpty>
          </div>

          <!-- 列表模式 -->
          <NDataTable
            v-else
            class="external-list-table"
            :columns="tableColumns"
            :data="flowList"
            :loading="loading"
            :row-key="(row: FlowDefinition) => row.id"
            :pagination="false"
            size="small"
          />
        </NSpin>

        <!-- 分页 -->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.page"
            :page-size="pagination.pageSize"
            :page-sizes="pagination.pageSizes"
            :page-count="Math.ceil(total / pagination.pageSize)"
            show-size-picker
            @update:page="pagination.onChange"
            @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.external-task-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
}

.view-toggle {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 4px;
}

/* ========== 筛选行 ========== */
.filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.category-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.filter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* ========== 搜索弹窗 ========== */
.search-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.search-panel-btns {
  display: flex;
  justify-content: flex-end;
}

/* ========== 宫格视图 ========== */
.grid-view {
  min-height: 200px;
}

.flow-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}

.flow-card {
  height: 100%;
  cursor: pointer;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
}

.flow-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.flow-card-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.flow-icon {
  display: flex;
  justify-content: center;
}

.icon-default {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 20px;
  font-weight: bold;
}

.flow-info {
  flex: 1;
  min-height: 0;
}

.flow-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--n-text-color-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}

.flow-key {
  color: var(--n-text-color-3);
  font-size: 12px;
  margin-bottom: 8px;
}

.flow-desc {
  font-size: 14px;
  color: var(--n-text-color-2);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  line-height: 1.5;
}

.flow-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.flow-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

/* ========== 分页 ========== */
.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

/* ========== 外部流程列表表格（无边框） ========== */
.external-list-table :deep(.n-data-table-table) {
  border-collapse: collapse;
  border: none;
}
.external-list-table :deep(.n-data-table-th),
.external-list-table :deep(.n-data-table-td) {
  border: none !important;
  background: transparent !important;
}
.external-list-table :deep(.n-data-table-tr:hover .n-data-table-td) {
  background: var(--n td-color-hover) !important;
}

/* ========== 通用 ========== */
.mb-4 {
  margin-bottom: 16px;
}
</style>
