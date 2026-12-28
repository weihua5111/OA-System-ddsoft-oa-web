<script setup lang="ts">
/**
 * 20260916-chenweihua（20260917 视觉重构：rail 独立化 + 分类折叠 + 2 列网格卡片）
 * 左面板：结构（画布/页面/图层）/ 素材 / 组件 / 变量 / 资源 / 插件。
 *
 * 依赖：route.ts（LeftPanelTab）、materials/index.ts、composables/useDragFromPanel.ts、navigator/StructureNavigator
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 素材卡片只绑 pragmatic-drag-and-drop，绝不绑 es-drager —— 后者归画布内组件。
 *   2. 素材不做模式过滤：设计 / 原型 / 白板融合。
 *   3. rail 独立于内容区常驻；折叠按钮随 rail。
 *   4. 分类折叠是纯 UI 态，不进 store。
 *   5. 图层树在「结构」导航器内切换，不再单独占 rail 位。20260922-chenweihua
 *   20260918-chenweihua: 增 structure 页签（文档 17 N1）。
 *   20260919-chenweihua: 组件库与变量页接入 M10 面板。
 *   20260919-chenweihua: 插件页接入 M11。
 *   20260919-chenweihua: 模板页接入 M12 六套白板模板。
 *   20260922-chenweihua: 拖宽分隔条 + 浮动/停靠（P1-T26-16）。
 *   20260930-chenweihua: 素材 / 组件 / 资产三页的搜索框收进标题栏，由搜索按钮控制展开，
 *                        交互对齐结构导航器的「搜索画布」。
 *   20261001-chenweihua: 移除 rail 上的「组件」「变量」两个页签 —— 它们与「资产」页的
 *                        「组件 / 变量 / 样式」是同一批面板，资产页还多统一搜索，属重复入口。
 */

import { computed, defineAsyncComponent, defineComponent, h, ref, watch } from 'vue';
import type { ObjectDirective } from 'vue';
import type { LeftPanelTab } from '../route';
import { useDocumentStore, useUiStore } from '../stores';
import { MAX_MATERIAL_NODES_PER_PAGE } from '../core/constants';
import { MATERIALS, MATERIAL_GROUPS } from '../materials';
import type { MaterialCategory, MaterialItem } from '../types/material';
import { useMaterialDrag } from '../composables/useDragFromPanel';
import StructureNavigator from './navigator/StructureNavigator.vue';

const props = defineProps<{
  activeTab: LeftPanelTab;
  collapsed: boolean;
  /** 是否浮动在画布之上（脱离三栏） */
  floating?: boolean;
  /**
   * 20261010-chenweihua：项目加载中。
   * 与画布骨架同一口径：整页数据未就绪时内容区显示骨架，避免闪一下空面板。
   */
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:activeTab', value: LeftPanelTab): void;
  (e: 'toggleCollapse'): void;
  (e: 'toggleFloat'): void;
  (e: 'resizeStart', event: PointerEvent): void;
  (e: 'resizeReset'): void;
  (e: 'floatDragStart', event: PointerEvent): void;
}>();

// 20260930-性能优化：左栏默认落在「结构」页，StructureNavigator 保留静态。
// 其余页签各自独立，首访最多只显示其中一个，其余全部按需异步加载。
// UX 不变：这些面板仍由 v-if="activeTab === '...'" 控制渲染，只是 JS 推迟到首次点开时拉取。
// 位置受两个 ESLint 规则约束：import/first 要求排在全部 import 之后，
// vue/define-macros-order 要求排在 defineProps/defineEmits 之后。
const AssetsPanel = defineAsyncComponent(() => import('./panels/AssetsPanel.vue'));
const PluginPanel = defineAsyncComponent(() => import('./panels/PluginPanel.vue'));
const TemplatePanel = defineAsyncComponent(() => import('./panels/TemplatePanel.vue'));
// 评论入口已注释关闭（同 TABS 里的 'comments' 一项）：面板没有渲染点，异步组件也不必再注册。
// 恢复时连同下面模板里的 CommentPanel 分支一起取消注释即可。20261216-chenweihua
// const CommentPanel = defineAsyncComponent(() => import('./panels/CommentPanel.vue'));
const VersionPanel = defineAsyncComponent(() => import('./panels/VersionPanel.vue'));
/**
 * 20261228-chenweihua STUDIO 加载体验：AI 助手面板首访按需拉取 chunk，
 * 冷启动/慢网络下不能是空白 —— 150ms 后显示加载占位，chunk 失败显示可重试提示（重挂载即可重试）。
 */
const AiAssistantPanelLoading = defineComponent({
  name: 'AiAssistantPanelLoading',
  render: () =>
    h(
      'div',
      {
        class: 'studio-panel__empty',
        'data-role': 'ai-panel-loading',
        role: 'status',
        'aria-live': 'polite'
      },
      'AI 助手面板加载中，请稍候…'
    )
});
const AiAssistantPanelError = defineComponent({
  name: 'AiAssistantPanelError',
  render: () =>
    h(
      'div',
      {
        class: 'studio-panel__empty',
        'data-role': 'ai-panel-error',
        role: 'alert'
      },
      'AI 助手面板加载失败，请刷新页面重试'
    )
});
const AIAssistantPanel = defineAsyncComponent({
  loader: () => import('./panels/AIAssistantPanel.vue'),
  loadingComponent: AiAssistantPanelLoading,
  errorComponent: AiAssistantPanelError,
  delay: 150
});
const StudioAiConfigDialog = defineAsyncComponent(() => import('./StudioAiConfigDialog.vue'));

const TABS: { value: LeftPanelTab; label: string; icon: string; hint: string }[] = [
  { value: 'structure', label: '结构', icon: 'i-lucide-panel-left', hint: '' },
  { value: 'materials', label: '素材', icon: 'i-lucide-shapes', hint: '从上方卡片拖到画布即可创建。' },
  { value: 'assets', label: '资产', icon: 'i-lucide-folder-open', hint: '' },
  { value: 'templates', label: '模板', icon: 'i-lucide-layout-template', hint: '' },
  // 评论入口已注释关闭（检索该关键字，同批次多处）：
  // 页签按钮一撤，评论面板就没有入口了。LeftPanelTab 联合类型与 prefs 校验刻意保持原样，
  // 恢复时取消本行注释即可，老数据里的评论钉 / leftTab='comments' 偏好都还在。
  // { value: 'comments', label: '评论', icon: 'i-lucide-message-square', hint: '' },
  { value: 'versions', label: '版本', icon: 'i-lucide-clock', hint: '' },
  { value: 'plugins', label: '插件', icon: 'i-lucide-puzzle', hint: '' },
  { value: 'ai', label: 'AI 助手', icon: 'i-lucide-sparkles', hint: '' }
];

const ui = useUiStore();
const documentStore = useDocumentStore();
// 只读页不起拖：与模板面板同口径，避免「拖得起、放不下、不报错」。20261216-chenweihua
const { bind, unbind } = useMaterialDrag({ canDrag: () => !documentStore.currentPageReadonly });

/**
 * 素材页标题栏的额度读数：当前页已用 / 上限。
 * 口径与新增拦截同源（store.materialNodeCount → core/nodeLimit），面板显示的数不会和实际拦截对不上。
 * 20261214-chenweihua
 */
const materialUsage = computed(() => documentStore.materialNodeCount);
const materialUsageText = computed(() => `${materialUsage.value}/${MAX_MATERIAL_NODES_PER_PAGE}`);
const materialFull = computed(() => materialUsage.value >= MAX_MATERIAL_NODES_PER_PAGE);

const vMaterialDrag: ObjectDirective<HTMLElement, MaterialItem> = {
  mounted(el, binding) {
    bind(el, binding.value);
  },
  unmounted(el) {
    unbind(el);
  }
};

const keyword = ref('');
const aiConfigOpen = ref(false);
/** AI 助手面板实例类型（类型级 import，无运行时代价）。20260930-性能优化 */
type AIAssistantPanelInstance = InstanceType<(typeof import('./panels/AIAssistantPanel.vue'))['default']>;
const aiPanelRef = ref<AIAssistantPanelInstance | null>(null);

/**
 * 20260930-chenweihua
 * 标题栏搜索按钮：只有素材 / 资产两页有搜索框，把它收进标题栏，
 * 交互对齐结构导航器的「搜索画布」——默认收起，点按钮才展开搜索框，再点收起。
 * 开合态按页签各存一份，切页签互不影响。
 */
/** 素材卡片标题最多展示 4 个字，完整名称靠 title 悬浮提示 */
function shortLabel(label: string): string {
  return label.length > 4 ? label.slice(0, 4) : label;
}

const SEARCH_TABS = ['materials', 'assets'] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

const SEARCH_TITLES: Record<SearchTab, string> = {
  materials: '搜索素材',
  assets: '搜索资产'
};

const searchOpen = ref<Record<SearchTab, boolean>>({
  materials: false,
  assets: false
});

/** 页签是否带搜索框——只有这两个页签的标题栏才出现搜索按钮。 */
function hasSearch(tab: LeftPanelTab): boolean {
  return (SEARCH_TABS as readonly string[]).includes(tab);
}

/** 读页签的搜索开合态；非搜索页签恒为 false。 */
function searchOpenOf(tab: LeftPanelTab): boolean {
  return hasSearch(tab) ? searchOpen.value[tab as SearchTab] : false;
}

/** 搜索按钮的悬浮提示（调用处已限定在带搜索的页签）。 */
function searchTitleOf(tab: LeftPanelTab): string {
  return SEARCH_TITLES[tab as SearchTab];
}

/**
 * 点标题栏搜索按钮：展开 / 收起。收起时清空素材搜索词，避免「没有搜索框却仍在过滤」的错觉。
 * 组件、资产两页的搜索词归各自面板持有，由它们收到 searchOpen=false 时自行清空。
 */
function toggleSearch(tab: LeftPanelTab) {
  if (!hasSearch(tab)) return;
  const key = tab as SearchTab;
  const next = !searchOpen.value[key];
  searchOpen.value = { ...searchOpen.value, [key]: next };
  if (!next && key === 'materials') keyword.value = '';
}

/** 标题栏右侧是否有动作按钮（搜索 / AI 模型配置）。 */
const headHasActions = computed(() => props.activeTab === 'ai' || hasSearch(props.activeTab));

/**
 * 20260930-chenweihua：资产搜索的快捷键入口（Shift+E → ui.openAssetsPanel）靠聚焦序递增驱动聚焦。
 * 搜索框改成按钮展开后必须同步展开，否则聚焦落空，等于丢掉原有的「一键搜资产」。
 */
watch(
  () => ui.assetsSearchFocusTick,
  () => {
    searchOpen.value = { ...searchOpen.value, assets: true };
  }
);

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
  emit('update:activeTab', value);
}

/**
 * 评论入口已注释关闭：偏好里可能残留 leftTab='comments'（旧版本存过），
 * 那样内容区一个分支都命中不到、页签栏也没有高亮项，看着像左侧面板坏了。
 * 这里把它纠回「结构」；走 emit 而不是就地改 props，是让父级顺手写回偏好，刷新后不再复发。
 * 20261216-chenweihua
 */
watch(
  () => props.activeTab,
  value => {
    if (!TABS.some(tab => tab.value === value)) emit('update:activeTab', 'structure');
  },
  { immediate: true }
);

/**
 * 20260929-chenweihua：结构导航器的分组标题条（「画布」那行）也当浮动拖位把手。
 * 拖位判定统一收在 usePanelLayout 的 startFloatDrag 里（它自己会跳过按钮等交互元素，
 * 并用 4px 阈值 + 吞随后的 click 来区分「点一下」和「拖走」），这里只做事件转交，
 * 不给导航器另加一套拖动逻辑。只认标题条，其余区域不拦截，免得误吞列表里的点击。
 */
function onContentPointerDown(event: PointerEvent) {
  if (!props.floating) return;
  if (!(event.target instanceof Element) || !event.target.closest('.studio-nav__section-head')) return;
  emit('floatDragStart', event);
}

function onAiConfigSaved() {
  aiPanelRef.value?.reloadModels?.();
}
</script>

<template>
  <aside class="studio-panel studio-panel--left" :class="[{ 'is-collapsed': collapsed, 'is-floating': floating }]">
    <nav
      class="studio-rail"
      aria-label="左面板页签"
      @pointerdown="floating ? emit('floatDragStart', $event) : undefined"
    >
      <button
        v-for="tab in TABS"
        :key="tab.value"
        type="button"
        class="studio-icon-btn"
        :class="[{ 'is-active': tab.value === activeTab }]"
        :title="tab.label"
        @click="onSelectTab(tab.value)"
      >
        <span :class="tab.icon" />
        <!--
          20260929-chenweihua：页签名称常显（原来只靠 title 悬浮提示），对齐参考稿的图标+文字竖排；
          title 保留，鼠标悬停时仍能看到完整名称
        -->
        <span class="studio-rail__label">{{ tab.label }}</span>
      </button>

      <div class="studio-rail__spacer" />

      <button
        type="button"
        class="studio-icon-btn"
        :title="floating ? '停靠面板' : '浮动面板'"
        @click="emit('toggleFloat')"
      >
        <span :class="floating ? 'i-lucide-panel-left' : 'i-lucide-app-window'" />
      </button>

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
      <div
        v-if="activeTab !== 'structure'"
        class="studio-panel__head"
        :class="{ 'is-float-drag': floating, 'studio-panel__head--with-actions': headHasActions }"
        @pointerdown="floating ? emit('floatDragStart', $event) : undefined"
      >
        <!--
          20261010-chenweihua：素材页的搜索框常驻标题栏（取代标题文字），不再由按钮控制开合；
          资产页维持「点按钮展开」的旧交互
        -->
        <label v-if="activeTab === 'materials'" class="studio-search studio-search--head">
          <span class="studio-search__icon i-lucide-search" />
          <input v-model="keyword" class="studio-search__input" type="search" placeholder="搜索素材" />
        </label>
        <span v-else class="studio-panel__title">{{ currentTab().label }}</span>
        <div v-if="headHasActions" class="studio-panel__head-actions">
          <!-- 20261214-chenweihua：素材页显示当前页已用额度，满了变红；拦截仍以 store 为准 -->
          <span
            v-if="activeTab === 'materials'"
            class="studio-panel__quota"
            :class="{ 'is-full': materialFull }"
            :title="materialFull ? '已达上限，先删除部分组件才能继续添加' : '当前页面素材组件数量'"
          >
            {{ materialUsageText }}
          </span>
          <!--
            20260930-chenweihua：搜索按钮放标题栏，点了才在下方展开搜索框（同「搜索画布」），
            再点收起；展开态保持高亮，免得看不出当前是开是关。
            20261010-chenweihua：素材页搜索已常驻标题栏，按钮只保留给资产页
          -->
          <button
            v-if="hasSearch(activeTab) && activeTab !== 'materials'"
            type="button"
            class="studio-icon-btn"
            :class="{ 'is-on': searchOpenOf(activeTab) }"
            :title="searchTitleOf(activeTab)"
            @click="toggleSearch(activeTab)"
          >
            <span class="i-lucide-search" />
          </button>
          <button
            v-if="activeTab === 'ai'"
            type="button"
            class="studio-icon-btn"
            title="AI 模型配置"
            @click="aiConfigOpen = true"
          >
            <span class="i-lucide-settings" />
          </button>
        </div>
      </div>

      <div
        class="studio-panel__content"
        :class="{ 'is-nav': activeTab === 'structure' }"
        @pointerdown="onContentPointerDown"
      >
        <!-- 20261010-chenweihua：加载骨架（分组标题 + 卡片网格），与画布骨架同一呼吸节奏 -->
        <div v-if="loading" class="studio-panel__skeleton" role="status" aria-live="polite" aria-label="面板内容加载中">
          <div v-for="i in 3" :key="i" class="studio-panel__skeleton-group">
            <span class="studio-panel__skeleton-line is-title" />
            <div class="studio-panel__skeleton-grid">
              <span v-for="j in 4" :key="j" class="studio-panel__skeleton-card" />
            </div>
          </div>
        </div>
        <template v-else>
          <StructureNavigator v-if="activeTab === 'structure'" />

          <template v-else-if="activeTab === 'materials'">
            <!-- 20261010-chenweihua：搜索框移入标题栏常驻显示，内容区只留素材列表 -->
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
                  :title="material.label"
                >
                  <span :class="material.icon" class="studio-material-card__icon" />
                  <span class="studio-material-card__label">{{ shortLabel(material.label) }}</span>
                </button>
              </div>
            </section>
          </template>

          <AssetsPanel v-else-if="activeTab === 'assets'" :search-open="searchOpenOf('assets')" />
          <TemplatePanel v-else-if="activeTab === 'templates'" />
          <!-- 评论入口已注释关闭：见上方 TABS 的说明（activeTab 已被纠回 structure，这里不会再命中）。20261216-chenweihua -->
          <!-- <CommentPanel v-else-if="activeTab === 'comments'" /> -->
          <VersionPanel v-else-if="activeTab === 'versions'" />
          <PluginPanel v-else-if="activeTab === 'plugins'" />
          <AIAssistantPanel v-else-if="activeTab === 'ai'" ref="aiPanelRef" />

          <p v-else class="studio-panel__empty">{{ currentTab().hint }}</p>
        </template>
      </div>
    </div>

    <!-- 右侧分隔条：拖宽 / 双击复位；折叠时隐藏 -->
    <div
      v-show="!collapsed"
      class="studio-panel-resizer studio-panel-resizer--left"
      title="拖动调整宽度，双击复位"
      @pointerdown="emit('resizeStart', $event)"
      @dblclick.prevent="emit('resizeReset')"
    />
    <StudioAiConfigDialog :open="aiConfigOpen" @close="aiConfigOpen = false" @saved="onAiConfigSaved" />
  </aside>
</template>
