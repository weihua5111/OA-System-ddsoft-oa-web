<!--
  2026-10-06 chenweihua
  NoticeColumnConfigBlock — 公告栏设置块
  对齐 design/NoticeColumnConfig.vue：顶部轮播图绑定（可清空）+ 信息栏目多选（默认全选）。
  契约键 noticeCarouselId/noticeColumns（后端复用）；选中轮播图后把图片映射为 viewer 的 notices，
  保证公告列表渲染可见；渲染模式固定 list（与 design 公告栏展示一致）。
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

/** 轮播图图片 -> 公告列表（description 作标题，linkUrl 作详情地址） */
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
    // 拉取失败静默：只保留契约键，公告列表维持现状
  }
}

function onCarousel(val: string | number | null) {
  if (val === null || val === undefined || val === '') {
    emit('commit', { noticeCarouselId: null });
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
  <div>
    <div class="bcfg-field">
      <label class="bcfg-label">顶部轮播图</label>
      <div class="bcfg-row">
        <select
          class="bcfg-select"
          :value="carouselId ?? ''"
          :disabled="loading"
          @change="onCarousel(($event.target as HTMLSelectElement).value || null)"
        >
          <option value="">不选择（默认渐变）</option>
          <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
        <button type="button" class="bcfg-list-add bcfg-refresh" :disabled="loading" @click="load">
          {{ loading ? '加载中' : '刷新' }}
        </button>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">信息栏目</label>
      <div class="bcfg-check-group">
        <label v-for="opt in noticeColumnOptions" :key="opt.value" class="bcfg-check">
          <input
            type="checkbox"
            :checked="columns.includes(opt.value)"
            @change="onColumnToggle(opt.value, ($event.target as HTMLInputElement).checked)"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </div>
    <p class="bcfg-hint">「信息栏目」决定卡片顶部展示的 tab 分类（通知公告 / 重要信息）。</p>
  </div>
</template>

<style scoped>
.bcfg-check-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
}
</style>
