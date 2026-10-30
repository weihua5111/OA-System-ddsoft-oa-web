<script setup lang="ts">
/**
 * 20260917-chenweihua
 * 画布背景面板：五种背景类型 + 作用域（本页 / 全部页）+ 网格与吸附偏好（M6）。
 *
 * 依赖：stores/document.ts、stores/prefs.ts、core/paint.ts、components/commons/*
 * 被依赖：components/PanelRight.vue
 * 约束：
 *   1. **面板直接读 store**，不再由外壳逐项透传 props。
 *      背景面板要读写十几项数据（类型、颜色、渐变、网格、吸附开关…），
 *      全部经 PanelRight 中转会让它长成一个几十项 props 的纯管道；
 *      PanelRight 仍然不碰 store，只负责「选中与否决定显示哪个面板」。
 *   2. 作用域是本面板最容易理解错的一处：
 *      「全部页」写文档背景（所有未覆盖页面的兜底），「本页」写页面覆盖。
 *      页面覆盖为 null 才叫「继承」，与「设成 none」是两件事。
 *   3. 切换背景类型时**保留能保留的参数**（纯色→网格沿用颜色、线性↔径向沿用色标），
 *      每次切换都重置成默认值会让用户反复重配。
 */

import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue';
import type { CanvasBackground, GradientStop } from '../../types/paint';
import type { WorkspaceBackgroundScope } from '../../types/schema';
import { useDocumentStore, usePrefsStore } from '../../stores';
import ColorPicker from '../commons/ColorPicker.vue';
import PanelTitleHint from '../commons/PanelTitleHint.vue';

defineOptions({ name: 'StudioBackgroundPanel' });

/**
 * 20261030-性能优化：渐变编辑器改按需加载。
 * 它只服务「线性 / 径向」两个分支，而本面板正是右栏**未选中对象时的默认面板**，
 * 打开编辑器第一眼就是它 —— 默认背景类型是纯色，渐变编辑器一行都不会渲染。
 * 原先静态 import 会把它连同 core/gradientPresets.ts 一起拖进首屏关键路径。
 * 改成异步后与 commons/ColorPicker.vue 里对同一组件的处理保持一致（那里也因循环依赖异步）。
 * UX 不变：分支由 v-else-if 控制，首次切到渐变时才拉 chunk，之后常驻缓存。
 */
const GradientEditor = defineAsyncComponent(() => import('../commons/GradientEditor.vue'));

/** 不用 document 作变量名，避免模板里与原生 document 混淆。20260923-chenweihua */
const docStore = useDocumentStore();
const prefs = usePrefsStore();

/** 非画布底色写入范围；默认仅本页面。20260923-chenweihua */
const workspaceScope = ref<WorkspaceBackgroundScope>('page');

const WORKSPACE_SCOPE_OPTIONS: { value: WorkspaceBackgroundScope; label: string }[] = [
  { value: 'page', label: '仅本页面' },
  { value: 'canvas', label: '同画布' },
  { value: 'project', label: '同项目' }
];

type BackgroundType = CanvasBackground['type'];
type GridBackground = Extract<CanvasBackground, { type: 'grid' }>;
type LinearBackground = Extract<CanvasBackground, { type: 'linear' }>;
type ImageBackground = Extract<CanvasBackground, { type: 'image' }>;

const TYPES: { value: BackgroundType; label: string; icon: string }[] = [
  { value: 'none', label: '无', icon: 'i-lucide-ban' },
  { value: 'solid', label: '纯色', icon: 'i-lucide-square' },
  { value: 'grid', label: '网格', icon: 'i-lucide-grid-3x3' },
  { value: 'linear', label: '线性', icon: 'i-lucide-align-horizontal-justify-center' },
  { value: 'radial', label: '径向', icon: 'i-lucide-circle-dot' },
  { value: 'image', label: '图片', icon: 'i-lucide-image' }
];

const FIT_OPTIONS: { value: ImageBackground['fit']; label: string }[] = [
  { value: 'fill', label: '拉伸' },
  { value: 'contain', label: '完整显示' },
  { value: 'cover', label: '裁剪填满' },
  { value: 'tile', label: '平铺' }
];

/**
 * 当前页 / 当前画布是否设了覆盖。用于分段选中态、「恢复继承」按钮与写入范围判定。
 *
 * 这里必须**直接读 doc** 建立依赖：doc 是 shallowRef，markStruct 只把文档对象
 * 浅拷贝换新；而 currentPage / currentCanvas 是 computed，重算后取出的仍是
 * **同一个页面/画布对象**，Vue 按 Object.is 判定「值没变」，就不会通知下游 ——
 * 于是写完 background 本计算值不刷新，分段一直停在原层、「恢复继承」也永远不出现，
 * 看着就是点不动。读 doc（markStruct 会换新对象）即可稳定收到每次结构性变更。
 * 20260930-chenweihua / 20261006-chenweihua
 */
const pageOverride = computed(() => {
  if (!docStore.doc) return null;
  return docStore.currentPage?.background ?? null;
});
const canvasOverride = computed(() => {
  if (!docStore.doc) return null;
  return docStore.currentCanvas?.background ?? null;
});
const current = computed<CanvasBackground>(() => docStore.effectiveBackground);
const currentType = computed<BackgroundType>(() => current.value.type);

/** 当前生效色（页→画布→项目）；取色器展示用。20260923-chenweihua */
const workspaceBg = computed(() => {
  void docStore.version;
  return docStore.effectiveWorkspaceBackground ?? '#e0e0e0';
});

/** 当前写入范围内是否已有自定义色（「恢复默认」可点）。20260923-chenweihua */
const hasWorkspaceBgAtScope = computed(() => {
  void docStore.version;
  const value = docStore.doc;
  if (!value) return false;
  if (workspaceScope.value === 'project') return Boolean(value.workspaceBackground);
  if (workspaceScope.value === 'canvas') {
    return Boolean(docStore.currentCanvas?.workspaceBackground);
  }
  return Boolean(docStore.currentPage?.workspaceBackground);
});

function onWorkspaceBg(color: string) {
  docStore.setWorkspaceBackground(color, workspaceScope.value);
}

function clearWorkspaceBg() {
  docStore.setWorkspaceBackground('#e0e0e0', workspaceScope.value);
}

/**
 * 切换生效范围：立即把当前生效色提升到该层（与「画板背景作用域」点击即写入一致）。
 * 否则只改写入目标时，取色器同色会被短路，同画布/同项目永远写不进去。20260923-chenweihua
 */
function setWorkspaceScope(scope: WorkspaceBackgroundScope) {
  workspaceScope.value = scope;
  const color = docStore.effectiveWorkspaceBackground;
  if (color) docStore.setWorkspaceBackground(color, scope);
}

/** 新建渐变时的默认色标。用画布底衬到强调色的过渡，比纯黑白更容易看出方向 */
const DEFAULT_STOPS = [
  { pos: 0, color: '#ffffff' },
  { pos: 1, color: '#a5d8ff' }
];

/** 当前写入范围：本页覆盖优先，其次画布覆盖，都没有则落到文档。20261006-chenweihua */
function currentWriteScope(): 'page' | 'canvas' | 'document' {
  if (pageOverride.value !== null) return 'page';
  if (canvasOverride.value !== null) return 'canvas';
  return 'document';
}

/**
 * 按当前分段写入：有本页覆盖 → page，其次有画布覆盖 → canvas，否则 → document。
 * 以前一律写 page，在「全部页」下改色会偷偷变成本页覆盖。20260923-chenweihua
 * 20261006-chenweihua：补 canvas 层，与「同画布」分段对齐。
 */
function set(background: CanvasBackground) {
  docStore.setBackground(background, currentWriteScope());
}

/** 分段「本页」：把当前生效背景落到页面覆盖。20260923-chenweihua */
function applyPageScope() {
  docStore.setBackground(current.value, 'page');
}

/**
 * 分段「同画布」：先清本页覆盖，再把当前生效背景落到画布级。
 * 不清本页覆盖的话页覆盖仍优先，分段会一直停在「本页」，看着像点不动。20261006-chenweihua
 */
function applyCanvasScope() {
  if (pageOverride.value !== null) docStore.setBackground(null, 'page');
  docStore.setBackground(current.value, 'canvas');
}

/** 分段「全部页」：升到文档并清本页/画布覆盖，选中态才会切过去。20260923-chenweihua */
function applyDocumentScope() {
  docStore.applyBackgroundToAllPages(current.value);
}

/** 仅清本页覆盖，文档背景不动。20260923-chenweihua */
function clearPageOverride() {
  docStore.setBackground(null, 'page');
}

/**
 * 切换背景类型。
 * 参数能沿用的就沿用：纯色与网格共享底色、线性与径向共享色标，
 * 每次切换都重置会让「试一圈再选回来」变成一件很烦的事。
 */
function switchType(type: BackgroundType) {
  if (type === currentType.value) return;
  if (type === 'none') {
    set({ type: 'none' });
    return;
  }
  if (type === 'solid') {
    set({ type: 'solid', color: reusableBaseColor() });
    return;
  }
  if (type === 'grid') {
    set({ type: 'grid', size: prefs.prefs.gridSize, color: '#e0e0e0', bg: reusableBaseColor(), style: 'line' });
    return;
  }
  if (type === 'radial') {
    set({ type: 'radial', stops: reusableStops() });
    return;
  }
  if (type === 'linear') {
    const previous = current.value;
    set({ type: 'linear', angle: previous.type === 'linear' ? previous.angle : 90, stops: reusableStops() });
    return;
  }
  set({ type: 'image', url: '', fit: 'cover', opacity: 1, bg: '#ffffff' });
}

/** 可沿用的底色：网格取底色、纯色取颜色，其余给白色 */
function reusableBaseColor(): string {
  const previous = current.value;
  if (previous.type === 'grid') return previous.bg;
  if (previous.type === 'solid') return previous.color;
  return '#ffffff';
}

/** 可沿用的色标：线性与径向通用，其余给一套默认渐变 */
function reusableStops(): GradientStop[] {
  const previous = current.value;
  if (previous.type === 'linear' || previous.type === 'radial') return previous.stops;
  return DEFAULT_STOPS;
}

/** 类型相关的局部更新。只在类型匹配时生效，避免把网格参数写进渐变对象 */
function patchGrid(patch: Partial<GridBackground>) {
  if (current.value.type !== 'grid') return;
  set({ ...current.value, ...patch });
}

function patchLinear(patch: Partial<LinearBackground>) {
  if (current.value.type !== 'linear') return;
  set({ ...current.value, ...patch });
}

function patchRadial(stops: Extract<CanvasBackground, { type: 'radial' }>['stops']) {
  if (current.value.type !== 'radial') return;
  set({ ...current.value, stops });
}

function patchImage(patch: Partial<ImageBackground>) {
  if (current.value.type !== 'image') return;
  set({ ...current.value, ...patch });
}

function onGridSize(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  // 间距为 0 或负数会让网格退化成满屏实色，这里直接拒绝而不是写进去再兜底
  if (!Number.isFinite(value) || value <= 0) return;
  patchGrid({ size: value });
}

function onImageUrl(event: Event) {
  patchImage({ url: (event.target as HTMLInputElement).value.trim() });
}

/**
 * 下拉框的取值一律走具名处理器。
 *
 * 不在模板里写 `($event.target as HTMLSelectElement).value as Fit`：
 * 模板表达式走模板编译器，不保证支持 TS 的类型断言，
 * 把断言留在 script 里可避免「开发态能跑、构建态才报错」。
 */
function onGridStyle(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  patchGrid({ style: value === 'dot' ? 'dot' : 'line' });
}

function onFit(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  const fit = FIT_OPTIONS.find(option => option.value === value);
  if (fit) patchImage({ fit: fit.value });
}

function onImageOpacity(event: Event) {
  const value = Number((event.target as HTMLInputElement).value) / 100;
  if (!Number.isFinite(value)) return;
  patchImage({ opacity: Math.min(1, Math.max(0, value)) });
}

function onTileScale(event: Event) {
  const value = Number((event.target as HTMLInputElement).value) / 100;
  if (!Number.isFinite(value) || value <= 0) return;
  patchImage({ tileScale: value });
}

function onGridGapSize(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value <= 0) return;
  prefs.updatePrefs({ gridSize: value });
}

/** 与网格互斥：开参考线吸附时关掉网格，与拖出线联动一致。20260918-chenweihua */
function toggleSnapToGuide() {
  if (prefs.prefs.snapToGuide) {
    prefs.updatePrefs({ snapToGuide: false });
    return;
  }
  prefs.updatePrefs({ snapToGuide: true, snapToGrid: false });
}

/**
 * 与参考线互斥：开网格时关掉参考线吸附，关网格时把参考线吸附还回来。
 * 关网格必须显式回写 snapToGuide=true：开网格时把它置了 false，
 * 这里不还原的话用户「开一次网格再关掉」后参考线吸附就永久停在关闭态，
 * 拖动时的实时间距数值与等间距着色会一起消失，且会随后台同步带到其它设备。
 * 20260918-chenweihua 20261007-修正非对称回写
 */
function toggleSnapToGrid() {
  if (prefs.prefs.snapToGrid) {
    prefs.updatePrefs({ snapToGrid: false, snapToGuide: true });
    return;
  }
  prefs.updatePrefs({ snapToGrid: true, snapToGuide: false });
}

/** 布局网格吸附独立开关（像素网格独占时本项无效）。20260923-chenweihua */
function toggleSnapToLayoutGrid() {
  prefs.updatePrefs({ snapToLayoutGrid: !prefs.prefs.snapToLayoutGrid });
}

/**
 * 辅助网格线颜色。
 *
 * 取色器展示的是**当前实际生效的颜色**：未设置自定义值时读主题令牌 --st-grid 的真实取值，
 * 用户看到什么色、画布上就是什么色；一旦动过取色器才写入自定义值。
 * 不在这里抄一份默认色常量：默认色随浅/深主题不同，抄一份就会与画布上的实际颜色漂移。
 * 令牌要在主题类名落到 DOM 之后才读得到，故与 OverlayCanvas 同款用 nextTick 补一次。20261002-chenweihua
 */
const rootEl = ref<HTMLElement | null>(null);
const defaultGridColor = ref('#e8e8e8');

function readDefaultGridColor() {
  const el = rootEl.value;
  if (!el) return;
  const value = getComputedStyle(el).getPropertyValue('--st-grid').trim();
  if (value) defaultGridColor.value = value;
}

const gridColorShown = computed(() => prefs.prefs.gridColor || defaultGridColor.value);

function onGridColor(color: string) {
  prefs.updatePrefs({ gridColor: color });
}

/** 清掉自定义色：空串即「未设置」，网格线回到跟随主题默认 */
function clearGridColor() {
  prefs.updatePrefs({ gridColor: '' });
}

onMounted(readDefaultGridColor);
watch(
  () => prefs.resolvedTheme,
  () => nextTick(readDefaultGridColor)
);
</script>

<template>
  <div ref="rootEl" class="studio-bg-panel">
    <h4 class="studio-group__title">
      画板背景作用域
      <PanelTitleHint
        text="「全部页」写入文档画板背景，作为所有未单独设置的页面兜底；「同画布」写入当前画布，对该画布下未单独设置的页生效；「本页」只影响当前页画板内底色。"
      />
    </h4>
    <div class="studio-seg">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': pageOverride !== null }]"
        :aria-pressed="pageOverride !== null"
        @click="applyPageScope"
      >
        本页
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': pageOverride === null && canvasOverride !== null }]"
        :aria-pressed="pageOverride === null && canvasOverride !== null"
        title="写入当前画布，对该画布下未单独设置的页生效"
        @click="applyCanvasScope"
      >
        同画布
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': pageOverride === null && canvasOverride === null }]"
        :aria-pressed="pageOverride === null && canvasOverride === null"
        @click="applyDocumentScope"
      >
        全部页
      </button>
      <button
        v-if="pageOverride !== null"
        type="button"
        class="studio-chip"
        title="恢复成跟随画布/文档背景（不清空上层背景）"
        @click="clearPageOverride"
      >
        恢复继承
      </button>
    </div>

    <h4 class="studio-group__title">画板背景类型</h4>
    <div class="studio-bg-types">
      <button
        v-for="item in TYPES"
        :key="item.value"
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': item.value === currentType }]"
        :aria-pressed="item.value === currentType"
        @click="switchType(item.value)"
      >
        <span :class="item.icon" />
        <span>{{ item.label }}</span>
      </button>
    </div>

    <template v-if="current.type === 'solid'">
      <ColorPicker
        label="颜色"
        :model-value="current.color"
        @update:model-value="set({ type: 'solid', color: $event })"
      />
    </template>

    <template v-else-if="current.type === 'grid'">
      <div class="studio-prop">
        <span class="studio-prop__label">间距</span>
        <div class="studio-prop__body">
          <input
            class="studio-input studio-input--num"
            type="number"
            min="1"
            :value="current.size"
            @input="onGridSize"
          />
          <select class="studio-select" :value="current.style ?? 'line'" @change="onGridStyle">
            <option value="line">线</option>
            <option value="dot">点</option>
          </select>
        </div>
      </div>
      <!--
        画板背景的网格线色暂不开放：它的标签与「网格与吸附」里的辅助网格线取色器同名，容易误改。
        控件先整段注释保留，勿删；将来要恢复直接解注释即可（渲染侧仍会读 current.color）。
      -->
      <!-- <ColorPicker label="网格线" :model-value="current.color" @update:model-value="patchGrid({ color: $event })" /> -->
      <ColorPicker label="底色" :model-value="current.bg" @update:model-value="patchGrid({ bg: $event })" />
    </template>

    <template v-else-if="current.type === 'linear'">
      <GradientEditor
        mode="linear"
        :model-value="current.stops"
        :angle="current.angle"
        @update:model-value="patchLinear({ stops: $event })"
        @update:angle="patchLinear({ angle: $event })"
      />
    </template>

    <template v-else-if="current.type === 'radial'">
      <GradientEditor mode="radial" :model-value="current.stops" @update:model-value="patchRadial" />
    </template>

    <template v-else-if="current.type === 'image'">
      <div class="studio-prop">
        <span class="studio-prop__label">图片地址</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            :value="current.url"
            placeholder="粘贴图片链接"
            spellcheck="false"
            @change="onImageUrl"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">铺放</span>
        <div class="studio-prop__body">
          <select class="studio-select" :value="current.fit" @change="onFit">
            <option v-for="option in FIT_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
      </div>
      <div v-if="current.fit === 'tile'" class="studio-prop">
        <span class="studio-prop__label">平铺缩放</span>
        <div class="studio-prop__body">
          <input
            class="studio-range"
            type="range"
            min="5"
            max="200"
            :value="Math.round((current.tileScale ?? 1) * 100)"
            @input="onTileScale"
          />
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="Math.round((current.tileScale ?? 1) * 100)"
            @input="onTileScale"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">透明度</span>
        <div class="studio-prop__body">
          <input
            class="studio-range"
            type="range"
            min="0"
            max="100"
            :value="Math.round(current.opacity * 100)"
            @input="onImageOpacity"
          />
          <input
            class="studio-input studio-input--num"
            type="number"
            :value="Math.round(current.opacity * 100)"
            @input="onImageOpacity"
          />
        </div>
      </div>
      <ColorPicker
        label="底色"
        :model-value="current.bg ?? '#ffffff'"
        @update:model-value="patchImage({ bg: $event })"
      />
      <p class="studio-panel__hint">图片透明区域会露出底色。</p>
    </template>

    <h4 class="studio-group__title">
      非画布区域
      <PanelTitleHint
        text="编辑器画板外的工作区底色，以及预览时画板外的 letterbox 区域（与上方「画板背景」无关）。点选生效范围会把当前底色提升到该层；同画布/同项目会清掉更下层的覆盖，切页才能一致。"
      />
    </h4>
    <div class="studio-seg">
      <button
        v-for="item in WORKSPACE_SCOPE_OPTIONS"
        :key="item.value"
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': workspaceScope === item.value }]"
        :aria-pressed="workspaceScope === item.value"
        :title="`生效范围：${item.label}（点击即把当前底色提升到该范围）`"
        @click="setWorkspaceScope(item.value)"
      >
        {{ item.label }}
      </button>
    </div>
    <div class="studio-prop studio-prop--grid-toggle">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.workspaceGridVisible }]"
        :aria-pressed="prefs.prefs.workspaceGridVisible"
        title="在非画布区域显示辅助网格（仅编辑器显示，不属于文档内容）"
        @click="prefs.updatePrefs({ workspaceGridVisible: !prefs.prefs.workspaceGridVisible })"
      >
        <span class="i-lucide-grid-3x3" />
        <span>显示网格</span>
      </button>
    </div>
    <ColorPicker label="底色" :model-value="workspaceBg" @update:model-value="onWorkspaceBg" />
    <div class="studio-btn-row">
      <button
        type="button"
        class="studio-chip"
        title="清除当前生效范围内的自定义色，回落上层或主题默认"
        :disabled="!hasWorkspaceBgAtScope"
        @click="clearWorkspaceBg"
      >
        恢复默认
      </button>
    </div>

    <h4 class="studio-group__title">
      网格与吸附
      <PanelTitleHint
        text="辅助网格吸附与参考线互斥；布局网格吸附独立。开启吸附辅助网格后只吸像素格，布局网格暂不参与。"
      />
    </h4>
    <div class="studio-prop studio-prop--grid-toggle">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.showGrid }]"
        :aria-pressed="prefs.prefs.showGrid"
        title="显示辅助网格（不属于文档内容）"
        @click="prefs.updatePrefs({ showGrid: !prefs.prefs.showGrid })"
      >
        <span class="i-lucide-grid-3x3" />
        <span>辅助网格</span>
      </button>
      <template v-if="prefs.prefs.showGrid">
        <span class="studio-prop__label studio-prop__label--inline">网格间距</span>
        <input
          class="studio-input studio-input--num"
          type="number"
          min="1"
          :value="prefs.prefs.gridSize"
          title="辅助网格间距（像素）"
          @input="onGridGapSize"
        />
      </template>
    </div>
    <!-- 网格线颜色：开启辅助网格后才有意义；未设置时展示主题默认色，动过取色器才写入偏好。20261002-chenweihua -->
    <template v-if="prefs.prefs.showGrid">
      <ColorPicker label="网格线" :model-value="gridColorShown" @update:model-value="onGridColor" />
      <!-- 与「非画布区域」底色的「恢复默认」同构：不带 icon/active 态，disabled 已表达「当前就是默认」 -->
      <div class="studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          title="清除自定义网格线色，回落主题默认"
          :disabled="!prefs.prefs.gridColor"
          @click="clearGridColor"
        >
          恢复默认
        </button>
      </div>
    </template>
    <!--
      参考线的高亮必须带上 `&& !snapToGrid`：core/snap.ts 是 `if (gridEnabled) … else if (guideEnabled)`
      （网格优先），两个按钮各绑各的字段就会出现「两个都亮但只有网格在生效」的显示与行为不符。
      谁在生效谁亮。
      20261013 曾因「网格默认开 + 参考线默认开」而需要这条；20261030 默认值改成
      guide=true / grid=false（用户要求默认走参考线吸附）后，本条**仍然必要**：
      面板上的 toggle 与 stores/guides.ts 都做了互斥回写，但 editor/index.vue 的
      快捷键是 `updatePrefs({ snapToX: !snapToX })` 的单字段翻转，绕过了互斥，
      运行时仍可能落到「两者皆 true」的状态，此时生效的是网格。
    -->
    <div class="studio-seg">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.snapToGuide && !prefs.prefs.snapToGrid }]"
        :aria-pressed="prefs.prefs.snapToGuide && !prefs.prefs.snapToGrid"
        title="对齐时吸附参考线（与吸附网格互斥，网格优先）"
        @click="toggleSnapToGuide"
      >
        <span class="i-lucide-align-center-horizontal" />
        <span>吸附参考线</span>
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.snapToGrid }]"
        :aria-pressed="prefs.prefs.snapToGrid"
        title="对齐时吸附网格（与参考线互斥，网格优先）"
        @click="toggleSnapToGrid"
      >
        <span class="i-lucide-grid-3x3" />
        <span>吸附网格</span>
      </button>
    </div>
    <div class="studio-chip-row studio-chip-row--wrap">
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.layoutGridsVisible }]"
        :aria-pressed="prefs.prefs.layoutGridsVisible"
        title="显示容器布局网格 / 基线网格（Ctrl+Shift+4）"
        @click="prefs.updatePrefs({ layoutGridsVisible: !prefs.prefs.layoutGridsVisible })"
      >
        <span class="i-lucide-layout-grid" />
        <span>布局网格</span>
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.safeAreaGuidesVisible }]"
        :aria-pressed="prefs.prefs.safeAreaGuidesVisible"
        title="显示设备安全区参考线（命中手机/平板预设的画板）"
        @click="prefs.updatePrefs({ safeAreaGuidesVisible: !prefs.prefs.safeAreaGuidesVisible })"
      >
        <span class="i-lucide-smartphone" />
        <span>安全区</span>
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="[{ 'is-active': prefs.prefs.snapToLayoutGrid }]"
        :aria-pressed="prefs.prefs.snapToLayoutGrid"
        title="对齐时吸附布局/基线网格（独立于参考线；辅助网格吸附开启时无效）"
        @click="toggleSnapToLayoutGrid"
      >
        <span class="i-lucide-columns-2" />
        <span>吸附布局网格</span>
      </button>
    </div>
  </div>
</template>
