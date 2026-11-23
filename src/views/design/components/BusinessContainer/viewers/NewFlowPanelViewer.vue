<script setup lang="ts">
import { computed, ref } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const searchKeyword = ref('');
const activeCategory = ref(1);

const commonFlows = ref([
  {
    id: 1,
    name: '请假申请',
    icon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    color: '#67c23a',
    count: 1256
  },
  {
    id: 2,
    name: '费用报销',
    icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    color: '#e6a23c',
    count: 892
  },
  {
    id: 3,
    name: '用车申请',
    icon: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    color: '#409eff',
    count: 567
  },
  {
    id: 4,
    name: '物品领用',
    icon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',
    color: '#f56c6c',
    count: 423
  }
]);

const categories = ref([
  { id: 1, name: '人事行政' },
  { id: 2, name: '财务相关' },
  { id: 3, name: 'IT服务' },
  { id: 4, name: '业务审批' }
]);

const categoryFlows = ref([
  {
    id: 101,
    name: '加班申请',
    categoryId: 1,
    icon: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    color: '#909399',
    desc: '员工加班申请与调休',
    urgent: false
  },
  {
    id: 102,
    name: '出差申请',
    categoryId: 1,
    icon: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"/>',
    color: '#c71585',
    desc: '员工出差申请与报销',
    urgent: true
  },
  {
    id: 103,
    name: '办公用品采购',
    categoryId: 1,
    icon: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    color: '#008b8b',
    desc: '办公用品采购申请',
    urgent: false
  },
  {
    id: 104,
    name: '借款申请',
    categoryId: 2,
    icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    color: '#6b8e23',
    desc: '公司借款申请流程',
    urgent: false
  },
  {
    id: 105,
    name: 'IT设备故障',
    categoryId: 3,
    icon: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    color: '#daa520',
    desc: 'IT设备故障报修',
    urgent: true
  },
  {
    id: 106,
    name: '系统权限申请',
    categoryId: 3,
    icon: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    color: '#4682b4',
    desc: '业务系统权限申请',
    urgent: false
  }
]);

const filteredCommonFlows = computed(() => {
  if (!searchKeyword.value) return commonFlows.value;
  const kw = searchKeyword.value.toLowerCase();
  return commonFlows.value.filter(f => f.name.toLowerCase().includes(kw));
});

const filteredCategoryFlows = computed(() => {
  let result = categoryFlows.value.filter(f => f.categoryId === activeCategory.value);
  if (searchKeyword.value) {
    const kw = searchKeyword.value.toLowerCase();
    result = result.filter(f => f.name.toLowerCase().includes(kw) || f.desc.toLowerCase().includes(kw));
  }
  return result;
});

const handleFlowClick = (flow: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const showDraftList = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const showUrgent = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const showDraft = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
const showHistory = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="new-flow-panel">
    <!-- 顶部标题 -->
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="18" x2="12" y2="12" />
          <line x1="9" y1="15" x2="15" y2="15" />
        </svg>
        <span class="header-title">{{ builtinTitle || '新建流程' }}</span>
      </div>
      <ElButton size="small" text @click="showDraftList">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
          <polyline points="17 21 17 13 7 13 7 21" />
          <polyline points="7 3 7 8 15 8" />
        </svg>
        草稿箱
      </ElButton>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <ElInput v-model="searchKeyword" placeholder="搜索流程名称..." size="default" clearable>
        <template #prefix>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
        </template>
      </ElInput>
    </div>

    <!-- 常用流程 -->
    <div class="section">
      <div class="section-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polygon
            points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
          />
        </svg>
        <span>常用流程</span>
      </div>
      <div class="flow-grid">
        <div
          v-for="flow in filteredCommonFlows"
          :key="flow.id"
          class="flow-card"
          role="button"
          tabindex="0"
          @click="handleFlowClick(flow)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flow-icon" :style="{ backgroundColor: flow.color }">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              v-html="sanitizeRichTextHtml(flow.icon)"
            ></svg>
          </div>
          <div class="flow-info">
            <div class="flow-name">{{ flow.name }}</div>
            <div class="flow-meta">
              <span class="flow-count">{{ flow.count }}人在用</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 全部分类 -->
    <div class="section categories-section">
      <div class="section-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="7" height="7" />
          <rect x="14" y="3" width="7" height="7" />
          <rect x="14" y="14" width="7" height="7" />
          <rect x="3" y="14" width="7" height="7" />
        </svg>
        <span>全部分类</span>
      </div>
      <div class="category-tabs">
        <div
          v-for="cat in categories"
          :key="cat.id"
          class="category-tab"
          :class="{ active: activeCategory === cat.id }"
          role="button"
          tabindex="0"
          @click="activeCategory = cat.id"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ cat.name }}
        </div>
      </div>
      <div class="flow-list">
        <div
          v-for="flow in filteredCategoryFlows"
          :key="flow.id"
          class="flow-item"
          role="button"
          tabindex="0"
          @click="handleFlowClick(flow)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="flow-icon-small" :style="{ backgroundColor: flow.color }">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              v-html="sanitizeRichTextHtml(flow.icon)"
            ></svg>
          </div>
          <div class="flow-details">
            <div class="flow-name-row">
              <span class="flow-name">{{ flow.name }}</span>
              <span v-if="flow.urgent" class="flow-badge">紧急</span>
            </div>
            <div class="flow-desc">{{ flow.desc }}</div>
          </div>
          <div class="flow-action">
            <ElButton type="primary" size="small" text>
              申请
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </ElButton>
          </div>
        </div>
      </div>
    </div>

    <!-- 快速入口 -->
    <div class="quick-actions">
      <div
        class="quick-item"
        role="button"
        tabindex="0"
        @click="showUrgent"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        <span>加急申请</span>
      </div>
      <div
        class="quick-item"
        role="button"
        tabindex="0"
        @click="showDraft"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
        <span>我的草稿</span>
      </div>
      <div
        class="quick-item"
        role="button"
        tabindex="0"
        @click="showHistory"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 10" />
        </svg>
        <span>申请记录</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.new-flow-panel {
  width: 100%;
  height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  display: flex;
  flex-direction: column;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  overflow-y: auto;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.header-icon {
  width: 24px;
  height: 24px;
  color: #667eea;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.search-section {
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
}

.section {
  padding: 16px 20px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 12px;
}

.section-header svg {
  color: #667eea;
}

.flow-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.flow-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.flow-card:hover {
  border-color: #667eea;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.15);
}

.flow-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.flow-info {
  flex: 1;
  min-width: 0;
}

.flow-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.flow-meta {
  display: flex;
  gap: 8px;
}

.flow-count {
  font-size: 12px;
  color: #999;
}

.categories-section {
  flex: 1;
}

.category-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  overflow-x: auto;
}

.category-tab {
  padding: 8px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: #666;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  border: 1px solid transparent;
}

.category-tab:hover {
  color: #667eea;
}

.category-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.flow-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.flow-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  transition: all 0.2s;
}

.flow-item:hover {
  background: #f8f8ff;
}

.flow-icon-small {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.flow-details {
  flex: 1;
  min-width: 0;
}

.flow-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.flow-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.flow-badge {
  padding: 2px 6px;
  background: #ff4d4f;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}

.flow-desc {
  font-size: 12px;
  color: #999;
}

.flow-action {
  flex-shrink: 0;
}

.quick-actions {
  display: flex;
  justify-content: space-around;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 8px 16px;
  transition: background 0.2s;
}

.quick-item:hover {
  background: #f5f5f5;
}

.quick-item svg {
  color: #667eea;
}

.quick-item span {
  font-size: 12px;
  color: #666;
}
</style>
