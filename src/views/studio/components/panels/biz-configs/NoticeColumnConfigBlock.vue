<!--
  2026-10-08 chenweihua
  NoticeColumnConfigBlock — 公告栏配置
  对齐 design/NoticeColumnConfig.vue：顶部轮播图绑定 + 信息栏目多选
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { fetchCarouselById } from '@/service/api/carousel';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_NOTICE_COLUMNS, noticeColumnOptions, useCarouselOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const { options, loading, load } = useCarouselOptions();

onMounted(load);

const cfg = () => props.config as Record<string, unknown>;

const carouselId = computed(() => {
  const id = cfg().noticeCarouselId;
  return id === null || id === undefined || id === '' ? null : (id as string | number);
});
const columns = ref<string[]>(normalizeColumns(cfg().noticeColumns));

function normalizeColumns(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_NOTICE_COLUMNS];
  return raw.map(String);
}

watch(
  () => cfg().noticeColumns,
  val => {
    columns.value = normalizeColumns(val);
  }
);

async function syncNotices(id: string | number) {
  try {
    const detail = await fetchCarouselById(id);
    const notices = (detail?.images ?? [])
      .filter(img => img?.imageUrl || img?.description)
      .map((img, i) => ({
        id: String(img.id ?? `n${i}`),
        title: img.description || `公告 ${i + 1}`,
        type: 'normal' as const,
        tag: '通知',
        date: '',
        url: img.linkUrl || ''
      }));
    if (notices.length) emit('commit', { notices });
  } catch {
    // 拉取失败静默
  }
}

function onCarousel(val: string | number | null) {
  if (val === null || val === undefined || val === '') {
    // 清空轮播图时同步清空已同步的公告列表，避免残留渲染
    emit('commit', { noticeCarouselId: null, notices: [] });
    return;
  }
  emit('commit', { noticeCarouselId: val });
  syncNotices(val);
}

function onColumnToggle(value: string, checked: boolean) {
  const next = checked ? [...columns.value, value] : columns.value.filter(v => v !== value);
  columns.value = next.length ? next : [...DEFAULT_NOTICE_COLUMNS];
  emit('commit', { noticeColumns: [...columns.value] });
}
</script>

<template>
  <div class="config-panel">
    <div class="config-row">
      <span class="config-label">顶部轮播图：</span>
      <NSelect
        :value="carouselId"
        :options="options"
        :loading="loading"
        clearable
        filterable
        placeholder="选择轮播图（不选则默认渐变）"
        style="min-width: 260px"
        @update:value="onCarousel"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </div>
    <div class="config-row">
      <span class="config-label">信息栏目：</span>
      <div style="display: flex; flex-wrap: wrap; gap: 8px 16px; flex: 1">
        <NCheckbox
          v-for="opt in noticeColumnOptions"
          :key="opt.value"
          :checked="columns.includes(opt.value)"
          @update:checked="onColumnToggle(opt.value, $event)"
        >
          {{ opt.label }}
        </NCheckbox>
      </div>
    </div>
    <p class="config-tip">「信息栏目」决定卡片顶部展示的 tab 分类（通知公告 / 重要信息）。</p>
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
