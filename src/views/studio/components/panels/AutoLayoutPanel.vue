<script setup lang="ts">
/**
 * 自动布局面板（文档 19 / M8）：开关、方向、gap、pad、对齐、尺寸模式、ignoreAbsolute / absolute。
 *
 * 依赖：stores/document、stores/selection、types/layout
 * 被依赖：components/PanelRight.vue
 * 约束：直接读 store（同 StylePanel）；多选改第一项回显、写应用到整批。
 * 20260918-chenweihua
 * 20261030-chenweihua（用户要求）：「自动布局」「尺寸模式」改为与外观各组同款的折叠头，
 *   默认收起；折叠态是静态布尔量，不随选区/文档版本重置 —— 否则刚点开就被抹回去，
 *   表现就是「点了标题没反应」（StylePanel 旧版的 watch(ids) 正是这个 bug）。
 *   「在父布局中」不在用户列出的范围里，保持原样自成一行。
 */

import { computed, reactive } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import {
  type AutoLayout,
  type CrossAlign,
  type LayoutMode,
  type PrimaryAlign,
  type SizeMode,
  defaultAutoLayout,
  isAutoLayoutActive
} from '../../types/layout';

defineOptions({ name: 'StudioAutoLayoutPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

/** 两个分组的折叠态，默认全收起（20261030 用户要求）。见文件头：刻意不做任何「随选区重置」 */
const collapsed = reactive({ layout: true, sizeMode: true });

const PRIMARY_OPTIONS: { value: PrimaryAlign; label: string }[] = [
  { value: 'start', label: '起点' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '终点' },
  { value: 'space-between', label: '两端' },
  { value: 'space-around', label: '环绕' },
  { value: 'space-evenly', label: '均匀' }
];

const CROSS_OPTIONS: { value: CrossAlign; label: string }[] = [
  { value: 'start', label: '起点' },
  { value: 'center', label: '居中' },
  { value: 'end', label: '终点' },
  { value: 'stretch', label: '拉伸' },
  { value: 'baseline', label: '基线' }
];

const SIZE_OPTIONS: { value: SizeMode; label: string }[] = [
  { value: 'fixed', label: '固定' },
  { value: 'hug', label: '拥抱' },
  { value: 'fill', label: '填满' }
];

/** 选中快照：每层新对象，避免就地改写导致面板不刷新 */
const view = computed(() => {
  const selected = document.orderedComponents.filter(node => selection.isSelected(node.id));
  const first = selected[0];
  const layout = first?.autoLayout;
  const active = isAutoLayoutActive(layout);
  const parent = first?.parentId ? document.orderedComponents.find(n => n.id === first.parentId) : null;
  const parentLayoutActive = isAutoLayoutActive(parent?.autoLayout);
  return {
    ids: selected.map(node => node.id),
    count: selected.length,
    active,
    mode: (active ? layout!.mode : 'none') as LayoutMode,
    gap: layout?.gap ?? 8,
    gapCross: layout?.gapCross ?? 8,
    pad: layout?.pad ? { ...layout.pad } : { top: 0, right: 0, bottom: 0, left: 0 },
    primary: (layout?.primary ?? 'start') as PrimaryAlign,
    cross: (layout?.cross ?? 'start') as CrossAlign,
    wrapAlign: (layout?.wrapAlign ?? 'start') as 'start' | 'center' | 'end',
    ignoreAbsolute: layout?.ignoreAbsolute ?? true,
    sizeH: (first?.sizeH ?? 'fixed') as SizeMode,
    sizeV: (first?.sizeV ?? 'fixed') as SizeMode,
    absolute: Boolean(first?.absolute),
    parentLayoutActive,
    canHug: active || first?.type === 'text'
  };
});

const ids = computed(() => view.value.ids);

function toggleLayout(on: boolean) {
  if (ids.value.length === 0) return;
  if (on) document.setAutoLayout(ids.value, defaultAutoLayout('horizontal'));
  else document.setAutoLayout(ids.value, { mode: 'none' });
}

function setMode(mode: Exclude<LayoutMode, 'none'>) {
  if (ids.value.length === 0) return;
  document.setAutoLayout(ids.value, { mode });
}

function patchLayout(patch: Partial<AutoLayout>) {
  if (ids.value.length === 0 || !view.value.active) return;
  document.setAutoLayout(ids.value, patch);
}

function onGap(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  // 文档 10 §6.5：负 gap 允许（重叠）；求解侧再钳总尺寸。20260923-chenweihua（T31-02）
  if (!Number.isFinite(value) || value < -1000 || value > 1000) return;
  patchLayout({ gap: value });
}

function onGapCross(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < -1000 || value > 1000) return;
  patchLayout({ gapCross: value });
}

function onPad(side: keyof AutoLayout['pad'], event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value) || value < 0) return;
  patchLayout({ pad: { ...view.value.pad, [side]: value } });
}

function setSize(axis: 'sizeH' | 'sizeV', mode: SizeMode) {
  if (ids.value.length === 0) return;
  if (mode === 'hug' && !view.value.canHug) return;
  document.setLayoutFields(ids.value, { [axis]: mode });
}

function toggleIgnoreAbsolute() {
  if (!view.value.active) return;
  patchLayout({ ignoreAbsolute: !view.value.ignoreAbsolute });
}

function toggleAbsolute() {
  if (ids.value.length === 0 || !view.value.parentLayoutActive) return;
  document.setLayoutFields(ids.value, { absolute: !view.value.absolute });
}
</script>

<template>
  <div class="studio-auto-layout-panel">
    <!--
      折叠头（20261030-chenweihua 用户要求：自动布局 / 尺寸模式默认收起，
      并与外观各组的展开收起按钮同款）。
    -->
    <button type="button" class="studio-attr-section__head" @click="collapsed.layout = !collapsed.layout">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.layout }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">自动布局</span>
    </button>

    <template v-if="!collapsed.layout">
      <div class="studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': view.active }]"
          :aria-pressed="view.active"
          @click="toggleLayout(!view.active)"
        >
          <span :class="view.active ? 'i-lucide-check' : 'i-lucide-ban'" />
          <span>{{ view.active ? '已开启' : '关闭' }}</span>
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': view.mode === 'horizontal' }]"
          :aria-pressed="view.mode === 'horizontal'"
          :disabled="!view.active"
          title="水平"
          @click="setMode('horizontal')"
        >
          <span class="i-lucide-arrow-right" />
          <span>水平</span>
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': view.mode === 'vertical' }]"
          :aria-pressed="view.mode === 'vertical'"
          :disabled="!view.active"
          title="垂直"
          @click="setMode('vertical')"
        >
          <span class="i-lucide-arrow-down" />
          <span>垂直</span>
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': view.mode === 'wrap' }]"
          :aria-pressed="view.mode === 'wrap'"
          :disabled="!view.active"
          title="换行"
          @click="setMode('wrap')"
        >
          <span class="i-lucide-wrap-text" />
          <span>换行</span>
        </button>
      </div>

      <template v-if="view.active">
        <div class="studio-prop">
          <span class="studio-prop__label">间距</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="-1000"
              max="1000"
              step="1"
              :value="view.gap"
              @input="onGap"
            />
          </div>
        </div>
        <div v-if="view.mode === 'wrap'" class="studio-prop">
          <span class="studio-prop__label">行距</span>
          <div class="studio-prop__body">
            <input
              class="studio-input studio-input--num"
              type="number"
              min="-1000"
              max="1000"
              step="1"
              :value="view.gapCross"
              @input="onGapCross"
            />
          </div>
        </div>
        <div v-if="view.mode === 'wrap'" class="studio-prop">
          <span class="studio-prop__label">行对齐</span>
          <div class="studio-prop__body">
            <select
              class="studio-select"
              :value="view.wrapAlign"
              @change="
                patchLayout({
                  wrapAlign: ($event.target as HTMLSelectElement).value as 'start' | 'center' | 'end'
                })
              "
            >
              <option value="start">起点</option>
              <option value="center">居中</option>
              <option value="end">终点</option>
            </select>
          </div>
        </div>

        <div class="studio-prop--duo">
          <div class="studio-field">
            <span class="studio-prop__label">上</span>
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="view.pad.top"
              @input="onPad('top', $event)"
            />
          </div>
          <div class="studio-field">
            <span class="studio-prop__label">右</span>
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="view.pad.right"
              @input="onPad('right', $event)"
            />
          </div>
        </div>
        <div class="studio-prop--duo">
          <div class="studio-field">
            <span class="studio-prop__label">下</span>
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="view.pad.bottom"
              @input="onPad('bottom', $event)"
            />
          </div>
          <div class="studio-field">
            <span class="studio-prop__label">左</span>
            <input
              class="studio-input studio-input--num"
              type="number"
              min="0"
              :value="view.pad.left"
              @input="onPad('left', $event)"
            />
          </div>
        </div>

        <div class="studio-prop">
          <span class="studio-prop__label">主轴</span>
          <div class="studio-prop__body">
            <select
              class="studio-select"
              :value="view.primary"
              @change="patchLayout({ primary: ($event.target as HTMLSelectElement).value as PrimaryAlign })"
            >
              <option v-for="opt in PRIMARY_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
        </div>
        <div class="studio-prop">
          <span class="studio-prop__label">交叉轴</span>
          <div class="studio-prop__body">
            <select
              class="studio-select"
              :value="view.cross"
              @change="patchLayout({ cross: ($event.target as HTMLSelectElement).value as CrossAlign })"
            >
              <option v-for="opt in CROSS_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
        </div>

        <div class="studio-btn-row">
          <button
            type="button"
            class="studio-chip"
            :class="[{ 'is-active': view.ignoreAbsolute }]"
            :aria-pressed="view.ignoreAbsolute"
            title="忽略绝对定位子项（不参与排版）"
            @click="toggleIgnoreAbsolute"
          >
            <span :class="view.ignoreAbsolute ? 'i-lucide-check' : 'i-lucide-ban'" />
            <span>忽略绝对定位</span>
          </button>
        </div>
      </template>
    </template>

    <button type="button" class="studio-attr-section__head" @click="collapsed.sizeMode = !collapsed.sizeMode">
      <span class="studio-attr-section__chevron" :class="{ 'is-collapsed': collapsed.sizeMode }">
        <span class="i-lucide-chevron-down" />
      </span>
      <span class="studio-attr-section__label">尺寸模式</span>
    </button>

    <template v-if="!collapsed.sizeMode">
      <!-- 水平/垂直同一行（20261012 用户要求：紧凑布局）。20261030 改为一行内「文字在左、下拉在右」 -->
      <div class="studio-prop--duo">
        <div class="studio-field">
          <span class="studio-prop__label">水平</span>
          <select
            class="studio-select"
            :value="view.sizeH"
            @change="setSize('sizeH', ($event.target as HTMLSelectElement).value as SizeMode)"
          >
            <option
              v-for="opt in SIZE_OPTIONS"
              :key="opt.value"
              :value="opt.value"
              :disabled="opt.value === 'hug' && !view.canHug"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
        <div class="studio-field">
          <span class="studio-prop__label">垂直</span>
          <select
            class="studio-select"
            :value="view.sizeV"
            @change="setSize('sizeV', ($event.target as HTMLSelectElement).value as SizeMode)"
          >
            <option
              v-for="opt in SIZE_OPTIONS"
              :key="opt.value"
              :value="opt.value"
              :disabled="opt.value === 'hug' && !view.canHug"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>
      </div>
    </template>

    <template v-if="view.parentLayoutActive">
      <h4 class="studio-group__title">在父布局中</h4>
      <div class="studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          :class="[{ 'is-active': view.absolute }]"
          :aria-pressed="view.absolute"
          title="绝对定位：脱离父自动布局流（等同 Figma Absolute position）"
          @click="toggleAbsolute"
        >
          <span :class="view.absolute ? 'i-lucide-pin' : 'i-lucide-pin-off'" />
          <span>{{ view.absolute ? '绝对定位' : '参与流' }}</span>
        </button>
      </div>
    </template>
  </div>
</template>
