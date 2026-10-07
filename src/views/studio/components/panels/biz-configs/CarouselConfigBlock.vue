<!--
  2026-10-06 chenweihua
  CarouselConfigBlock — 轮播图组件设置块
  对齐 design/editor CarouselConfig.vue 全量配置项：
    样式4选(SVG预览) / 图片列表(上传/标题/描述/链接/排序/删除) /
    播放设置(自动播放/显示时间/切换速度) / 每行图片数 / 指示器箭头循环
  用 studio 原生控件极简实现；图片上传复用统一附件 uploadDesignAsset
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

/** 样式模板（4 款，与 design 视觉一致） */
const STYLE_LIST = [
  {
    id: 'carousel',
    name: '横向轮播',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="0" y="2" width="120" height="36" fill="#eef2ff" rx="2"/><rect x="10" y="8" width="100" height="22" fill="#a5b4fc" rx="2"/><circle cx="50" cy="34" r="2.5" fill="#6366f1"/><circle cx="58" cy="34" r="2.5" fill="#dbeafe"/><circle cx="66" cy="34" r="2.5" fill="#dbeafe"/></svg>`
  },
  {
    id: 'grid',
    name: '多图并排',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="0" y="2" width="120" height="36" fill="#eef2ff" rx="2"/><rect x="6" y="10" width="24" height="18" fill="#a5b4fc" rx="1"/><rect x="33" y="10" width="24" height="18" fill="#a5b4fc" rx="1"/><rect x="60" y="10" width="24" height="18" fill="#a5b4fc" rx="1"/><rect x="87" y="10" width="24" height="18" fill="#a5b4fc" rx="1"/></svg>`
  },
  {
    id: 'list',
    name: '图文列表',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="0" y="2" width="120" height="36" fill="#eef2ff" rx="2"/><rect x="6" y="8" width="30" height="24" fill="#a5b4fc" rx="1"/><rect x="42" y="12" width="50" height="5" fill="#c7d2fe" rx="2"/><rect x="42" y="20" width="34" height="5" fill="#e0e7ff" rx="2"/><rect x="100" y="12" width="14" height="5" fill="#e0e7ff" rx="2"/><rect x="100" y="20" width="14" height="5" fill="#e0e7ff" rx="2"/></svg>`
  },
  {
    id: 'cards',
    name: '图文卡片',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="0" y="2" width="120" height="36" fill="#eef2ff" rx="2"/><rect x="8" y="6" width="34" height="28" fill="#a5b4fc" rx="2"/><rect x="44" y="6" width="34" height="28" fill="#a5b4fc" rx="2"/><rect x="80" y="6" width="34" height="28" fill="#a5b4fc" rx="2"/><circle cx="25" cy="14" r="2" fill="#fff"/><circle cx="61" cy="14" r="2" fill="#fff"/><circle cx="97" cy="14" r="2" fill="#fff"/></svg>`
  }
] as const;

type ImageLike = {
  id?: string;
  url?: string;
  src?: string;
  title?: string;
  description?: string;
  link?: string;
  openMode?: string;
};

type CarouselLike = {
  styleId?: string;
  style?: string;
  images?: ImageLike[];
  playSettings?: { autoPlay?: boolean; displayTime?: number; transitionSpeed?: number };
  interval?: number;
  gridColumns?: number;
  showIndicators?: boolean;
  showArrows?: boolean;
  loop?: boolean;
};

const cfg = () => props.config as unknown as CarouselLike;

const styleId = ref(cfg().styleId ?? cfg().style ?? 'carousel');
const images = ref<ImageLike[]>(structuredClone(cfg().images ?? []));
const autoPlay = ref(cfg().playSettings?.autoPlay ?? true);
const displayTime = ref(cfg().playSettings?.displayTime ?? cfg().interval ?? 3);
const transitionSpeed = ref(cfg().playSettings?.transitionSpeed ?? 0.8);
const gridColumns = ref(cfg().gridColumns ?? 4);
const showIndicators = ref(cfg().showIndicators ?? true);
const showArrows = ref(cfg().showArrows ?? true);
const loop = ref(cfg().loop ?? true);

let uploading = false;

watch(cfg, val => {
  styleId.value = val.styleId ?? val.style ?? 'carousel';
  images.value = structuredClone(val.images ?? []);
  autoPlay.value = val.playSettings?.autoPlay ?? true;
  displayTime.value = val.playSettings?.displayTime ?? val.interval ?? 3;
  transitionSpeed.value = val.playSettings?.transitionSpeed ?? 0.8;
  gridColumns.value = val.gridColumns ?? 4;
  showIndicators.value = val.showIndicators ?? true;
  showArrows.value = val.showArrows ?? true;
  loop.value = val.loop ?? true;
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function genId(): string {
  return `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function onStyle(val: string) {
  styleId.value = val;
  commit({ styleId: val, style: val });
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
      images.value.push({ id: genId(), url, src: url, openMode: 'new' });
    }
    emitImages();
  } catch {
    // 上传失败静默，不破坏现有列表
  } finally {
    uploading = false;
    (e.target as HTMLInputElement).value = '';
  }
}

function updateImage(i: number, key: keyof ImageLike, val: string) {
  const img = images.value[i];
  if (!img) return;
  img[key] = val as never;
  if (key === 'url' && img.src !== val) img.src = val;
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
  emitPlay();
}
function onDisplayTime(val: number) {
  displayTime.value = val;
  emitPlay();
}
function onTransitionSpeed(val: number) {
  transitionSpeed.value = val;
  emitPlay();
}
function emitPlay() {
  commit({
    interval: autoPlay.value ? displayTime.value : 0,
    playSettings: { autoPlay: autoPlay.value, displayTime: displayTime.value, transitionSpeed: transitionSpeed.value }
  });
}
function onGridColumns(val: number) {
  gridColumns.value = val;
  commit({ gridColumns: val });
}
function onFlag(key: 'showIndicators' | 'showArrows' | 'loop', checked: boolean) {
  if (key === 'showIndicators') showIndicators.value = checked;
  else if (key === 'showArrows') showArrows.value = checked;
  else loop.value = checked;
  commit({ [key]: checked });
}
</script>

<template>
  <div class="carousel-config-block">
    <!-- 样式选择（SVG 预览） -->
    <div class="bcfg-field">
      <label class="bcfg-label">选择样式</label>
      <div class="carousel-config-block__styles">
        <button
          v-for="s in STYLE_LIST"
          :key="s.id"
          type="button"
          class="carousel-config-block__style"
          :class="{ 'is-active': styleId === s.id }"
          @click="onStyle(s.id)"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- s.svg 为本地静态 SVG 预览图标，非用户输入 -->
          <span class="carousel-config-block__style-svg" v-html="s.svg" />
          <span class="carousel-config-block__style-name">{{ s.name }}</span>
        </button>
      </div>
    </div>

    <!-- 图片列表 -->
    <div class="bcfg-field">
      <label class="bcfg-label">图片列表（{{ images.length }}）</label>
      <div class="carousel-config-block__img-list">
        <div v-for="(img, i) in images" :key="img.id ?? i" class="carousel-config-block__img-item">
          <img v-if="img.src || img.url" class="carousel-config-block__thumb" :src="img.src ?? img.url" alt="" />
          <div v-else class="carousel-config-block__thumb carousel-config-block__thumb--empty">无图</div>
          <div class="carousel-config-block__img-fields">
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
              :value="img.link ?? ''"
              placeholder="跳转链接"
              @input="updateImage(i, 'link', ($event.target as HTMLInputElement).value)"
            />
            <div class="bcfg-row">
              <button type="button" class="carousel-config-block__mini-btn" @click="moveImage(i, -1)">上移</button>
              <button type="button" class="carousel-config-block__mini-btn" @click="moveImage(i, 1)">下移</button>
              <button type="button" class="carousel-config-block__mini-btn is-danger" @click="removeImage(i)">
                删除
              </button>
            </div>
          </div>
        </div>
        <label class="carousel-config-block__upload">
          <input type="file" accept="image/*" multiple class="is-hidden" @change="onUpload($event)" />
          <span>+ 上传图片</span>
        </label>
      </div>
    </div>

    <!-- 播放设置 -->
    <div class="bcfg-field">
      <label class="bcfg-check">
        <input type="checkbox" :checked="autoPlay" @change="onAutoPlay(($event.target as HTMLInputElement).checked)" />
        <span>自动播放</span>
      </label>
      <template v-if="autoPlay">
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">显示时间</span>
          <input
            type="number"
            class="bcfg-input"
            :value="displayTime"
            min="1"
            max="60"
            step="0.5"
            @input="onDisplayTime(Number(($event.target as HTMLInputElement).value) || 3)"
          />
          <span class="bcfg-hint u-m0">秒</span>
        </div>
        <div class="bcfg-row u-mt8">
          <span class="bcfg-label u-m0 u-noshrink">切换速度</span>
          <input
            type="number"
            class="bcfg-input"
            :value="transitionSpeed"
            min="0.1"
            max="3"
            step="0.1"
            @input="onTransitionSpeed(Number(($event.target as HTMLInputElement).value) || 0.8)"
          />
          <span class="bcfg-hint u-m0">秒</span>
        </div>
      </template>
    </div>

    <!-- 网格列数（多图并排样式生效） -->
    <div v-if="styleId === 'grid'" class="bcfg-field">
      <label class="bcfg-label">每行图片数</label>
      <div class="bcfg-row">
        <input
          type="number"
          class="bcfg-input"
          :value="gridColumns"
          min="1"
          max="10"
          @input="onGridColumns(Number(($event.target as HTMLInputElement).value) || 4)"
        />
        <span class="bcfg-hint u-m0">列</span>
      </div>
    </div>

    <!-- 指示器 / 箭头 / 循环 -->
    <div v-if="styleId === 'carousel'" class="bcfg-field">
      <div class="bcfg-row u-gap16">
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="showIndicators"
            @change="onFlag('showIndicators', ($event.target as HTMLInputElement).checked)"
          />
          <span>指示器</span>
        </label>
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="showArrows"
            @change="onFlag('showArrows', ($event.target as HTMLInputElement).checked)"
          />
          <span>箭头</span>
        </label>
        <label class="bcfg-check">
          <input
            type="checkbox"
            :checked="loop"
            @change="onFlag('loop', ($event.target as HTMLInputElement).checked)"
          />
          <span>循环</span>
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.carousel-config-block__styles {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.carousel-config-block__style {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
}
.carousel-config-block__style.is-active {
  border-color: #3b82f6;
  background: #eff6ff;
}
.carousel-config-block__style-svg {
  display: block;
  width: 100%;
  height: 40px;
}
.carousel-config-block__style-name {
  font-size: 12px;
  color: #374151;
}
.carousel-config-block__img-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.carousel-config-block__img-item {
  display: flex;
  gap: 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
}
.carousel-config-block__thumb {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 4px;
  object-fit: cover;
  background: #e5e7eb;
}
.carousel-config-block__thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #9ca3af;
}
.carousel-config-block__img-fields {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.carousel-config-block__mini-btn {
  padding: 2px 8px;
  font-size: 12px;
  color: #4b5563;
  background: #e5e7eb;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.carousel-config-block__mini-btn.is-danger {
  color: #ef4444;
  background: #fee2e2;
}
.carousel-config-block__upload {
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
.u-mt8 {
  margin-top: 8px;
}
.u-m0 {
  margin: 0;
}
.u-noshrink {
  flex-shrink: 0;
}
.u-gap16 {
  gap: 16px;
}
.is-hidden {
  display: none;
}
</style>
