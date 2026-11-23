<script setup lang="ts">
import { useMessage } from 'naive-ui';
import { Apps, EyeOutline, Heart, HeartOutline, ReorderTwoOutline, Star } from '@vicons/ionicons5';
import { favoriteFormMarket, unfavoriteFormMarket, useFormFromMarket } from '@/service/api/onlineform/formMarket';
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

<template>
  <NCard hoverable class="form-market-card" @click="handleClick">
    <div class="card-cover">
      <img v-if="form.coverImage" :src="form.coverImage" :alt="form.formName" />
      <NIcon v-else size="48" class="default-icon" aria-hidden="true"><Apps /></NIcon>

      <!-- 市场属性标签 -->
      <div class="card-tags">
        <NTag v-if="form.isFree" type="success" size="small">免费</NTag>
        <NTag v-else type="warning" size="small">付费</NTag>
        <NTag v-if="form.canTry && form.canTry > 0" type="info" size="small">试用 {{ form.canTry }} 天</NTag>
        <NTag v-if="form.recommend === '1'" type="warning" size="small">推荐</NTag>
        <NTag v-if="form.boutique === '1'" type="info" size="small">精品</NTag>
        <NTag v-if="form.selected === '1'" type="error" size="small">精选</NTag>
        <NTag v-if="form.justIn === '1'" type="success" size="small">新</NTag>
        <NTag v-if="form.useMost === '1'" type="warning" size="small">热</NTag>
      </div>

      <!-- 收藏按钮 -->
      <div
        class="favorite-btn"
        role="button"
        tabindex="0"
        @click.stop="handleFavorite"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <NIcon :size="20" :class="{ 'is-favorited': form.isFavorited }" aria-hidden="true">
          <Heart v-if="form.isFavorited" />
          <HeartOutline v-else />
        </NIcon>
      </div>

      <!-- 评分角标 -->
      <div v-if="form.score && form.score > 0" class="card-score">
        <NIcon size="14" aria-hidden="true"><Star /></NIcon>
        {{ formatScore(form.score) }}
      </div>
    </div>

    <div class="card-content">
      <NText strong class="form-name" :ellipsis="{ tooltip: true }">
        {{ form.formName }}
      </NText>
      <NText depth="3" class="form-desc" :ellipsis="{ tooltip: true, lineClamp: 2 }">
        {{ form.description || form.introduce || '暂无描述' }}
      </NText>
      <div class="card-meta">
        <NText depth="3" style="font-size: 12px">
          <NIcon aria-hidden="true"><EyeOutline /></NIcon>
          {{ form.viewCount || 0 }}
        </NText>
        <NText depth="3" style="font-size: 12px">
          <NIcon aria-hidden="true"><ReorderTwoOutline /></NIcon>
          {{ form.useCount || 0 }}
        </NText>
        <NText depth="3" style="font-size: 12px">
          <NIcon aria-hidden="true"><HeartOutline /></NIcon>
          {{ form.favoriteCount || 0 }}
        </NText>
      </div>
    </div>

    <template #action>
      <NSpace justify="space-between" align="center">
        <NText strong :type="form.isFree ? 'success' : 'warning'" style="font-size: 14px">
          {{ form.isFree ? '免费' : `¥${formatPrice(form.price)}` }}
        </NText>
        <NSpace :size="4" align="center">
          <NTag v-if="form.pricingTime === '1'" size="tiny" type="info">每年</NTag>
          <NButton type="primary" size="small" @click.stop="handleUse">立即使用</NButton>
        </NSpace>
      </NSpace>
    </template>
  </NCard>
</template>

<style scoped>
.form-market-card {
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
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
