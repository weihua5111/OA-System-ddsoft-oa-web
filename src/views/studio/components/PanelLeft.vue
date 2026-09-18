<script setup lang="ts">
/**
 * 20260916-chenweihua（20260917 视觉重构：rail 独立化 + 分类折叠 + 2 列网格卡片）
 * 左面板：结构（画布/页面/图层）/ 素材 / 图层(跳转) / 组件 / 变量 / 资源。
 *
 * 依赖：route.ts（LeftPanelTab）、materials/index.ts、composables/useDragFromPanel.ts、navigator/StructureNavigator
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 素材卡片只绑 pragmatic-drag-and-drop，绝不绑 es-drager —— 后者归画布内组件。
 *   2. 素材不做模式过滤：设计 / 原型 / 白板融合。
 *   3. rail 独立于内容区常驻；折叠按钮随 rail。
 *   4. 分类折叠是纯 UI 态，不进 store。
 *   5. 「图层」rail 点进 structure（N2 图层 Tab 同壳）；组件/变量/资源仍占位。
 *   20260918-chenweihua: 增 structure 页签（文档 17 N1）。
 */

import { computed, ref } from 'vue';
import type { ObjectDirective } from 'vue';
import type { LeftPanelTab } from '../route';
import { MATERIALS, MATERIAL_GROUPS } from '../materials';
import type { MaterialCategory, MaterialItem } from '../types/material';
import { useMaterialDrag } from '../composables/useDragFromPanel';
import { requestStructureSubTab } from '../core/structureNavIntent';
import StructureNavigator from './navigator/StructureNavigator.vue';

const props = defineProps<{
  activeTab: LeftPanelTab;
  collapsed: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: LeftPanelTab): void;
  (e: 'toggleCollapse'): void;
}>();

const TABS: { value: LeftPanelTab; label: string; icon: string; hint: string }[] = [
  { value: 'structure', label: '结构', icon: 'i-lucide-panel-left', hint: '' },
  { value: 'materials', label: '素材', icon: 'i-lucide-shapes', hint: '从上方卡片拖到画布即可创建。' },
  { value: 'layers', label: '图层', icon: 'i-lucide-layers', hint: '图层树在「结构」导航器 · 图层 Tab。' },
  { value: 'components', label: '组件', icon: 'i-lucide-component', hint: '组件库与变体将在里程碑 M10 接入。' },
  { value: 'variables', label: '变量', icon: 'i-lucide-braces', hint: 'Design Token 变量体系将在里程碑 M10 接入。' },
  { value: 'assets', label: '资源', icon: 'i-lucide-image', hint: '图片与素材管理将在后续里程碑接入。' }
];

const { bind, unbind } = useMaterialDrag();

const vMaterialDrag: ObjectDirective<HTMLElement, MaterialItem> = {
  mounted(el, binding) {
    bind(el, binding.value);
  },
  unmounted(el) {
    unbind(el);
  }
};

const keyword = ref('');

const groups = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  const matched = kw
    ? MATERIALS.filter(item => item.label.toLowerCase().includes(kw) || item.key.toLowerCase().includes(kw))
    : MATERIALS;
  return MATERIAL_GROUPS.map(group => ({
    ...group,
    items: matched.filter(item => item.category === group.category)
  })).filter(group => group.items.length > 0);
});

function currentTab() {
  return TABS.find(tab => tab.value === props.activeTab) ?? TABS[0];
}

const collapsedGroups = ref<ReadonlySet<MaterialCategory>>(new Set());

function toggleGroup(category: MaterialCategory) {
  const next = new Set(collapsedGroups.value);
  if (next.has(category)) next.delete(category);
  else next.add(category);
  collapsedGroups.value = next;
}

function isCollapsed(category: MaterialCategory): boolean {
  return keyword.value.trim() === '' && collapsedGroups.value.has(category);
}

function onSelectTab(value: LeftPanelTab) {
  if (value === 'layers') {
    requestStructureSubTab('layers');
    emit('update:activeTab', 'structure');
    return;
  }
  emit('update:activeTab', value);
}
</script>

<template>
  <aside class="studio-panel studio-panel--left" :class="[{ 'is-collapsed': collapsed }]">
    <nav class="studio-rail" aria-label="左面板页签">
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        class="studio-icon-btn"
        :class="[{ 'is-active': tab.value === activeTab || (tab.value === 'layers' && activeTab === 'structure') }]"
        :title="tab.label"
        @click="onSelectTab(tab.value)"
      >
        <span :class="tab.icon" />
      </button>

      <div class="studio-rail__spacer" />

      <button
        type="button"
        class="studio-icon-btn"
        :title="collapsed ? '展开面板' : '折叠面板'"
        @click="emit('toggleCollapse')"
      >
        <span class="studio-rail__collapse i-lucide-chevron-left" :class="{ 'is-rotated': collapsed }" />
      </button>
    </nav>

    <div class="studio-panel__main">
      <div v-if="activeTab !== 'structure'" class="studio-panel__head">
        <span class="studio-panel__title">{{ currentTab().label }}</span>
      </div>

      <div class="studio-panel__content" :class="{ 'is-nav': activeTab === 'structure' }">
        <StructureNavigator v-if="activeTab === 'structure'" />

        <template v-else-if="activeTab === 'materials'">
          <label class="studio-search">
            <span class="studio-search__icon i-lucide-search" />
            <input v-model="keyword" class="studio-search__input" type="search" placeholder="搜索素材" />
          </label>

          <div v-if="groups.length === 0" class="studio-panel__empty">没有匹配的素材</div>

          <section
            v-for="group in groups"
            :key="group.category"
            class="studio-materials"
            :class="[{ 'is-collapsed': isCollapsed(group.category) }]"
          >
            <button type="button" class="studio-materials__title" @click="toggleGroup(group.category)">
              <span class="studio-materials__chevron"><span class="i-lucide-chevron-right" /></span>
              <span class="studio-materials__label">{{ group.label }}</span>
              <span class="studio-materials__count">{{ group.items.length }}</span>
            </button>

            <div class="studio-materials__grid">
              <button
                v-for="material in group.items"
                :key="material.key"
                v-material-drag="material"
                type="button"
                class="studio-material-card"
                :title="`拖到画布创建${material.label}`"
              >
                <span :class="material.icon" class="studio-material-card__icon" />
                <span class="studio-material-card__label">{{ material.label }}</span>
              </button>
            </div>
          </section>
        </template>

        <p v-else class="studio-panel__empty">{{ currentTab().hint }}</p>
      </div>
    </div>
  </aside>
</template>
