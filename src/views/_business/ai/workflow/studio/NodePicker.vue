<script setup lang="ts">
/**
 * Studio 节点面板：搜索、分组、键盘上下选择与回车添加。20261223-chenweihua
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NIcon, NInput } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import { NODE_CATEGORIES, type NodeTypeMeta, creatableNodeTypes } from '../registry';

const props = defineProps<{
  show: boolean;
  pendingSource?: string;
}>();
const emit = defineEmits<{
  'update:show': [value: boolean];
  select: [type: string];
}>();

const keyword = ref('');
const activeIndex = ref(0);
const inputRef = ref<InstanceType<typeof NInput> | null>(null);
const listRef = ref<HTMLElement | null>(null);

const filtered = computed<NodeTypeMeta[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  const all = creatableNodeTypes();
  if (!kw) return all;
  return all.filter(item =>
    [item.label, item.shortLabel, item.type, item.hint, categoryTitle(item.category)]
      .join(' ')
      .toLowerCase()
      .includes(kw)
  );
});

const groups = computed(() =>
  NODE_CATEGORIES.map(cat => ({
    ...cat,
    items: filtered.value.filter(item => item.category === cat.key)
  })).filter(group => group.items.length > 0)
);

const flatItems = computed(() => groups.value.flatMap(group => group.items));

function categoryTitle(key: string): string {
  return NODE_CATEGORIES.find(item => item.key === key)?.title || '';
}

function close(): void {
  emit('update:show', false);
}

function choose(item: NodeTypeMeta): void {
  emit('select', item.type);
  emit('update:show', false);
  keyword.value = '';
}

function onKeydown(event: KeyboardEvent): void {
  const total = flatItems.value.length;
  if (!total) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % total;
    scrollActive();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = (activeIndex.value - 1 + total) % total;
    scrollActive();
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const picked = flatItems.value[activeIndex.value];
    if (picked) choose(picked);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    close();
  }
}

function scrollActive(): void {
  nextTick(() => {
    const el = listRef.value?.querySelector<HTMLElement>('.wf-palette-item.is-keyboard');
    el?.scrollIntoView({ block: 'nearest' });
  });
}

watch(
  () => props.show,
  value => {
    if (!value) return;
    keyword.value = '';
    activeIndex.value = 0;
    nextTick(() => inputRef.value?.focus());
  }
);
watch(keyword, () => {
  activeIndex.value = 0;
});
</script>

<template>
  <div v-if="show" class="wf-palette-mask" @click.self="close">
    <div class="wf-palette" role="dialog" aria-label="添加节点">
      <div class="wf-palette-head">
        <div class="wf-palette-heading">
          <span class="wf-palette-title">添加节点</span>
          <span v-if="pendingSource" class="wf-palette-sub">将从「{{ pendingSource }}」连接</span>
        </div>
        <button type="button" class="wf-icon-btn" title="关闭" @click="close">
          <NIcon :size="16"><CloseOutline /></NIcon>
        </button>
      </div>
      <div class="wf-palette-search">
        <NInput
          ref="inputRef"
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="搜索节点，支持名称、类型或说明"
          @keydown="onKeydown"
        >
          <template #prefix>
            <NIcon :size="15"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>
      <div ref="listRef" class="wf-palette-list">
        <template v-for="group in groups" :key="group.key">
          <div class="wf-palette-group">{{ group.title }}</div>
          <button
            v-for="item in group.items"
            :key="item.type"
            type="button"
            class="wf-palette-item"
            :class="[`tone-${item.tone}`, { 'is-keyboard': flatItems[activeIndex]?.type === item.type }]"
            @mouseenter="activeIndex = flatItems.findIndex(x => x.type === item.type)"
            @click="choose(item)"
          >
            <span class="wf-palette-icon">
              <NIcon :size="17"><component :is="item.icon" /></NIcon>
            </span>
            <span class="wf-palette-info">
              <span class="wf-palette-name">
                {{ item.label }}
                <em>{{ item.type }}</em>
              </span>
              <span class="wf-palette-hint">{{ item.hint }}</span>
            </span>
            <span class="wf-palette-plus">+</span>
          </button>
        </template>
        <div v-if="!groups.length" class="wf-palette-empty">没有匹配的节点类型</div>
      </div>
      <div class="wf-palette-foot">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 添加</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wf-palette-mask {
  position: absolute;
  inset: 0;
  z-index: 30;
  background: rgb(0 0 0 / 12%);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 54px;
}
.wf-palette {
  width: min(440px, calc(100% - 24px));
  max-height: calc(100% - 84px);
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  box-shadow: 0 18px 48px rgb(var(--base-text-color) / 18%);
  overflow: hidden;
}
.wf-palette-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 8px;
}
.wf-palette-heading { display: flex; align-items: baseline; gap: 8px; }
.wf-palette-title { font-size: 14px; font-weight: 600; }
.wf-palette-sub { font-size: 11px; color: rgb(var(--base-text-color) / 55%); }
.wf-icon-btn {
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: rgb(var(--base-text-color) / 60%);
}
.wf-icon-btn:hover { background: rgb(var(--base-text-color) / 7%); color: rgb(var(--base-text-color)); }
.wf-palette-search { padding: 0 14px 8px; }
.wf-palette-list { flex: 1; overflow: auto; padding: 0 8px 8px; }
.wf-palette-group {
  padding: 8px 7px 4px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: rgb(var(--base-text-color) / 45%);
  text-transform: uppercase;
}
.wf-palette-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: rgb(var(--base-text-color));
  --wf-accent: rgb(var(--primary-color));
  --wf-accent-soft: rgb(var(--primary-color) / 12%);
}
.wf-palette-item.tone-success { --wf-accent: rgb(var(--success-color)); --wf-accent-soft: rgb(var(--success-color) / 12%); }
.wf-palette-item.tone-info { --wf-accent: rgb(var(--info-color)); --wf-accent-soft: rgb(var(--info-color) / 12%); }
.wf-palette-item.tone-warning { --wf-accent: rgb(var(--warning-color)); --wf-accent-soft: rgb(var(--warning-color) / 14%); }
.wf-palette-item.tone-neutral { --wf-accent: rgb(var(--base-text-color) / 55%); --wf-accent-soft: rgb(var(--base-text-color) / 8%); }
.wf-palette-item:hover,
.wf-palette-item.is-keyboard { background: rgb(var(--base-text-color) / 4%); border-color: rgb(var(--base-text-color) / 12%); }
.wf-palette-icon {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--wf-accent-soft);
  color: var(--wf-accent);
}
.wf-palette-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.wf-palette-name { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.wf-palette-name em {
  font-style: normal;
  font-size: 9px;
  font-weight: 500;
  padding: 0 4px;
  border-radius: 4px;
  color: rgb(var(--base-text-color) / 48%);
  background: rgb(var(--base-text-color) / 6%);
}
.wf-palette-hint { font-size: 11px; color: rgb(var(--base-text-color) / 55%); line-height: 15px; }
.wf-palette-plus { font-size: 18px; color: rgb(var(--base-text-color) / 35%); }
.wf-palette-item:hover .wf-palette-plus,
.wf-palette-item.is-keyboard .wf-palette-plus { color: var(--wf-accent); }
.wf-palette-empty { padding: 28px 12px; text-align: center; font-size: 12px; color: rgb(var(--base-text-color) / 50%); }
.wf-palette-foot {
  display: flex;
  gap: 14px;
  padding: 8px 14px;
  border-top: 1px solid rgb(var(--base-text-color) / 8%);
  font-size: 11px;
  color: rgb(var(--base-text-color) / 50%);
  background: rgb(var(--base-text-color) / 2%);
}
.wf-palette-foot kbd {
  display: inline-block;
  min-width: 17px;
  padding: 0 4px;
  margin-right: 3px;
  border-radius: 4px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  font-size: 10px;
  line-height: 16px;
  text-align: center;
  font-family: inherit;
}
</style>