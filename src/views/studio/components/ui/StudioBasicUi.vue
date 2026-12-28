<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 Naive UI 常用组件统一渲染入口（DomNode 只加这一条分支）。
 *
 * 按 core/ui/types 的分组把类型分发到 4 个独立渲染分片（每文件 ≤500 行）：
 *   - StudioDisplayKit：展示/反馈 13 类
 *   - StudioFormKit：表单/输入 7 类
 *   - StudioLayoutKit：布局/导航 6 类
 *   - StudioCodeKit：codeBlock / markdown 2 类
 * 编辑态（interactive=false）统一禁用内部指针事件，避免抢 es-drager 的拖拽与选中；
 * 预览态（interactive=true）交还 Naive UI 组件自身交互。
 */
import { computed } from 'vue';
import type { CSSProperties } from 'vue';
import type { ComponentSchema } from '../../types/schema';
import { BASIC_UI_GROUP_TYPES } from '../../core/ui/types';
import StudioDisplayKit from './StudioDisplayKit.vue';
import StudioFormKit from './StudioFormKit.vue';
import StudioLayoutKit from './StudioLayoutKit.vue';
import StudioCodeKit from './StudioCodeKit.vue';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
  interactive: boolean;
}>();

defineOptions({ name: 'StudioBasicUi' });

type KitGroup = 'display' | 'form' | 'layout' | 'code' | 'unknown';

const CODE_TYPES = new Set<string>(['codeBlock', 'markdown']);
const DISPLAY_TYPES = new Set<string>(BASIC_UI_GROUP_TYPES.display.filter(type => !CODE_TYPES.has(type)));
const FORM_TYPES = new Set<string>(BASIC_UI_GROUP_TYPES.form);
const LAYOUT_TYPES = new Set<string>(BASIC_UI_GROUP_TYPES.layout);

const kitGroup = computed<KitGroup>(() => {
  const type = props.node?.type;
  if (CODE_TYPES.has(type)) return 'code';
  if (DISPLAY_TYPES.has(type)) return 'display';
  if (FORM_TYPES.has(type)) return 'form';
  if (LAYOUT_TYPES.has(type)) return 'layout';
  return 'unknown';
});

const rootStyle = computed<CSSProperties>(() => ({
  pointerEvents: props.interactive ? 'auto' : 'none'
}));
</script>

<template>
  <div
    class="studio-basic-ui"
    :class="`is-${kitGroup}`"
    :data-ui-type="node.type"
    :data-ui-group="kitGroup"
    :data-interactive="interactive ? '1' : '0'"
    :style="rootStyle"
  >
    <StudioCodeKit v-if="kitGroup === 'code'" :node="node" :revision="revision" />
    <StudioDisplayKit v-else-if="kitGroup === 'display'" :node="node" :revision="revision" />
    <StudioFormKit v-else-if="kitGroup === 'form'" :node="node" :revision="revision" />
    <StudioLayoutKit v-else-if="kitGroup === 'layout'" :node="node" :revision="revision" :interactive="interactive" />
    <slot v-else />
  </div>
</template>

<style scoped>
.studio-basic-ui {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
