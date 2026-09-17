<script setup lang="ts">
/**
 * 20260916-chenweihua（20260917 视觉重构：rail 独立化 + 分类折叠 + 2 列网格卡片）
 * 左面板：素材（可拖入画布）/ 图层 / 组件 / 变量 / 资源 五个页签。
 *
 * 依赖：route.ts（LeftPanelTab）、materials/index.ts、composables/useDragFromPanel.ts
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 素材卡片只绑 pragmatic-drag-and-drop，绝不绑 es-drager —— 后者归画布内组件，
 *      两者同时绑在一个 DOM 上会互相抢事件（DOM 隔离纪律，见文档 01 §4）。
 *   2. 素材**不做模式过滤**：设计 / 原型 / 白板是融合的，四类素材同列。
 *      曾经按"当前模式"过滤素材，那正是把三者重新拆开的写法，已删除。
 *   3. rail（页签图标栏）独立于内容区常驻：折叠面板时只保留 rail，语义等同
 *      Figma 左侧的窄工具条。折叠按钮随 rail 走 —— 内容区隐藏后不能依赖它展开。
 *   4. 分类折叠是纯 UI 态，不进 store：本地 ref 持有 Set、整套替换触发响应；
 *      搜索时自动展开全部分类，避免「搜到了却被折叠挡住」的观感。
 *   5. 除素材外的页签仍是占位（图层 M7、组件与变量 M10、资源 M6），
 *      页签切换必须真实生效 —— 点了没反应会让人误判为功能故障。
 */

import { computed, ref } from 'vue';
import type { ObjectDirective } from 'vue';
import type { LeftPanelTab } from '../route';
import { MATERIALS, MATERIAL_GROUPS } from '../materials';
import type { MaterialCategory, MaterialItem } from '../types/material';
import { useMaterialDrag } from '../composables/useDragFromPanel';

const props = defineProps<{
  activeTab: LeftPanelTab;
  collapsed: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: LeftPanelTab): void;
  // emit 名用 camelCase，模板端写作 @toggle-collapse 由 Vue 归一化匹配
  (e: 'toggleCollapse'): void;
}>();

/** 页签清单。图标写成字面量类名，UnoCSS 才能静态提取（拼接变量会静默丢图标） */
const TABS: { value: LeftPanelTab; label: string; icon: string; hint: string }[] = [
  { value: 'materials', label: '素材', icon: 'i-lucide-shapes', hint: '从上方卡片拖到画布即可创建。' },
  { value: 'layers', label: '图层', icon: 'i-lucide-layers', hint: '图层树将在里程碑 M7 接入。' },
  { value: 'components', label: '组件', icon: 'i-lucide-component', hint: '组件库与变体将在里程碑 M10 接入。' },
  { value: 'variables', label: '变量', icon: 'i-lucide-braces', hint: 'Design Token 变量体系将在里程碑 M10 接入。' },
  { value: 'assets', label: '资源', icon: 'i-lucide-image', hint: '图片与素材管理将在里程碑 M6 接入。' }
];

const { bind, unbind } = useMaterialDrag();

/**
 * 把素材卡片变成拖拽源。
 * 用指令而不是函数 ref：函数 ref 每次重渲染都会重建绑定，
 * 而指令只在挂载/卸载时各触发一次。
 */
const vMaterialDrag: ObjectDirective<HTMLElement, MaterialItem> = {
  mounted(el, binding) {
    bind(el, binding.value);
  },
  unmounted(el) {
    unbind(el);
  }
};

const keyword = ref('');

/** 按关键字过滤后仍按分类分组；空分组直接不展示，避免出现空的分类标题 */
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

/** 当前页签的元信息，用于面板标题与占位说明 */
function currentTab() {
  return TABS.find(tab => tab.value === props.activeTab) ?? TABS[0];
}

/** 被折叠的分类集合。Set 语义天然去重；整体替换触发响应式 */
const collapsedGroups = ref<ReadonlySet<MaterialCategory>>(new Set());

/** 切换一个分类的折叠状态（不可变更新，避免就地修改 Set 不触发响应） */
function toggleGroup(category: MaterialCategory) {
  const next = new Set(collapsedGroups.value);
  if (next.has(category)) next.delete(category);
  else next.add(category);
  collapsedGroups.value = next;
}

/** 折叠判断：搜索时强制展开（keyword 非空 → 折叠态不生效），否则看用户折叠状态 */
function isCollapsed(category: MaterialCategory): boolean {
  return keyword.value.trim() === '' && collapsedGroups.value.has(category);
}
</script>

<template>
  <aside class="studio-panel studio-panel--left" :class="[{ 'is-collapsed': collapsed }]">
    <!-- rail：独立窄条，常驻。折叠面板后内容区消失，只有它还能操作 -->
    <nav class="studio-rail" aria-label="左面板页签">
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        class="studio-icon-btn"
        :class="[{ 'is-active': tab.value === activeTab }]"
        :title="tab.label"
        @click="emit('update:activeTab', tab.value)"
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
      <div class="studio-panel__head">
        <span class="studio-panel__title">{{ currentTab().label }}</span>
      </div>

      <div class="studio-panel__content">
        <template v-if="activeTab === 'materials'">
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
