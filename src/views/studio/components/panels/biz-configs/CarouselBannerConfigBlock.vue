<!--
  2026-10-08 chenweihua
  CarouselBannerConfigBlock — 轮播横幅配置
  对齐 design/CarouselBannerConfig.vue：绑定轮播图数据源，改用 Naive UI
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
    // 拉取失败静默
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
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">轮播图：</span>
      <NSelect
        :value="resolveCarouselId()"
        :options="options"
        :loading="loading"
        clearable
        filterable
        placeholder="选择轮播图（不选则默认渐变）"
        style="min-width: 260px"
        @update:value="onChange"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </div>
    <p class="config-tip">选择工作台中用户看到的轮播图数据源，保存后即在工作台该卡片展示。</p>
  </div>
</template>

<style scoped>
.config-panel {
  padding: 8px 0;
}
.config-tip {
  font-size: 12px;
  color: #999;
  margin: 0;
}
</style>
