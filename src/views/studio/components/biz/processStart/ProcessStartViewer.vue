<!--
  20261006-chenweihua
  ProcessStartViewer — 发起流程
  左侧分类树 + 右侧流程列表：搜索过滤、发起、收藏

  20261217-chenweihua：接入真实流程数据（流程定义 / 分类树 / 收藏 / 发起接口）
  · 分类树：GET /workflow/category/deployTree（与发起页同一接口，count 为可发起流程数）；
  · 流程列表：GET /workflow/definition/list 一次拉全量可发起流程，搜索与分类筛选都在前端做
    （点分类节点时包含其子分类；避免每敲一个字都请求一次接口）；
  · 收藏：POST / DELETE /workflow/favorite 真实切换，成功后只更新本地对应项；
  · 发起：POST /workflow/process/instance/start 后按发起页同样的路由新窗口打开办理详情；
  · 取数失败保留上一次数据、不弹提示；只有预览 / 运行态（interactive）才允许点按钮。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 发起流程：分类树 + 流程列表
 * 20261217-chenweihua：数据改为实时请求流程域接口
 */
import { computed, onMounted, ref } from 'vue';
import {
  fetchCancelFavoriteByProcKey,
  fetchCategoryDeployTree,
  fetchFavoriteByProcKey,
  fetchLoadProcs,
  fetchStartProcess
} from '@/service/api/workflow';
import type { FlowCategory, FlowDefinition } from '@/service/api/workflow/types';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface ProcessItem {
  /** 流程定义 ID */
  id: string;
  /** 流程定义 Key（收藏 / 发起接口用） */
  key: string;
  name: string;
  bgColor: string;
  /** 所属分类 ID（分类筛选用） */
  categoryId: string;
  /** 所属分类名（列表展示用） */
  category: string;
  /** 管理部门名（列表副标题用） */
  deptName: string;
  /** 默认紧急程度（发起时透传） */
  urgency: string;
  isFavorite: boolean;
}

interface TreeNode {
  id: string;
  name: string;
  count: number;
  children: TreeNode[];
}

interface ProcessStartConfig {
  title?: string;
  more?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: ProcessStartConfig;
    width?: number;
    height?: number;
    /** 仅预览 / 运行态为 true：这时才允许搜索 / 选分类 / 收藏 / 发起 */
    interactive?: boolean;
  }>(),
  { width: 520, height: 400, interactive: false }
);

/** 流程图标底色轮换（流程定义没配颜色时按顺序取） */
const ICON_COLORS = ['#1890ff', '#52c41a', '#fa8c16', '#722ed1', '#13c2c2', '#f5222d'];

const searchText = ref('');
const selectedCategoryId = ref('');
const rawProcesses = ref<ProcessItem[]>([]);
const categoryTree = ref<TreeNode[]>([]);
const startingId = ref('');
const favoritingId = ref('');

const title = computed(() => props.config?.title || '发起流程');
const more = computed(() => props.config?.more || { enabled: false });
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

/** 分类 ID → 分类名（流程行显示所属分类用） */
const categoryNameMap = computed(() => {
  const map: Record<string, string> = {};
  const walk = (nodes: TreeNode[]) => {
    nodes.forEach(node => {
      map[node.id] = node.name;
      walk(node.children);
    });
  };
  walk(categoryTree.value);
  return map;
});

/** 选中分类及其所有子孙分类的 ID 集合（点父分类要带出子分类下的流程） */
const selectedIds = computed(() => {
  const ids = new Set<string>();
  if (!selectedCategoryId.value) return ids;
  const collect = (node: TreeNode) => {
    ids.add(node.id);
    node.children.forEach(collect);
  };
  const find = (nodes: TreeNode[]): TreeNode | undefined => {
    for (const node of nodes) {
      if (node.id === selectedCategoryId.value) return node;
      const hit = find(node.children);
      if (hit) return hit;
    }
    return undefined;
  };
  const target = find(categoryTree.value);
  if (target) collect(target);
  else ids.add(selectedCategoryId.value);
  return ids;
});

const processes = computed<ProcessItem[]>(() =>
  rawProcesses.value.map(item => ({
    ...item,
    category: categoryNameMap.value[item.categoryId] || item.category || '未分类'
  }))
);

const filteredList = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  const ids = selectedIds.value;
  return processes.value.filter(p => {
    if (ids.size > 0 && !ids.has(p.categoryId)) return false;
    if (!kw) return true;
    return p.name.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw);
  });
});

/** 后端分类树 → 展示用树（count 缺失时取子节点之和） */
function toTreeNodes(list: FlowCategory[]): TreeNode[] {
  return (list || [])
    .filter(item => item && item.id !== undefined && item.id !== null)
    .map(item => {
      const raw = item as FlowCategory & { count?: number | string };
      const children = toTreeNodes(item.children || []);
      return {
        id: String(item.id),
        name: item.name || '未命名分类',
        count: Number(raw.count) || children.reduce((sum, child) => sum + child.count, 0),
        children
      };
    });
}

/** 拉取分类树 */
async function loadTree() {
  try {
    const res = await fetchCategoryDeployTree();
    if (res.error || !res.data) return;
    categoryTree.value = toTreeNodes(res.data);
  } catch {
    /* 静默：画布组件取数失败不弹提示 */
  }
}

/** 拉取全部可发起流程（一次拉全量，筛选在前端做） */
async function loadProcesses() {
  try {
    const res = await fetchLoadProcs({ page: 1, size: 500 });
    if (res.error || !res.data) return;
    const rows: FlowDefinition[] = Array.isArray(res.data) ? res.data : res.data.list || [];
    rawProcesses.value = rows.map((flow, index) => ({
      id: String(flow.id ?? ''),
      key: flow.key || String(flow.id ?? ''),
      name: flow.name || '未命名流程',
      bgColor: /^#[0-9a-f]{3,8}$/i.test(flow.color || '')
        ? (flow.color as string)
        : ICON_COLORS[index % ICON_COLORS.length],
      categoryId: String(flow.categoryId ?? ''),
      category: flow.categoryName || '',
      deptName: flow.deptName || '',
      urgency: flow.defaultUrgency || 'general',
      isFavorite: Boolean(flow.collection)
    }));
  } catch {
    /* 静默：画布组件取数失败不弹提示 */
  }
}

/** 点击分类节点：选中 / 再次点击取消选中 */
function selectCategory(node: TreeNode) {
  if (!props.interactive) return;
  selectedCategoryId.value = selectedCategoryId.value === node.id ? '' : node.id;
}

/** 收藏 / 取消收藏：调真实接口，成功后再更新本地状态 */
async function toggleFavorite(p: ProcessItem) {
  if (!props.interactive || favoritingId.value === p.id) return;
  favoritingId.value = p.id;
  try {
    const res = p.isFavorite ? await fetchCancelFavoriteByProcKey(p.key) : await fetchFavoriteByProcKey(p.key);
    if (res.error) return;
    rawProcesses.value = rawProcesses.value.map(item =>
      item.id === p.id ? { ...item, isFavorite: !p.isFavorite } : item
    );
  } catch {
    /* 静默：收藏失败不改状态 */
  } finally {
    favoritingId.value = '';
  }
}

/** 发起流程：调真实发起接口，成功后有实例 ID 就新窗口打开办理详情（与发起页一致） */
async function handleStart(p: ProcessItem) {
  if (!props.interactive || startingId.value === p.id) return;
  startingId.value = p.id;
  try {
    const res = await fetchStartProcess({
      procId: p.id,
      procKey: p.key,
      title: p.name,
      urgency: p.urgency
    });
    if (res.error) return;
    const instId = res.data?.instId;
    if (instId) {
      const definitionId = res.data?.procId || p.id;
      window.open(
        `/workflow/form-detail/${encodeURIComponent(instId)}/${encodeURIComponent(definitionId)}` +
          `?instanceId=${encodeURIComponent(instId)}` +
          `&procId=${encodeURIComponent(definitionId)}` +
          `&stepId=&taskId=&view=true`,
        '_blank'
      );
    }
  } catch {
    /* 静默：发起失败不弹提示 */
  } finally {
    startingId.value = '';
  }
}

function handleMore() {}

onMounted(() => {
  loadTree();
  loadProcesses();
});
</script>

<template>
  <div class="ps" :class="{ 'ps--interactive': interactive }" :style="rootStyle">
    <div class="ps__header">
      <h4 class="ps__title">{{ title }}</h4>
      <div class="ps__header-right">
        <input v-model="searchText" class="ps__search" type="search" placeholder="搜索流程" />
        <button class="ps__more" type="button" @click="handleMore">
          {{ more.text || '更多' }}
        </button>
      </div>
    </div>
    <div class="ps__body">
      <div class="ps__tree">
        <div v-if="categoryTree.length === 0" class="ps__tree-empty">暂无分类</div>
        <div v-for="cat in categoryTree" :key="cat.id" class="ps__tree-cat">
          <div
            class="ps__tree-cat-name"
            :class="{ 'ps__tree-active': selectedCategoryId === cat.id }"
            @click="selectCategory(cat)"
          >
            <span>{{ cat.name }}</span>
            <span v-if="cat.count" class="ps__tree-count">{{ cat.count }}</span>
          </div>
          <div
            v-for="child in cat.children"
            :key="child.id"
            class="ps__tree-leaf"
            :class="{ 'ps__tree-active': selectedCategoryId === child.id }"
            @click="selectCategory(child)"
          >
            <span>{{ child.name }}</span>
            <span v-if="child.count" class="ps__tree-count">{{ child.count }}</span>
          </div>
        </div>
      </div>
      <div class="ps__list">
        <div v-for="process in filteredList" :key="process.id" class="ps__item" @click="handleStart(process)">
          <div class="ps__item-icon" :style="{ background: process.bgColor }">
            <span>{{ process.name.charAt(0) }}</span>
          </div>
          <div class="ps__item-info">
            <div class="ps__item-name">{{ process.name }}</div>
            <div class="ps__item-meta">
              {{ process.category }}
              <template v-if="process.deptName">· {{ process.deptName }}</template>
            </div>
          </div>
          <div class="ps__item-actions">
            <button
              class="ps__btn ps__btn--primary"
              type="button"
              :disabled="startingId === process.id"
              @click.stop="handleStart(process)"
            >
              {{ startingId === process.id ? '发起中' : '发起' }}
            </button>
            <button
              class="ps__fav"
              :class="{ 'ps__fav--active': process.isFavorite }"
              type="button"
              @click.stop="toggleFavorite(process)"
            >
              ★
            </button>
          </div>
        </div>
        <div v-if="filteredList.length === 0" class="ps__empty">暂无匹配的流程</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ps {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
  /* 编辑态不接指针（节点仍可拖拽 / 选中），预览态由 --interactive 打开 */
  pointer-events: none;
}
.ps--interactive {
  pointer-events: auto;
}
.ps__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.ps__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.ps__header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ps__search {
  width: 140px;
  padding: 5px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
}
.ps__search:focus {
  border-color: #2563eb;
}
.ps__more {
  padding: 0;
  font-size: 13px;
  color: #6b7280;
  background: none;
  border: none;
  cursor: pointer;
}
.ps__more:hover {
  color: #2563eb;
}
.ps__body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.ps__tree {
  width: 38%;
  padding: 10px 12px;
  border-right: 1px solid #e5e7eb;
  overflow-y: auto;
}
.ps__tree-empty {
  padding: 20px 0;
  text-align: center;
  font-size: 12px;
  color: #9ca3af;
}
.ps__tree-cat {
  margin-bottom: 10px;
}
.ps__tree-cat-name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
  border-radius: 6px;
  cursor: pointer;
}
.ps__tree-cat-name:hover {
  background: #f3f4f6;
}
.ps__tree-leaf {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px 5px 16px;
  font-size: 13px;
  color: #6b7280;
  border-radius: 6px;
  cursor: pointer;
}
.ps__tree-leaf:hover {
  background: #f3f4f6;
  color: #2563eb;
}
.ps__tree-active {
  background: #eff6ff;
  color: #2563eb;
}
.ps__tree-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #f3f4f6;
  color: #9ca3af;
  font-size: 11px;
  text-align: center;
}
.ps__list {
  flex: 1;
  padding: 10px 12px;
  overflow-y: auto;
}
.ps__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}
.ps__item:hover {
  background: #f9fafb;
}
.ps__item-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: #fff;
  font-weight: 600;
  flex-shrink: 0;
}
.ps__item-info {
  flex: 1;
  min-width: 0;
}
.ps__item-name {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 2px;
}
.ps__item-meta {
  font-size: 12px;
  color: #9ca3af;
}
.ps__item-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ps__btn {
  padding: 4px 12px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
}
.ps__btn--primary {
  background: #2563eb;
  color: #fff;
}
.ps__btn--primary:hover {
  background: #1d4ed8;
}
.ps__btn--primary:disabled {
  opacity: 0.6;
  cursor: default;
}
.ps__fav {
  padding: 2px 6px;
  background: none;
  border: none;
  font-size: 16px;
  color: #d1d5db;
  cursor: pointer;
}
.ps__fav--active {
  color: #ef4444;
}
.ps__empty {
  padding: 40px 0;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
</style>
