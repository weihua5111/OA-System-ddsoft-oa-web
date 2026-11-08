<script setup lang="ts">
/**
 * 外部业务 - 可发起流程大厅
 * 左侧分类导航 + 右侧流程列表（宫格 / 列表两种视图）
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NIcon, NImage, NInput, NPagination, NSpin, NTag, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AppsOutline,
  ArrowForwardOutline,
  DocumentTextOutline,
  FolderOpenOutline,
  GridOutline,
  LayersOutline,
  ListOutline,
  ReloadOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { fetchCategoryTree, fetchLoadProcs, fetchStartProcess } from '@/service/api/workflow';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowExternalIndex' });

const router = useRouter();
const message = useMessage();

type ViewMode = 'grid' | 'list';
type TagType = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';
interface TagInfo {
  type: TagType;
  label: string;
}

interface CategoryItem {
  id: string | null;
  name: string;
  depth: number;
}

interface ProcListPayload {
  list?: FlowDefinition[];
  rows?: FlowDefinition[];
  total?: number;
  totalCount?: number;
}

const ICON_PALETTE = ['#3b82f6', '#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#14b8a6'];

// 状态值在库里同时存在字符串（published/draft）与历史整数（1/0），两种都要能显示
const STATUS_TAG: Record<string, TagInfo> = {
  published: { type: 'success', label: '已发布' },
  deployed: { type: 'success', label: '已发布' },
  '1': { type: 'success', label: '已发布' },
  draft: { type: 'warning', label: '草稿' },
  '0': { type: 'warning', label: '草稿' },
  suspended: { type: 'error', label: '已挂起' },
  '2': { type: 'error', label: '已挂起' },
  deleted: { type: 'default', label: '已删除' }
};
const URGENCY_TAG: Record<string, TagInfo> = {
  general: { type: 'default', label: '一般' },
  urgent: { type: 'warning', label: '紧急' },
  very_urgent: { type: 'error', label: '非常紧急' }
};

// ==================== 状态 ====================
const viewMode = ref<ViewMode>('grid');
const loading = ref(false);
const treeLoading = ref(false);
/** 正在发起的流程 id，用于按钮 loading 与防重复提交 */
const startingId = ref<string | null>(null);

const flowList = ref<FlowDefinition[]>([]);
const total = ref(0);
const pagination = reactive({ page: 1, pageSize: 12, pageSizes: [12, 24, 36, 48] });
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pagination.pageSize)));

const categoryTree = ref<FlowCategory[]>([]);
const selectedCategoryId = ref<string | null>(null);
const searchKeyword = ref('');

// ==================== 计算属性 ====================
/** 分类树拍平为带层级的导航项，子分类也能被选中（原实现只取了根节点） */
const categoryItems = computed<CategoryItem[]>(() => {
  const items: CategoryItem[] = [{ id: null, name: '全部流程', depth: 0 }];
  const walk = (categories: FlowCategory[], depth: number) => {
    for (const category of categories) {
      items.push({ id: String(category.id), name: category.name, depth });
      if (category.children?.length) walk(category.children, depth + 1);
    }
  };
  walk(categoryTree.value, 0);
  return items;
});

const categoryCount = computed(() => categoryItems.value.length - 1);
const selectedCategoryName = computed(
  () => categoryItems.value.find(item => item.id === selectedCategoryId.value)?.name || '全部流程'
);
const hasFilter = computed(() => Boolean(searchKeyword.value || selectedCategoryId.value));

function statusTag(status: unknown): TagInfo {
  return STATUS_TAG[String(status)] || { type: 'default', label: '未设置' };
}

function urgencyTag(urgency: unknown): TagInfo {
  return URGENCY_TAG[String(urgency)] || { type: 'default', label: String(urgency || '一般') };
}

function iconStyle(flow: FlowDefinition, index: number) {
  const color = flow.color || ICON_PALETTE[index % ICON_PALETTE.length];
  return {
    backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: `color-mix(in srgb, ${color} 22%, transparent)`,
    color
  };
}

// ==================== 列表列 ====================
const tableColumns: DataTableColumns<FlowDefinition> = [
  {
    title: '流程名称',
    key: 'name',
    minWidth: 220,
    render: row =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, [
        h(
          'span',
          {
            style: {
              width: '32px',
              height: '32px',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '9px',
              background: 'rgb(var(--primary-color, 22 93 255) / 10%)',
              color: 'rgb(var(--primary-color, 22 93 255))',
              fontSize: '15px',
              fontWeight: '600'
            }
          },
          row.name?.charAt(0) || 'W'
        ),
        h('div', { style: { minWidth: 0 } }, [
          h('div', { style: { fontWeight: '600', color: 'var(--text-1, #1a1a1a)' } }, row.name),
          h('div', { style: { fontSize: '12px', color: 'var(--text-3, #888)' } }, row.key || '—')
        ])
      ])
  },
  { title: '业务分类', key: 'categoryName', width: 130, render: row => row.categoryName || '—' },
  {
    title: '描述',
    key: 'description',
    minWidth: 180,
    render: row =>
      h(
        'div',
        {
          title: row.description || '',
          style: { maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
        },
        row.description || '—'
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const tag = statusTag(row.status);
      return h(NTag, { size: 'small', type: tag.type, bordered: false }, () => tag.label);
    }
  },
  {
    title: '紧急程度',
    key: 'defaultUrgency',
    width: 110,
    render: row => {
      const tag = urgencyTag(row.defaultUrgency);
      return h(NTag, { size: 'small', type: tag.type, bordered: false }, () => tag.label);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          secondary: true,
          loading: startingId.value === row.id,
          onClick: () => handleStartFlow(row)
        },
        { icon: () => h(NIcon, null, () => h(ArrowForwardOutline)), default: () => '在线办理' }
      )
  }
];

// ==================== 数据加载 ====================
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

async function loadFlowList() {
  loading.value = true;
  try {
    // keyword 才是 fetchLoadProcs 转发给后端的检索字段，name 会被丢弃
    const res = await fetchLoadProcs({
      page: pagination.page,
      size: pagination.pageSize,
      keyword: searchKeyword.value || undefined,
      cateId: selectedCategoryId.value || undefined
    });
    const payload = res.data as FlowDefinition[] | ProcListPayload | null;
    if (Array.isArray(payload)) {
      flowList.value = payload;
      total.value = payload.length;
    } else {
      // 分页包装在不同后端版本里返回 list / rows 与 total / totalCount 两种形态
      flowList.value = payload?.list || payload?.rows || [];
      total.value = Number(payload?.total ?? payload?.totalCount ?? 0);
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

// ==================== 交互 ====================
function handleKeywordUpdate(value: string) {
  searchKeyword.value = value;
  // 清空输入框即恢复全量，避免必须再点一次搜索
  if (!value) handleSearch();
}

function handleSearch() {
  pagination.page = 1;
  loadFlowList();
}

function handleReset() {
  searchKeyword.value = '';
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadFlowList();
}

function handleCategorySelect(id: string | null) {
  if (selectedCategoryId.value === id) return;
  selectedCategoryId.value = id;
  pagination.page = 1;
  loadFlowList();
}

function handlePageChange(page: number) {
  pagination.page = page;
  loadFlowList();
}

function handlePageSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.page = 1;
  loadFlowList();
}

function handleRefresh() {
  loadCategoryTree();
  loadFlowList();
}

function handleStartFlow(flow: FlowDefinition) {
  // 引导发起状态：1=启用引导，跳到引导页；0=不启用直接发起
  if (Number((flow as any).bootCreateStatus) === 1) {
    router.push({ path: `/workflow/guide/${flow.id}` });
    return;
  }
  handleDirectStart(flow);
}

async function handleDirectStart(flow: FlowDefinition) {
  if (startingId.value) return;
  startingId.value = flow.id;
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
    startingId.value = null;
  }
}

onMounted(() => {
  loadCategoryTree();
  loadFlowList();
});
</script>

<template>
  <div class="external-page">
    <!-- 页头 -->
    <header class="page-hero">
      <div class="hero-main">
        <div class="hero-icon">
          <NIcon aria-hidden="true"><LayersOutline /></NIcon>
        </div>
        <div>
          <h1 class="hero-title">外部业务</h1>
          <p class="hero-subtitle">选择需要发起的流程，在线填写并提交申请</p>
        </div>
      </div>
      <div class="hero-side">
        <div class="hero-stat">
          <span class="stat-value">{{ total }}</span>
          <span class="stat-label">可发起流程</span>
        </div>
        <span class="stat-divider"></span>
        <div class="hero-stat">
          <span class="stat-value">{{ categoryCount }}</span>
          <span class="stat-label">流程分类</span>
        </div>
        <NButton class="refresh-btn" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><ReloadOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </div>
    </header>

    <div class="page-body">
      <!-- 分类导航 -->
      <aside class="category-panel">
        <div class="panel-heading">
          <NIcon aria-hidden="true"><AppsOutline /></NIcon>
          <span>流程分类</span>
        </div>
        <NSpin :show="treeLoading" size="small">
          <nav class="category-list" aria-label="流程分类">
            <button
              v-for="item in categoryItems"
              :key="item.id ?? 'all'"
              type="button"
              class="category-item"
              :class="{ active: selectedCategoryId === item.id, 'is-sub': item.depth > 0 }"
              :style="{ paddingLeft: `${12 + item.depth * 14}px` }"
              @click="handleCategorySelect(item.id)"
            >
              <NIcon v-if="item.id === null" aria-hidden="true"><AppsOutline /></NIcon>
              <NIcon v-else aria-hidden="true"><FolderOpenOutline /></NIcon>
              <span class="category-name">{{ item.name }}</span>
            </button>
          </nav>
        </NSpin>
      </aside>

      <!-- 流程列表 -->
      <section class="content-panel">
        <div class="toolbar">
          <div class="toolbar-title">
            <span>{{ selectedCategoryName }}</span>
            <span class="count-badge">{{ total }}</span>
          </div>
          <div class="toolbar-actions">
            <NInput
              :value="searchKeyword"
              class="search-input"
              placeholder="搜索流程名称 / KEY"
              clearable
              @update:value="handleKeywordUpdate"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
            </NInput>
            <NButton size="small" type="primary" @click="handleSearch">搜索</NButton>
            <NButton v-if="hasFilter" size="small" quaternary @click="handleReset">重置</NButton>
            <div class="view-switch" role="group" aria-label="视图模式">
              <NTooltip>
                <template #trigger>
                  <button
                    type="button"
                    class="view-btn"
                    :class="{ active: viewMode === 'grid' }"
                    aria-label="宫格视图"
                    @click="viewMode = 'grid'"
                  >
                    <NIcon aria-hidden="true"><GridOutline /></NIcon>
                  </button>
                </template>
                宫格视图
              </NTooltip>
              <NTooltip>
                <template #trigger>
                  <button
                    type="button"
                    class="view-btn"
                    :class="{ active: viewMode === 'list' }"
                    aria-label="列表视图"
                    @click="viewMode = 'list'"
                  >
                    <NIcon aria-hidden="true"><ListOutline /></NIcon>
                  </button>
                </template>
                列表视图
              </NTooltip>
            </div>
          </div>
        </div>

        <NSpin :show="loading">
          <div class="content-body">
            <!-- 宫格视图 -->
            <div v-if="viewMode === 'grid' && flowList.length > 0" class="flow-grid">
              <article
                v-for="(flow, index) in flowList"
                :key="flow.id"
                class="flow-card"
                role="button"
                tabindex="0"
                @click="handleStartFlow(flow)"
                @keydown.enter="handleStartFlow(flow)"
              >
                <div class="card-top">
                  <div class="flow-icon" :style="iconStyle(flow, index)">
                    <NImage
                      v-if="flow.icon"
                      :src="flow.icon"
                      :preview-disabled="true"
                      width="28"
                      height="28"
                      object-fit="contain"
                    />
                    <span v-else>{{ flow.name?.charAt(0) || 'W' }}</span>
                  </div>
                  <div class="card-heading">
                    <div class="flow-name" :title="flow.name">{{ flow.name }}</div>
                    <div class="flow-key" :title="flow.key">{{ flow.key || '—' }}</div>
                  </div>
                </div>
                <p class="flow-desc" :title="flow.description">{{ flow.description || '暂无流程说明' }}</p>
                <div class="flow-tags">
                  <NTag v-if="flow.status" size="small" :type="statusTag(flow.status).type" :bordered="false">
                    {{ statusTag(flow.status).label }}
                  </NTag>
                  <NTag
                    v-if="flow.defaultUrgency"
                    size="small"
                    :type="urgencyTag(flow.defaultUrgency).type"
                    :bordered="false"
                  >
                    {{ urgencyTag(flow.defaultUrgency).label }}
                  </NTag>
                </div>
                <div class="card-footer">
                  <span class="footer-hint">{{ flow.categoryName || '外部业务' }}</span>
                  <NButton
                    size="small"
                    type="primary"
                    :loading="startingId === flow.id"
                    @click.stop="handleStartFlow(flow)"
                  >
                    在线办理
                    <template #icon>
                      <NIcon aria-hidden="true"><ArrowForwardOutline /></NIcon>
                    </template>
                  </NButton>
                </div>
              </article>
            </div>

            <!-- 列表视图 -->
            <NDataTable
              v-else-if="viewMode === 'list' && flowList.length > 0"
              class="flow-table"
              :columns="tableColumns"
              :data="flowList"
              :row-key="(row: FlowDefinition) => row.id"
              :pagination="false"
              :bordered="false"
              size="small"
            />

            <!-- 空状态 -->
            <div v-else-if="!loading" class="empty-state">
              <div class="empty-icon">
                <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              </div>
              <div class="empty-title">没有找到可发起的流程</div>
              <div class="empty-desc">试试切换其他分类，或调整搜索关键词</div>
              <NButton v-if="hasFilter" size="small" type="primary" @click="handleReset">清空筛选</NButton>
            </div>
          </div>
        </NSpin>

        <div v-if="total > 0" class="content-footer">
          <span class="footer-summary">
            共
            <b>{{ total }}</b>
            项 · 第 {{ pagination.page }} / {{ pageCount }} 页
          </span>
          <NPagination
            :page="pagination.page"
            :page-size="pagination.pageSize"
            :page-sizes="pagination.pageSizes"
            :item-count="total"
            show-size-picker
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.external-page {
  padding: 20px 24px 28px;
  min-height: calc(100vh - 120px);
  color: var(--text-1, #1a1a1a);
}

/* ========== 页头 ========== */
.page-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  padding: 18px 24px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 14px;
  background:
    radial-gradient(circle at 92% -40%, rgb(var(--primary-color, 22 93 255) / 14%), transparent 55%),
    var(--surface-bg-color, #fff);
  box-shadow: var(--shadow-1, 0 2px 8px rgba(0, 0, 0, 0.04));
}

.hero-main {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hero-icon {
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  font-size: 24px;
  color: #fff;
  background: rgb(var(--primary-color, 22 93 255));
  box-shadow: 0 6px 16px rgb(var(--primary-color, 22 93 255) / 28%);
}

.hero-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.hero-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-3, #888);
}

.hero-side {
  display: flex;
  align-items: center;
  gap: 20px;
}

.hero-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 64px;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.1;
  color: rgb(var(--primary-color, 22 93 255));
}

.stat-label {
  font-size: 12px;
  color: var(--text-3, #888);
}

.stat-divider {
  width: 1px;
  height: 30px;
  background: var(--line-color, rgba(0, 0, 0, 0.08));
}

/* ========== 主体两栏 ========== */
.page-body {
  display: grid;
  grid-template-columns: 228px minmax(0, 1fr);
  align-items: start;
  gap: 16px;
  margin-top: 16px;
}

.category-panel,
.content-panel {
  background: var(--surface-bg-color, #fff);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 14px;
  box-shadow: var(--shadow-1, 0 2px 8px rgba(0, 0, 0, 0.04));
}

.category-panel {
  padding: 16px 10px 12px;
  position: sticky;
  top: 16px;
}

.panel-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-2, #666);
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  margin-bottom: 8px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 60px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 36px;
  padding-right: 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-2, #666);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.18s,
    color 0.18s;
}

.category-item:hover {
  background: var(--hover-bg-color, rgba(0, 0, 0, 0.04));
  color: var(--text-1, #1a1a1a);
}

.category-item.active {
  background: rgb(var(--primary-color, 22 93 255) / 10%);
  color: rgb(var(--primary-color, 22 93 255));
  font-weight: 600;
}

.category-item.is-sub .n-icon {
  font-size: 13px;
  opacity: 0.7;
}

.category-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ========== 工具条 ========== */
.content-panel {
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.toolbar-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
}

.count-badge {
  min-width: 22px;
  padding: 1px 7px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  color: rgb(var(--primary-color, 22 93 255));
  background: rgb(var(--primary-color, 22 93 255) / 10%);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.search-input {
  width: 230px;
}

.view-switch {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  margin-left: 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 9px;
  background: var(--fill-2, #f7f8fa);
}

.view-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 26px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-3, #888);
  font-size: 16px;
  cursor: pointer;
  transition:
    background-color 0.18s,
    color 0.18s;
}

.view-btn:hover {
  color: rgb(var(--primary-color, 22 93 255));
}

.view-btn.active {
  background: var(--surface-bg-color, #fff);
  color: rgb(var(--primary-color, 22 93 255));
  box-shadow: var(--shadow-1, 0 2px 8px rgba(0, 0, 0, 0.06));
}

/* ========== 内容区 ========== */
.content-body {
  min-height: 320px;
  padding: 20px;
}

.flow-grid {
  display: grid;
  /* auto-fit 让不足一行的卡片铺满整行，避免右侧留出空列 */
  grid-template-columns: repeat(auto-fit, minmax(232px, 1fr));
  gap: 16px;
}

.flow-card {
  display: flex;
  flex-direction: column;
  /* 只有一两张卡片时不被拉伸成通栏 */
  max-width: 360px;
  min-height: 196px;
  padding: 16px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  background: var(--surface-bg-color, #fff);
  cursor: pointer;
  outline: none;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.flow-card:hover,
.flow-card:focus-visible {
  transform: translateY(-3px);
  border-color: rgb(var(--primary-color, 22 93 255) / 45%);
  box-shadow: var(--shadow-2, 0 10px 24px -8px rgba(0, 0, 0, 0.12));
}

.card-top {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.flow-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 12px;
  font-size: 20px;
  font-weight: 600;
  overflow: hidden;
}

.card-heading {
  min-width: 0;
}

.flow-name {
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-key {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-3, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-desc {
  flex: 1;
  margin: 14px 0 12px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-2, #666);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.flow-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  min-height: 22px;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.footer-hint {
  font-size: 12px;
  color: var(--text-3, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-table :deep(.n-data-table-th) {
  background: var(--fill-2, #f7f8fa);
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.flow-table :deep(.n-data-table-td) {
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* ========== 空状态 / 分页 ========== */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 280px;
  text-align: center;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  margin-bottom: 4px;
  border-radius: 50%;
  font-size: 28px;
  color: var(--text-3, #888);
  background: var(--fill-2, #f7f8fa);
}

.empty-title {
  font-size: 15px;
  font-weight: 600;
}

.empty-desc {
  font-size: 13px;
  color: var(--text-3, #888);
  margin-bottom: 8px;
}

.content-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 12px 20px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.footer-summary {
  font-size: 13px;
  color: var(--text-3, #888);
}

.footer-summary b {
  color: var(--text-1, #1a1a1a);
  font-weight: 600;
}

/* ========== 响应式 ========== */
@media (max-width: 1080px) {
  .page-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .category-panel {
    position: static;
    padding: 12px;
  }

  .category-list {
    flex-direction: row;
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .category-item {
    width: auto;
    flex-shrink: 0;
    padding-right: 14px !important;
  }

  .panel-heading {
    margin-bottom: 10px;
  }
}

@media (max-width: 720px) {
  .external-page {
    padding: 14px;
  }

  .page-hero {
    padding: 16px;
  }

  .hero-side {
    width: 100%;
    justify-content: space-between;
    gap: 12px;
  }

  .toolbar,
  .content-footer {
    padding: 12px 14px;
  }

  .search-input {
    width: 100%;
  }

  .toolbar-actions {
    width: 100%;
  }

  .content-body {
    padding: 14px;
  }

  .flow-grid {
    grid-template-columns: 1fr;
  }
}
</style>
