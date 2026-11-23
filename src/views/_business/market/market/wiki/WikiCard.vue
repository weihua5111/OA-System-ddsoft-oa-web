<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NIcon, NTag, useMessage } from 'naive-ui';
import { CreateOutline, EyeOutline, PersonOutline } from '@vicons/ionicons5';

interface WikiEntry {
  id: string | number;
  entryTitle: string;
  entryContent: string;
  categoryName?: string;
  categoryId?: string;
  viewCount: number;
  editCount: number;
  contributorCount: number;
  tags?: string[];
  createTime: string;
  updateTime: string;
  creatorName?: string;
  creatorAvatar?: string;
}

interface Props {
  entry: WikiEntry;
}

interface Emits {
  (e: 'click', entry: WikiEntry): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const router = useRouter();
const message = useMessage();

const liked = ref(false);
const favorited = ref(false);

const summary = computed(() => {
  const content = props.entry.entryContent || '';
  return content.length > 80 ? `${content.substring(0, 80)}...` : content;
});

const formatCount = (count: number) => {
  if (count >= 10000) {
    return `${(count / 10000).toFixed(1)}万`;
  }
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}k`;
  }
  return count.toString();
};

const formatDate = (date: string) => {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return '今天';
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  if (days < 30) return `${Math.floor(days / 7)}周前`;
  return date.split(' ')[0];
};

const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1);
};

const handleClick = () => {
  emit('click', props.entry);
};

const goToView = () => {
  router.push(`/market/wiki/detail/${props.entry.id}`);
};

const goToEdit = () => {
  router.push(`/market/wiki/edit/${props.entry.id}`);
};

const handleLike = () => {
  liked.value = !liked.value;
  message.success(liked.value ? '点赞成功' : '取消点赞');
};

const handleFavorite = () => {
  favorited.value = !favorited.value;
  message.success(favorited.value ? '收藏成功' : '取消收藏');
};
</script>

<template>
  <div
    class="wiki-card"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <!-- 卡片头部 -->
    <div class="card-header">
      <NTag :bordered="false" type="info" size="small">
        {{ entry.categoryName || '未分类' }}
      </NTag>
      <div class="card-actions">
        <NButton text size="small" @click.stop="handleLike">
          <NIcon size="18" :color="liked ? '#d03050' : '#999'" aria-hidden="true">
            <HeartOutline v-if="!liked" />
            <Heart v-else />
          </NIcon>
        </NButton>
        <NButton text size="small" @click.stop="handleFavorite">
          <NIcon size="18" :color="favorited ? '#667eea' : '#999'" aria-hidden="true">
            <BookmarkOutline v-if="!favorited" />
            <Bookmark v-else />
          </NIcon>
        </NButton>
      </div>
    </div>

    <!-- 卡片标题 -->
    <h3 class="card-title">{{ entry.entryTitle }}</h3>

    <!-- 卡片摘要 -->
    <p class="card-summary">{{ summary }}</p>

    <!-- 标签 -->
    <div v-if="entry.tags?.length" class="card-tags">
      <NTag v-for="tag in entry.tags.slice(0, 3)" :key="tag" size="small" :bordered="false" type="warning">
        {{ tag }}
      </NTag>
    </div>

    <!-- 卡片统计 -->
    <div class="card-stats">
      <div class="stat-item">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
        </NIcon>
        <span>{{ formatCount(entry.viewCount) }}</span>
      </div>
      <div class="stat-item">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><CreateOutline /></NIcon>
        </NIcon>
        <span>{{ entry.editCount }}次</span>
      </div>
      <div class="stat-item">
        <NIcon size="14" color="#999" aria-hidden="true">
          <NIcon aria-hidden="true"><PersonOutline /></NIcon>
        </NIcon>
        <span>{{ entry.contributorCount }}人</span>
      </div>
    </div>

    <!-- 卡片底部 -->
    <div class="card-footer">
      <div class="creator">
        <NAvatar size="small" :src="entry.creatorAvatar" round>
          {{ getAvatarText(entry.creatorName) }}
        </NAvatar>
        <span>{{ entry.creatorName || '匿名' }}</span>
      </div>
      <span class="update-time">{{ formatDate(entry.updateTime) }}</span>
    </div>

    <!-- 操作按钮 -->
    <div class="action-buttons">
      <NButton size="small" type="primary" @click.stop="goToView">查看全文</NButton>
      <NButton size="small" @click.stop="goToEdit">编辑词条</NButton>
    </div>
  </div>
</template>

<style scoped>
.wiki-card {
  background: var(--hover-bg-color);
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
  position: relative;
}

.wiki-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.3s;
}

.wiki-card:hover .card-actions {
  opacity: 1;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-summary {
  font-size: 13px;
  color: var(--text-2);
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 40px;
}

.card-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.card-stats {
  display: flex;
  gap: 16px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.creator {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.update-time {
  font-size: 12px;
  color: var(--text-3);
}

.action-buttons {
  position: absolute;
  bottom: 16px;
  right: 16px;
  display: flex;
  gap: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.wiki-card:hover .action-buttons {
  opacity: 1;
}
</style>
