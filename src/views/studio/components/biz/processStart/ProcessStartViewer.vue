<!--
  20261006-chenweihua
  ProcessStartViewer — 发起流程
  左侧分类树 + 右侧流程列表：搜索过滤、发起、收藏
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 发起流程：分类树 + 流程列表
 */
import { computed, ref } from 'vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface ProcessItem {
  id: number;
  name: string;
  bgColor: string;
  category: string;
  usedCount: number;
  isFavorite: boolean;
}
interface TreeCategory {
  id: number;
  name: string;
  children: { id: number; name: string; count: number }[];
}
interface ProcessStartConfig {
  title?: string;
  more?: MoreAction;
  bgColor?: string;
  processes?: ProcessItem[];
}

const props = withDefaults(
  defineProps<{
    config: ProcessStartConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const defaultProcesses: ProcessItem[] = [
  { id: 1, name: '请假申请', bgColor: '#52c41a', category: '人事行政', usedCount: 156, isFavorite: true },
  { id: 2, name: '费用报销', bgColor: '#fa8c16', category: '财务报销', usedCount: 89, isFavorite: false },
  { id: 3, name: '公文审批', bgColor: '#1890ff', category: '日常办公', usedCount: 234, isFavorite: true },
  { id: 4, name: '采购申请', bgColor: '#f5222d', category: '采购管理', usedCount: 45, isFavorite: false },
  { id: 5, name: '离职申请', bgColor: '#722ed1', category: '人事行政', usedCount: 23, isFavorite: false },
  { id: 6, name: '差旅报销', bgColor: '#13c2c2', category: '财务报销', usedCount: 67, isFavorite: true }
];

const treeData: TreeCategory[] = [
  {
    id: 1,
    name: '人事行政',
    children: [
      { id: 11, name: '请假申请', count: 3 },
      { id: 12, name: '离职申请', count: 1 },
      { id: 13, name: '转正申请', count: 2 }
    ]
  },
  {
    id: 2,
    name: '财务报销',
    children: [
      { id: 21, name: '费用报销', count: 5 },
      { id: 22, name: '差旅报销', count: 2 }
    ]
  },
  {
    id: 3,
    name: '采购管理',
    children: [
      { id: 31, name: '物资采购', count: 4 },
      { id: 32, name: '供应商入库', count: 1 }
    ]
  },
  {
    id: 4,
    name: '日常办公',
    children: [
      { id: 41, name: '公文审批', count: 8 },
      { id: 42, name: '会议室预定', count: 0 }
    ]
  }
];

const searchText = ref('');
const processes = computed(() => resolveBizList<ProcessItem>(props.config, 'processes', { mock: defaultProcesses }));
const title = computed(() => props.config?.title || '发起流程');
const more = computed(() => props.config?.more || { enabled: false });
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

const filteredList = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  if (!kw) return processes.value;
  return processes.value.filter(p => p.name.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw));
});

function filterByCategory(name: string) {
  searchText.value = name;
}
function handleClick(_p: ProcessItem) {}
function handleStart(_p: ProcessItem) {}
function toggleFavorite(p: ProcessItem) {
  p.isFavorite = !p.isFavorite;
}
function handleMore() {}
</script>

<template>
  <div class="ps" :style="rootStyle">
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
        <div v-for="cat in treeData" :key="cat.id" class="ps__tree-cat">
          <div class="ps__tree-cat-name">{{ cat.name }}</div>
          <div
            v-for="child in cat.children"
            :key="child.id"
            class="ps__tree-leaf"
            @click="filterByCategory(child.name)"
          >
            <span>{{ child.name }}</span>
            <span v-if="child.count" class="ps__tree-count">{{ child.count }}</span>
          </div>
        </div>
      </div>
      <div class="ps__list">
        <div v-for="process in filteredList" :key="process.id" class="ps__item" @click="handleClick(process)">
          <div class="ps__item-icon" :style="{ background: process.bgColor }">
            <span>{{ process.name.charAt(0) }}</span>
          </div>
          <div class="ps__item-info">
            <div class="ps__item-name">{{ process.name }}</div>
            <div class="ps__item-meta">{{ process.category }} · {{ process.usedCount }}次使用</div>
          </div>
          <div class="ps__item-actions">
            <button class="ps__btn ps__btn--primary" type="button" @click.stop="handleStart(process)">发起</button>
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
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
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
.ps__tree-cat {
  margin-bottom: 10px;
}
.ps__tree-cat-name {
  padding: 4px 8px;
  font-size: 13px;
  font-weight: 600;
  color: #374151;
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
