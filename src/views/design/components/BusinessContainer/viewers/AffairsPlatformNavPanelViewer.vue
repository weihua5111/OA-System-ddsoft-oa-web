<script setup lang="ts">
import { ref } from 'vue';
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

const activeEntry = ref('person');

const entryTabs = [
  {
    key: 'person',
    name: '个人办事',
    icon: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'
  },
  { key: 'company', name: '法人办事', icon: '<path d="M16 11V7a4 4 0 0 0-8 0v4M5 9h14l1 12H4L5 9z"/>' },
  {
    key: 'department',
    name: '部门服务',
    icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'
  }
];

const serviceCategories = ref([
  {
    id: 1,
    name: '设立变更',
    icon: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    color: '#409eff'
  },
  {
    id: 2,
    name: '证件办理',
    icon: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    color: '#67c23a'
  },
  { id: 3, name: '社会保障', icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>', color: '#e6a23c' },
  { id: 4, name: '医疗健康', icon: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', color: '#f56c6c' },
  {
    id: 5,
    name: '教育人才',
    icon: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    color: '#909399'
  },
  {
    id: 6,
    name: '交通出行',
    icon: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    color: '#c71585'
  },
  {
    id: 7,
    name: '住房保障',
    icon: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    color: '#008b8b'
  },
  {
    id: 8,
    name: '其他服务',
    icon: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    color: '#6b8e23'
  }
]);

const hotServices = ref([
  {
    id: 1,
    name: '社保查询',
    icon: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    bgColor: '#e6f7ff',
    count: 8562
  },
  {
    id: 2,
    name: '公积金查询',
    icon: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
    bgColor: '#f6ffed',
    count: 6234
  },
  {
    id: 3,
    name: '交通违章',
    icon: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10"/>',
    bgColor: '#fff7e6',
    count: 5421
  },
  {
    id: 4,
    name: '预约挂号',
    icon: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    bgColor: '#fff0f0',
    count: 4321
  }
]);

const recommendTopics = ref([
  {
    id: 1,
    title: '人才引进',
    subtitle: '高层次人才认定与补贴申请',
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    tags: ['人才认定', '补贴申领']
  },
  {
    id: 2,
    title: '创业扶持',
    subtitle: '小微企业扶持政策申请',
    gradient: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
    tags: ['创业贷款', '场地补贴']
  },
  {
    id: 3,
    title: '技术创新',
    subtitle: '科技型企业认定与奖励',
    gradient: 'linear-gradient(135deg, #fc4a1a 0%, #f7b733 100%)',
    tags: ['研发补贴', '专利奖励']
  }
]);

const announcements = ref([
  { id: 1, title: '关于2026年度社保基数调整的通知', type: 'notice', typeText: '通知', date: '2026-04-28' },
  { id: 2, title: '公积金业务办理时间调整公告', type: 'news', typeText: '公告', date: '2026-04-27' },
  { id: 3, title: '新版政务服务平台上线通知', type: 'activity', typeText: '活动', date: '2026-04-26' }
]);

const handleCategoryClick = (category: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleServiceClick = (service: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleTopicClick = (topic: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleAnnouncementClick = (item: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const showAllServices = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="affairs-platform-nav">
    <!-- 顶部标题 -->
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        <span class="header-title">{{ builtinTitle || '办事平台' }}</span>
      </div>
      <div class="header-right">
        <ElButton size="small" text @click="showAllServices">
          {{ builtinMore?.text || '全部服务' }}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </ElButton>
      </div>
    </div>

    <!-- 快捷入口 -->
    <div class="quick-entry">
      <div class="entry-tabs">
        <div
          v-for="tab in entryTabs"
          :key="tab.key"
          class="entry-tab"
          :class="{ active: activeEntry === tab.key }"
          role="button"
          tabindex="0"
          @click="activeEntry = tab.key"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            v-html="sanitizeRichTextHtml(tab.icon)"
          ></svg>
          <span>{{ tab.name }}</span>
        </div>
      </div>
    </div>

    <!-- 服务分类导航 -->
    <div class="service-categories">
      <div
        v-for="category in serviceCategories"
        :key="category.id"
        class="category-item"
        role="button"
        tabindex="0"
        @click="handleCategoryClick(category)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="category-icon" :style="{ backgroundColor: category.color }">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            v-html="sanitizeRichTextHtml(category.icon)"
          ></svg>
        </div>
        <span class="category-name">{{ category.name }}</span>
      </div>
    </div>

    <!-- 热门服务 -->
    <div class="hot-services">
      <div class="section-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path
            d="M12 2C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h1v3h4v-3h1c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7z"
          />
        </svg>
        <span>热门服务</span>
      </div>
      <div class="hot-grid">
        <div
          v-for="service in hotServices"
          :key="service.id"
          class="hot-item"
          role="button"
          tabindex="0"
          @click="handleServiceClick(service)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="hot-icon" :style="{ backgroundColor: service.bgColor }">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              v-html="sanitizeRichTextHtml(service.icon)"
            ></svg>
          </div>
          <div class="hot-info">
            <span class="hot-name">{{ service.name }}</span>
            <span class="hot-count">{{ service.count }}次办理</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 推荐专题 -->
    <div class="recommend-topics">
      <div class="section-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polygon
            points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
          />
        </svg>
        <span>推荐专题</span>
      </div>
      <div class="topic-scroll">
        <div
          v-for="topic in recommendTopics"
          :key="topic.id"
          class="topic-card"
          role="button"
          tabindex="0"
          @click="handleTopicClick(topic)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="topic-bg" :style="{ background: topic.gradient }"></div>
          <div class="topic-content">
            <div class="topic-title">{{ topic.title }}</div>
            <div class="topic-sub">{{ topic.subtitle }}</div>
            <div class="topic-tags">
              <span v-for="tag in topic.tags" :key="tag" class="topic-tag">{{ tag }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 最新公告 -->
    <div class="latest-announcements">
      <div class="section-header">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        <span>最新公告</span>
        <span class="more-link">更多</span>
      </div>
      <div class="announcement-list">
        <div
          v-for="item in announcements"
          :key="item.id"
          class="announcement-item"
          role="button"
          tabindex="0"
          @click="handleAnnouncementClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="ann-badge" :class="item.type">{{ item.typeText }}</span>
          <span class="ann-title">{{ item.title }}</span>
          <span class="ann-date">{{ item.date }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.affairs-platform-nav {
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

.quick-entry {
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
}

.entry-tabs {
  display: flex;
  gap: 12px;
}

.entry-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px;
  background: #f8f9fb;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  border: 2px solid transparent;
}

.entry-tab:hover {
  background: #f0f7ff;
}

.entry-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  border-color: transparent;
}

.entry-tab svg {
  color: inherit;
  opacity: 0.8;
}

.entry-tab span {
  font-size: 13px;
  font-weight: 500;
}

.service-categories {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
}

.category-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 8px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  background: var(--fill-2, rgb(247, 248, 250));
}

.category-item:hover {
  background: #f0f7ff;
  transform: translateY(-2px);
}

.category-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.category-name {
  font-size: 12px;
  color: #666;
  text-align: center;
}

.hot-services,
.recommend-topics,
.latest-announcements {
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

.more-link {
  margin-left: auto;
  font-size: 12px;
  color: #999;
  cursor: pointer;
}

.more-link:hover {
  color: #667eea;
}

.hot-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.hot-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-2px);
}

.hot-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-1, rgb(26, 26, 26));
  flex-shrink: 0;
}

.hot-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.hot-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.hot-count {
  font-size: 11px;
  color: #999;
}

.topic-scroll {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding-bottom: 4px;
}

.topic-card {
  min-width: 200px;
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.2s;
  position: relative;
}

.topic-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.topic-bg {
  height: 80px;
}

.topic-content {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 12px;
}

.topic-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}

.topic-sub {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}

.topic-tags {
  display: flex;
  gap: 6px;
}

.topic-tag {
  padding: 2px 8px;
  background: #f0f7ff;
  color: #667eea;
  border-radius: 10px;
  font-size: 10px;
}

.announcement-list {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  overflow: hidden;
}

.announcement-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.2s;
  border-bottom: 1px solid #f5f5f5;
}

.announcement-item:last-child {
  border-bottom: none;
}

.announcement-item:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}

.ann-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  flex-shrink: 0;
}

.ann-badge.notice {
  background: #fff2e6;
  color: #fa8c16;
}

.ann-badge.news {
  background: #e6f7ff;
  color: #1890ff;
}

.ann-badge.activity {
  background: #f6ffed;
  color: #52c41a;
}

.ann-title {
  flex: 1;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-date {
  font-size: 11px;
  color: #999;
  flex-shrink: 0;
}
</style>
