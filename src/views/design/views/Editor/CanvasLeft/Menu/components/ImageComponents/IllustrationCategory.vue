<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { debounce, throttle } from 'lodash-es';
import type { Image } from 'fabric';
import { util } from 'fabric';
import { getIllustrationCategory, getIllustrationPages } from '@/views/design/api/static/image';
import type { ImageHit } from '@/views/design/api/static/types';
import { useMainStore } from '@/views/design/store';
import { GifImage } from '@/views/design/extension/object/GifImage';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import useCenter from '@/views/design/views/Canvas/useCenter';
const mainStore = useMainStore();
const { illustrationCategoryType, illustrationCategoryData } = storeToRefs(mainStore);
const { createImageElement } = useHandleCreate();

const categoryRef = ref<HTMLDivElement>();
const totalRef = ref<HTMLDivElement>();
const categoryTop = ref(0);
const typeRef = ref('all');
const categoryData = computed(() => {
  return illustrationCategoryData.value.filter(ele => ele.type === typeRef.value)[0];
});
const getImageCategoryData = throttle(
  async (t: string) => {
    const res = await getIllustrationCategory({ t });
    if (res && res.data.code === 200) {
      illustrationCategoryData.value.filter(item => item.type === t).map(ele => (ele.category = res.data.data));
    }
  },
  100,
  { leading: true, trailing: false }
);

const setItemStyle = (img: HTMLImageElement, index: number) => {
  if (!img) return;
  const update = () => {
    const item = img.parentElement;
    if (!item) return;
    const gapRows = index >= 2 ? 2 : 0;
    const rows = Math.ceil(item.clientHeight / 2) + gapRows;
    item.style.gridRowEnd = `span ${rows}`;
  };
  update();
  img.onload = update;
  img.onerror = function () {
    img.src = new URL(`/src/assets/images/loading.gif`, import.meta.url).href;
    update();
  };
};

const getImagePageData = throttle(
  async (t: string, page: 1) => {
    const res = await getIllustrationPages({ t, page });
    if (res && res.data.code === 200) {
      illustrationCategoryData.value.filter(item => item.type === t).map(ele => (ele.total = res.data.data));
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
    const item = illustrationCategoryData.value[i];
    if (!item) return;
    if (!illustrationCategoryType.value.includes(item.type)) {
      illustrationCategoryType.value.push(item.type);
      await getImageCategoryData(item.type);
    }
    // if (item.category.length === 0) {
    //   await getImageCategoryData(item.type)
    // }
  }
};

const onTotalScroll = async () => {
  const { startIndex, endIndex } = getContainScroll();
  for (let i = startIndex; i < endIndex; i++) {
    const item = illustrationCategoryData.value[i];
    if (!item) return;
    if (!illustrationCategoryType.value.includes(item.type)) {
      illustrationCategoryType.value.push(item.type);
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

const hideLoading = async (item: ImageHit, loading: Image) => {
  const [canvas] = useCanvas();
  await util.loadImage(item.largeImageURL);
  loading.set({ visible: false });
  canvas.renderAll();
};

const createImage = async (item: ImageHit) => {
  const [canvas] = useCanvas();
  const { centerPoint } = useCenter();
  let loading = canvas.loading;
  if (!loading) {
    loading = await GifImage.fromURL(new URL(`/src/assets/images/loading.gif`, import.meta.url).href);
    loading.set({ left: centerPoint.x - loading.width / 2, top: centerPoint.y - loading.height / 2 });
    canvas.add(loading);
    canvas.renderAll();
    canvas.loading = loading;
  } else {
    loading.set({ visible: true });
    canvas.bringObjectToFront(loading);
    canvas.renderAll();
  }
  await hideLoading(item, loading);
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
      <div v-for="item in illustrationCategoryData" :key="item.type">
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
            :key="img.id"
            class="box-image"
            :style="{ height: (img.previewHeight < 100 ? 100 : img.previewHeight) + 'px' }"
          >
            <!-- <el-tooltip placement="top" :content="img.tags" :hide-after="0"> -->
            <ElImage :src="img.previewURL" :alt="img.tags" lazy @click="createImage(img)"></ElImage>
            <!-- </el-tooltip> -->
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
        <div v-for="img in categoryData.total" :key="img.id" class="box-image">
          <!-- <el-tooltip placement="top" :content="img.tags" :hide-after="0"> -->
          <img
            :ref="(e: any) => setItemStyle(e, index)"
            :src="img.previewURL"
            :alt="img.tags"
            lazy
            loading="lazy"
            @click="createImage(img)"
          />
          <!-- </el-tooltip> -->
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
  flex-wrap: wrap;
  flex-direction: column;
  overflow: hidden;
  height: 100px;
  .box-image {
    height: 100px;
    padding: 0 2px;
    .el-image {
      border-radius: 2px;
      border: 1px solid $borderColor;
      height: 100%;
      cursor: pointer;
      &:hover {
        filter: brightness(90%);
      }
    }
  }
}

.category-container {
  overflow-y: scroll;
  height: 100vh;
  align-items: center;
}
.total-box {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-gap: 0 2px;
  padding-bottom: 20px;
  align-items: end;
  .box-image {
    padding: 2px;
    img {
      width: 128px;
      cursor: pointer;
      border-radius: 5px;
      border: 1px solid $borderColor;
      &:hover {
        filter: brightness(90%);
      }
    }
  }
}
.image-bottom {
  justify-content: center;
  padding-top: 20px;
  margin-bottom: 130px;
}
</style>
