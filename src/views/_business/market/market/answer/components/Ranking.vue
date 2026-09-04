<template>
  <div class="ranking-container">
    <!-- 排行榜类型切换 -->
    <div class="ranking-tabs" v-if="showTabs">
      <div
        v-for="tab in tabs"
        :key="tab.value"
        :class="['ranking-tab', { active: activeTab === tab.value }]"
        @click="handleTabChange(tab.value)"
       role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <n-icon size="16" v-if="tab.icon" aria-hidden="true">
          <component :is="tab.icon" />
        </n-icon>
        <span>{{ tab.label }}</span>
      </div>
    </div>

    <!-- 排行榜内容 -->
    <div class="ranking-content">
      <!-- 头部提示 -->
      <div class="ranking-header" v-if="showHeader">
        <span class="header-tip" v-if="headerTip">{{ headerTip }}</span>
        <span class="header-action" v-if="showMore" @click="handleMore" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          查看更多
          <n-icon size="14" aria-hidden="true"><NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon></n-icon>
        </span>
      </div>

      <!-- 排名列表 -->
      <div class="ranking-list" v-if="rankingList.length > 0">
        <div
          v-for="(item, index) in displayList"
          :key="item.id || index"
          :class="['ranking-item', { 'is-top': index < 3 }]"
          @click="handleItemClick(item)"
          @mouseenter="handleMouseEnter(index)"
          @mouseleave="handleMouseLeave"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <!-- 鼠标悬停展开视图 -->
          <div class="item-expanded" v-if="hoveredIndex === index && showExpanded">
            <div class="expanded-avatar">
              <n-avatar :size="50" round :src="item.userPhoto">
                {{ getAvatarText(item.userName) }}
              </n-avatar>
            </div>
            <div class="expanded-info">
              <div class="expanded-name">{{ item.userName || item.questionTitle }}</div>
              <div class="expanded-desc">
                <span v-if="item.acceptedCount !== undefined">
                  采纳 {{ item.acceptedCount }} | 
                </span>
                <span v-if="item.answerCount !== undefined">
                  回答 {{ item.answerCount }}
                </span>
                <span v-if="item.readCount !== undefined">
                  浏览 {{ item.readCount }}
                </span>
              </div>
            </div>
            <div class="expanded-action" v-if="item.type !== 'user'">
              <n-button type="primary" size="small" @click.stop="handleQuickAction(item)">
                {{ item.answerCount !== undefined ? '去回答' : '查看详情' }}
              </n-button>
            </div>
          </div>

          <!-- 正常视图 -->
          <template v-else>
            <!-- 排名 -->
            <div :class="['rank-number', { 'rank-gold': index === 0, 'rank-silver': index === 1, 'rank-bronze': index === 2 }]">
              <span class="rank-text">{{ index + 1 }}</span>
              <n-icon v-if="index < 3" size="12" class="rank-icon" aria-hidden="true">
                <component :is="getRankIcon(index)" />
              </n-icon>
            </div>

            <!-- 用户/问题信息 -->
            <div class="item-info">
              <!-- 用户类型 -->
              <template v-if="item.type === 'user'">
                <n-avatar size="32" round :src="item.userPhoto">
                  {{ getAvatarText(item.userName) }}
                </n-avatar>
                <div class="item-text">
                  <div class="item-title">{{ item.userName }}</div>
                  <div class="item-meta">
                    <span v-if="item.answerCount !== undefined">
                      {{ item.answerCount }} 回答
                    </span>
                    <span v-if="item.acceptedRate !== undefined">
                      采纳率 {{ item.acceptedRate }}%
                    </span>
                  </div>
                </div>
              </template>

              <!-- 问题类型 -->
              <template v-else>
                <div class="item-text">
                  <div class="item-title">
                    <n-tag v-if="item.accepted" type="success" size="tiny" class="accepted-tag">
                      已采纳
                    </n-tag>
                    {{ item.questionTitle || item.title }}
                  </div>
                  <div class="item-meta">
                    <span>
                      <n-icon size="12" aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></n-icon>
                      {{ item.answerCount || 0 }} 回答
                    </span>
                    <span>
                      <n-icon size="12" aria-hidden="true"><NIcon aria-hidden="true"><EyeOutline /></NIcon></n-icon>
                      {{ item.readCount || 0 }} 浏览
                    </span>
                  </div>
                </div>
              </template>
            </div>

            <!-- 热度值 -->
            <div class="item-hot" v-if="showHotValue">
              <n-icon size="14" color="#f0a020" aria-hidden="true"><NIcon aria-hidden="true"><FlameOutline /></NIcon></n-icon>
              <span class="hot-value">{{ getHotValue(item) }}</span>
            </div>
          </template>
        </div>
      </div>

      <!-- 空状态 -->
      <n-empty v-else-if="!loading" description="暂无数据" size="small" />

      <!-- 加载状态 -->
      <div class="loading-state" v-if="loading">
        <n-spin size="small" />
        <span>加载中...</span>
      </div>
    </div>

    <!-- 底部操作 -->
    <div class="ranking-footer" v-if="showFooter">
      <div class="footer-tip">
        <n-icon size="14" color="#999" aria-hidden="true"><NIcon aria-hidden="true"><InformationCircleOutline /></NIcon></n-icon>
        <span>排行榜每{{ refreshInterval }}分钟更新一次</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon, NAvatar, NButton, NTag, NEmpty, NSpin } from 'naive-ui';

import {
  ChevronForwardOutline,
  EyeOutline,
  InformationCircleOutline,
  FlameOutline
} from '@vicons/ionicons5';;;
import type { Component } from 'vue';

export interface RankingItem {
  id?: string | number;
  type?: 'user' | 'question';
  // 用户信息
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  answerCount?: number;
  acceptedCount?: number;
  acceptedRate?: number;
  // 问题信息
  questionId?: string | number;
  questionTitle?: string;
  title?: string;
  readCount?: number;
  accepted?: boolean;
  // 通用
  score?: number;
  createTime?: string;
}

interface Tab {
  label: string;
  value: string;
  icon?: Component;
}

const props = withDefaults(defineProps<{
  rankingList: RankingItem[];
  tabs?: Tab[];
  activeTab?: string;
  showTabs?: boolean;
  showHeader?: boolean;
  showMore?: boolean;
  showExpanded?: boolean;
  showHotValue?: boolean;
  showFooter?: boolean;
  headerTip?: string;
  loading?: boolean;
  maxCount?: number;
  refreshInterval?: number;
}>(), {
  tabs: () => [
    { label: '采纳数', value: 'accepted', icon: TrophyOutline as Component },
    { label: '回答数', value: 'answers', icon: ChatboxEllipsesOutline as Component },
    { label: '浏览量', value: 'views', icon: EyeOutline as Component }
  ] as Tab[],
  activeTab: 'accepted',
  showTabs: true,
  showHeader: true,
  showMore: false,
  showExpanded: true,
  showHotValue: true,
  showFooter: false,
  loading: false,
  maxCount: 10,
  refreshInterval: 30
});

const emit = defineEmits<{
  'update:activeTab': [value: string];
  'tab-change': [value: string];
  'item-click': [item: RankingItem];
  'quick-action': [item: RankingItem];
  'more-click': [];
}>();

const router = useRouter();
const hoveredIndex = ref(-1);

// 显示的列表
const displayList = computed(() => {
  return props.rankingList.slice(0, props.maxCount);
});

// Tab 切换
const handleTabChange = (value: string) => {
  emit('update:activeTab', value);
  emit('tab-change', value);
};

// 获取排名图标
const getRankIcon = (index: number) => {
  switch (index) {
    case 0: return TrophyOutline;
    case 1: return MedalOutline;
    case 2: return RibbonOutline;
    default: return null;
  }
};

// 获取头像文字
const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};

// 计算热度值
const getHotValue = (item: RankingItem): string => {
  const readCount = item.readCount || 0;
  const answerCount = item.answerCount || 0;
  const acceptedCount = item.acceptedCount || 0;
  const score = readCount * 0.1 + answerCount * 5 + acceptedCount * 10;
  if (score >= 10000) return `${(score / 10000).toFixed(1)}w`;
  if (score >= 1000) return `${(score / 1000).toFixed(1)}k`;
  return Math.floor(score).toString();
};

// 鼠标事件
const handleMouseEnter = (index: number) => {
  hoveredIndex.value = index;
};

const handleMouseLeave = () => {
  hoveredIndex.value = -1;
};

// 点击事件
const handleItemClick = (item: RankingItem) => {
  emit('item-click', item);
  if (item.type === 'user') {
    router.push(`/market/answer/user/${item.userId}`);
  } else {
    router.push(`/market/answer/detail/${item.questionId || item.id}`);
  }
};

// 快捷操作
const handleQuickAction = (item: RankingItem) => {
  emit('quick-action', item);
  if (item.answerCount !== undefined) {
    router.push(`/market/answer/detail/${item.questionId || item.id}`);
  }
};

// 查看更多
const handleMore = () => {
  emit('more-click');
  router.push('/market/answer/ranking');
};

// 暴露方法
defineExpose({
  setActiveTab: (value: string) => {
    emit('update:activeTab', value);
  },
  refresh: () => {
    emit('tab-change', props.activeTab);
  }
});
</script>

<style scoped>
.ranking-container {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
}

/* 标签切换 */
.ranking-tabs {
  display: flex;
  border-bottom: 1px solid #f0f0f0;
  padding: 0 16px;
}

.ranking-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 14px 16px;
  font-size: 14px;
  color: #666;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.ranking-tab:hover {
  color: #667eea;
}

.ranking-tab.active {
  color: #667eea;
  border-bottom-color: #667eea;
  font-weight: 600;
}

/* 头部 */
.ranking-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f5f5f5;
}

.header-tip {
  font-size: 12px;
  color: #999;
}

.header-action {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #667eea;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.header-action:hover {
  color: #5a6fd6;
}

/* 列表 */
.ranking-list {
  padding: 8px 0;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  position: relative;
}

.ranking-item:hover {
  background: #f9fafb;
}

.ranking-item.is-top {
  background: linear-gradient(90deg, rgba(102, 126, 234, 0.05) 0%, transparent 100%);
}

/* 排名 */
.rank-number {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #e6e7eb;
  color: #666;
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  position: relative;
}

.rank-number.rank-gold {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
  color: #fff;
}

.rank-number.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%);
  color: #fff;
}

.rank-number.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #b87333 100%);
  color: #fff;
}

.rank-icon {
  position: absolute;
  top: -4px;
  right: -4px;
  background: rgb(var(--container-bg-color));
  border-radius: 50%;
  padding: 2px;
}

/* 用户/问题信息 */
.item-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.item-text {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 6px;
}

.accepted-tag {
  flex-shrink: 0;
}

.item-meta {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: #999;
}

.item-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 热度值 */
.item-hot {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #f0a020;
}

.hot-value {
  font-weight: 600;
}

/* 展开视图 */
.item-expanded {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 12px;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.05) 100%);
  border-radius: 8px;
}

.expanded-avatar {
  flex-shrink: 0;
}

.expanded-info {
  flex: 1;
  min-width: 0;
}

.expanded-name {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.expanded-desc {
  font-size: 13px;
  color: #666;
}

.expanded-action {
  flex-shrink: 0;
}

/* 加载状态 */
.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  color: #999;
  font-size: 13px;
}

/* 底部 */
.ranking-footer {
  padding: 12px 16px;
  border-top: 1px solid #f0f0f0;
}

.footer-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #999;
}
</style>
