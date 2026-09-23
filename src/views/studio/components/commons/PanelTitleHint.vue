<script setup lang="ts">
/**
 * 面板分组标题旁的说明感叹号：悬停/聚焦出气泡。
 * Teleport 到 body + fixed，避开右栏 overflow 裁切。20260923-chenweihua
 * 被依赖：BackgroundPanel、PreviewSettingsPanel
 */
import { nextTick, onBeforeUnmount, ref } from 'vue';

defineOptions({ name: 'StudioPanelTitleHint' });

const props = defineProps<{
  /** 说明全文；勿放进布局，只进气泡 */
  text: string;
}>();

const triggerRef = ref<HTMLElement | null>(null);
const open = ref(false);
/** 视口像素坐标；仅 open 时有效。20260923-chenweihua */
const bubbleStyle = ref<Record<string, string>>({});

const GAP = 6;
const MAX_W = 260;
const PAD = 8;

function placeBubble() {
  const el = triggerRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxW = Math.min(MAX_W, vw - PAD * 2);

  // 优先放在感叹号左侧（右栏向内展开），避免翻到下方盖住下面的分段控件。20260923-chenweihua
  let left = rect.left - GAP - maxW;
  if (left < PAD) {
    left = Math.min(rect.right + GAP, vw - PAD - maxW);
    if (left < PAD) left = PAD;
  }
  if (left + maxW > vw - PAD) left = Math.max(PAD, vw - PAD - maxW);

  const estimatedH = 72;
  let top = rect.top + rect.height / 2;
  let transform = 'translateY(-50%)';
  if (top - estimatedH / 2 < PAD) {
    top = PAD + estimatedH / 2;
  }
  if (top + estimatedH / 2 > vh - PAD) {
    top = vh - PAD - estimatedH / 2;
  }

  bubbleStyle.value = {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
    width: `${Math.round(maxW)}px`,
    maxWidth: `${Math.round(maxW)}px`,
    transform,
    zIndex: '10050'
  };
}

async function show() {
  open.value = true;
  await nextTick();
  placeBubble();
  // 二次定位：气泡真实高度出来后再夹紧底部。20260923-chenweihua
  requestAnimationFrame(() => {
    const tip = globalThis.document.getElementById(bubbleDomId.value);
    if (!tip || !triggerRef.value) return;
    const tipRect = tip.getBoundingClientRect();
    const vh = window.innerHeight;
    if (tipRect.bottom > vh - PAD || tipRect.top < PAD) {
      const clampedTop = Math.min(
        Math.max(tipRect.height / 2 + PAD, tipRect.top + tipRect.height / 2),
        vh - PAD - tipRect.height / 2
      );
      bubbleStyle.value = {
        ...bubbleStyle.value,
        top: `${Math.round(clampedTop)}px`,
        transform: 'translateY(-50%)'
      };
    }
  });
}

function hide() {
  open.value = false;
}

function onScrollOrResize() {
  if (open.value) placeBubble();
}

window.addEventListener('scroll', onScrollOrResize, true);
window.addEventListener('resize', onScrollOrResize);
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScrollOrResize, true);
  window.removeEventListener('resize', onScrollOrResize);
});

/** 单例 id 避免多实例撞车；用随机后缀。20260923-chenweihua */
const bubbleDomId = ref(`studio-title-hint-bubble-${Math.random().toString(36).slice(2, 9)}`);
</script>

<template>
  <span
    ref="triggerRef"
    class="studio-title-hint"
    tabindex="0"
    :aria-label="text"
    :aria-describedby="open ? bubbleDomId : undefined"
    role="note"
    @mouseenter="show"
    @mouseleave="hide"
    @focus="show"
    @blur="hide"
    @click.stop
    @pointerdown.stop
  >
    <span class="studio-title-hint__mark" aria-hidden="true">!</span>
  </span>
  <Teleport to="body">
    <div
      v-if="open"
      :id="bubbleDomId"
      class="studio-title-hint__bubble"
      role="tooltip"
      :style="bubbleStyle"
    >
      {{ props.text }}
    </div>
  </Teleport>
</template>

<style scoped>
.studio-title-hint {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: help;
  vertical-align: middle;
  color: inherit;
  outline: none;
}

.studio-title-hint__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--st-text-muted, #6b7280) 70%, transparent);
  color: var(--st-text-muted, #6b7280);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  font-family: var(--st-font, system-ui, sans-serif);
}

.studio-title-hint:hover .studio-title-hint__mark,
.studio-title-hint:focus-visible .studio-title-hint__mark {
  border-color: var(--st-accent, #2563eb);
  color: var(--st-accent, #2563eb);
}
</style>

<!-- Teleport 节点不吃 scoped；用独立非 scoped 块挂气泡样式。20260923-chenweihua -->
<style>
.studio-title-hint__bubble {
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 6px;
  background: #111827;
  color: #fff;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.45;
  letter-spacing: 0;
  text-align: left;
  white-space: normal;
  word-break: break-word;
  box-shadow: 0 4px 14px rgb(0 0 0 / 18%);
  pointer-events: none;
}
</style>
