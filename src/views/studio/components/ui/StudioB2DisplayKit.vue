<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 展示 / 反馈类组件渲染器：popselect / scrollbar / ellipsis / qrcode / watermark /
 * anchor / backTop / floatButton / affix。
 *
 * 说明：
 *   - 全部直接封装 Naive UI 官方组件（唯一 UI 库）；
 *   - popselect 用 show=true + to=false 内联常显，避免 teleport 出节点盒（同 WP2 dropdown/tooltip）；
 *   - qrcode 使用 NQrCode（内置 qrcodegen，不依赖外部 qrcode 包），默认 svg 模式避免画布依赖；
 *   - backTop 的 to 指向节点内部锚点元素，避免 teleport 到 body；样式覆盖为节点内绝对定位；
 *   - floatButton 用 position=absolute 限制在节点盒内，避免 fixed 逃出画布。
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NAffix,
  NAnchor,
  NAnchorLink,
  NBackTop,
  NButton,
  NEllipsis,
  NFloatButton,
  NPopselect,
  NQrCode,
  NScrollbar,
  NWatermark
} from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import {
  affixView,
  anchorView,
  backTopView,
  ellipsisView,
  floatButtonView,
  popselectView,
  qrcodeView,
  scrollbarView,
  watermarkView
} from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioB2DisplayKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const popselect = viewOf(popselectView);
const scrollbar = viewOf(scrollbarView);
const ellipsis = viewOf(ellipsisView);
const qrcode = viewOf(qrcodeView);
const watermark = viewOf(watermarkView);
const anchor = viewOf(anchorView);
const backTop = viewOf(backTopView);
const floatButton = viewOf(floatButtonView);
const affix = viewOf(affixView);

const popValue = ref(popselect.value.value);
watch(popselect, value => {
  popValue.value = value.value;
});

function onPopUpdate(value: string) {
  popValue.value = value;
}

const backTopAnchor = ref<HTMLElement | null>(null);
const backTopReady = ref(false);
onMounted(() => {
  backTopReady.value = true;
});
</script>

<template>
  <div class="studio-basic-ui__pane studio-b2-display-kit">
    <NPopselect
      v-if="node.type === 'popselect'"
      class="studio-b2-display-kit__popselect"
      :show="true"
      :to="false"
      :options="popselect.options"
      :value="popValue"
      :placement="popselect.placement"
      :width="popselect.width"
      :disabled="popselect.disabled"
      @update:value="onPopUpdate"
    >
      <NButton size="small" :disabled="popselect.disabled">{{ popselect.triggerText }}</NButton>
    </NPopselect>
    <NScrollbar
      v-else-if="node.type === 'scrollbar'"
      class="studio-b2-display-kit__scroll"
      trigger="hover"
      :x-scrollable="scrollbar.horizontal"
      :style="{ maxHeight: `${scrollbar.maxHeight}px` }"
    >
      <div class="studio-b2-display-kit__scroll-body">
        <div v-for="(line, index) in scrollbar.items" :key="index" class="studio-b2-display-kit__scroll-line">
          {{ line }}
        </div>
      </div>
    </NScrollbar>
    <NEllipsis
      v-else-if="node.type === 'ellipsis'"
      class="studio-b2-display-kit__ellipsis"
      :line-clamp="ellipsis.lineClamp"
      :tooltip="ellipsis.tooltip"
    >
      {{ ellipsis.text }}
    </NEllipsis>
    <NQrCode
      v-else-if="node.type === 'qrcode'"
      class="studio-b2-display-kit__qrcode"
      :value="qrcode.value"
      :size="qrcode.size"
      :color="qrcode.color"
      :background-color="qrcode.backgroundColor"
      :padding="qrcode.padding"
      :error-correction-level="qrcode.errorCorrectionLevel"
      :type="qrcode.type"
    />
    <NWatermark
      v-else-if="node.type === 'watermark'"
      class="studio-b2-display-kit__watermark"
      :content="watermark.content"
      :cross="watermark.cross"
      :font-size="watermark.fontSize"
      :font-color="watermark.fontColor"
      :rotate="watermark.rotate"
      :width="watermark.width"
      :height="watermark.height"
      :fullscreen="watermark.fullscreen"
    >
      <div class="studio-b2-display-kit__watermark-body">{{ watermark.text }}</div>
    </NWatermark>
    <NAnchor
      v-else-if="node.type === 'anchor'"
      class="studio-b2-display-kit__anchor"
      :type="anchor.type"
      :show-rail="anchor.showRail"
      :show-background="anchor.showBackground"
      :bound="anchor.bound"
    >
      <NAnchorLink v-for="item in anchor.items" :key="item.href" :title="item.title" :href="item.href" />
    </NAnchor>
    <div v-else-if="node.type === 'backTop'" class="studio-b2-display-kit__backtop">
      <div ref="backTopAnchor" class="studio-b2-display-kit__backtop-anchor" />
      <NBackTop
        v-if="backTopReady && backTopAnchor"
        :to="backTopAnchor"
        :show="backTop.show"
        :right="backTop.right"
        :bottom="backTop.bottom"
        :visibility-height="backTop.visibilityHeight"
      >
        <span class="studio-b2-display-kit__backtop-text">{{ backTop.text }}</span>
      </NBackTop>
    </div>
    <div v-else-if="node.type === 'floatButton'" class="studio-b2-display-kit__float">
      <NFloatButton
        position="absolute"
        :left="floatButton.position.left"
        :right="floatButton.position.right"
        :top="floatButton.position.top"
        :bottom="floatButton.position.bottom"
        :width="floatButton.width"
        :height="floatButton.height"
        :shape="floatButton.shape"
        :type="floatButton.type"
      >
        <span class="studio-b2-display-kit__float-label">{{ floatButton.label }}</span>
      </NFloatButton>
    </div>
    <NAffix
      v-else-if="node.type === 'affix'"
      class="studio-b2-display-kit__affix"
      :top="affix.mode === 'top' ? affix.top : undefined"
      :bottom="affix.mode === 'bottom' ? affix.bottom : undefined"
    >
      <NButton size="small" secondary>{{ affix.text }}</NButton>
    </NAffix>
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4px;
  overflow: hidden;
  color: var(--n-text-color, inherit);
}

.studio-b2-display-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
}

.studio-b2-display-kit__popselect,
.studio-b2-display-kit__affix {
  align-self: flex-start;
}

.studio-b2-display-kit__scroll {
  width: 100%;
}

.studio-b2-display-kit__scroll-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  line-height: 1.5;
}

.studio-b2-display-kit__ellipsis {
  width: 100%;
  font-size: 14px;
  line-height: 1.6;
}

.studio-b2-display-kit__qrcode {
  align-self: center;
}

.studio-b2-display-kit__watermark {
  width: 100%;
  height: 100%;
}

.studio-b2-display-kit__watermark-body {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 64px;
  font-size: 13px;
}

.studio-b2-display-kit__anchor {
  width: 100%;
}

.studio-b2-display-kit__backtop,
.studio-b2-display-kit__float {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 64px;
}

.studio-b2-display-kit__backtop-anchor {
  width: 100%;
  height: 100%;
}

.studio-b2-display-kit__backtop :deep(.n-back-top) {
  position: absolute;
}

.studio-b2-display-kit__float-label {
  font-size: 12px;
  line-height: 1.1;
}
</style>
