<!--
  2026-10-08 chenweihua
  CarouselPanelConfigBlock — 轮播面板设置块
  对齐 design CarouselPanelViewer 外部 props（autoplay/interval/showThumbnails）与
  design CarouselConfig 图片列表（上传/标题/描述/链接/排序/删除）。
  契约键 config.images / autoPlay / interval(ms) / showThumbnails；
  viewer 缺省回退内置默认图，设置项写入后即时生效。
  布局：config-row 行式（label 左 70px 右对齐），控件全部替换为 naive-ui（NCheckbox/NInputNumber/NInput/NButton）。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NCheckbox, NInput, NInputNumber } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw } from '../../../utils/biz/safeClone';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

type PanelImage = {
  id?: string | number;
  title?: string;
  description?: string;
  image?: string;
  category?: string;
  date?: string;
  views?: number;
  link?: string;
};

type PanelCarousel = {
  images?: PanelImage[];
  autoPlay?: boolean;
  interval?: number;
  showThumbnails?: boolean;
};

const cfg = () => props.config as unknown as PanelCarousel;

const images = ref<PanelImage[]>(deepToRaw(cfg().images ?? []));
const autoPlay = ref(cfg().autoPlay ?? true);
const intervalSec = ref((cfg().interval ?? 4000) / 1000);
const showThumbnails = ref(cfg().showThumbnails ?? true);

let uploading = false;

watch(
  () => props.config,
  val => {
    const c = val as unknown as PanelCarousel;
    images.value = deepToRaw(c.images ?? []);
    autoPlay.value = c.autoPlay ?? true;
    intervalSec.value = (c.interval ?? 4000) / 1000;
    showThumbnails.value = c.showThumbnails ?? true;
  }
);

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 上传图片并追加（统一附件，配置只存可访问 URL） */
async function onUpload(e: Event) {
  if (uploading) return;
  const files = (e.target as HTMLInputElement).files;
  if (!files || files.length === 0) return;
  uploading = true;
  try {
    const { uploadDesignAsset } = await import('@/views/design/api/file');
    const uploaded = await Promise.all(Array.from(files, file => uploadDesignAsset(file)));
    for (const url of uploaded) {
      images.value.push({
        id: genId(),
        title: '',
        description: '',
        image: url,
        link: ''
      });
    }
    emitImages();
  } catch {
    // 上传失败静默，不破坏现有列表
  } finally {
    uploading = false;
    (e.target as HTMLInputElement).value = '';
  }
}

function updateImage(i: number, key: keyof PanelImage, val: string | number) {
  const img = images.value[i];
  if (!img) return;
  (img as Record<string, unknown>)[key] = val;
  emitImages();
}

function moveImage(i: number, dir: -1 | 1) {
  const target = i + dir;
  if (target < 0 || target >= images.value.length) return;
  const arr = images.value;
  [arr[i], arr[target]] = [arr[target], arr[i]];
  emitImages();
}

function removeImage(i: number) {
  images.value.splice(i, 1);
  emitImages();
}

function emitImages() {
  commit({ images: deepToRaw(images.value) });
}

function onAutoPlay(checked: boolean) {
  autoPlay.value = checked;
  commit({ autoPlay: checked });
}

function onInterval(val: number) {
  intervalSec.value = val;
  commit({ interval: Math.round(val * 1000) });
}

function onShowThumbnails(checked: boolean) {
  showThumbnails.value = checked;
  commit({ showThumbnails: checked });
}
</script>

<template>
  <div class="title-config">
    <!-- 播放设置 -->
    <div class="config-row">
      <span class="config-label">自动播放：</span>
      <NCheckbox :checked="autoPlay" @update:checked="onAutoPlay" />
    </div>
    <div v-if="autoPlay" class="config-row indent">
      <span class="config-label">切换间隔：</span>
      <NInputNumber
        :value="intervalSec"
        :min="1"
        :max="60"
        size="small"
        style="width: 100px"
        @update:value="v => onInterval(v ?? 4)"
      />
      <span class="unit">秒</span>
    </div>

    <!-- 缩略图 -->
    <div class="config-row">
      <span class="config-label">显示缩略图：</span>
      <NCheckbox :checked="showThumbnails" @update:checked="onShowThumbnails" />
    </div>

    <!-- 图片列表 -->
    <div class="config-row">
      <span class="config-label">图片列表：</span>
      <span class="unit">共 {{ images.length }} 张</span>
    </div>
    <div class="config-row wide indent">
      <span class="config-label"></span>
      <label class="carousel-panel-config__upload">
        <input
          type="file"
          accept="image/*"
          multiple
          class="carousel-panel-config__file-input"
          @change="onUpload($event)"
        />
        <NButton size="small">+ 上传图片</NButton>
      </label>
    </div>
    <div v-for="(img, i) in images" :key="img.id ?? i" class="carousel-panel-config__img-item wide">
      <img v-if="img.image" class="carousel-panel-config__thumb" :src="img.image" alt="" />
      <div v-else class="carousel-panel-config__thumb carousel-panel-config__thumb--empty">无图</div>
      <div class="carousel-panel-config__img-fields">
        <NInput
          :value="img.title ?? ''"
          size="small"
          placeholder="标题"
          @update:value="val => updateImage(i, 'title', val)"
        />
        <NInput
          :value="img.description ?? ''"
          size="small"
          placeholder="描述"
          @update:value="val => updateImage(i, 'description', val)"
        />
        <NInput
          :value="img.link ?? ''"
          size="small"
          placeholder="跳转链接"
          @update:value="val => updateImage(i, 'link', val)"
        />
        <div class="carousel-panel-config__actions">
          <NButton size="tiny" @click="moveImage(i, -1)">上移</NButton>
          <NButton size="tiny" @click="moveImage(i, 1)">下移</NButton>
          <NButton size="tiny" type="error" @click="removeImage(i)">删除</NButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.carousel-panel-config__file-input {
  display: none;
}
.carousel-panel-config__upload {
  display: inline-flex;
  cursor: pointer;
}
.carousel-panel-config__img-item {
  display: flex;
  gap: 8px;
  margin: 0 0 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  /* 跨整列对齐两列网格 */
  grid-column: 1 / -1;
}
.carousel-panel-config__thumb {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 4px;
  object-fit: cover;
  background: #e5e7eb;
}
.carousel-panel-config__thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #9ca3af;
}
.carousel-panel-config__img-fields {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.carousel-panel-config__actions {
  display: flex;
  gap: 6px;
}
</style>
