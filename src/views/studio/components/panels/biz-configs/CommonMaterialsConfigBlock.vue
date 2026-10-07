<!--
  2026-10-06 chenweihua
  CommonMaterialsConfigBlock — 常用资料设置块
  对齐 design/CommonMaterialsConfig.vue：资料多选（默认全选）+ 展示视图（列表/宫格）。
  契约键 materials/materialView（后端复用）；同时映射为 viewer 消费的 list 与 view 字段。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { DEFAULT_MATERIALS, materialIdsToList, materialOptions } from './workbenchOptions';

const props = defineProps<{ config: BusinessComponentConfig }>();
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 配置面板初始快照，后续通过 watch 同步 props 变更
const ids = ref<number[]>(normalizeIds((props.config as Record<string, unknown>).materials));
const view = computed(() => ((props.config as Record<string, unknown>).materialView as string) || 'list');

/** 与 design 一致：空/非法回退默认全选 */
function normalizeIds(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_MATERIALS];
  const selected = raw.map(Number).filter(n => Number.isFinite(n) && materialOptions.some(o => o.value === n));
  return selected.length ? selected : [...DEFAULT_MATERIALS];
}

watch(
  () => props.config as Record<string, unknown>,
  val => {
    ids.value = normalizeIds(val.materials);
  }
);

function onToggle(id: number, checked: boolean) {
  const next = checked ? [...ids.value, id] : ids.value.filter(v => v !== id);
  ids.value = next;
  // 与 design 语义一致：全部取消视为未配置，回退默认全选
  const selected = next.length ? next : [...DEFAULT_MATERIALS];
  emit('commit', { materials: [...selected], list: materialIdsToList([...selected]) });
}

function onView(val: 'list' | 'grid') {
  emit('commit', { materialView: val, view: val });
}
</script>

<template>
  <div>
    <div class="bcfg-field">
      <label class="bcfg-label">展示资料（默认全选）</label>
      <div class="bcfg-check-group">
        <label v-for="opt in materialOptions" :key="opt.value" class="bcfg-check">
          <input
            type="checkbox"
            :checked="ids.includes(opt.value)"
            @change="onToggle(opt.value, ($event.target as HTMLInputElement).checked)"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </div>
    <div class="bcfg-field">
      <label class="bcfg-label">展示视图</label>
      <div class="bcfg-radio-group">
        <label class="bcfg-radio" :class="{ 'is-active': view === 'list' }">
          <input type="radio" :checked="view === 'list'" @change="onView('list')" />
          <span>列表</span>
        </label>
        <label class="bcfg-radio" :class="{ 'is-active': view === 'grid' }">
          <input type="radio" :checked="view === 'grid'" @change="onView('grid')" />
          <span>宫格</span>
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bcfg-check-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
}
</style>
