<script setup lang="ts">
/**
 * InfoBanner - 信息平台轮播组件
 * 展示 banner 文章（bannerFlag=1 且时间倒序），点击跳详情
 */
import { useRouter } from 'vue-router';
import type { InfoArticle } from '@/service/api/info/types';
import { activateByKeyboard, resolveMediaUrl, stripHtml } from '@/utils/info';

defineProps<Props>();

defineOptions({ name: 'InfoBanner' });

/** 组件入参 */
interface Props {
  /** 轮播文章列表 */
  list: InfoArticle[];
}

const router = useRouter();

/** 跳转文章详情 */
function goDetail(id: string) {
  router.push(`/info/news/detail/${id}`);
}

/** 取卡片背景：文章配了封面图就铺封面图，没配才用渐变底色（下方 .banner-mask 负责压暗保证标题可读） */
function cardStyle(item: InfoArticle) {
  const cover = resolveMediaUrl(item.image);
  if (!cover) return { background: 'linear-gradient(135deg, #2b5de9, #7b68ee)' };
  return {
    backgroundImage: `url(${cover})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center'
  };
}
</script>

<template>
  <NCarousel v-if="list.length" autoplay :interval="5000" draggable class="info-banner">
    <div
      v-for="item in list"
      :key="item.id"
      class="banner-item"
      :style="cardStyle(item)"
      role="button"
      tabindex="0"
      @click="goDetail(item.id)"
      @keydown.enter.prevent="activateByKeyboard($event)"
      @keydown.space.prevent="activateByKeyboard($event)"
    >
      <div class="banner-mask" />
      <div class="banner-content">
        <div class="banner-badges">
          <NTag v-if="item.topFlag === '1'" type="warning" size="small" round>置顶</NTag>
          <NTag v-if="item.eliteFlag === '1'" type="success" size="small" round>精华</NTag>
          <NTag v-if="item.videoType" type="info" size="small" round>视频</NTag>
        </div>
        <h2 class="banner-title">{{ item.articleTitle }}</h2>
        <p class="banner-summary">{{ stripHtml(item.articleContent, 80) }}</p>
      </div>
    </div>
  </NCarousel>
</template>

<style scoped>
.info-banner {
  height: 240px;
  border-radius: 8px;
  overflow: hidden;
}

.banner-item {
  position: relative;
  height: 100%;
  cursor: pointer;
  display: flex;
  align-items: flex-end;
}

.banner-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.05) 40%, rgba(0, 0, 0, 0.65) 100%);
}

.banner-content {
  position: relative;
  padding: 20px 28px;
  color: #fff;
  width: 100%;
}

.banner-title {
  font-size: 22px;
  font-weight: 600;
  margin: 8px 0 6px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
}

.banner-summary {
  font-size: 13px;
  opacity: 0.9;
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
