<!--
  20261006-chenweihua
  NewFlowViewer — 新建流程
  常用流程卡片 + 分类筛选 + 流程列表 + 快速入口
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 新建流程：搜索 + 常用 + 分类 + 快速入口
 */
import { computed, ref } from 'vue';

interface CommonFlow {
  id: number;
  name: string;
  color: string;
  count: number;
}
interface CategoryFlow {
  id: number;
  name: string;
  categoryId: number;
  color: string;
  desc: string;
  urgent: boolean;
}
interface Category {
  id: number;
  name: string;
}
interface NewFlowConfig {
  title?: string;
  commonFlows?: CommonFlow[];
  categoryFlows?: CategoryFlow[];
  categories?: Category[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NewFlowConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 420 }
);

const defaultCommon: CommonFlow[] = [
  { id: 1, name: '请假申请', color: '#67c23a', count: 1256 },
  { id: 2, name: '费用报销', color: '#e6a23c', count: 892 },
  { id: 3, name: '用车申请', color: '#409eff', count: 567 },
  { id: 4, name: '物品领用', color: '#f56c6c', count: 423 }
];
const defaultCategories: Category[] = [
  { id: 1, name: '人事行政' },
  { id: 2, name: '财务相关' },
  { id: 3, name: 'IT服务' },
  { id: 4, name: '业务审批' }
];
const defaultCategoryFlows: CategoryFlow[] = [
  { id: 101, name: '加班申请', categoryId: 1, color: '#909399', desc: '员工加班申请与调休', urgent: false },
  { id: 102, name: '出差申请', categoryId: 1, color: '#c71585', desc: '员工出差申请与报销', urgent: true },
  { id: 103, name: '办公用品采购', categoryId: 1, color: '#008b8b', desc: '办公用品采购申请', urgent: false },
  { id: 104, name: '借款申请', categoryId: 2, color: '#6b8e23', desc: '公司借款申请流程', urgent: false },
  { id: 105, name: 'IT设备故障', categoryId: 3, color: '#daa520', desc: 'IT设备故障报修', urgent: true },
  { id: 106, name: '系统权限申请', categoryId: 3, color: '#4682b4', desc: '业务系统权限申请', urgent: false }
];

const keyword = ref('');
const activeCategory = ref(1);
const commonFlows = ref(props.config?.commonFlows || defaultCommon);
const categoryFlows = ref(props.config?.categoryFlows || defaultCategoryFlows);
const categories = ref(props.config?.categories || defaultCategories);

const title = computed(() => props.config?.title || '新建流程');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#f5f7fa'
}));

const filteredCommon = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return commonFlows.value;
  return commonFlows.value.filter(f => f.name.toLowerCase().includes(kw));
});
const filteredCategory = computed(() => {
  let list = categoryFlows.value.filter(f => f.categoryId === activeCategory.value);
  const kw = keyword.value.trim().toLowerCase();
  if (kw) list = list.filter(f => f.name.toLowerCase().includes(kw) || f.desc.toLowerCase().includes(kw));
  return list;
});

function handleFlow<T>(flow: T) {
  void flow;
}
function handleApply(f: CategoryFlow) {
  void f;
}
function handleDraft() {
  /* 草稿箱入口 */
}
function handleQuick(name: string) {
  void name;
}
</script>

<template>
  <div class="nf" :style="rootStyle">
    <div class="nf__header">
      <div class="nf__header-left">
        <span class="nf__header-icon">✦</span>
        <h4 class="nf__title">{{ title }}</h4>
      </div>
      <button class="nf__draft" type="button" @click="handleDraft">草稿箱</button>
    </div>
    <div class="nf__body">
      <div class="nf__search">
        <input v-model="keyword" class="nf__search-input" type="search" placeholder="搜索流程名称..." />
      </div>
      <div class="nf__section">
        <div class="nf__section-title">常用流程</div>
        <div class="nf__grid">
          <div v-for="flow in filteredCommon" :key="flow.id" class="nf__card" @click="handleFlow(flow)">
            <div class="nf__card-icon" :style="{ background: flow.color }">
              <span>{{ flow.name.charAt(0) }}</span>
            </div>
            <div class="nf__card-info">
              <div class="nf__card-name">{{ flow.name }}</div>
              <div class="nf__card-count">{{ flow.count }}人在用</div>
            </div>
          </div>
        </div>
      </div>
      <div class="nf__section nf__section--grow">
        <div class="nf__section-title">全部分类</div>
        <div class="nf__tabs">
          <button
            v-for="cat in categories"
            :key="cat.id"
            class="nf__tab"
            :class="{ 'nf__tab--active': activeCategory === cat.id }"
            type="button"
            @click="activeCategory = cat.id"
          >
            {{ cat.name }}
          </button>
        </div>
        <div class="nf__flow-list">
          <div v-for="flow in filteredCategory" :key="flow.id" class="nf__flow" @click="handleFlow(flow)">
            <div class="nf__flow-icon" :style="{ background: flow.color }">
              <span>{{ flow.name.charAt(0) }}</span>
            </div>
            <div class="nf__flow-info">
              <div class="nf__flow-name">
                {{ flow.name }}
                <span v-if="flow.urgent" class="nf__badge">紧急</span>
              </div>
              <div class="nf__flow-desc">{{ flow.desc }}</div>
            </div>
            <button class="nf__apply" type="button" @click.stop="handleApply(flow)">申请</button>
          </div>
          <div v-if="filteredCategory.length === 0" class="nf__empty">暂无匹配流程</div>
        </div>
      </div>
      <div class="nf__quick">
        <button type="button" @click="handleQuick('加急申请')">
          <span class="nf__quick-icon">⚡</span>
          <span>加急申请</span>
        </button>
        <button type="button" @click="handleQuick('我的草稿')">
          <span class="nf__quick-icon">✎</span>
          <span>我的草稿</span>
        </button>
        <button type="button" @click="handleQuick('申请记录')">
          <span class="nf__quick-icon">◷</span>
          <span>申请记录</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nf {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.nf__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
}
.nf__header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.nf__header-icon {
  color: #667eea;
  font-size: 18px;
}
.nf__title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: #111827;
}
.nf__draft {
  padding: 0;
  font-size: 13px;
  color: #6b7280;
  background: none;
  border: none;
  cursor: pointer;
}
.nf__draft:hover {
  color: #2563eb;
}
.nf__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
}
.nf__search {
  padding: 12px 16px 0;
}
.nf__search-input {
  width: 100%;
  padding: 7px 12px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}
.nf__search-input:focus {
  border-color: #2563eb;
}
.nf__section {
  padding: 12px 16px;
}
.nf__section--grow {
  flex: 1;
  min-height: 0;
}
.nf__section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 10px;
}
.nf__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.nf__card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  transition: box-shadow 0.15s;
}
.nf__card:hover {
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.18);
}
.nf__card-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-weight: 600;
  flex-shrink: 0;
}
.nf__card-name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 2px;
}
.nf__card-count {
  font-size: 12px;
  color: #9ca3af;
}
.nf__tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
  overflow-x: auto;
}
.nf__tab {
  padding: 5px 14px;
  border: none;
  border-radius: 6px;
  background: #fff;
  color: #6b7280;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
}
.nf__tab--active {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
}
.nf__flow-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nf__flow {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: #fff;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}
.nf__flow:hover {
  background: #f8f8ff;
}
.nf__flow-icon {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-weight: 600;
  flex-shrink: 0;
}
.nf__flow-info {
  flex: 1;
  min-width: 0;
}
.nf__flow-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 2px;
}
.nf__badge {
  padding: 1px 6px;
  border-radius: 4px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}
.nf__flow-desc {
  font-size: 12px;
  color: #9ca3af;
}
.nf__apply {
  padding: 4px 12px;
  border: none;
  border-radius: 6px;
  background: #667eea;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.nf__apply:hover {
  background: #5a6fe0;
}
.nf__quick {
  display: flex;
  justify-content: space-around;
  padding: 10px 16px;
  background: #fff;
  border-top: 1px solid #e5e7eb;
}
.nf__quick button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: none;
  border: none;
  font-size: 12px;
  color: #6b7280;
  cursor: pointer;
}
.nf__quick button:hover {
  color: #667eea;
}
.nf__quick-icon {
  font-size: 18px;
}
.nf__empty {
  padding: 24px 0;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
</style>
