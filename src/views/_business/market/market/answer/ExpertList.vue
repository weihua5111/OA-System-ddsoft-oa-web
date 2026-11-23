<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NEmpty, NIcon } from 'naive-ui';
import { Icon } from '@iconify/vue';

interface Expert {
  id: string | number;
  userName: string;
  userPhoto?: string;
  domain?: string;
  answerCount?: number;
  acceptedRate?: number;
}

const props = withDefaults(
  defineProps<{
    experts: Expert[];
    maxCount?: number;
    compact?: boolean;
  }>(),
  {
    maxCount: 10,
    compact: false
  }
);

const emit = defineEmits(['expert-click']);
const router = useRouter();

const displayList = computed(() => {
  return props.experts.slice(0, props.maxCount);
});

// 获取头像文字
const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};

// 点击专家
const handleExpertClick = (expert: Expert) => {
  emit('expert-click', expert);
};
</script>

<template>
  <div class="expert-list" :class="{ compact: compact }">
    <div
      v-for="(expert, index) in displayList"
      :key="expert.id"
      class="expert-card"
      :class="[{ 'card-horizontal': !compact }]"
      role="button"
      tabindex="0"
      @click="handleExpertClick(expert)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="expert-avatar">
        <NAvatar :size="compact ? 40 : 56" round :src="expert.userPhoto">
          {{ getAvatarText(expert.userName) }}
        </NAvatar>
        <div v-if="index < 3" class="expert-badge">
          <NIcon size="12" color="#fff" aria-hidden="true"><Icon icon="ion:-star" aria-hidden="true" /></NIcon>
        </div>
      </div>
      <div class="expert-info">
        <div class="expert-name">{{ expert.userName }}</div>
        <div v-if="expert.domain && !compact" class="expert-domain">
          {{ expert.domain }}
        </div>
        <div class="expert-stats">
          <span class="stat-item">
            <NIcon size="12" aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></NIcon>
            {{ expert.answerCount || 0 }}
          </span>
          <span class="stat-item acceptance">采纳率 {{ expert.acceptedRate || 0 }}%</span>
        </div>
      </div>
    </div>

    <NEmpty v-if="displayList.length === 0" description="暂无问答达人" size="small" />
  </div>
</template>

<style scoped>
.expert-list {
  padding: 8px 0;
}

.expert-list.compact .expert-card {
  padding: 8px;
}

.expert-card {
  display: flex;
  align-items: center;
  gap: 12px;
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
  margin-bottom: 8px;
}

.expert-card:hover {
  background: var(--surface-bg-color);
}

.expert-card:last-child {
  margin-bottom: 0;
}

.card-horizontal {
  flex-direction: row;
}

.expert-avatar {
  position: relative;
  flex-shrink: 0;
}

.expert-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  width: 18px;
  height: 18px;
  background: linear-gradient(135deg, #f0a020 0%, #f76161 100%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.expert-info {
  flex: 1;
  min-width: 0;
}

.expert-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 2px;
}

.expert-domain {
  font-size: 12px;
  color: #667eea;
  margin-bottom: 4px;
}

.expert-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stat-item.acceptance {
  color: #18a058;
}
</style>
