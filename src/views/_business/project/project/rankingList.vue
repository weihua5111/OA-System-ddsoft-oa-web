<script setup lang="ts">
/**
 * 排行榜组件
 * 源文件: 旧tr/src/views/project/rankingList.vue
 * 
 * 功能说明：
 * 1. 用户排行榜展示
 * 2. 头像、名称、分数展示
 */
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard, NList, NListItem, NAvatar, NTag, NEmpty, NIcon,
  NProgress
} from 'naive-ui';
;

const router = useRouter();

/** 排行榜数据 */
interface RankingItem {
  id: number;
  title: string;
  avatar: string;
  description: string;
  owner: string;
  startAt: string;
  score: number;
}

const rankingList = ref<RankingItem[]>([
  {
    id: 1,
    title: '刘禹锡(财务部经理)',
    avatar: 'https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png',
    description: '本月完成任务数最多',
    owner: '分值',
    startAt: '10',
    score: 100
  },
  {
    id: 2,
    title: '李白(研发部经理)',
    avatar: 'https://gw.alipayobjects.com/zos/rmsportal/zOsKZmFRdUtvpqCImOVY.png',
    description: '按时完成率最高',
    owner: '分值',
    startAt: '09',
    score: 95
  },
  {
    id: 3,
    title: '杜甫(产品部经理)',
    avatar: 'https://gw.alipayobjects.com/zos/rmsportal/dURIMkkrRFpPgTuzkwnB.png',
    description: '项目质量评分最高',
    owner: '分值',
    startAt: '08',
    score: 88
  },
  {
    id: 4,
    title: '白居易(市场部经理)',
    avatar: 'https://gw.alipayobjects.com/zos/rmsportal/sfjbOqnsXXJgNCjCzDBL.png',
    description: '客户满意度最高',
    owner: '分值',
    startAt: '07',
    score: 82
  }
]);

/** 头像加载失败处理 */
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = 'https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png';
}

/** 获取排名样式 */
function getRankStyle(index: number): Record<string, string> {
  const colors = ['#FFD700', '#C0C0C0', '#CD7F32', '#909399'];
  return {
    background: colors[index] || '#909399'
  };
}

import { h } from 'vue';

onMounted(() => {
  // 加载排行榜数据
});
</script>

<template>
  <div class="ranking-list">
    <NCard :bordered="false" style="border-radius: 8px; max-height: 390px;">
      <template #header>
        <div class="card-header">
          <span class="card-title">排行榜</span>
          <NIcon :component="EllipsisHorizontalOutline" class="more-icon" aria-hidden="true" />
        </div>
      </template>

      <NEmpty v-if="rankingList.length === 0" description="暂无排行数据" />

      <NList v-else>
        <NListItem 
          v-for="(item, index) in rankingList" 
          :key="item.id"
          class="ranking-item"
        >
          <div class="ranking-content">
            <!-- 排名 -->
            <div class="rank-badge" :style="getRankStyle(index)">
              {{ index + 1 }}
            </div>

            <!-- 头像 -->
            <NAvatar
              :src="item.avatar"
              :size="48"
              round
              @error="onAvatarError"
              class="user-avatar"
            />

            <!-- 用户信息 -->
            <div class="user-info">
              <div class="user-title">{{ item.title }}</div>
              <div class="user-desc">{{ item.description }}</div>
            </div>

            <!-- 分数 -->
            <div class="user-score">
              <div class="score-label">{{ item.owner }}</div>
              <div class="score-value">{{ item.startAt }}</div>
            </div>
          </div>

          <!-- 进度条 -->
          <div class="score-progress">
            <NProgress
              type="line"
              :percentage="item.score"
              :height="4"
              :show-indicator="false"
              :border-radius="2"
              :fill-border-radius="2"
              :color="index === 0 ? '#FFD700' : index === 1 ? '#C0C0C0' : index === 2 ? '#CD7F32' : '#1890ff'"
            />
          </div>
        </NListItem>
      </NList>
    </NCard>
  </div>
</template>

<style scoped>
.ranking-list {
  min-width: 356px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.more-icon {
  color: #ccc;
  font-size: 24px;
  cursor: pointer;
}

.ranking-item {
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}

.ranking-item:last-child {
  border-bottom: none;
}

.ranking-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.rank-badge {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.user-avatar {
  flex-shrink: 0;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-desc {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-score {
  text-align: right;
  flex-shrink: 0;
}

.score-label {
  font-size: 12px;
  color: #999;
}

.score-value {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.score-progress {
  margin-top: 8px;
  margin-left: 36px;
}

:deep(.n-list-item) {
  padding: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
