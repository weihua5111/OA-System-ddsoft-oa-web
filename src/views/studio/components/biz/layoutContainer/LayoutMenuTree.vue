<!--
  20261006-chenweihua
  LayoutMenuTree — 多级菜单递归渲染（纯 div + CSS 变量，图标借 SmartIcon / SvgIcon）
  vertical：侧栏内联展开子级；horizontal：顶栏浮层（更深层右拉浮层）
  展开状态由父组件统一管理（openIds 集合），本组件仅渲染与上报交互
-->
<script setup lang="ts">
import { ref } from 'vue';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
// 20261216-chenweihua：RuoYi 裸名图标（chart / tree-table …）只能走本地雪碧图，与原生侧栏同一个组件
import SvgIcon from '@/components/custom/svg-icon.vue';
import { type StudioMenuNode, hasMenuIcon } from '../../../utils/biz/menuTree';

const props = withDefaults(defineProps<Props>(), {
  mode: 'vertical',
  trigger: 'hover',
  indent: 0,
  indicatorStyle: 'none',
  indicatorColor: ''
});

const emit = defineEmits<{
  (e: 'toggle', id: string): void;
  (e: 'select', node: StudioMenuNode): void;
  (e: 'hover', id: string, entering: boolean): void;
}>();

defineOptions({ name: 'LayoutMenuTree' });

interface Props {
  items: StudioMenuNode[];
  activeId: string;
  /** 已展开节点 id 集合（父组件统一管理） */
  openIds: Set<string>;
  /** vertical=内联展开；horizontal=浮层弹出 */
  mode?: 'vertical' | 'horizontal';
  /** 顶栏浮层触发方式：hover / click（vertical 恒为 click） */
  trigger?: 'hover' | 'click';
  /** 当前层级缩进深度（vertical 模式） */
  indent?: number;
  /** 指示条：none / bar / line / dot / underline */
  indicatorStyle?: string;
  /** 指示条颜色 */
  indicatorColor?: string;
}

function isOpen(id: string): boolean {
  return props.openIds.has(id);
}

const padLeft = (): string => `${props.indent * 16}px`;

function onGroupClick(node: StudioMenuNode) {
  // vertical 恒为 click 展开；horizontal 按 trigger
  if (props.mode === 'vertical' || props.trigger === 'click') {
    emit('toggle', node.id);
  }
}

function onGroupHover(node: StudioMenuNode, entering: boolean) {
  if (props.mode === 'horizontal' && props.trigger === 'hover') {
    emit('hover', node.id, entering);
  }
}

/** 指示条 class（仅当开启且非 none 时生效） */
const indicatorClass = () =>
  props.indicatorStyle && props.indicatorStyle !== 'none' ? `is-ind--${props.indicatorStyle}` : '';

/**
 * 图标加载失败（图片 404 / 路径失效）的节点 id。
 * 20261216-chenweihua：与【菜单】组件同一套口径 —— 显示不出来就连图标盒一起不渲染，不给文字留空槽。
 * 每个节点只由一个 LayoutMenuTree 实例渲染（子级交给内层递归实例），所以失败记录放在本实例即可。
 */
const brokenIconIds = ref<Record<string, true>>({});

/** 该节点是否有可渲染且未加载失败的图标 */
function showIcon(node: StudioMenuNode): boolean {
  return hasMenuIcon(node) && !brokenIconIds.value[node.id];
}

/** SmartIcon 图片加载失败回调 */
function onIconError(node: StudioMenuNode) {
  brokenIconIds.value = { ...brokenIconIds.value, [node.id]: true };
}
</script>

<template>
  <div class="lmt-root" :class="`lmt-root--${mode}`">
    <template v-for="node in items">
      <!-- 有子级：分组节点 -->
      <div
        v-if="node.children && node.children.length"
        :key="node.id"
        class="lmt lmt--group"
        :class="[`lmt--${mode}`, indicatorClass(), { 'lmt--open': isOpen(node.id), 'is-active': activeId === node.id }]"
        :style="{ '--lmt-ind': indicatorColor || 'var(--lc-active-color, #2563eb)', '--lmt-pad': padLeft() }"
        @click="onGroupClick(node)"
        @mouseenter="onGroupHover(node, true)"
        @mouseleave="onGroupHover(node, false)"
      >
        <div class="lmt__title">
          <span v-if="showIcon(node)" class="lmt__icon">
            <!-- 本地雪碧图：node.icon 那种裸名 Iconify 解析不出来，只有 iconLocal 命中才画得出来 -->
            <SvgIcon v-if="node.iconLocal" :local-icon="node.iconLocal" />
            <SmartIcon v-else :icon="node.icon" inherit-color @error="onIconError(node)" />
          </span>
          <span class="lmt__label">{{ node.name }}</span>
          <span class="lmt__arrow" aria-hidden="true" />
        </div>

        <!-- vertical：内联展开子级 -->
        <LayoutMenuTree
          v-if="mode === 'vertical' && isOpen(node.id)"
          :items="node.children"
          :active-id="activeId"
          :open-ids="openIds"
          :mode="mode"
          :trigger="trigger"
          :indent="indent + 1"
          :indicator-style="indicatorStyle"
          :indicator-color="indicatorColor"
          @toggle="emit('toggle', $event)"
          @select="emit('select', $event)"
          @hover="(id: string, entering: boolean) => emit('hover', id, entering)"
        />

        <!-- horizontal：浮层展开子级 -->
        <LayoutMenuTree
          v-if="mode === 'horizontal' && isOpen(node.id)"
          class="lmt__float"
          :class="{ 'lmt__float--sub': indent > 0 }"
          :items="node.children"
          :active-id="activeId"
          :open-ids="openIds"
          :mode="mode"
          :trigger="trigger"
          :indent="indent + 1"
          :indicator-style="indicatorStyle"
          :indicator-color="indicatorColor"
          @toggle="emit('toggle', $event)"
          @select="emit('select', $event)"
          @hover="(id: string, entering: boolean) => emit('hover', id, entering)"
        />
      </div>

      <!-- 叶子节点 -->
      <div
        v-else
        :key="node.id"
        class="lmt lmt--leaf"
        :class="[`lmt--${mode}`, indicatorClass(), { 'is-active': activeId === node.id }]"
        :style="{ '--lmt-ind': indicatorColor || 'var(--lc-active-color, #2563eb)', '--lmt-pad': padLeft() }"
        @click="emit('select', node)"
      >
        <div class="lmt__title">
          <span v-if="showIcon(node)" class="lmt__icon">
            <!-- 本地雪碧图：node.icon 那种裸名 Iconify 解析不出来，只有 iconLocal 命中才画得出来 -->
            <SvgIcon v-if="node.iconLocal" :local-icon="node.iconLocal" />
            <SmartIcon v-else :icon="node.icon" inherit-color @error="onIconError(node)" />
          </span>
          <span class="lmt__label">{{ node.name }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* 包裹根（承接外部透传类名，如浮层定位） */
.lmt-root {
  display: flex;
  min-width: 0;
}
.lmt-root--vertical {
  flex-direction: column;
  gap: var(--lc-gap, 4px);
}
.lmt-root--horizontal {
  flex-direction: row;
  align-items: center;
}
.lmt-root.lmt__float {
  flex-direction: column;
  align-items: stretch;
}

/* 基础项 */
.lmt__title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}
.lmt__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lmt__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--lc-is, 16px);
  height: var(--lc-is, 16px);
  font-size: var(--lc-is, 16px);
  line-height: 1;
  color: inherit;
}
/*
 * 20261216-chenweihua：图标本体改由 SmartIcon 渲染（图片地址 / iconify:// / library:// / 裸 iconify 名），
 * RuoYi 裸名走 SvgIcon 的本地雪碧图（上面已写 font-size: --lc-is，它的 1em 会自动对齐方盒）。
 * 不传 size 时 SmartIcon 内部输出 width/height:100%，最终尺寸仍由上面这个 --lc-is 方盒决定；
 * iconify 分支外层是个自适应 div，必须显式撑满，否则百分比尺寸在自适应容器里会塌成 0。
 */
.lmt__icon :deep(.iconify-wrap) {
  width: 100%;
  height: 100%;
}
.lmt__icon :deep(img) {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.lmt__arrow {
  flex-shrink: 0;
  width: 0;
  height: 0;
  border-left: 5px solid currentColor;
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  opacity: 0.6;
  transition: transform 0.15s;
}
.lmt--open > .lmt__title > .lmt__arrow {
  transform: rotate(90deg);
}

/* vertical 内联 */
.lmt--vertical {
  position: relative;
  box-sizing: border-box;
  color: #374151;
  cursor: pointer;
  user-select: none;
}
.lmt--vertical .lmt__title {
  /*
   * 20261216-chenweihua：兜底 44px → 32px。
   * 正常链路上 LayoutContainerViewer 总会把 navMenu.itemHeight 写成 --lc-h，这里的字面量
   * 只在变量缺失（组件被单独复用、样式未注入）时生效；默认档已统一到 32，写 44 会多出一套口径。
   */
  height: var(--lc-h, 32px);
  padding: 0 14px;
  padding-left: calc(14px + var(--lmt-pad, 0px));
  border-radius: var(--lc-r, 6px);
  font-size: var(--lc-fs, 14px);
  font-weight: var(--lc-fw, 400);
  transition:
    background-color 0.15s,
    color 0.15s;
}
.lmt--vertical:hover > .lmt__title {
  background: var(--lc-hover-bg, #f3f4f6);
  color: var(--lc-hover-color, #374151);
}
.lmt--vertical.is-active > .lmt__title {
  background: var(--lc-active-bg, #eff6ff);
  color: var(--lc-active-color, #2563eb);
}

/* 指示条（左缘竖条） */
.lmt--vertical.is-ind--bar.is-active > .lmt__title,
.lmt--vertical.is-ind--line.is-active > .lmt__title,
.lmt--vertical.is-ind--dot.is-active > .lmt__title {
  position: relative;
}
.lmt--vertical.is-ind--bar.is-active > .lmt__title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 25%;
  bottom: 25%;
  width: 3px;
  border-radius: 2px;
  background: var(--lmt-ind);
}
.lmt--vertical.is-ind--line.is-active > .lmt__title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 20%;
  bottom: 20%;
  width: 2px;
  background: var(--lmt-ind);
}
.lmt--vertical.is-ind--dot.is-active > .lmt__title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 6px;
  height: 6px;
  margin-top: -3px;
  border-radius: 50%;
  background: var(--lmt-ind);
}
.lmt--vertical.is-ind--dot.is-active > .lmt__title {
  padding-left: calc(24px + var(--lmt-pad, 0px));
}

/* horizontal 浮层 */
.lmt--horizontal {
  position: relative;
  box-sizing: border-box;
  color: #374151;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}
.lmt--horizontal .lmt__title {
  height: var(--lc-h, 32px);
  padding: 0 12px;
  border-radius: var(--lc-r, 6px);
  font-size: var(--lc-fs, 14px);
  font-weight: var(--lc-fw, 400);
  transition:
    background-color 0.15s,
    color 0.15s;
}
.lmt--horizontal:hover > .lmt__title {
  background: var(--lc-hover-bg, #f3f4f6);
  color: var(--lc-hover-color, #374151);
}
.lmt--horizontal.is-active > .lmt__title {
  color: var(--lc-active-color, #2563eb);
}
/* 顶栏选中底线指示 */
.lmt--horizontal.is-ind--underline.is-active > .lmt__title {
  position: relative;
  color: var(--lc-active-color, #2563eb);
}
.lmt--horizontal.is-ind--underline.is-active > .lmt__title::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 0;
  height: 3px;
  border-radius: 2px 2px 0 0;
  background: var(--lmt-ind);
}

/* 浮层容器 */
.lmt__float {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  min-width: 160px;
  padding: 4px;
  background: var(--lc-popup-bg, #ffffff);
  border-radius: 8px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}
.lmt__float--sub {
  top: -4px;
  left: calc(100% + 4px);
}
.lmt__float .lmt--horizontal .lmt__title {
  height: 36px;
}
</style>
