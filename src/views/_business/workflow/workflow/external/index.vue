<script setup lang="ts">
/**
 * 业务申办 - 可发起流程大厅
 * 左侧分类导航 + 右侧流程列表（宫格 / 列表两种视图）
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NIcon, NImage, NInput, NPagination, NSpin, NTag, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AppsOutline,
  ArrowForwardOutline,
  ChevronForwardOutline,
  DocumentTextOutline,
  FolderOpenOutline,
  FolderOutline,
  GridOutline,
  LayersOutline,
  ListOutline,
  ReloadOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { fetchCategoryTree, fetchLoadProcs, fetchStartProcess } from '@/service/api/workflow';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import { isHelpEnabled } from '@/views/_business/workflow/workflow/hall-config/config';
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
  hasChildren: boolean;
  parentId: string | null;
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

// 状态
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
/**
 * 已展开的分类 id，语义与 definition 页 NTree 的 expanded-keys 一致：默认全部收起，
 * 子级只有点父级的展开箭头才显示；点分类名只做筛选，不自动展开。
 */
const expandedCategoryIds = ref<string[]>([]);

// 计算属性
/** 按树层级收集导航项；传入 null 表示不过滤（全量），传入展开集合表示只保留可见节点 */
function collectCategories(tree: FlowCategory[], expanded: Set<string> | null): CategoryItem[] {
  const items: CategoryItem[] = [{ id: null, name: '全部流程', depth: 0, hasChildren: false, parentId: null }];
  const walk = (categories: FlowCategory[], depth: number, parentId: string | null) => {
    // 祖先节点未展开时整棵子树都不渲染，等价于 NTree 的收起行为
    if (expanded && parentId !== null && !expanded.has(parentId)) return;
    // 无 id 的分类不参与导航（与 definition 的 transformTreeData 口径一致）
    for (const category of categories.filter(item => item?.id)) {
      const id = String(category.id);
      const children = category.children || [];
      items.push({
        id,
        name: category.name || '未命名',
        depth,
        hasChildren: children.length > 0,
        parentId
      });
      if (children.length) walk(children, depth + 1, id);
    }
  };
  walk(tree, 0, null);
  return items;
}

/** 左侧实际渲染的分类行（子级随父级展开逐层显示） */
const categoryItems = computed(() => collectCategories(categoryTree.value, new Set(expandedCategoryIds.value)));
/** 全量分类：统计数量、查选中名称都不受展开状态影响 */
const allCategoryItems = computed(() => collectCategories(categoryTree.value, null));

const categoryCount = computed(() => allCategoryItems.value.length - 1);
const selectedCategoryName = computed(
  () => allCategoryItems.value.find(item => item.id === selectedCategoryId.value)?.name || '全部流程'
);

/** 收起/展开的判断单独收口，避免模板里对 string | null 做比较触发类型告警 */
function isCategoryExpanded(id: string | null): boolean {
  if (!id) return false;
  return expandedCategoryIds.value.includes(id);
}

function toggleCategoryExpanded(id: string | null) {
  if (!id) return;
  const keys = expandedCategoryIds.value;
  expandedCategoryIds.value = keys.includes(id) ? keys.filter(key => key !== id) : [...keys, id];
}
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

// 列表列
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

// 数据加载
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

// 交互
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

/**
 * 点击「在线办理」：
 * 流程开启了「使用帮助」时先进入帮助详情页，真正新建流程交给详情页的「立即在线办理」；
 * 未开启（含配置服务不可用）保持原逻辑：启用引导走引导页，否则直接调用发起接口。
 * 防重沿用已有的 startingId 单一互斥。
 */
async function handleStartFlow(flow: FlowDefinition) {
  if (startingId.value) return;
  startingId.value = flow.id;
  try {
    let helpEnabled = false;
    // 查开关期间按钮已有 loading，天然挡住本流程的连点
    try {
      helpEnabled = await isHelpEnabled(String(flow.id));
    } catch {
      helpEnabled = false;
    }
    if (helpEnabled) {
      router.push({
        path: '/workflow/workflow/hall-config/preview',
        // procKey 必须随链接带过去：帮助页的「立即在线办理」发起流程时后端 Flowable 强依赖它
        query: {
          definitionId: String(flow.id ?? ''),
          name: flow.name ?? '',
          procKey: String(flow.key ?? ''),
          _full: '1'
        }
      });
      return;
    }
    // 引导发起状态：1=启用引导，跳到引导页；0=不启用直接发起
    if (Number((flow as any).bootCreateStatus) === 1) {
      router.push({ path: `/workflow/guide/${flow.id}` });
      return;
    }
    handleDirectStart(flow);
  } finally {
    startingId.value = null;
  }
}

/**
 * 直接发起流程（不弹框）
 * @description 在途判重已由 handleStartFlow 的 startingId 统一负责，这里只做请求与结果处理
 */
async function handleDirectStart(flow: FlowDefinition) {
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
          <h1 class="hero-title">业务申办</h1>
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
            <div
              v-for="item in categoryItems"
              :key="item.id ?? 'all'"
              class="category-row"
              :class="{ active: selectedCategoryId === item.id, 'is-sub': item.depth > 0 }"
              :style="{ paddingLeft: `${8 + item.depth * 16}px` }"
            >
              <!-- 展开器：与 definition 的 NTree switcher 一样，只负责展开/收起，不改筛选 -->
              <button
                v-if="item.hasChildren"
                type="button"
                class="category-toggle"
                :class="{ expanded: isCategoryExpanded(item.id) }"
                :aria-expanded="isCategoryExpanded(item.id)"
                :aria-label="(isCategoryExpanded(item.id) ? '收起' : '展开') + item.name + '的子分类'"
                @click="toggleCategoryExpanded(item.id)"
              >
                <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
              </button>
              <span v-else class="category-toggle-placeholder" aria-hidden="true"></span>
              <button type="button" class="category-item" @click="handleCategorySelect(item.id)">
                <NIcon v-if="item.id === null" aria-hidden="true"><AppsOutline /></NIcon>
                <NIcon v-else-if="item.hasChildren" aria-hidden="true">
                  <FolderOpenOutline v-if="isCategoryExpanded(item.id)" />
                  <FolderOutline v-else />
                </NIcon>
                <NIcon v-else aria-hidden="true"><DocumentTextOutline /></NIcon>
                <span class="category-name">{{ item.name }}</span>
              </button>
            </div>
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
              <article v-for="(flow, index) in flowList" :key="flow.id" class="flow-card">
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
                <div class="card-footer">
                  <div class="footer-left">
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
                    <span class="footer-hint">{{ flow.categoryName || '业务申办' }}</span>
                  </div>
                  <NButton size="small" type="primary" :loading="startingId === flow.id" @click="handleStartFlow(flow)">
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
  /* 20261109-chenweihua：撑满视口，让左侧分类面板也能到底部；
     原先 min-height 撑到卡片内容刚好，分类少时左栏留白半截。
     height: calc(100vh - header) 精确扣掉全局 header，min-height 兜底超长内容 */
  /* 20261111-chenweihua：四周留 12px，内容不再紧贴视口边缘（border-box 下高度已含内边距） */
  padding: 12px;
  height: calc(100vh - 96px);
  min-height: calc(100vh - 96px);
  /* 20261229-chenweihua：页面根背景透明，避免 bg-layout 底色与外层叠出差异 */
  background-color: transparent;
  color: var(--text-1, #1a1a1a);
  display: flex;
  flex-direction: column;
}

/* 页头 */
.page-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  padding: 18px 24px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  /* 20261229-chenweihua：页头圆角调整为 8px */
  border-radius: 8px;
  background:
    radial-gradient(circle at 92% -40%, rgb(var(--primary-color, 22 93 255) / 14%), transparent 55%),
    var(--surface-bg-color, #fff);
  /* 20261229-chenweihua：去掉页头阴影 */
  box-shadow: none;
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
  /* 20261116-chenweihua：数字在统计块内水平居中。父级 .hero-stat 为纵向 flex，
     子项默认横向拉伸占满宽度，故 text-align 即可生效，仅作用于数值不动下方标签 */
  text-align: center;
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

/* 主体两栏 */
.page-body {
  flex: 1;
  display: grid;
  grid-template-columns: 228px minmax(0, 1fr);
  grid-template-rows: 1fr;
  /* 20261109-chenweihua：撑满父 flex 容器剩余高度，两栏等高拉到底部 */
  align-items: stretch;
  gap: 16px;
  margin-top: 16px;
  min-height: 0;
}

.category-panel,
.content-panel {
  background: var(--surface-bg-color, #fff);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  /* 20261229-chenweihua：分类栏与内容区圆角调整为 8px */
  border-radius: 8px;
  /* 20261229-chenweihua：分类栏与内容区去掉阴影 */
  box-shadow: none;
}

/* 与右栏等高后吸顶已无意义：元素本身就是整行高，改为随页面滚动 */
.category-panel {
  padding: 16px 10px 12px;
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

/* 一行 = 展开器 + 可点击的分类名；层级缩进加在行上，激活态整行高亮（对齐 NTree block-line） */
.category-row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 36px;
  padding-right: 8px;
  border-radius: 8px;
  transition: background-color 0.18s;
}

.category-row:hover {
  background: var(--hover-bg-color, rgba(0, 0, 0, 0.04));
}

.category-row.active {
  background: rgb(var(--primary-color, 22 93 255) / 10%);
}

.category-toggle,
.category-toggle-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 26px;
  flex-shrink: 0;
}

.category-toggle {
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--text-3, #888);
  font-size: 13px;
  cursor: pointer;
  transition:
    color 0.18s,
    background-color 0.18s;
}

.category-toggle:hover {
  color: rgb(var(--primary-color, 22 93 255));
  background: rgb(var(--primary-color, 22 93 255) / 8%);
}

.category-toggle .n-icon {
  transition: transform 0.18s ease;
}

/* 收起时朝右，展开时旋转成朝下，与 definition 的 NTree switcher 一致 */
.category-toggle.expanded .n-icon {
  transform: rotate(90deg);
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  min-height: 36px;
  padding: 0 10px 0 2px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-2, #666);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s;
}

.category-row:hover .category-item {
  color: var(--text-1, #1a1a1a);
}

.category-row.active .category-item {
  color: rgb(var(--primary-color, 22 93 255));
  font-weight: 600;
}

.category-row.is-sub .category-item .n-icon {
  font-size: 13px;
  opacity: 0.7;
}

.category-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 工具条 */
.content-panel {
  overflow: hidden;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  /* 20261127-chenweihua：上下留白去掉，工具条高度与内部按钮（32px）齐平，不再显得又高又空
     20261201-chenweihua：微调上下各 8px，避免按钮紧贴上下边线显得局促 */
  padding: 8px 20px;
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

/* 内容区 */
.content-body {
  min-height: 320px;
  /* 20261201-chenweihua：四周从 20px 缩到 12px，让卡片与工具栏/分页的边线对齐更紧凑 */
  padding: 12px;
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
  flex-shrink: 0;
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

.footer-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.footer-hint {
  font-size: 12px;
  color: var(--text-3, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.flow-table :deep(.n-data-table-th) {
  background: var(--fill-2, #f7f8fa);
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.flow-table :deep(.n-data-table-td) {
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* 空状态 / 分页 */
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

/* 响应式 */
@media (max-width: 1080px) {
  .page-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .category-panel {
    padding: 12px;
  }

  /* 树形层级必须纵向展示，窄屏改为限高滚动，子级不会被横向挤出可视区 */
  .category-list {
    max-height: 260px;
    overflow-y: auto;
    padding-bottom: 2px;
  }

  .panel-heading {
    margin-bottom: 10px;
  }
}

@media (max-width: 720px) {
  .page-hero {
    padding: 16px;
  }

  .hero-side {
    width: 100%;
    justify-content: space-between;
    gap: 12px;
  }

  /* 20261127-chenweihua：窄屏下工具条同样去掉上下留白，与桌面端保持一致；页脚保留原内边距 */
  .toolbar {
    padding: 0 14px;
  }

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
