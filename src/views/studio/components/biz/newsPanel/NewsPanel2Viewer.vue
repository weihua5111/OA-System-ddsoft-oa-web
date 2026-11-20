<!--
  20261006-chenweihua
  NewsPanel2Viewer — 热点新闻排行
  排名列表（金银铜/浏览/评论）+ 热门标签
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；浏览/评论补 lucide 图标；默认数据 6→8 条
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 热点新闻排行：排名 + 标签
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface HotNews {
  id: number;
  title: string;
  source: string;
  views: number;
  comments: number;
}
interface HotTag {
  name: string;
  count: number;
}
interface NewsPanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  hotNews?: HotNews[];
  hotTags?: HotTag[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NewsPanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultNews: HotNews[] = [
  { id: 1, title: '公司发布2024年度战略规划，明确未来发展方向', source: '董事会', views: 125680, comments: 856 },
  { id: 2, title: '新产品研发取得重大突破，技术领先行业水平', source: '技术研发部', views: 98652, comments: 623 },
  { id: 3, title: '2024年Q1财报发布，营收同比增长35%', source: '财务部', views: 87234, comments: 412 },
  { id: 4, title: '人力资源部推出员工关怀计划，提升福利待遇', source: '人力资源部', views: 76521, comments: 358 },
  { id: 5, title: '市场营销部成功举办年度客户答谢会', source: '市场营销部', views: 65432, comments: 289 },
  { id: 6, title: '公司获得年度最具创新力企业奖', source: '综合管理部', views: 54321, comments: 234 },
  { id: 7, title: '新一代协同办公平台正式上线，覆盖全部业务', source: 'IT信息部', views: 43876, comments: 187 },
  { id: 8, title: '年度优秀员工表彰大会顺利举行', source: '人力资源部', views: 32109, comments: 143 }
];
const defaultTags: HotTag[] = [
  { name: '战略规划', count: 1256 },
  { name: '技术创新', count: 986 },
  { name: '业绩公告', count: 875 },
  { name: '员工福利', count: 654 },
  { name: '企业文化', count: 543 }
];

const timeRange = ref('week');
const hotNews = computed(() => resolveBizList<HotNews>(props.config, 'hotNews', { mock: defaultNews }));
const hotTags = computed(() => resolveBizList<HotTag>(props.config, 'hotTags', { mock: defaultTags }));
const title = computed(() => props.config?.title || '热点新闻排行');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

const rankClass = (i: number) => {
  if (i === 0) return 'nsp2__rank--gold';
  if (i === 1) return 'nsp2__rank--silver';
  if (i === 2) return 'nsp2__rank--bronze';
  return '';
};
const tagText = (i: number) => ['置顶', '热门', '推荐'][i] || '';
const formatViews = (v: number) => (v >= 10000 ? `${(v / 10000).toFixed(1)}万` : `${v}`);

function handleClick(_n: HotNews) {
  /* 预留：点击打开热点详情 */
}
function handleTag(_t: HotTag) {
  /* 预留：点击标签筛选 */
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="nsp2" :style="rootStyle">
    <div class="nsp2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <select v-model="timeRange" class="nsp2__select">
        <option value="today">今日</option>
        <option value="week">本周</option>
        <option value="month">本月</option>
      </select>
    </div>
    <div class="nsp2__body">
      <div class="nsp2__list">
        <div v-for="(news, i) in hotNews" :key="news.id" class="nsp2__item" @click="handleClick(news)">
          <span class="nsp2__rank" :class="rankClass(i)">{{ i + 1 }}</span>
          <div class="nsp2__content">
            <div class="nsp2__title">{{ news.title }}</div>
            <div class="nsp2__meta">
              <span>{{ news.source }}</span>
              <span class="nsp2__meta-icon">
                <i class="i-lucide-eye" />
                {{ formatViews(news.views) }}
              </span>
              <span class="nsp2__meta-icon">
                <i class="i-lucide-message-circle" />
                {{ news.comments }}
              </span>
            </div>
          </div>
          <span v-if="i < 3" class="nsp2__tag" :class="`nsp2__tag--${i}`">{{ tagText(i) }}</span>
        </div>
      </div>
      <div class="nsp2__tags">
        <span class="nsp2__tags-title">热门标签:</span>
        <button v-for="tag in hotTags" :key="tag.name" class="nsp2__tag-btn" type="button" @click="handleTag(tag)">
          {{ tag.name }}
          <span class="nsp2__tag-count">{{ tag.count }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nsp2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.nsp2__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.nsp2__select {
  margin-right: 16px;
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #374151;
  outline: none;
  flex-shrink: 0;
}
.nsp2__body {
  flex: 1;
  padding: 10px 16px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.nsp2__list {
  flex: 1;
  overflow-y: auto;
}
.nsp2__item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
  transition: background 0.15s;
}
.nsp2__item:hover {
  background: #f9fafb;
}
.nsp2__rank {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: #e5e7eb;
  color: #6b7280;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}
.nsp2__rank--gold {
  background: linear-gradient(135deg, #ffd700, #ffb347);
  color: #fff;
}
.nsp2__rank--silver {
  background: linear-gradient(135deg, #c0c0c0, #a0a0a0);
  color: #fff;
}
.nsp2__rank--bronze {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
}
.nsp2__content {
  flex: 1;
  min-width: 0;
}
.nsp2__title {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nsp2__meta {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: #9ca3af;
}
.nsp2__meta-icon {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.nsp2__meta-icon i {
  width: 12px;
  height: 12px;
}
.nsp2__tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
  color: #fff;
  flex-shrink: 0;
}
.nsp2__tag--0 {
  background: #f5222d;
}
.nsp2__tag--1 {
  background: #fa8c16;
}
.nsp2__tag--2 {
  background: #1890ff;
}
.nsp2__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #e5e7eb;
}
.nsp2__tags-title {
  font-size: 12px;
  color: #6b7280;
}
.nsp2__tag-btn {
  padding: 2px 8px;
  border: none;
  border-radius: 4px;
  background: #f3f4f6;
  font-size: 11px;
  color: #374151;
  cursor: pointer;
  transition: transform 0.15s;
}
.nsp2__tag-btn:hover {
  transform: scale(1.05);
}
.nsp2__tag-count {
  margin-left: 4px;
  opacity: 0.6;
}
</style>
