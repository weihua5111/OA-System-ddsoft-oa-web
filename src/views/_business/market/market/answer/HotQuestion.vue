<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { FlameOutline } from '@vicons/ionicons5';

interface Question {
  id: string | number;
  questionTitle: string;
  answerCount?: number;
  readCount?: number;
  likeCount?: number;
}

const props = withDefaults(
  defineProps<{
    questionList: Question[];
    maxCount?: number;
  }>(),
  {
    maxCount: 10
  }
);

const emit = defineEmits(['item-click']);
const router = useRouter();

const displayList = computed(() => {
  return props.questionList.slice(0, props.maxCount);
});

// 计算热度指数
const getHotIndex = (item: Question): number => {
  const readCount = item.readCount || 0;
  const answerCount = item.answerCount || 0;
  const likeCount = item.likeCount || 0;
  return Math.floor((readCount * 0.3 + answerCount * 5 + likeCount * 3) / 100);
};

// 点击问题
const handleItemClick = (item: Question) => {
  emit('item-click', item);
  router.push(`/market/answer/detail/${item.id}`);
};
</script>

<template>
  <div class="hot-question">
    <!-- 排行榜头部 -->
    <div class="ranking-header">
      <NIcon size="20" color="#f0a020" aria-hidden="true">
        <NIcon aria-hidden="true"><FlameOutline /></NIcon>
      </NIcon>
      <span>热门问题排行榜</span>
    </div>

    <!-- 问题列表 -->
    <div class="ranking-list">
      <div
        v-for="(item, index) in displayList"
        :key="item.id"
        class="ranking-item"
        role="button"
        tabindex="0"
        @click="handleItemClick(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="rank-number" :class="[{ top: index < 3 }]">
          {{ index + 1 }}
        </div>
        <div class="rank-content">
          <div class="rank-title">{{ item.questionTitle }}</div>
          <div class="rank-meta">
            <span class="meta-item">
              <NIcon size="12" aria-hidden="true">
                <Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" />
              </NIcon>
              {{ item.answerCount || 0 }} 回答
            </span>
            <span class="meta-item hot-index">
              <NIcon size="12" aria-hidden="true">
                <NIcon aria-hidden="true"><FlameOutline /></NIcon>
              </NIcon>
              热度 {{ getHotIndex(item) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hot-question {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
}

.ranking-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.ranking-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.ranking-item:hover {
  background: var(--surface-bg-color);
}

.rank-number {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #e6e7eb;
  color: var(--text-2);
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.rank-number.top {
  background: linear-gradient(135deg, #f0a020 0%, #f76161 100%);
  color: #fff;
}

.rank-content {
  flex: 1;
  min-width: 0;
}

.rank-title {
  font-size: 14px;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-item.hot-index {
  color: #f0a020;
}
</style>
