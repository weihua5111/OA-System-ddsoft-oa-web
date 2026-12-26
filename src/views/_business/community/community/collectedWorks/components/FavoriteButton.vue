<script setup lang="ts">
/**
 * 收藏按钮组件
 * 支持收藏/取消收藏作品，带动画效果
 * @author chenweihua
 */
import { ref } from 'vue';
import { fetchWorkFavorite } from '@/service/api/community';

const props = withDefaults(defineProps<Props>(), {
  favorited: false,
  count: 0,
  displayType: 'button',
  showCount: true
});

const emit = defineEmits<{
  (e: 'update:favorited', value: boolean): void;
  (e: 'update:count', value: number): void;
  (e: 'change', result: { favorited: boolean; count: number }): void;
}>();

defineOptions({ name: 'FavoriteButton' });

interface Props {
  /** 作品ID */
  workId: string | number;
  /** 是否已收藏 */
  favorited?: boolean;
  /** 收藏数量 */
  count?: number;
  /** 按钮样式：button-显示为按钮，icon-显示为图标 */
  displayType?: 'button' | 'icon';
  /** 是否显示数量 */
  showCount?: boolean;
}

const loading = ref(false);
const localFavorited = ref(props.favorited);
const localCount = ref(props.count);

async function handleClick(e: Event) {
  e.stopPropagation();
  if (loading.value) return;

  loading.value = true;
  try {
    const { data, error } = await fetchWorkFavorite(props.workId);
    if (error || !data) throw error ?? new Error('收藏操作失败');
    const result = data;
    localFavorited.value = result.favorited;
    localCount.value = result.collectCount;

    emit('update:favorited', result.favorited);
    emit('update:count', result.collectCount);
    emit('change', { favorited: result.favorited, count: result.collectCount });

    window.$message.success(result.favorited ? '收藏成功' : '取消收藏成功');
  } catch {
    window.$message.error('操作失败');
  } finally {
    loading.value = false;
  }
}

function formatCount(num: number): string {
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}万`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}k`;
  }
  return num.toString();
}
</script>

<template>
  <!-- 按钮样式 -->
  <NButton
    v-if="displayType === 'button'"
    :type="localFavorited ? 'warning' : 'default'"
    :loading="loading"
    @click="handleClick"
  >
    <template #icon>
      <icon-park-outline-like :theme="localFavorited ? 'filled' : 'outline'" />
    </template>
    <template v-if="showCount">
      {{ localFavorited ? '已收藏' : '收藏' }}
      <span class="count">{{ formatCount(localCount) }}</span>
    </template>
    <template v-else>
      {{ localFavorited ? '已收藏' : '收藏' }}
    </template>
  </NButton>

  <!-- 图标样式 -->
  <NTooltip v-else trigger="hover">
    <template #trigger>
      <NButton text :type="localFavorited ? 'warning' : 'default'" :loading="loading" @click="handleClick">
        <template #icon>
          <icon-park-outline-like :theme="localFavorited ? 'filled' : 'outline'" />
        </template>
        <template v-if="showCount">
          <span class="icon-count">{{ formatCount(localCount) }}</span>
        </template>
      </NButton>
    </template>
    {{ localFavorited ? '取消收藏' : '收藏作品' }}
  </NTooltip>
</template>

<style scoped>
.count {
  margin-left: 4px;
  font-size: 12px;
  opacity: 0.8;
}

.icon-count {
  margin-left: 4px;
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
