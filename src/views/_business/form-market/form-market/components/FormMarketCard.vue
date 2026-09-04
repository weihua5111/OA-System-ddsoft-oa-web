<template>
  <n-card hoverable class="form-market-card" @click="handleClick">
    <div class="card-cover">
      <img v-if="form.coverImage" :src="form.coverImage" :alt="form.formName" />
      <n-icon v-else size="48" class="default-icon" aria-hidden="true"><Apps /></n-icon>

      <!-- 市场属性标签 -->
      <div class="card-tags">
        <n-tag v-if="form.isFree" type="success" size="small">免费</n-tag>
        <n-tag v-else type="warning" size="small">付费</n-tag>
        <n-tag v-if="form.canTry && form.canTry > 0" type="info" size="small">
          试用 {{ form.canTry }} 天
        </n-tag>
        <n-tag v-if="form.recommend === '1'" type="warning" size="small">推荐</n-tag>
        <n-tag v-if="form.boutique === '1'" type="info" size="small">精品</n-tag>
        <n-tag v-if="form.selected === '1'" type="error" size="small">精选</n-tag>
        <n-tag v-if="form.justIn === '1'" type="success" size="small">新</n-tag>
        <n-tag v-if="form.useMost === '1'" type="warning" size="small">热</n-tag>
      </div>

      <!-- 收藏按钮 -->
      <div class="favorite-btn" @click.stop="handleFavorite" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <n-icon :size="20" :class="{ 'is-favorited': form.isFavorited }" aria-hidden="true">
          <Heart v-if="form.isFavorited" />
          <HeartOutline v-else />
        </n-icon>
      </div>

      <!-- 评分角标 -->
      <div v-if="form.score && form.score > 0" class="card-score">
        <n-icon size="14" aria-hidden="true"><Star /></n-icon>
        {{ formatScore(form.score) }}
      </div>
    </div>

    <div class="card-content">
      <n-text strong class="form-name" :ellipsis="{ tooltip: true }">
        {{ form.formName }}
      </n-text>
      <n-text depth="3" class="form-desc" :ellipsis="{ tooltip: true, lineClamp: 2 }">
        {{ form.description || form.introduce || '暂无描述' }}
      </n-text>
      <div class="card-meta">
        <n-text depth="3" style="font-size: 12px">
          <n-icon aria-hidden="true"><EyeOutline /></n-icon>
          {{ form.viewCount || 0 }}
        </n-text>
        <n-text depth="3" style="font-size: 12px">
          <n-icon aria-hidden="true"><ReorderTwoOutline /></n-icon>
          {{ form.useCount || 0 }}
        </n-text>
        <n-text depth="3" style="font-size: 12px">
          <n-icon aria-hidden="true"><HeartOutline /></n-icon>
          {{ form.favoriteCount || 0 }}
        </n-text>
      </div>
    </div>

    <template #action>
      <n-space justify="space-between" align="center">
        <n-text strong :type="form.isFree ? 'success' : 'warning'" style="font-size: 14px">
          {{ form.isFree ? '免费' : `¥${formatPrice(form.price)}` }}
        </n-text>
        <n-space :size="4" align="center">
          <n-tag v-if="form.pricingTime === '1'" size="tiny" type="info">每年</n-tag>
          <n-button type="primary" size="small" @click.stop="handleUse">立即使用</n-button>
        </n-space>
      </n-space>
    </template>
  </n-card>
</template>

<script setup lang="ts">
import { EyeOutline, ReorderTwoOutline, Heart, HeartOutline, Star, Apps } from '@vicons/ionicons5';
import { useMessage } from 'naive-ui';

import {
  favoriteFormMarket,
  unfavoriteFormMarket,
  useFormFromMarket
} from '@/service/api/onlineform/formMarket';
import type { FormMarketVo } from '@/service/api/onlineform/formMarket';

interface Props {
  form: FormMarketVo;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'click', form: FormMarketVo): void;
  (e: 'use', form: FormMarketVo): void;
  (e: 'favorite', form: FormMarketVo): void;
}>();

const message = useMessage();

function handleClick() {
  emit('click', props.form);
}

async function handleFavorite() {
  try {
    if (props.form.isFavorited) {
      await unfavoriteFormMarket(props.form.id);
      props.form.isFavorited = false;
      props.form.favoriteCount = Math.max(0, (props.form.favoriteCount || 0) - 1);
      message.success('已取消收藏');
    } else {
      await favoriteFormMarket(props.form.id);
      props.form.isFavorited = true;
      props.form.favoriteCount = (props.form.favoriteCount || 0) + 1;
      message.success('已收藏');
    }
    emit('favorite', props.form);
  } catch {
    message.error('操作失败');
  }
}

async function handleUse() {
  try {
    const newFormId = await useFormFromMarket(props.form.id);
    message.success(`已创建副本: ${newFormId}`);
    emit('use', props.form);
  } catch {
    message.error('使用失败');
  }
}

const formatScore = (score?: number) => {
  return (score || 5.0).toFixed(1);
};

const formatPrice = (price?: number) => {
  if (price == null) return '0.00';
  return price.toFixed(2);
};
</script>

<style scoped>
.form-market-card {
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.form-market-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.card-cover {
  position: relative;
  height: 140px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.default-icon {
  color: rgba(255, 255, 255, 0.8);
}

.card-tags {
  position: absolute;
  top: 8px;
  left: 8px;
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  max-width: 70%;
}

.favorite-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 32px;
  height: 32px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s;
}

.favorite-btn:hover {
  transform: scale(1.1);
}

.favorite-btn .is-favorited {
  color: #f44336;
}

.card-score {
  position: absolute;
  bottom: 8px;
  right: 8px;
  padding: 2px 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #ffd700;
  border-radius: 12px;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 2px;
}

.card-content {
  padding: 12px 0;
}

.form-name {
  display: block;
  font-size: 16px;
  margin-bottom: 8px;
}

.form-desc {
  display: block;
  font-size: 12px;
  min-height: 32px;
  margin-bottom: 8px;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>