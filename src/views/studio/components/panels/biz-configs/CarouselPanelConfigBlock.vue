<!--
  2026-10-07 chenweihua
  CarouselPanelConfigBlock — 轮播面板设置块
  对齐 design CarouselPanelViewer 外部 props（autoplay/interval/showThumbnails）与
  design CarouselConfig 图片列表（上传/标题/描述/链接/排序/删除）。
  契约键 config.images / autoPlay / interval(ms) / showThumbnails；
  viewer 缺省回退内置默认图，设置项写入后即时生效。
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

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

const images = ref<PanelImage[]>(structuredClone(cfg().images ?? []));
const autoPlay = ref(cfg().autoPlay ?? true);
const intervalSec = ref((cfg().interval ?? 4000) / 1000);
const showThumbnails = ref(cfg().showThumbnails ?? true);

let uploading = false;

watch(
  () => props.config,
  val => {
    const c = val as unknown as PanelCarousel;
    images.value = structuredClone(c.images ?? []);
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
  commit({ images: structuredClone(images.value) });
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
  <div>
    <!-- 播放设置 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input type="checkbox" :checked="autoPlay" @change="onAutoPlay(($event.target as HTMLInputElement).checked)" />
        <span>自动播放</span>
      </label>
      <template v-if="autoPlay">
        <div class="bcfg-row carousel-panel-config__row-gap">
          <span class="bcfg-label carousel-panel-config__inline-label">切换间隔</span>
          <input
            type="number"
            class="bcfg-input"
            :value="intervalSec"
            min="1"
            max="60"
            step="1"
            @input="onInterval(Number(($event.target as HTMLInputElement).value) || 4)"
          />
          <span class="bcfg-hint carousel-panel-config__inline-hint">秒</span>
        </div>
      </template>
    </div>

    <!-- 缩略图 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input
          type="checkbox"
          :checked="showThumbnails"
          @change="onShowThumbnails(($event.target as HTMLInputElement).checked)"
        />
        <span>显示缩略图</span>
      </label>
    </div>

    <!-- 图片列表 -->
    <div class="bcfg-field">
      <label class="bcfg-label">图片列表（{{ images.length }}）</label>
      <div class="carousel-panel-config__img-list">
        <div v-for="(img, i) in images" :key="img.id ?? i" class="carousel-panel-config__img-item">
          <img v-if="img.image" class="carousel-panel-config__thumb" :src="img.image" alt="" />
          <div v-else class="carousel-panel-config__thumb carousel-panel-config__thumb--empty">无图</div>
          <div class="carousel-panel-config__img-fields">
            <input
              type="text"
              class="bcfg-input"
              :value="img.title ?? ''"
              placeholder="标题"
              @input="updateImage(i, 'title', ($event.target as HTMLInputElement).value)"
            />
            <input
              type="text"
              class="bcfg-input"
              :value="img.description ?? ''"
              placeholder="描述"
              @input="updateImage(i, 'description', ($event.target as HTMLInputElement).value)"
            />
            <input
              type="text"
              class="bcfg-input"
              :value="img.link ?? ''"
              placeholder="跳转链接"
              @input="updateImage(i, 'link', ($event.target as HTMLInputElement).value)"
            />
            <div class="bcfg-row">
              <button type="button" class="carousel-panel-config__mini-btn" @click="moveImage(i, -1)">上移</button>
              <button type="button" class="carousel-panel-config__mini-btn" @click="moveImage(i, 1)">下移</button>
              <button type="button" class="carousel-panel-config__mini-btn is-danger" @click="removeImage(i)">
                删除
              </button>
            </div>
          </div>
        </div>
        <label class="carousel-panel-config__upload">
          <input
            type="file"
            accept="image/*"
            multiple
            class="carousel-panel-config__file-input"
            @change="onUpload($event)"
          />
          <span>+ 上传图片</span>
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.carousel-panel-config__row-gap {
  margin-top: 8px;
}
.carousel-panel-config__inline-label {
  margin: 0;
  flex-shrink: 0;
}
.carousel-panel-config__inline-hint {
  margin: 0;
}
.carousel-panel-config__file-input {
  display: none;
}
.carousel-panel-config__img-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.carousel-panel-config__img-item {
  display: flex;
  gap: 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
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
.carousel-panel-config__mini-btn {
  padding: 2px 8px;
  font-size: 12px;
  color: #4b5563;
  background: #e5e7eb;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.carousel-panel-config__mini-btn.is-danger {
  color: #ef4444;
  background: #fee2e2;
}
.carousel-panel-config__upload {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
  font-size: 13px;
  color: #2563eb;
  background: #eff6ff;
  border: 1px dashed #93c5fd;
  border-radius: 6px;
  cursor: pointer;
}
</style>
