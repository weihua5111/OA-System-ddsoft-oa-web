<script setup lang="ts">
/**
 * 20261226-chenweihua：最终选定的极光粒子漩涡图标。
 * 悬浮按钮与智能体头像共用，正反向旋转的星云旋臂 + 闪烁粒子光点，统一 AI 科技视觉语言。
 */
withDefaults(
  defineProps<{
    /** 图标宽高（像素），默认按悬浮按钮尺寸 */
    size?: number;
  }>(),
  {
    size: 44
  }
);

// 同一页面会同时渲染悬浮按钮与智能体头像两个实例，SVG 内 defs id 保持唯一，避免引用的渐变互相覆盖
const uid = Math.random().toString(36).slice(2, 8);
const gid = (name: string) => `ai-tech-${uid}-${name}`;
const u = (name: string) => `url(#ai-tech-${uid}-${name})`;
</script>

<template>
  <svg class="ai-tech-icon" :width="size" :height="size" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient :id="gid('vortex-stroke')" x1="4" y1="6" x2="44" y2="42" gradientUnits="userSpaceOnUse">
        <stop stop-color="#c8fdff" />
        <stop offset="0.35" stop-color="#45ceff" />
        <stop offset="0.7" stop-color="#8a6cff" />
        <stop offset="1" stop-color="#ff9cf5" />
      </linearGradient>
      <radialGradient :id="gid('vortex-glow')" cx="0.5" cy="0.5" r="0.5">
        <stop stop-color="#7ff4ff" stop-opacity="0.62" />
        <stop offset="0.5" stop-color="#6c6cff" stop-opacity="0.26" />
        <stop offset="1" stop-color="#6c6cff" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="gid('vortex-core')" cx="0.5" cy="0.5" r="0.5">
        <stop stop-color="#ffffff" />
        <stop offset="0.35" stop-color="#b8fbff" stop-opacity="0.95" />
        <stop offset="0.75" stop-color="#6fa6ff" stop-opacity="0.5" />
        <stop offset="1" stop-color="#6fa6ff" stop-opacity="0" />
      </radialGradient>
    </defs>

    <g class="tech-vortex">
      <circle class="vortex-glow" cx="24" cy="24" r="21" :fill="u('vortex-glow')" />
      <circle
        class="vortex-ring"
        cx="24"
        cy="24"
        r="17"
        :stroke="u('vortex-stroke')"
        stroke-opacity="0.35"
        stroke-width="0.9"
        stroke-dasharray="2 4 6 4"
      />
      <!-- 外层旋转星云旋臂 -->
      <g class="vortex-spin">
        <path
          d="M24 24C24 14.8 31 7.6 40.2 8.8"
          :stroke="u('vortex-stroke')"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <path
          d="M24 24C33.2 24 40.4 31 39.2 40.2"
          :stroke="u('vortex-stroke')"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <path
          d="M24 24C24 33.2 17 40.4 7.8 39.2"
          :stroke="u('vortex-stroke')"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <path
          d="M24 24C14.8 24 7.6 17 8.8 7.8"
          :stroke="u('vortex-stroke')"
          stroke-width="2.1"
          stroke-linecap="round"
        />
      </g>
      <!-- 反向旋转的内层旋臂 -->
      <g class="vortex-spin-rev">
        <path
          d="M24 24C31.4 19.4 40.6 22.2 44 29.4"
          :stroke="u('vortex-stroke')"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.8"
        />
        <path
          d="M24 24C28.6 31.4 25.8 40.6 18.6 44"
          :stroke="u('vortex-stroke')"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.8"
        />
        <path
          d="M24 24C16.6 28.6 7.4 25.8 4 18.6"
          :stroke="u('vortex-stroke')"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.8"
        />
        <path
          d="M24 24C19.4 16.6 22.2 7.4 29.4 4"
          :stroke="u('vortex-stroke')"
          stroke-width="1.4"
          stroke-linecap="round"
          opacity="0.8"
        />
      </g>
      <!-- 中心能量光核 -->
      <circle class="vortex-core" cx="24" cy="24" r="8" :fill="u('vortex-core')" />
      <circle cx="24" cy="24" r="2.6" fill="#f2feff" />
      <!-- 环绕粒子光点 -->
      <g class="vortex-particles">
        <circle cx="38.6" cy="13.2" r="1.25" fill="#b8fbff" />
        <circle cx="36.2" cy="36.4" r="1.1" fill="#ffbdf8" />
        <circle cx="11.4" cy="35.8" r="1.2" fill="#c6b3ff" />
        <circle cx="12.6" cy="11.4" r="1" fill="#8ff4ff" />
        <circle cx="42.8" cy="25.2" r="0.85" fill="#9ff8ff" />
        <circle cx="23.4" cy="4.8" r="0.9" fill="#ffc8fb" />
        <circle cx="5.4" cy="22.4" r="0.8" fill="#9ff8ff" />
        <circle cx="25" cy="43" r="0.8" fill="#b8fbff" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.ai-tech-icon {
  display: block;
  filter: drop-shadow(0 0 8px rgba(96, 228, 255, 0.72));
}
/* 20261226-chenweihua：漩涡正反旋转、光晕呼吸与粒子闪烁 */
.vortex-glow {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-vortex-glow 3.4s ease-in-out infinite;
}
.vortex-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-vortex-spin 18s linear infinite;
}
.vortex-spin {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-vortex-spin 7s linear infinite;
}
.vortex-spin-rev {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-vortex-spin 9s linear infinite reverse;
}
.vortex-core {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-vortex-core 2.6s ease-in-out infinite;
}
.vortex-particles circle {
  filter: drop-shadow(0 0 3px rgba(160, 246, 255, 0.9));
  animation: ai-vortex-particle 2.6s ease-in-out infinite;
}
.vortex-particles circle:nth-child(2) {
  animation-delay: 0.35s;
}
.vortex-particles circle:nth-child(3) {
  animation-delay: 0.7s;
}
.vortex-particles circle:nth-child(4) {
  animation-delay: 1.05s;
}
.vortex-particles circle:nth-child(5) {
  animation-delay: 1.4s;
}
.vortex-particles circle:nth-child(6) {
  animation-delay: 1.75s;
}
.vortex-particles circle:nth-child(7) {
  animation-delay: 2.1s;
}
.vortex-particles circle:nth-child(8) {
  animation-delay: 2.45s;
}
@keyframes ai-vortex-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ai-vortex-glow {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.92);
  }
  50% {
    opacity: 0.95;
    transform: scale(1.05);
  }
}
@keyframes ai-vortex-core {
  0%,
  100% {
    opacity: 0.8;
    transform: scale(0.92);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}
@keyframes ai-vortex-particle {
  0%,
  100% {
    opacity: 0.3;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1.2);
  }
}
@media (prefers-reduced-motion: reduce) {
  .vortex-glow,
  .vortex-ring,
  .vortex-spin,
  .vortex-spin-rev,
  .vortex-core,
  .vortex-particles circle {
    animation: none;
  }
}
</style>
