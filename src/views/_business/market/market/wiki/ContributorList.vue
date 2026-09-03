<template>
  <div class="contributor-list">
    <div class="contributor-grid">
      <div
        v-for="contributor in contributors"
        :key="contributor.id"
        class="contributor-item"
        :class="{ 'top-three': contributor.rank <= 3 }"
      >
        <!-- 排名 -->
        <div class="rank-badge" :class="getRankClass(contributor.rank)">
          <n-icon v-if="contributor.rank === 1" size="20" aria-hidden="true"><medal-rank-1 /></n-icon>
          <n-icon v-else-if="contributor.rank === 2" size="20" aria-hidden="true"><medal-rank-2 /></n-icon>
          <n-icon v-else-if="contributor.rank === 3" size="20" aria-hidden="true"><medal-rank-3 /></n-icon>
          <span v-else>{{ contributor.rank }}</span>
        </div>

        <!-- 头像 -->
        <n-avatar
          class="contributor-avatar"
          :src="contributor.avatar"
          :size="56"
          round
        >
          {{ getAvatarText(contributor.name) }}
        </n-avatar>

        <!-- 信息 -->
        <div class="contributor-info">
          <div class="contributor-name">{{ contributor.name }}</div>
          <div class="contributor-stats">
            <span class="stat-item">
              <n-icon size="12" aria-hidden="true"><NIcon aria-hidden="true"><DocumentTextOutline /></NIcon></n-icon>
              {{ contributor.entryCount }}词条
            </span>
            <span class="stat-item">
              <n-icon size="12" aria-hidden="true"><NIcon aria-hidden="true"><CreateOutline /></NIcon></n-icon>
              {{ contributor.editCount }}次编辑
            </span>
          </div>
        </div>

        <!-- 进度条 -->
        <div class="contributor-progress" v-if="contributor.rank <= 3">
          <div
            class="progress-bar"
            :style="{ width: getProgressWidth(contributor.entryCount) }"
          />
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <n-empty v-if="contributors.length === 0" description="暂无贡献者数据" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { NIcon, NAvatar, NEmpty } from 'naive-ui';
import {
  CreateOutline,
  DocumentTextOutline
} from '@vicons/ionicons5';;;
import { Medal as medal-rank-1, Medal as medal-rank-2, Medal as medal-rank-3 } from '@vicons/ionicons5';

interface Contributor {
  id: string | number;
  name: string;
  avatar?: string;
  entryCount: number;
  editCount: number;
  rank: number;
}

interface Props {
  contributors: Contributor[];
}

const props = defineProps<Props>();

const maxEntryCount = computed(() => {
  if (props.contributors.length === 0) return 100;
  return Math.max(...props.contributors.map(c => c.entryCount));
});

const getRankClass = (rank: number) => {
  if (rank === 1) return 'rank-gold';
  if (rank === 2) return 'rank-silver';
  if (rank === 3) return 'rank-bronze';
  return '';
};

const getProgressWidth = (entryCount: number) => {
  const percentage = (entryCount / maxEntryCount.value) * 100;
  return `${percentage}%`;
};

const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1);
};
</script>

<style scoped>
.contributor-list {
  padding: 8px 0;
}

.contributor-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.contributor-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 16px;
  background: #f9fafb;
  border-radius: 12px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  position: relative;
}

.contributor-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
}

.contributor-item.top-three {
  background: linear-gradient(135deg, #f8f9ff 0%, #f0f2ff 100%);
}

.rank-badge {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  background: #999;
}

.rank-badge.rank-gold {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
  box-shadow: 0 4px 12px rgba(255, 215, 0, 0.4);
}

.rank-badge.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%);
  box-shadow: 0 4px 12px rgba(192, 192, 192, 0.4);
}

.rank-badge.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #b87333 100%);
  box-shadow: 0 4px 12px rgba(205, 127, 50, 0.4);
}

.contributor-avatar {
  margin-top: 8px;
  border: 3px solid #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.contributor-info {
  text-align: center;
  margin-top: 12px;
}

.contributor-name {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin-bottom: 6px;
}

.contributor-stats {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #666;
}

.contributor-progress {
  width: 100%;
  height: 4px;
  background: var(--hover-bg-color);
  border-radius: 2px;
  margin-top: 12px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
  border-radius: 2px;
  transition: width 0.5s ease;
}

@media (max-width: 1200px) {
  .contributor-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .contributor-grid {
    grid-template-columns: 1fr;
  }
}
</style>
