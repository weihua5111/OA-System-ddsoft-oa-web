<script setup lang="ts">
import { NCard, NCarousel, NCarouselItem, NTag, useMessage } from 'naive-ui';
import Menu from './components/Menu.vue';
import type { MenuItem } from './components/Menu.vue';

defineProps<{
  bannerList: BannerItem[];
  classList: ClassItem[];
  textList: TextItem[];
  menuList: MenuItem[];
}>();

const message = useMessage();

// Banner项接口
interface BannerItem {
  id: string;
  homePageImag?: string;
  articleTitle?: string;
}

// 分类项接口
interface ClassItem {
  id: string;
  articleTitle?: string;
  childTitle?: string;
}

// 文本项接口
interface TextItem {
  id?: string;
  text?: string;
}

function clickBanner(id: string) {
  const routeUrl = window.open(`/answerdetail?name=${id}`, '_blank');
}
</script>

<template>
  <div class="banner-class">
    <div class="banner-left">
      <NCard :bordered="false" class="banner-card">
        <NCarousel autoplay class="home-carousel">
          <NCarouselItem v-for="(item, is) in bannerList" :key="is" @click="clickBanner(item.id)">
            <div class="banner-img">
              <img v-if="is <= 3" :src="'/api' + item.homePageImag" :alt="item.articleTitle" />
            </div>
          </NCarouselItem>
        </NCarousel>
        <div class="banner-msg">
          <div v-for="(item, is) in classList" :key="is">
            <div
              v-if="is == 0"
              class="msg-box"
              role="button"
              tabindex="0"
              @click="clickBanner(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="msg-text">
                <span>{{ item.articleTitle }}</span>
                <NTag type="error" size="small">HOT</NTag>
              </div>
              <span class="msg-span">{{ item.childTitle }}</span>
            </div>
            <div
              v-if="is != 0"
              class="msg-num"
              role="button"
              tabindex="0"
              @click="clickBanner(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="num">{{ is }}</span>
              <span class="num-text">{{ item.articleTitle }}</span>
            </div>
          </div>
        </div>
      </NCard>
    </div>
    <div class="class-right">
      <Menu :menu-list="menuList"></Menu>
    </div>
  </div>
</template>

<style scoped>
.banner-class {
  display: flex;
  gap: 20px;
}
.banner-card {
  border-radius: 8px;
}
.home-carousel {
  margin-bottom: 12px;
}
.banner-img {
  background: #1684fc;
  width: 506px;
  height: 381px;
  border-radius: 10px;
  cursor: pointer;
  overflow: hidden;
}
.banner-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.banner-msg {
  width: 422px;
}
.msg-box {
  cursor: pointer;
}
.msg-text {
  font-size: 18px;
  font-weight: 700;
  color: #1f98fc;
  margin-top: 15px;
  margin-bottom: 22px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.msg-span {
  font-size: 14px;
  color: var(--text-2);
}
.msg-num {
  margin-top: 19px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 14px;
}
.num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  background: #ffae00;
  border-radius: 50%;
  font-size: 16px;
  color: #ffffff;
  flex-shrink: 0;
}
.num-text {
  font-size: 16px;
  color: var(--text-1);
}
.class-right {
  flex-shrink: 0;
}
</style>
