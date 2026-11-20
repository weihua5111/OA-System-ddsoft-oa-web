<script setup lang="ts">
import { computed, ref } from 'vue';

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

const computedTitle = '绩效排行榜';

const timeRange = ref('week');

// 内置更多点击处理
// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

const topThree = ref([
  {
    id: 1,
    name: '张明',
    department: '技术研发部',
    score: 98,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23ffd700"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">1</text></svg>'
  },
  {
    id: 2,
    name: '李华',
    department: '市场营销部',
    score: 95,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23c0c0c0"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">2</text></svg>'
  },
  {
    id: 3,
    name: '王芳',
    department: '人力资源部',
    score: 92,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23cd7f32"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">3</text></svg>'
  }
]);

const rankList = ref([
  {
    id: 4,
    name: '刘强',
    department: '财务部',
    score: 89,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23667eea"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">刘</text></svg>'
  },
  {
    id: 5,
    name: '陈静',
    department: '技术研发部',
    score: 87,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23e6a23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">陈</text></svg>'
  },
  {
    id: 6,
    name: '赵伟',
    department: '产品部',
    score: 85,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23f56c6c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">赵</text></svg>'
  },
  {
    id: 7,
    name: '周敏',
    department: '市场营销部',
    score: 82,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">周</text></svg>'
  },
  {
    id: 8,
    name: '吴涛',
    department: '技术研发部',
    score: 80,
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2309c3fc"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">吴</text></svg>'
  }
]);

const maxScore = computed(() => {
  const allScores = [...topThree.value, ...rankList.value].map(item => item.score);
  return Math.max(...allScores);
});
</script>

<template>
  <div class="ranking-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || computedTitle }}</span>
      <div class="header-right">
        <ElRadioGroup v-model="timeRange" size="small" class="time-selector">
          <ElRadioButton value="day">日</ElRadioButton>
          <ElRadioButton value="week">周</ElRadioButton>
          <ElRadioButton value="month">月</ElRadioButton>
        </ElRadioGroup>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="top-three">
        <div v-for="(item, index) in topThree" :key="item.id" class="top-item" :class="'rank-' + (index + 1)">
          <div class="rank-badge">
            <svg
              v-if="index === 0"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="#ffd700"
              stroke="#ffd700"
              stroke-width="2"
            >
              <polygon
                points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
              />
            </svg>
            <span v-else class="rank-number">{{ index + 1 }}</span>
          </div>
          <div class="item-avatar">
            <img :src="item.avatar" :alt="item.name" />
          </div>
          <div class="item-info">
            <div class="item-name">{{ item.name }}</div>
            <div class="item-dept">{{ item.department }}</div>
          </div>
          <div class="item-score">
            <span class="score-value">{{ item.score }}</span>
            <span class="score-unit">{{ unit }}</span>
          </div>
        </div>
      </div>

      <div class="rank-list">
        <div v-for="(item, index) in rankList" :key="item.id" class="rank-item">
          <div class="item-rank">
            <span class="rank-num">{{ index + 4 }}</span>
          </div>
          <div class="item-avatar small">
            <img :src="item.avatar" :alt="item.name" />
          </div>
          <div class="item-info">
            <div class="item-name">{{ item.name }}</div>
            <div class="item-dept">{{ item.department }}</div>
          </div>
          <div class="item-progress">
            <ElProgress :percentage="(item.score / maxScore) * 100" :show-text="false" :stroke-width="6" />
          </div>
          <div class="item-score">
            <span class="score-value">{{ item.score }}</span>
          </div>
        </div>
      </div>

      <div class="view-more">
        <ElButton type="primary" text>查看完整排行榜</ElButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.ranking-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.time-selector {
  :deep(.el-radio-button__inner) {
    padding: 5px 12px;
  }
}

.panel-content {
  padding: 16px;
}

.top-three {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 20px;
  padding: 0 8px;
}

.top-item {
  flex: 1;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8eb 100%);
  padding: 16px 12px;
  text-align: center;
  position: relative;
  max-width: 160px;

  &.rank-1 {
    background: linear-gradient(135deg, #fff9e6 0%, #ffe58f 100%);
    order: 2;
    margin-top: -16px;
    padding-top: 28px;

    .rank-badge {
      position: absolute;
      top: -12px;
      left: 50%;
      transform: translateX(-50%);
    }
  }

  &.rank-2 {
    order: 1;
  }

  &.rank-3 {
    order: 3;
  }
}

.rank-badge {
  display: flex;
  align-items: center;
  justify-content: center;
}

.rank-number {
  width: 24px;
  height: 24px;
  background: #d9d9d9;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}

.item-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  overflow: hidden;
  margin: 0 auto 8px;
  border: 3px solid #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);

  &.small {
    width: 36px;
    height: 36px;
    border: none;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.item-info {
  margin-bottom: 8px;
}

.item-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}

.item-dept {
  font-size: 11px;
  color: #999;
}

.item-score {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 2px;

  .score-value {
    font-size: 20px;
    font-weight: 700;
    color: #1890ff;
  }

  .score-unit {
    font-size: 12px;
    color: #999;
  }
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rank-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  gap: 12px;
}

.item-rank {
  width: 24px;
  text-align: center;
}

.rank-num {
  font-size: 14px;
  font-weight: 600;
  color: #666;
}

.item-progress {
  flex: 1;

  :deep(.el-progress-bar__outer) {
    background: #e8e8e8;
  }
}

.view-more {
  text-align: center;
  margin-top: 16px;
}
</style>
