<!--
  2026-10-08 chenweihua
  CarouselConfigBlock — 轮播图组件设置块
  对齐 design/editor CarouselConfig.vue 布局（config-row 行式 + label 左 70px 右对齐），
  控件全部替换为 naive-ui（NRadioGroup/NRadio/NInput/NInputNumber/NSelect/NCheckbox/NButton）。
  渲染契约 id 保留新版：carousel/grid/list/cards（不复刻旧版 '1'/'2'/'3'/'4'）。
  commit 保留渲染契约字段 style + playSettings/interval 双写。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NInput, NInputNumber, NRadio, NRadioGroup, NSelect } from 'naive-ui';
import type { BusinessComponentConfig } from '../../../types/business';
import { deepToRaw } from '../../../utils/biz/safeClone';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 样式模板（渲染契约 id 不变，名称对齐 design：多图并排→多图轮播） */
const STYLE_LIST = [
  {
    id: 'carousel',
    name: '横向轮播',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="0" y="2" width="120" height="36" fill="#eef2ff" rx="2"/><rect x="10" y="8" width="100" height="22" fill="#a5b4fc" rx="2"/><circle cx="50" cy="34" r="2.5" fill="#6366f1"/><circle cx="58" cy="34" r="2.5" fill="#dbeafe"/><circle cx="66" cy="34" r="2.5" fill="#dbeafe"/></svg>`
  },
  {
    id: 'grid',
    name: '多图轮播',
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
  /** 是否显示描述（design 字段，默认显示） */
  showDescription?: boolean;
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
const images = ref<ImageLike[]>(deepToRaw(cfg().images ?? []));
const autoPlay = ref(cfg().playSettings?.autoPlay ?? true);
const displayTime = ref(cfg().playSettings?.displayTime ?? 4.0);
const transitionSpeed = ref(cfg().playSettings?.transitionSpeed ?? 0.8);
const gridColumns = ref(cfg().gridColumns ?? 5);
const showIndicators = ref(cfg().showIndicators ?? true);
const showArrows = ref(cfg().showArrows ?? true);
const loop = ref(cfg().loop ?? true);

let uploading = false;

watch(cfg, val => {
  styleId.value = val.styleId ?? val.style ?? 'carousel';
  images.value = deepToRaw(val.images ?? []);
  autoPlay.value = val.playSettings?.autoPlay ?? true;
  displayTime.value = val.playSettings?.displayTime ?? 4.0;
  transitionSpeed.value = val.playSettings?.transitionSpeed ?? 0.8;
  gridColumns.value = val.gridColumns ?? 5;
  showIndicators.value = val.showIndicators ?? true;
  showArrows.value = val.showArrows ?? true;
  loop.value = val.loop ?? true;
});

/** 表头全选：行均未显式关闭时视为全开（design isAllShowDescription 语义） */
const allShowDescription = computed({
  get: () => images.value.every(img => img.showDescription !== false),
  set: (v: boolean) => {
    for (const img of images.value) img.showDescription = v;
    emitImages();
  }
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
      images.value.push({ id: genId(), url, src: url, openMode: 'new', showDescription: true });
    }
    emitImages();
  } catch {
    // 上传失败静默，不破坏现有列表
  } finally {
    uploading = false;
    (e.target as HTMLInputElement).value = '';
  }
}

function updateImage(i: number, key: keyof ImageLike, val: string | boolean) {
  const img = images.value[i];
  if (!img) return;
  (img as Record<string, unknown>)[key] = val;
  if (key === 'url' && img.src !== val) img.src = val as string;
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

function onAutoPlay(val: 'auto' | 'manual') {
  autoPlay.value = val === 'auto';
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
  <div class="title-config">
    <!-- 模块样式 -->
    <div class="config-row wide">
      <span class="config-label">模块样式：</span>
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
          <span class="carousel-config-block__style-svg" v-html="sanitizeRichTextHtml(s.svg)" />
          <span class="carousel-config-block__style-name">{{ s.name }}</span>
        </button>
      </div>
    </div>

    <!-- 图片列表 -->
    <div class="config-row wide">
      <span class="config-label">图片列表：</span>
      <span v-if="images.length" class="unit">共 {{ images.length }} 张</span>
      <label v-if="images.length" class="carousel-config-block__desc-all">
        <NCheckbox :checked="allShowDescription" size="small" @update:checked="v => (allShowDescription = v)" />
        <span class="unit">全部显示描述</span>
      </label>
    </div>
    <div class="config-row wide indent">
      <span class="config-label"></span>
      <label class="carousel-config-block__upload">
        <input type="file" accept="image/*" multiple class="is-hidden" @change="onUpload($event)" />
        <NButton size="small">+ 上传图片</NButton>
      </label>
    </div>
    <div v-for="(img, i) in images" :key="img.id ?? i" class="carousel-config-block__img-item wide">
      <div class="carousel-config-block__img-row">
        <img v-if="img.src || img.url" class="carousel-config-block__thumb" :src="img.src ?? img.url" alt="" />
        <div v-else class="carousel-config-block__thumb carousel-config-block__thumb--empty">无图</div>
        <NInput
          :value="img.link ?? ''"
          size="small"
          placeholder="跳转链接"
          class="carousel-config-block__link"
          @update:value="val => updateImage(i, 'link', val)"
        />
        <NSelect
          :value="img.openMode ?? 'new'"
          size="small"
          :options="[
            { label: '新窗口', value: 'new' },
            { label: '当前页', value: 'current' }
          ]"
          class="carousel-config-block__open-mode"
          @update:value="val => updateImage(i, 'openMode', val)"
        />
        <NCheckbox
          :checked="img.showDescription !== false"
          size="small"
          title="显示描述"
          class="carousel-config-block__desc-toggle"
          @update:checked="val => updateImage(i, 'showDescription', val)"
        >
          描述
        </NCheckbox>
        <div class="carousel-config-block__sort">
          <NButton size="tiny" @click="moveImage(i, -1)">上移</NButton>
          <NButton size="tiny" @click="moveImage(i, 1)">下移</NButton>
          <NButton size="tiny" type="error" @click="removeImage(i)">删除</NButton>
        </div>
      </div>
      <div class="carousel-config-block__img-row">
        <NInput
          :value="img.title ?? ''"
          size="small"
          placeholder="标题"
          class="flex-1"
          @update:value="val => updateImage(i, 'title', val)"
        />
        <NInput
          :value="img.description ?? ''"
          size="small"
          :disabled="img.showDescription === false"
          placeholder="图片描述"
          class="flex-1"
          @update:value="val => updateImage(i, 'description', val)"
        />
      </div>
    </div>

    <!-- 轮播设置 -->
    <div class="config-row">
      <span class="config-label">轮播设置：</span>
      <NRadioGroup :value="autoPlay ? 'auto' : 'manual'" @update:value="onAutoPlay">
        <NRadio value="auto">自动轮播</NRadio>
        <NRadio value="manual">手动轮播</NRadio>
      </NRadioGroup>
    </div>
    <div v-if="autoPlay" class="config-row indent">
      <span class="config-label">展示时间：</span>
      <NInputNumber
        :value="displayTime"
        :min="1"
        :max="30"
        :step="0.5"
        size="small"
        class="num-input"
        @update:value="v => onDisplayTime(v ?? 4.0)"
      />
      <span class="unit">秒</span>
    </div>
    <div class="config-row indent">
      <span class="config-label">切换速度：</span>
      <NInputNumber
        :value="transitionSpeed"
        :min="0.1"
        :max="5"
        :step="0.1"
        size="small"
        class="num-input"
        @update:value="v => onTransitionSpeed(v ?? 0.8)"
      />
      <span class="unit">秒</span>
    </div>

    <!-- 每行图片数（多图轮播/图文卡片样式生效） -->
    <div v-if="styleId === 'grid' || styleId === 'cards'" class="config-row indent">
      <span class="config-label">每行图片：</span>
      <NInputNumber
        :value="gridColumns"
        :min="1"
        :max="10"
        size="small"
        class="num-input"
        @update:value="v => onGridColumns(v ?? 5)"
      />
      <span class="unit">列</span>
    </div>

    <!-- 指示器 / 箭头 / 循环（仅横向轮播样式生效） -->
    <div v-if="styleId === 'carousel'" class="config-row wide">
      <span class="config-label"></span>
      <NCheckbox :checked="showIndicators" size="small" @update:checked="v => onFlag('showIndicators', v)">
        指示器
      </NCheckbox>
      <NCheckbox :checked="showArrows" size="small" @update:checked="v => onFlag('showArrows', v)">箭头</NCheckbox>
      <NCheckbox :checked="loop" size="small" @update:checked="v => onFlag('loop', v)">循环</NCheckbox>
    </div>
  </div>
</template>

<style scoped>
.carousel-config-block__styles {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.carousel-config-block__style {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 4px;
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
  height: 36px;
}
.carousel-config-block__style-name {
  font-size: 12px;
  color: #374151;
}
.carousel-config-block__desc-all {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 8px;
  cursor: pointer;
}
.carousel-config-block__img-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 0 8px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  /* 跨整列对齐两列网格（图片编辑卡内含链接/标题/描述两行控件，必须占满整行） */
  grid-column: 1 / -1;
}
.carousel-config-block__img-item.wide {
  /* 显式标记，与 .wide 规则保持一致 */
}
.carousel-config-block__img-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.carousel-config-block__thumb {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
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
.carousel-config-block__link {
  flex: 1;
  min-width: 0;
}
.carousel-config-block__open-mode {
  flex: 0 0 90px;
}
.carousel-config-block__desc-toggle {
  flex-shrink: 0;
  white-space: nowrap;
}
.carousel-config-block__sort {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.carousel-config-block__upload {
  display: inline-flex;
  cursor: pointer;
}
.is-hidden {
  display: none;
}
</style>
