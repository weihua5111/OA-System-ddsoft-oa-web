<script setup lang="ts">
import { ref } from 'vue';
import { ChatDotRound, View } from '@element-plus/icons-vue';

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

const timeRange = ref('week');

const hotNews = ref<HotNews[]>([
  { id: 1, title: '公司发布2024年度战略规划，明确未来发展方向', source: '董事会', views: 125680, comments: 856 },
  { id: 2, title: '新产品研发取得重大突破，技术领先行业水平', source: '技术研发部', views: 98652, comments: 623 },
  { id: 3, title: '2024年Q1财报发布，营收同比增长35%', source: '财务部', views: 87234, comments: 412 },
  { id: 4, title: '人力资源部推出员工关怀计划，提升福利待遇', source: '人力资源部', views: 76521, comments: 358 },
  { id: 5, title: '市场营销部成功举办年度客户答谢会', source: '市场营销部', views: 65432, comments: 289 },
  { id: 6, title: '公司获得年度最具创新力企业奖', source: '综合管理部', views: 54321, comments: 234 },
  { id: 7, title: '技术团队开源项目获得GitHub万星关注', source: '技术研发部', views: 43210, comments: 198 },
  { id: 8, title: '企业文化建设取得显著成效，员工满意度提升', source: '企业文化部', views: 32109, comments: 156 }
]);

const hotTags = ref<HotTag[]>([
  { name: '战略规划', count: 1256 },
  { name: '技术创新', count: 986 },
  { name: '业绩公告', count: 875 },
  { name: '员工福利', count: 654 },
  { name: '企业文化', count: 543 }
]);

const getRankClass = (index: number) => {
  if (index === 0) return 'rank-gold';
  if (index === 1) return 'rank-silver';
  if (index === 2) return 'rank-bronze';
  return '';
};

const getTagType = (index: number) => {
  const types = ['danger', 'warning', 'success'];
  return types[index] || 'info';
};

const getTagText = (index: number) => {
  const texts = ['置顶', '热门', '推荐'];
  return texts[index] || '';
};

const formatViews = (views: number) => {
  if (views >= 10000) {
    return `${(views / 10000).toFixed(1)}万`;
  }
  return views.toString();
};

const handleClick = (news: HotNews) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleTagClick = (tag: HotTag) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="news-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '热点新闻排行' }}</span>
      <ElSelect v-model="timeRange" size="small" style="width: 100px">
        <ElOption label="今日" , value="today" />
        <ElOption label="本周" , value="week" />
        <ElOption label="本月" , value="month" />
      </ElSelect>
    </div>
    <div class="panel-content">
      <div class="hot-list">
        <div
          v-for="(news, index) in hotNews"
          :key="news.id"
          class="hot-item"
          role="button"
          tabindex="0"
          @click="handleClick(news)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="rank" :class="getRankClass(index)">
            {{ index + 1 }}
          </div>
          <div class="hot-content">
            <div class="hot-title">{{ news.title }}</div>
            <div class="hot-meta">
              <span class="hot-source">{{ news.source }}</span>
              <span class="hot-views">
                <ElIcon><View /></ElIcon>
                {{ formatViews(news.views) }}
              </span>
              <span class="hot-comments">
                <ElIcon><ChatDotRound /></ElIcon>
                {{ news.comments }}
              </span>
            </div>
          </div>
          <ElTag v-if="index < 3" :type="getTagType(index)" size="small" effect="dark">{{ getTagText(index) }}</ElTag>
        </div>
      </div>
      <div class="hot-tags">
        <span class="tags-title">热门标签:</span>
        <ElTag
          v-for="tag in hotTags"
          :key="tag.name"
          :hit="false"
          size="small"
          class="hot-tag"
          @click="handleTagClick(tag)"
        >
          {{ tag.name }}
          <span class="tag-count">{{ tag.count }}</span>
        </ElTag>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.news-panel2-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.panel-content {
  padding: 12px 16px;
}
.hot-list {
  max-height: 320px;
  overflow-y: auto;
}
.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.hot-item:hover {
  background: #f9fafb;
}
.hot-item:last-child {
  border-bottom: none;
}
.rank {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  background: #d9d9d9;
  flex-shrink: 0;
}
.rank-gold {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
}
.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #a0a0a0 100%);
}
.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #b87333 100%);
}
.hot-content {
  flex: 1;
  min-width: 0;
}
.hot-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hot-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
.hot-views,
.hot-comments {
  display: flex;
  align-items: center;
  gap: 4px;
}
.hot-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tags-title {
  font-size: 12px;
  color: #666;
}
.hot-tag {
  cursor: pointer;
  transition: all 0.2s;
}
.hot-tag:hover {
  transform: scale(1.05);
}
.tag-count {
  margin-left: 4px;
  opacity: 0.7;
}
</style>
