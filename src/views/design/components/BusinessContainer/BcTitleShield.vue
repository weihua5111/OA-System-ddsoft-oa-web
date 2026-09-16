<script lang="ts" setup>
/**
 * 2026-09-16 chenweihua：业务容器标题盾（编辑 Overlay / 预览共用）
 * 意图：配置里有的底、图标、更多、边框、圆角两边同一套 DOM，预览=只读编辑
 */
import { computed } from 'vue';
import type { TitleShieldMeta } from '@/views/design/preview-runtime/computeOverlayStyle';

const props = defineProps<{
  meta: TitleShieldMeta | Record<string, any>;
}>();

/** 合并盾底样式与字色字号，避免模板里展开可能为 undefined 的 shieldStyle */
const shieldStyle = computed(() => ({
  ...(props.meta.shieldStyle || {}),
  color: props.meta.titleColor || '#333333',
  fontSize: `${props.meta.titleFontSize || 14}px`
}));

const iconSize = computed(() => `${(props.meta.titleHeight || 41) * 0.6}px`);
const moreIconSize = computed(() => `${(props.meta.titleHeight || 41) * 0.4}px`);
</script>

<template>
  <div v-if="props.meta.titleHeight > 0" class="bc-title-shield" :style="shieldStyle">
    <img
      v-if="props.meta.iconSrc"
      class="bc-title-shield-icon"
      :src="props.meta.iconSrc"
      alt=""
      draggable="false"
      :style="{ width: iconSize, height: iconSize }"
    />
    <span class="bc-title-shield-text">{{ props.meta.titleText || '我是标题' }}</span>
    <span
      v-if="props.meta.moreEnabled && (props.meta.moreText || props.meta.moreIconSrc)"
      class="bc-title-shield-more"
      :style="{ color: props.meta.moreTextColor || '#333333', fontSize: `${props.meta.moreFontSize || 12}px` }"
    >
      <img
        v-if="props.meta.moreIconSrc"
        class="bc-title-shield-more-icon"
        :src="props.meta.moreIconSrc"
        alt=""
        draggable="false"
        :style="{ width: moreIconSize, height: moreIconSize }"
      />
      <template v-if="props.meta.moreText">{{ props.meta.moreText }}</template>
    </span>
  </div>
</template>

<style lang="scss" scoped>
.bc-title-shield {
  position: absolute;
  left: 0;
  width: 100%;
  display: flex;
  align-items: center;
  padding: 0 12px;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 3;
  outline: none;
  box-shadow: none;
  overflow: hidden;
}

.bc-title-shield-icon {
  flex-shrink: 0;
  margin-right: 8px;
  object-fit: contain;
  display: block;
}

.bc-title-shield-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.2;
  flex: 1;
  min-width: 0;
}

.bc-title-shield-more {
  flex-shrink: 0;
  margin-left: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
  line-height: 1.2;
  white-space: nowrap;
}

.bc-title-shield-more-icon {
  object-fit: contain;
  display: block;
}
</style>
