<script setup lang="ts">
/**
 * 排行榜面板组件
 * j前端参考: 旧tr/src/views/project/rankingList.vue
 *
 * 功能说明：
 * 1. 排行榜列表展示（头像、名称、部门、描述）
 * 2. 排名显示（列表形式）
 * 3. 分值展示
 * 4. 描述信息展示
 * 5. 右上角更多操作按钮
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NIcon,
  NList,
  NListItem,
  NProgress,
  NSkeleton,
  NSpin,
  NThing
} from 'naive-ui';
import { EllipsisHorizontalOutline, MedalOutline, TrophyOutline } from '@vicons/ionicons5';

interface RankingItem {
  title: string; // 姓名(部门)格式
  avatar: string; // 头像URL
  description?: string; // 描述
  owner: string; // 标签（分值）
  startAt: string; // 分值
  progress?: {
    value: number; // 进度值
  };
}

interface Props {
  /** 面板标题 */
  title?: string;
  /** 显示数量 */
  pageSize?: number;
  /** 是否显示加载状态 */
  loading?: boolean;
  /** 是否显示更多按钮 */
  showMoreButton?: boolean;
  /** 自定义类名 */
  className?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: '排行榜',
  pageSize: 10,
  loading: false,
  showMoreButton: true,
  className: ''
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'itemClick', item: RankingItem, index: number): void;
  (e: 'more'): void;
}>();

// 内部加载状态
const innerLoading = ref(true);

// 排行榜数据 - 模拟数据，与j前端一致
const rankings = ref<RankingItem[]>([]);

/**
 * 初始化排行榜数据
 * 与j前端 rankingList.vue 中的 data 数据结构完全一致
 */
function initRankings() {
  // 模拟数据，与j前端数据结构一致
  const mockData: RankingItem[] = [
    {
      title: '刘禹锡(财务部经理)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png',
      description: '那是一种内在的力量',
      owner: '分值',
      startAt: '10',
      progress: {
        value: 90
      }
    },
    {
      title: '李白(技术部主管)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/zOsKZmFRdUtvpqCImOVY.png',
      description: '希望是一切创造力的源泉',
      owner: '分值',
      startAt: '09',
      progress: {
        value: 54
      }
    },
    {
      title: '杜甫(市场部经理)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/dURIMkkrRFpPgTuzkwnB.png',
      description: '生命充满了意想不到的惊喜',
      owner: '分值',
      startAt: '08',
      progress: {
        value: 66
      }
    },
    {
      title: '白居易(人力资源部)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/sfjbOqnsXXJgNCjCzDBL.png',
      description: '城镇中的图书馆',
      owner: '分值',
      startAt: '07',
      progress: {
        value: 30
      }
    },
    {
      title: '王维(销售部)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/sfjbOqnsXXJgNCjCzDBL.png',
      description: '销售业绩优秀',
      owner: '分值',
      startAt: '06',
      progress: {
        value: 50
      }
    },
    {
      title: '孟浩然(产品部)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png',
      description: '产品设计专家',
      owner: '分值',
      startAt: '05',
      progress: {
        value: 40
      }
    },
    {
      title: '王昌龄(运营部)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/zOsKZmFRdUtvpqCImOVY.png',
      description: '运营数据分析',
      owner: '分值',
      startAt: '04',
      progress: {
        value: 35
      }
    },
    {
      title: '李商隐(客服部)',
      avatar: 'https://gw.alipayobjects.com/zos/rmsportal/dURIMkkrRFpPgTuzkwnB.png',
      description: '客户满意度最高',
      owner: '分值',
      startAt: '03',
      progress: {
        value: 80
      }
    }
  ];

  rankings.value = mockData.slice(0, props.pageSize);
}

/**
 * 头像加载失败处理
 */
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = 'https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png';
}

/**
 * 获取排名徽章样式
 */
function getRankBadgeStyle(index: number): { bg: string; color: string; border?: string } {
  // 前三名特殊样式
  if (index === 0) {
    return { bg: 'linear-gradient(135deg, #ffd700 0%, #ffb347 100%)', color: '#fff' };
  }
  if (index === 1) {
    return { bg: 'linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%)', color: '#fff' };
  }
  if (index === 2) {
    return { bg: 'linear-gradient(135deg, #cd7f32 0%, #b87333 100%)', color: '#fff' };
  }
  return { bg: '#f5f5f5', color: '#999' };
}

/**
 * 列表项点击
 */
function handleItemClick(item: RankingItem, index: number) {
  emit('itemClick', item, index);
}

/**
 * 更多操作
 */
function handleMore() {
  emit('more');
}

/**
 * 获取进度条颜色
 */
function getProgressColor(value: number): string {
  if (value >= 80) return '#52c41a';
  if (value >= 50) return '#1890ff';
  return '#ff4d4f';
}

onMounted(() => {
  // 模拟加载延迟，与j前端一致
  setTimeout(() => {
    innerLoading.value = false;
    initRankings();
  }, 1000);
});
</script>

<template>
  <div class="ranking-panel" :class="className">
    <NCard
      :bordered="false"
      :body-style="{ padding: '0' }"
      content-style="padding: 0;"
      style="border-radius: 8px; max-height: 420px; position: relative"
    >
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <NIcon :component="TrophyOutline" :size="18" class="title-icon" aria-hidden="true" />
            {{ title }}
          </span>
        </div>
      </template>

      <!-- 更多按钮 - 右上角绝对定位 -->
      <div
        v-if="showMoreButton"
        class="more-button"
        role="button"
        tabindex="0"
        @click="handleMore"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NButton text>
          <NIcon :component="EllipsisHorizontalOutline" :size="26" aria-hidden="true" />
        </NButton>
      </div>

      <NSpin :show="innerLoading">
        <div class="ranking-content">
          <NEmpty v-if="!innerLoading && rankings.length === 0" description="暂无排行数据" />

          <NList v-if="!innerLoading && rankings.length > 0" hoverable clickable>
            <NListItem
              v-for="(item, index) in rankings"
              :key="index"
              class="ranking-list-item"
              @click="handleItemClick(item, index)"
            >
              <!-- 排名徽章 -->
              <div
                class="rank-badge"
                :style="{
                  background: getRankBadgeStyle(index).bg,
                  color: getRankBadgeStyle(index).color
                }"
              >
                <span v-if="index < 3">
                  <NIcon v-if="index === 0" :component="TrophyOutline" :size="14" aria-hidden="true" />
                  <NIcon v-else :component="MedalOutline" :size="14" aria-hidden="true" />
                </span>
                <span v-else>{{ index + 1 }}</span>
              </div>

              <!-- 头像 -->
              <NAvatar
                :size="48"
                :src="item.avatar"
                round
                class="user-avatar"
                fallback-src="https://gw.alipayobjects.com/zos/rmsportal/WdGqmHpayyMjiEhcKoVE.png"
              />

              <!-- 用户信息 -->
              <NThing class="ranking-thing">
                <template #avatar>
                  <!-- 空头像，由NAvatar替代 -->
                </template>
                <template #header>
                  <span class="user-title">{{ item.title }}</span>
                </template>
                <template #description>
                  <span class="user-description">{{ item.description || '' }}</span>
                </template>
              </NThing>

              <!-- 分值区域 -->
              <div class="score-section">
                <div class="score-label">{{ item.owner }}</div>
                <div class="score-value">{{ item.startAt }}</div>
                <!-- 进度条 -->
                <NProgress
                  v-if="item.progress"
                  type="line"
                  :percentage="item.progress.value"
                  :color="getProgressColor(item.progress.value)"
                  rail-color="#f0f0f0"
                  :height="4"
                  :show-indicator="false"
                  class="score-progress"
                />
              </div>
            </NListItem>
          </NList>

          <!-- 空状态占位 -->
          <div v-if="!innerLoading && rankings.length === 0" class="empty-placeholder" />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.ranking-panel {
  width: 100%;
  position: relative;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-icon {
  color: #ffd700;
}

/* 更多按钮 - 右上角绝对定位，与j前端一致 */
.more-button {
  position: absolute;
  right: 21px;
  top: 20px;
  color: var(--text-4);
  cursor: pointer;
  z-index: 10;
  transition: color 0.2s;
}

.more-button:hover {
  color: var(--text-2);
}

.ranking-content {
  padding: 0;
  max-height: 350px;
  overflow-y: auto;
}

/* 列表项样式 - 与j前端 ant-list-lg 一致 */
:deep(.n-list-item) {
  padding: 16.9px 20px;
  border-bottom: 1px solid #f5f5f5;
  transition: background-color 0.2s;
}

:deep(.n-list-item:last-child) {
  border-bottom: none;
}

:deep(.n-list-item:hover) {
  background-color: var(--hover-bg-color);
}

/* 排名徽章 */
.rank-badge {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
  margin-right: 12px;
}

/* 用户头像 - 与j前端 ant-avatar-lg 一致 */
.user-avatar {
  flex-shrink: 0;
  border: 2px solid var(--line-color);
}

/* 列表项内容布局 */
.ranking-thing {
  flex: 1;
  min-width: 0;
}

.user-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.user-description {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}

/* 分值区域 */
.score-section {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-width: 70px;
  gap: 4px;
}

.score-label {
  font-size: 12px;
  color: rgba(0, 0, 0, 0.45);
}

.score-value {
  font-size: 18px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  line-height: 1;
}

.score-progress {
  width: 60px;
}

.empty-placeholder {
  height: 200px;
}

/* 滚动条样式 */
.ranking-content::-webkit-scrollbar {
  width: 6px;
}

.ranking-content::-webkit-scrollbar-track {
  background: var(--hover-bg-color);
  border-radius: 3px;
}

.ranking-content::-webkit-scrollbar-thumb {
  background: #dcdfe6;
  border-radius: 3px;
}

.ranking-content::-webkit-scrollbar-thumb:hover {
  background: #c0c4cc;
}

/* 响应式适配 */
@media (max-width: 768px) {
  .score-section {
    min-width: 50px;
  }

  .score-value {
    font-size: 16px;
  }
}
</style>
