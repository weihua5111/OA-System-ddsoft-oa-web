<!--
  20261006-chenweihua
  AffairsPlatformNavViewer — 办事平台导航
  快捷入口Tab + 服务分类 + 热门服务 + 推荐专题 + 最新公告
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事平台导航：入口+分类+热门+专题+公告
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';

interface Category {
  id: number;
  name: string;
  color: string;
}
interface HotService {
  id: number;
  name: string;
  bgColor: string;
  count: number;
}
interface Topic {
  id: number;
  title: string;
  subtitle: string;
  gradient: string;
  tags: string[];
}
interface Announcement {
  id: number;
  title: string;
  type: 'notice' | 'news' | 'activity';
  typeText: string;
  date: string;
}

interface AffairsPlatformNavConfig {
  title?: string;
  /** 是否显示内置标题栏（默认 true），与全局 BusinessComponentConfig 契约对齐 */
  showBuiltinTitle?: boolean;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: AffairsPlatformNavConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 640 }
);

const entryTabs = [
  { key: 'person', name: '个人办事', icon: '👤' },
  { key: 'company', name: '法人办事', icon: '🏢' },
  { key: 'department', name: '部门服务', icon: '🏛' }
];

const categories = ref<Category[]>([
  { id: 1, name: '设立变更', color: '#409eff' },
  { id: 2, name: '证件办理', color: '#67c23a' },
  { id: 3, name: '社会保障', color: '#e6a23c' },
  { id: 4, name: '医疗健康', color: '#f56c6c' },
  { id: 5, name: '教育人才', color: '#909399' },
  { id: 6, name: '交通出行', color: '#c71585' },
  { id: 7, name: '住房保障', color: '#008b8b' },
  { id: 8, name: '其他服务', color: '#6b8e23' }
]);

const hotServices = ref<HotService[]>([
  { id: 1, name: '社保查询', bgColor: '#e6f7ff', count: 8562 },
  { id: 2, name: '公积金查询', bgColor: '#f6ffed', count: 6234 },
  { id: 3, name: '交通违章', bgColor: '#fff7e6', count: 5421 },
  { id: 4, name: '预约挂号', bgColor: '#fff0f0', count: 4321 }
]);

const recommendTopics = ref<Topic[]>([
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

const announcements = ref<Announcement[]>([
  { id: 1, title: '关于2026年度社保基数调整的通知', type: 'notice', typeText: '通知', date: '2026-04-28' },
  { id: 2, title: '公积金业务办理时间调整公告', type: 'news', typeText: '公告', date: '2026-04-27' },
  { id: 3, title: '新版政务服务平台上线通知', type: 'activity', typeText: '活动', date: '2026-04-26' }
]);

const activeEntry = ref('person');
const title = computed(() => props.config?.title || '办事平台');
const more: MoreAction = { enabled: true, text: '全部服务' };

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

function handleMoreClick(_action: MoreAction) {}
function handleCategoryClick(_cat: Category) {}
function handleServiceClick(_svc: HotService) {}
function handleTopicClick(_topic: Topic) {}
function handleAnnouncementClick(_item: Announcement) {}
</script>

<template>
  <div class="apn" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="more" @more="handleMoreClick" />

    <!-- 快捷入口 -->
    <div class="apn__entry">
      <div
        v-for="tab in entryTabs"
        :key="tab.key"
        class="apn__entry-tab"
        :class="{ 'is-active': activeEntry === tab.key }"
        @click="activeEntry = tab.key"
      >
        <span class="apn__entry-icon">{{ tab.icon }}</span>
        <span>{{ tab.name }}</span>
      </div>
    </div>

    <!-- 服务分类 -->
    <div class="apn__cats">
      <div v-for="cat in categories" :key="cat.id" class="apn__cat" @click="handleCategoryClick(cat)">
        <div class="apn__cat-icon" :style="{ background: cat.color }">
          <span>{{ cat.name.charAt(0) }}</span>
        </div>
        <span class="apn__cat-name">{{ cat.name }}</span>
      </div>
    </div>

    <!-- 热门服务 -->
    <div class="apn__section">
      <div class="apn__section-title">热门服务</div>
      <div class="apn__hot-grid">
        <div v-for="svc in hotServices" :key="svc.id" class="apn__hot" @click="handleServiceClick(svc)">
          <div class="apn__hot-icon" :style="{ background: svc.bgColor }">
            <span>{{ svc.name.charAt(0) }}</span>
          </div>
          <div class="apn__hot-info">
            <span class="apn__hot-name">{{ svc.name }}</span>
            <span class="apn__hot-count">{{ svc.count }}次办理</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 推荐专题 -->
    <div class="apn__section">
      <div class="apn__section-title">推荐专题</div>
      <div class="apn__topic-scroll">
        <div
          v-for="topic in recommendTopics"
          :key="topic.id"
          class="apn__topic"
          :style="{ background: topic.gradient }"
          @click="handleTopicClick(topic)"
        >
          <div class="apn__topic-title">{{ topic.title }}</div>
          <div class="apn__topic-sub">{{ topic.subtitle }}</div>
          <div class="apn__topic-tags">
            <span v-for="tag in topic.tags" :key="tag" class="apn__topic-tag">{{ tag }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 最新公告 -->
    <div class="apn__section">
      <div class="apn__section-title">
        最新公告
        <span class="apn__more-link" @click="handleMoreClick(more)">更多</span>
      </div>
      <div class="apn__ann-list">
        <div v-for="item in announcements" :key="item.id" class="apn__ann" @click="handleAnnouncementClick(item)">
          <span class="apn__ann-badge" :class="`is-${item.type}`">{{ item.typeText }}</span>
          <span class="apn__ann-title">{{ item.title }}</span>
          <span class="apn__ann-date">{{ item.date }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.apn {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.apn__entry {
  display: flex;
  gap: 10px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.apn__entry-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px;
  border-radius: 10px;
  background: #f8f9fb;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 12px;
  color: #374151;
}
.apn__entry-tab.is-active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}
.apn__entry-icon {
  font-size: 20px;
}
.apn__cats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-top: 1px solid #f3f4f6;
}
.apn__cat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px;
  border-radius: 10px;
  background: var(--fill-2, rgb(247, 248, 250));
  cursor: pointer;
  transition: background 0.2s;
}
.apn__cat:hover {
  background: #f0f7ff;
}
.apn__cat-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.12);
}
.apn__cat-name {
  font-size: 11px;
  color: #6b7280;
}
.apn__section {
  padding: 12px 16px;
}
.apn__section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 10px;
}
.apn__more-link {
  font-size: 12px;
  font-weight: 400;
  color: #9ca3af;
  cursor: pointer;
}
.apn__hot-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.apn__hot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  cursor: pointer;
  transition: box-shadow 0.2s;
}
.apn__hot:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}
.apn__hot-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
}
.apn__hot-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.apn__hot-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}
.apn__hot-count {
  font-size: 11px;
  color: #9ca3af;
}
.apn__topic-scroll {
  display: flex;
  gap: 10px;
  overflow-x: auto;
}
.apn__topic {
  min-width: 190px;
  border-radius: 10px;
  padding: 14px;
  color: #fff;
  cursor: pointer;
  transition: transform 0.2s;
}
.apn__topic:hover {
  transform: translateY(-3px);
}
.apn__topic-title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 4px;
}
.apn__topic-sub {
  font-size: 11px;
  opacity: 0.85;
  margin-bottom: 8px;
}
.apn__topic-tags {
  display: flex;
  gap: 6px;
}
.apn__topic-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  font-size: 10px;
}
.apn__ann-list {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 10px;
  overflow: hidden;
}
.apn__ann {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}
.apn__ann:last-child {
  border-bottom: none;
}
.apn__ann:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.apn__ann-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  flex-shrink: 0;
}
.apn__ann-badge.is-notice {
  background: #fff2e6;
  color: #fa8c16;
}
.apn__ann-badge.is-news {
  background: #e6f7ff;
  color: #1890ff;
}
.apn__ann-badge.is-activity {
  background: #f6ffed;
  color: #52c41a;
}
.apn__ann-title {
  flex: 1;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.apn__ann-date {
  font-size: 11px;
  color: #9ca3af;
  flex-shrink: 0;
}
</style>
