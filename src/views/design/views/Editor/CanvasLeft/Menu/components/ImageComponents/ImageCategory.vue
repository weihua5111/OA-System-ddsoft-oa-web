<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { debounce, throttle } from 'lodash-es';
import { getImageCategory, getImagePages } from '@/views/design/api/static/image';
import type { ImageHit } from '@/views/design/api/static/types';
import { useMainStore } from '@/views/design/store';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
const mainStore = useMainStore();
const { imageCategoryType, imageCategoryData } = storeToRefs(mainStore);
const { createImageElement } = useHandleCreate();

const categoryRef = ref<HTMLDivElement>();
const totalRef = ref<HTMLDivElement>();
const categoryTop = ref(0);
const typeRef = ref('all');
const categoryData = computed(() => {
  return imageCategoryData.value.filter(ele => ele.type === typeRef.value)[0];
});
const getImageCategoryData = throttle(
  async (t: string) => {
    const res = await getImageCategory({ t });
    if (res && res.data.code === 200) {
      imageCategoryData.value.filter(item => item.type === t).map(ele => (ele.category = res.data.data.slice(0, 2)));
    }
  },
  100,
  { leading: true, trailing: false }
);

const getImagePageData = throttle(
  async (t: string, page: 1) => {
    const res = await getImagePages({ t, page });
    if (res && res.data.code === 200) {
      imageCategoryData.value.filter(item => item.type === t).map(ele => (ele.total = res.data.data));
    }
  },
  100,
  { leading: true, trailing: false }
);

const getContainScroll = () => {
  let endIndex = 2;
  let startIndex = 0;
  if (!categoryRef.value)
    return {
      startIndex,
      endIndex
    };
  const scrollTop = categoryRef.value.scrollTop;
  const containerHeight = categoryRef.value.clientHeight;
  const itemHeight = 132;
  startIndex = Math.floor(scrollTop / itemHeight);
  endIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);
  return {
    startIndex,
    endIndex
  };
};

const onCategoryScroll = async () => {
  const { startIndex, endIndex } = getContainScroll();
  for (let i = startIndex; i < endIndex; i++) {
    const item = imageCategoryData.value[i];
    if (!item) return;
    if (!imageCategoryType.value.includes(item.type)) {
      imageCategoryType.value.push(item.type);
      await getImageCategoryData(item.type);
    }
    if (item.category.length === 0) {
      await getImageCategoryData(item.type);
    }
  }
};

const onTotalScroll = async () => {
  const { startIndex, endIndex } = getContainScroll();
  for (let i = startIndex; i < endIndex; i++) {
    const item = imageCategoryData.value[i];
    if (!item) return;
    if (!imageCategoryType.value.includes(item.type)) {
      imageCategoryType.value.push(item.type);
      await getImageCategoryData(item.type);
    }
    // if (item.category.length === 0) {
    //   await getImageCategoryData(item.type)
    // }
  }
};

const showTotal = async (type: string) => {
  if (!categoryRef.value) return;
  categoryTop.value = categoryRef.value.scrollTop;
  typeRef.value = type;
  await getImagePageData(type, 1);
};

const hideTotal = () => {
  typeRef.value = 'all';
  if (!categoryRef.value) return;
  categoryRef.value.scrollTo({ top: categoryTop.value, behavior: 'smooth' });
};

const createImage = (item: ImageHit) => {
  createImageElement(item.largeImageURL);
};

onMounted(() => {
  if (!categoryRef.value) return;
  onCategoryScroll();
});
</script>

<template>
  <div>
    <div v-if="typeRef === 'all'" ref="categoryRef" class="category-container" @scroll="onCategoryScroll">
      <div v-for="item in imageCategoryData" :key="item.type">
        {{ img }}
        <ElRow class="col-tip mt-5">
          <ElCol :span="5" class="col-name">
            <ElTag>{{ item.name }}</ElTag>
          </ElCol>
          <ElCol :span="7" class="col-name">
            <ElButton text @click="showTotal(item.type)">
              {{ $t('message.all') }}
              <IconRight />
            </ElButton>
          </ElCol>
        </ElRow>
        <ElRow v-loading="item.category.length === 0" class="category-box mt-5">
          <div
            v-for="img in item.category"
            :key="img.id || img.preview"
            class="box-image"
            :style="{
              width: (img.height <= 120 ? (img.width / img.height) * 120 : img.width) + 'px'
            }"
          >
            <img :src="img.preview" :alt="img.tags" @click="createImage(img)" />
          </div>
        </ElRow>
      </div>
    </div>
    <div v-else ref="totalRef" class="category-container" @scroll="onTotalScroll">
      <ElRow class="col-tip mt-5">
        <ElCol :span="7" class="col-name">
          <ElButton text @click="hideTotal()">
            <IconLeft />
            {{ categoryData.name }}
          </ElButton>
        </ElCol>
      </ElRow>
      <ElRow v-loading="categoryData.total.length === 0" class="total-box mt-5">
        <div
          v-for="(img, imgIdx) in categoryData.total"
          :key="img.id || `total-${imgIdx}`"
          class="box-image"
          :style="{
            justifyContent: index % 2 === 0 ? 'flex-start' : 'flex-end'
          }"
        >
          <img :src="img.preview" :alt="img.tags" @click="createImage(img)" />
        </div>
      </ElRow>
    </div>
    <ElRow class="image-bottom">{{ $t('message.endOfContent') }}</ElRow>
  </div>
</template>

<style lang="scss" scoped>
.col-tip {
  justify-content: space-between;
  align-items: center;
}
.col-name {
  text-align: center;
}
.mt-5 {
  margin-top: 5px;
}
.category-box {
  align-items: center;
  flex-wrap: nowrap;
  overflow: hidden;
  height: 100px;
  .box-image {
    display: flex;
    align-items: center;
    padding: 0 2px;
    &:first-child {
      justify-content: flex-start;
    }
    &:last-child {
      justify-content: flex-end;
    }
    img {
      max-width: 100%;
      cursor: pointer;
    }
  }
}

.category-container {
  overflow-y: scroll;
  height: 100vh;
  align-items: center;
}
.total-box {
  .box-image {
    padding: 2px;
    width: 48%;
    height: 120px;
    overflow: hidden;
    display: flex;
    img {
      max-width: 100%;
    }
  }
}
.image-bottom {
  justify-content: center;
  padding-top: 20px;
  margin-bottom: 130px;
}
</style>
