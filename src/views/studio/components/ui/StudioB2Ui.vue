<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 剩余 Naive UI 缺件统一渲染入口（DomNode 只加这一条分支）。
 *
 * 按 core/ui/types 的 B2_UI_GROUP 分发到 3 个渲染分片（每文件 ≤500 行）：
 *   - StudioB2DisplayKit：popselect / scrollbar / ellipsis / qrcode / watermark / anchor / backTop / floatButton / affix
 *   - StudioB2FormKit：mention / inputOtp
 *   - StudioB2LayoutKit：menu / carousel
 * 与 WP2 的 StudioBasicUi 分开，避免改动既有 28 类入口与测试断言。
 */
import { computed } from 'vue';
import type { CSSProperties } from 'vue';
import type { ComponentSchema } from '../../types/schema';
import { B2_UI_GROUP_TYPES } from '../../core/ui/types';
import StudioB2DisplayKit from './StudioB2DisplayKit.vue';
import StudioB2FormKit from './StudioB2FormKit.vue';
import StudioB2LayoutKit from './StudioB2LayoutKit.vue';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
  interactive: boolean;
}>();

defineOptions({ name: 'StudioB2Ui' });

type KitGroup = 'display' | 'form' | 'layout' | 'unknown';

const DISPLAY_TYPES = new Set<string>(B2_UI_GROUP_TYPES.display);
const FORM_TYPES = new Set<string>(B2_UI_GROUP_TYPES.form);
const LAYOUT_TYPES = new Set<string>(B2_UI_GROUP_TYPES.layout);

const kitGroup = computed<KitGroup>(() => {
  const type = props.node?.type;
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
    class="studio-b2-ui"
    :class="`is-${kitGroup}`"
    :data-ui-type="node.type"
    :data-ui-group="kitGroup"
    :data-interactive="interactive ? '1' : '0'"
    :style="rootStyle"
  >
    <StudioB2DisplayKit v-if="kitGroup === 'display'" :node="node" :revision="revision" />
    <StudioB2FormKit v-else-if="kitGroup === 'form'" :node="node" :revision="revision" />
    <StudioB2LayoutKit v-else-if="kitGroup === 'layout'" :node="node" :revision="revision" />
    <slot v-else />
  </div>
</template>

<style scoped>
.studio-b2-ui {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
