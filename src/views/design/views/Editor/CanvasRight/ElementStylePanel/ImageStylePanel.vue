<script lang="ts" setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import type { Image } from 'fabric';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import type { ClipPathType } from '@/views/design/configs/key';
import { CLIPPATHS, ratioClipOptions } from '@/views/design/configs/key';
import type { ImageElement } from '@/views/design/types/canvas';
import { uploadDesignAsset } from '@/views/design/api/file';
import { propertiesToInclude } from '@/views/design/configs/canvas';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import ElementPosition from '../Components/ElementPosition.vue';
import ElementOutline from '../Components/ElementOutline.vue';
import ElementShadow from '../Components/ElementShadow.vue';
import ElementFlip from '../Components/ElementFlip.vue';
import ElementFilter from '../Components/ElementFilter.vue';
import ElementMask from '../Components/ElementMask.vue';
import ElementBlend from '../Components/ElementBlend.vue';
import ElementEffects from '../Components/ElementEffects.vue';
import ElementOpacity from '../Components/ElementOpacity.vue';
import ElementLink from '../Components/ElementLink.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const [canvas] = useCanvas();
const { canvasObject } = storeToRefs(mainStore);
const handleElement = computed(() => canvasObject.value as Image);
const hasShadow = computed(() => Boolean(handleElement.value.shadow));
const dialogVisible = ref(false);
// 打开自由裁剪
const clipImage = () => {
  if (!handleElement.value) return;
  handleElement.value.set({
    __isCropping: true,
    clipPath: undefined,
    cropPath: undefined
  });
  canvas.renderAll();
};

// 预设裁剪
const presetImageClip = (key: ClipPathType, ratio = 0) => {
  if (!handleElement.value) return;
  // const originImage = handleElement.value._originalElement
  // const originHeight = originImage.height
  // const originWidth = originImage.width

  // 宽高比裁剪（形状固定为矩形）
  if (ratio) {
    // const imageRatio = originHeight / originWidth
    // const min = 0
    // const max = 100
    // let range: [[number, number], [number, number]]
    // if (imageRatio > ratio) {
    //   const distance = ((1 - ratio / imageRatio) / 2) * 100
    //   range = [[min, distance], [max, max - distance]]
    // }
    // else {
    //   const distance = ((1 - imageRatio / ratio) / 2) * 100
    //   range = [[distance, min], [max - distance, max]]
    // }
    // handleElement.value.set({
    //     width: originWidth * (range[1][0] - range[0][0]) / 100,
    //     height: originHeight * (range[1][1] - range[0][1]) / 100,
    // })
    // canvas.renderAll()
  }
  // 形状裁剪（保持当前裁剪范围）
  else {
    // const path = CLIPPATHS[key].createPath(200, 200)
    handleElement.value.set({ __isCropping: true, _cropKey: key });
    canvas.renderAll();
  }
};

const openMatting = () => {
  dialogVisible.value = true;
};

const closeMatting = () => {
  dialogVisible.value = false;
};

// 替换图片（保持当前的样式）
const replaceImage = (files: FileList) => {
  const imageFile = files[0];
  if (!imageFile) return;
  void uploadDesignAsset(imageFile)
    .then(url => {
      const props = { src: url };
      handleElement.value.setSrc(url);
      templatesStore.updateElement({ id: handleElement.value.id, props });
    })
    .catch(() => {
      ElMessage.error('图片上传失败');
    });
};

// 重置图片：清除全部样式
const resetImage = () => {
  handleElement.value.filters = [];
  handleElement.value.applyFilters();
  // @ts-ignore
  const props = handleElement.value.toObject(propertiesToInclude) as ImageElement;
  templatesStore.updateElement({ id: props.id, props });
};

// 将图片设置为背景
const setBackgroundImage = () => {
  // const _handleElement = handleElement.value as PPTImageElement
  // const background: SlideBackground = {
  //   ...currentSlide.value.background,
  //   type: 'image',
  //   image: _handleElement.src,
  //   imageSize: 'cover',
  // }
  // slidesStore.updateSlide({ background })
  //
};
</script>

<template>
  <div class="image-style-panel">
    <!-- 2026-10-03 chenweihua：外观tab精致化 - 图片面板统一布局 -->
    <ElementPosition />
    <ElDivider style="margin: 12px 0" />

    <div
      class="origin-image"
      :style="{
        backgroundImage: `url(${handleElement.originSrc ? handleElement.originSrc : handleElement.getSrc()})`
      }"
    ></div>

    <ElementFlip />

    <ElRow class="mt-10">
      <ElCol :span="12">
        <ElButtonGroup class="clip-image">
          <ElButton class="clip-button" @click="clipImage">
            <IconTailoring class="btn-icon" />
            {{ $t('style.cropImage') }}
          </ElButton>
          <ElPopover trigger="click" width="284">
            <template #reference>
              <ElButton class="clip-popover"><IconDown /></ElButton>
            </template>
            <div class="clip">
              <div class="title">{{ $t('style.byShape') }}：</div>
              <div class="shape-clip">
                <div
                  v-for="(item, key) in CLIPPATHS"
                  :key="key"
                  class="shape-clip-item"
                  role="button"
                  tabindex="0"
                  @click="presetImageClip(key)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="shape" :style="{ clipPath: item.style }"></div>
                </div>
              </div>

              <template v-for="type in ratioClipOptions" :key="type.label">
                <div v-if="type.label" class="title">比例：{{ type.label }}</div>
                <ElButtonGroup class="row">
                  <ElButton
                    v-for="item in type.children"
                    :key="item.key"
                    style="flex: 1"
                    @click="presetImageClip('rect', item.ratio)"
                  >
                    {{ item.key }}
                  </ElButton>
                </ElButtonGroup>
              </template>
            </div>
          </ElPopover>
        </ElButtonGroup>
      </ElCol>
      <ElCol :span="12">
        <ElButton class="matting-button" @click="openMatting">
          <IconMagicWand class="btn-icon" />
          抠图
        </ElButton>
      </ElCol>
    </ElRow>

    <ElementBlend />
    <ElDivider style="margin: 12px 0" />
    <ElementEffects />
    <ElDivider style="margin: 12px 0" />
    <ElementMask />
    <ElDivider style="margin: 12px 0" />
    <ElementFilter />
    <ElDivider style="margin: 12px 0" />
    <ElementOutline />
    <ElDivider style="margin: 12px 0" />
    <ElementShadow :has-shadow="hasShadow" />
    <ElDivider style="margin: 12px 0" />
    <ElementOpacity />
    <ElDivider style="margin: 12px 0" />
    <ElementLink />
    <ElDivider style="margin: 12px 0" />

    <ElRow>
      <FileInput class="full-width-btn" @change="(files: FileList) => replaceImage(files)">
        <ElButton class="full-btn">
          <IconTransform class="btn-icon" />
          {{ $t('style.replaceimage') }}
        </ElButton>
      </FileInput>
    </ElRow>
    <ElRow>
      <ElButton class="full-width-btn" @click="resetImage()">
        <IconUndo class="btn-icon" />
        {{ $t('style.resetStyle') }}
      </ElButton>
    </ElRow>
    <ElRow>
      <ElButton class="full-width-btn" @click="setBackgroundImage()">
        <IconTheme class="btn-icon" />
        {{ $t('style.setAsBg') }}
      </ElButton>
    </ElRow>
    <ImageMatting
      :visible="dialogVisible"
      :image="handleElement.originSrc ? handleElement.originSrc : handleElement.getSrc()"
      @close="closeMatting"
    />
  </div>
</template>

<style lang="scss" scoped>
// 2026-10-03 chenweihua：外观tab精致化 - 图片面板统一紧凑布局与精致细节
.row {
  width: 100%;
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}
.switch-wrapper {
  text-align: right;
}
// 2026-10-03 chenweihua：原图预览加圆角边框，视觉更精致
.origin-image {
  height: 100px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  background-color: $lightGray;
  margin-bottom: 10px;
  border: 1px solid $borderColor;
  border-radius: 6px;
  // hover 时边框高亮，提示可操作
  transition: border-color $transitionDelayFast;
  &:hover {
    border-color: $themeColor;
  }
}
.full-width-btn {
  width: 100%;
  margin-bottom: 8px;

  // 全宽按钮统一圆角与 hover 反馈
  :deep(.el-button) {
    width: 100%;
    border-radius: 6px;
    transition: all $transitionDelayFast;
    &:hover {
      border-color: $themeColor;
      color: $themeColor;
    }
  }
}
.full-btn {
  width: 100%;
}
.btn-icon {
  margin-right: 3px;
}

.clip {
  width: 260px;
  font-size: 12px;

  .title {
    margin-bottom: 5px;
  }
}
.shape-clip {
  margin-bottom: 10px;

  @include flex-grid-layout();
}
.shape-clip-item {
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: pointer;

  @include flex-grid-layout-children(5, 16%);

  &:hover .shape {
    background-color: #c0c0c0;
  }

  .shape {
    width: 40px;
    height: 40px;
    background-color: #e0e0e0;
  }
}
// 2026-10-03 chenweihua：裁剪按钮组统一高度与圆角衔接
.clip-image {
  display: flex;
  flex: 1;
  .clip-button {
    width: 70%;
    border-top-left-radius: 6px;
    border-bottom-left-radius: 6px;
  }
  .clip-popover {
    width: 30%;
    border-top-right-radius: 6px;
    border-bottom-right-radius: 6px;
  }
}
// 2026-10-03 chenweihua：抠图按钮统一圆角
.matting-button {
  width: 100%;
  border-radius: 6px;
}
.mt-10 {
  margin-top: 8px;
}
</style>
