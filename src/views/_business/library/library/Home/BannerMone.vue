<script setup lang="ts">
import { ref } from 'vue';
import { NCarousel, NIcon } from 'naive-ui';

const props = defineProps<{
  arrayListTemplate?: any[];
  contentBannerList?: any[];
  objectTemplate2?: any;
  userObject?: any;
  userOrder?: any;
}>();

const emit = defineEmits<{
  (e: 'shoucangClick', val: any): void;
}>();

const carouselRef = ref();
const dotsBollan = ref(false);
const liaot = ref(true);
const shoucang = ref(true);
const zhuye = ref(true);

const getImageUrl = (path: string) => {
  if (!path) return '/placeholder.png';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
};

const handlePrev = () => {
  carouselRef.value?.prev();
};

const handleNext = () => {
  carouselRef.value?.next();
};

const shoucangClick = () => {
  emit('shoucangClick', 'val');
};

const clickLiaotOver = () => {
  liaot.value = false;
};
const clickLiaotLeave = () => {
  liaot.value = true;
};
const clickShoucangOver = () => {
  shoucang.value = false;
};
const clickShoucangLeave = () => {
  shoucang.value = true;
};
const clickZhuyeOver = () => {
  zhuye.value = false;
};
const clickZhuyeLeave = () => {
  zhuye.value = true;
};
const clickZhuye = () => {};

const goDetail = (id: string) => {
  window.open(`/library/detail/${id}`, '_blank');
};
</script>

<template>
  <div class="order-box">
    <div class="order-left">
      <div class="order-top">
        <div
          v-for="(item, i) in arrayListTemplate"
          :key="i"
          class="order-top-img"
          role="button"
          tabindex="0"
          @click="goDetail(item.id)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <img :src="getImageUrl(item.cover || item.thumbnailPath)" :alt="item.title" />
        </div>
      </div>
      <div class="order-bom">
        <div class="order-bom-box">
          <div class="title">
            <span class="icon-shijian"></span>
            <span style="margin-left: 8px">{{ objectTemplate2?.name }}</span>
          </div>
          <div class="order-banner">
            <div
              class="left-circle"
              role="button"
              tabindex="0"
              @click="handlePrev"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon aria-hidden="true"><ChevronBackIcon /></NIcon>
            </div>
            <NCarousel ref="carouselRef" :loop="true" :show-dots="dotsBollan">
              <div v-for="(item, i) in contentBannerList" :key="i" class="banner-img">
                <div class="img-box">
                  <div
                    v-for="(items, is) in item"
                    :key="is"
                    class="img"
                    role="button"
                    tabindex="0"
                    @click="goDetail(items.id)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <div class="imgs">
                      <img
                        :style="{ width: is !== 2 ? '240px' : '172px' }"
                        :src="getImageUrl(items.cover || items.thumbnailPath)"
                        :alt="items.title"
                      />
                      <span v-if="items.label" class="imgs-span">{{ items.label }}</span>
                    </div>
                    <div v-if="is !== 2" class="imgs-text">{{ items.title }}</div>
                  </div>
                </div>
              </div>
            </NCarousel>
            <div
              class="right-circle"
              role="button"
              tabindex="0"
              @click="handleNext"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon aria-hidden="true"><ChevronForwardIcon /></NIcon>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="order-right">
      <div class="mone">
        <div class="mone-img">
          <img :src="getImageUrl(userOrder?.photo)" :alt="userOrder?.name" />
        </div>
        <div class="mone-text">
          <div class="text">{{ userOrder?.name }}</div>
          <div class="meg">
            {{ userOrder?.company }}
            <span v-if="userOrder?.company && userOrder?.postName">- {{ userOrder?.postName }}</span>
          </div>
        </div>
      </div>
      <div class="vip"></div>
      <div class="order-mone">
        <div class="order-mone-num">
          <div class="order-mone-num-name">粉丝</div>
          <div>{{ userObject?.fansCount || 0 }}</div>
          <div style="position: relative; margin-top: 18px">
            <span
              class="icon-shoucang"
              :class="[{ 'icon-shoucang-hover': !shoucang }]"
              @mouseenter="clickShoucangOver"
              @mouseleave="clickShoucangLeave"
            ></span>
          </div>
        </div>
        <div class="order-mone-num">
          <div class="order-mone-num-name">关注</div>
          <div>{{ userObject?.followCount || 0 }}</div>
          <div style="position: relative; margin-top: 18px">
            <span
              class="icon-liaot"
              :class="[{ 'icon-liaot-hover': !liaot }]"
              @mouseenter="clickLiaotOver"
              @mouseleave="clickLiaotLeave"
            ></span>
          </div>
        </div>
        <div class="order-mone-num">
          <div class="order-mone-num-name">浏览记录</div>
          <div>{{ userObject?.browseCount || 0 }}</div>
          <div style="position: relative; margin-top: 18px">
            <span
              class="icon-zhuye"
              :class="[{ 'icon-zhuye-hover': !zhuye }]"
              role="button"
              tabindex="0"
              @click="clickZhuye"
              @mouseenter="clickZhuyeOver"
              @mouseleave="clickZhuyeLeave"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            ></span>
          </div>
        </div>
      </div>
      <div class="order-message">
        <div
          class="order-message-box"
          role="button"
          tabindex="0"
          @click="shoucangClick"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="icon-shangchung"></span>
          <span class="order-message-text">我上传</span>
        </div>
        <div class="order-message-box">
          <span class="icon-moneshouc"></span>
          <span class="order-message-text">我收藏</span>
        </div>
        <div class="order-message-box">
          <span class="icon-monexiaz"></span>
          <span class="order-message-text">我下载</span>
        </div>
      </div>
      <div class="ad-imgs">
        <span class="icon-ad"></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.order-box {
  margin-top: 30px;
  display: flex;
}

.order-left {
  width: 994px;
}

.order-top {
  display: flex;
  justify-content: space-between;
}

.order-top-img {
  width: 240px;
  height: 137px;
  border-radius: 10px;
  cursor: pointer;
  overflow: hidden;
}

.order-top-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.order-bom-box {
  width: 994px;
  height: 209px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  margin-top: 16px;
}

.title {
  display: flex;
  align-items: center;
  font-size: 18px;
  font-weight: 500;
  color: #222222;
  padding-top: 21px;
  padding-left: 38px;
}

.icon-shijian {
  display: inline-block;
  width: 18px;
  height: 18px;
  background: #4e80fd;
  border-radius: 50%;
}

.order-banner {
  margin-top: 12px;
  position: relative;
}

.order-right {
  margin-left: 10px;
  width: 284px;
  height: 363px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  display: flex;
  flex-direction: column;
}

.mone {
  margin-left: 28px;
  display: flex;
  margin-top: 24px;
}

.mone-img {
  width: 45px;
  height: 45px;
  border-radius: 50%;
  overflow: hidden;
  background: #5689fc;
  margin-right: 16px;
}

.mone-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mone-text .text {
  font-size: 16px;
  font-weight: 500;
  color: #222222;
  margin-bottom: 10px;
}

.mone-text .meg {
  font-size: 14px;
  font-weight: 300;
  color: #666666;
}

.vip {
  font-size: 14px;
  font-weight: 300;
  color: #666666;
  align-items: center;
  margin-left: 26px;
  margin-top: 20px;
  border-bottom: 1px solid #eeeeee;
  width: 234px;
}

.order-mone {
  display: flex;
  justify-content: space-between;
  margin-top: 24px;
}

.order-mone-num {
  font-size: 18px;
  font-weight: 400;
  color: #222222;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 33%;
}

.order-mone-num-name {
  font-size: 14px;
  font-weight: 300;
  color: #666666;
}

.icon-shoucang,
.icon-liaot,
.icon-zhuye {
  display: inline-block;
  width: 20px;
  height: 20px;
  background: #dfbd7a;
  border-radius: 4px;
  cursor: pointer;
}

.icon-shoucang-hover,
.icon-liaot-hover,
.icon-zhuye-hover {
  background: #c9a050;
}

.order-message {
  display: flex;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid #eee;
  margin: 0 17px;
  margin-top: 11px;
}

.order-message-box {
  font-size: 14px;
  font-weight: 400;
  color: #222222;
  display: flex;
  align-items: center;
  cursor: pointer;
}

.order-message-text {
  margin-left: 4px;
}

.ad-imgs {
  width: 254px;
  height: 86px;
  margin-left: 15px;
  background: #5689fc;
  margin-top: 8px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.banner-img {
  width: 794px;
  height: 130px;
  margin-left: 40px;
  display: flex;
  overflow: hidden;
}

.img-box {
  display: flex;
  width: 994px;
}

.img {
  display: flex;
  cursor: pointer;
}

.imgs {
  width: 240px;
  height: 130px;
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  background: #e6e6e6;
}

.imgs img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.imgs-span {
  position: absolute;
  left: 0;
  bottom: 0;
  display: inline-block;
  padding: 3px 6px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 0 10px 0 0;
  font-size: 12px;
  color: #ffffff;
}

.imgs-text {
  width: 85px;
  height: 60px;
  margin-left: 6px;
  margin-right: 32px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  font-size: 12px;
  color: #666;
}

.right-circle {
  position: absolute;
  right: 0px;
  top: 24px;
  border-radius: 10px 0 0 10px;
  width: 33px;
  height: 41px;
  background: #e6e6e6;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;
}

.right-circle:hover {
  background: #999999;
}

.left-circle {
  cursor: pointer;
  position: absolute;
  left: 0px;
  z-index: 999;
  top: 24px;
  width: 33px;
  height: 41px;
  background: #e6e6e6;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 0 10px 10px 0;
}

.left-circle:hover {
  background: #999999;
}
</style>
