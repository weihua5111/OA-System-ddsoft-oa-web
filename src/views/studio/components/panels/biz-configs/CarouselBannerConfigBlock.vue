<!--
  2026-10-06 chenweihua
  CarouselBannerConfigBlock — 轮播横幅设置块
  对齐 design/CarouselBannerConfig.vue：仅绑定顶部轮播图（可清空，空 = 默认渐变）。
  契约键 carouselId（后端复用）；选中后拉取轮播详情并把图片映射为 studio viewer 的扁平 images 字段，
  保证渲染层直接消费、配置即时生效。拉取失败静默，不阻塞配置。
-->
<script setup lang="ts">
import { onMounted } from 'vue';
import { fetchCarouselById } from '@/service/api/carousel';
import type { BusinessComponentConfig } from '../../../types/business';
import { useCarouselOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const { options, loading, load } = useCarouselOptions();

onMounted(load);

function resolveCarouselId(): string | number | null {
  const id = (props.config as Record<string, unknown>).carouselId;
  return id === null || id === undefined || id === '' ? null : (id as string | number);
}

/** 拉取轮播详情并同步为 viewer 的 images（仅在有图时提交，避免覆盖已有配置） */
async function syncImages(id: string | number) {
  try {
    const detail = await fetchCarouselById(id);
    const images = (detail?.images ?? [])
      .filter(img => img?.imageUrl)
      .map(img => ({
        src: img.imageUrl,
        title: img.description || '',
        description: '',
        link: img.linkUrl || ''
      }));
    if (images.length) emit('commit', { images });
  } catch {
    // 拉取失败静默：仅保留 carouselId，渲染维持现状
  }
}

function onChange(val: string | number | null) {
  if (val === null || val === undefined || val === '') {
    emit('commit', { carouselId: null, images: [] });
    return;
  }
  emit('commit', { carouselId: val });
  syncImages(val);
}
</script>

<template>
  <div class="bcfg-field">
    <label class="bcfg-label">顶部轮播图</label>
    <div class="bcfg-row">
      <select
        class="bcfg-select"
        :value="resolveCarouselId() ?? ''"
        :disabled="loading"
        @change="onChange(($event.target as HTMLSelectElement).value || null)"
      >
        <option value="">不选择（默认渐变）</option>
        <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
      </select>
      <button type="button" class="bcfg-list-add bcfg-refresh" :disabled="loading" @click="load">
        {{ loading ? '加载中' : '刷新' }}
      </button>
    </div>
    <p class="bcfg-hint">绑定后自动同步该轮播图的图片与描述；清空则恢复默认渐变背景。</p>
  </div>
</template>
