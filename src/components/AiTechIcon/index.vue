<script setup lang="ts">
/**
 * 20261226-chenweihua：AI 科技图标组件。
 * 提供 4 套可选视觉风格，悬浮按钮与智能体头像共用，保证两处视觉语言一致：
 * 1 霓虹机甲面罩：硬核科幻机甲目镜 + 扫描线
 * 2 极光粒子漩涡：旋转星云漩涡 + 粒子光点
 * 3 霓虹 AI 字母：立体霓虹 AI 标识 + 扫光
 * 4 未来终端光标：终端窗口 + 闪烁光标 + 数据流
 */
import type { AiTechIconStyleId } from './icon-style';

withDefaults(
  defineProps<{
    /** 当前展示的图标风格编号 */
    styleId?: AiTechIconStyleId;
    /** 图标宽高（像素），默认按悬浮按钮尺寸 */
    size?: number;
  }>(),
  {
    styleId: 1,
    size: 44
  }
);

// 同一页面会同时渲染悬浮按钮与智能体头像两个实例，SVG 内的 defs id 必须全局唯一，否则渐变/裁剪会互相覆盖
const uid = Math.random().toString(36).slice(2, 8);
const gid = (name: string) => `ai-tech-${uid}-${name}`;
const u = (name: string) => `url(#ai-tech-${uid}-${name})`;
</script>

<template>
  <svg class="ai-tech-icon" :width="size" :height="size" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <!-- 机甲面罩：霓虹镀铬描边、深空装甲底色、发光目镜 -->
      <linearGradient :id="gid('mecha-stroke')" x1="6" y1="5" x2="42" y2="43" gradientUnits="userSpaceOnUse">
        <stop stop-color="#c8fdff" />
        <stop offset="0.45" stop-color="#4cc9ff" />
        <stop offset="1" stop-color="#b79cff" />
      </linearGradient>
      <linearGradient :id="gid('mecha-body')" x1="11" y1="9" x2="36" y2="40" gradientUnits="userSpaceOnUse">
        <stop stop-color="#2258d0" />
        <stop offset="0.5" stop-color="#0e2869" />
        <stop offset="1" stop-color="#2b1479" />
      </linearGradient>
      <linearGradient :id="gid('mecha-visor')" x1="15" y1="19" x2="33" y2="26" gradientUnits="userSpaceOnUse">
        <stop stop-color="#f2feff" />
        <stop offset="0.45" stop-color="#7ff4ff" />
        <stop offset="1" stop-color="#4d8dff" />
      </linearGradient>
      <clipPath :id="gid('mecha-clip')">
        <path d="M24 9.4l9.9 4.8 1.8 10.6-4.9 8.8L24 36.5l-6.8-2.9-4.9-8.8 1.8-10.6L24 9.4Z" />
      </clipPath>

      <!-- 极光漩涡：青蓝紫粉渐变光带、中心光核与光晕 -->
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

      <!-- 霓虹 AI 字母：多段霓虹渐变与扫光裁剪 -->
      <linearGradient :id="gid('neon-stroke')" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">
        <stop stop-color="#d8fdff" />
        <stop offset="0.35" stop-color="#4cc9ff" />
        <stop offset="0.7" stop-color="#b98cff" />
        <stop offset="1" stop-color="#ff9cf5" />
      </linearGradient>
      <clipPath :id="gid('neon-clip')">
        <rect x="8" y="10" width="32" height="24" rx="2" />
      </clipPath>

      <!-- 未来终端：深色玻璃面板、霓虹边框与扫描裁剪 -->
      <linearGradient :id="gid('term-body')" x1="8" y1="8" x2="40" y2="41" gradientUnits="userSpaceOnUse">
        <stop stop-color="#12318a" />
        <stop offset="0.52" stop-color="#081838" />
        <stop offset="1" stop-color="#221266" />
      </linearGradient>
      <linearGradient :id="gid('term-stroke')" x1="6" y1="7" x2="42" y2="41" gradientUnits="userSpaceOnUse">
        <stop stop-color="#c8fdff" />
        <stop offset="0.5" stop-color="#4cc9ff" />
        <stop offset="1" stop-color="#b79cff" />
      </linearGradient>
      <clipPath :id="gid('term-clip')">
        <path d="M11 7.5h26l5.5 5.5v22l-5.5 5.5H11L5.5 35V13L11 7.5Z" />
      </clipPath>
    </defs>

    <!-- 风格 1：霓虹机甲面罩 -->
    <g v-if="styleId === 1" class="tech-mecha">
      <!-- 两侧机甲耳翼 -->
      <path
        d="M9.8 11.7L5.4 8.6l1.8 9.4M38.2 11.7l4.4-3.1-1.8 9.4"
        :stroke="u('mecha-stroke')"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- 装甲外壳 -->
      <path
        d="M24 4.8l14.2 6.9 2.6 15.2-7.3 12.4L24 43.2l-9.5-3.9-7.3-12.4 2.6-15.2L24 4.8Z"
        :fill="u('mecha-body')"
        :stroke="u('mecha-stroke')"
        stroke-width="1.4"
        stroke-linejoin="round"
      />
      <!-- 内层面罩 -->
      <path
        d="M24 9.4l9.9 4.8 1.8 10.6-4.9 8.8L24 36.5l-6.8-2.9-4.9-8.8 1.8-10.6L24 9.4Z"
        fill="#061431"
        fill-opacity="0.88"
        :stroke="u('mecha-stroke')"
        stroke-opacity="0.55"
        stroke-width="1"
      />
      <!-- 额头菱形核心 -->
      <path d="M24 11.6l2.5 2.5L24 16.6l-2.5-2.5L24 11.6Z" :fill="u('mecha-visor')" />
      <!-- 发光目镜 -->
      <path class="mecha-visor" d="M15.5 21.3l7.2-2 .7 4.3-6.8 2.1-1.6-2 .5-2.4Z" :fill="u('mecha-visor')" />
      <path class="mecha-visor" d="M32.5 21.3l-7.2-2-.7 4.3 6.8 2.1 1.6-2-.5-2.4Z" :fill="u('mecha-visor')" />
      <!-- 下颌散热口与装甲刻线 -->
      <path
        d="M19 31.2l2.8 2.1M29 31.2l-2.8 2.1M24 32.6v3.4M15.2 27.4l2.8 1M32.8 27.4l-2.8 1"
        :stroke="u('mecha-stroke')"
        stroke-opacity="0.6"
        stroke-width="1"
        stroke-linecap="round"
      />
      <!-- 面罩扫描线 -->
      <g :clip-path="u('mecha-clip')">
        <rect class="mecha-scan" x="11" y="10" width="26" height="2.2" rx="1.1" fill="#d9fdff" opacity="0.55" />
      </g>
      <!-- 顶部信标 -->
      <circle class="mecha-beacon" cx="24" cy="6.8" r="1.3" fill="#d9fdff" />
    </g>

    <!-- 风格 2：极光粒子漩涡 -->
    <g v-else-if="styleId === 2" class="tech-vortex">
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

    <!-- 风格 3：霓虹 AI 字母标识 -->
    <g v-else-if="styleId === 3" class="tech-neon-ai">
      <!-- 四角 HUD 定位框 -->
      <path
        d="M7 14V6.5h7.5M41 14V6.5h-7.5M7 34v7.5h7.5M41 34v7.5h-7.5"
        :stroke="u('neon-stroke')"
        stroke-opacity="0.45"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- 霓虹字母 A 与 I -->
      <g class="neon-letters" :stroke="u('neon-stroke')" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.5 33L18.2 13.2L25.9 33" stroke-width="3.2" />
        <path d="M14.2 26.4h8" stroke-width="3.2" />
        <path d="M33.6 13.4v19.2" stroke-width="3.2" />
        <path d="M30.6 13.4h6M30.6 32.6h6" stroke-width="2.6" />
      </g>
      <!-- 霓虹灯管高光芯 -->
      <g stroke="#f4feff" stroke-opacity="0.55" stroke-width="0.9" stroke-linecap="round">
        <path d="M10.5 33L18.2 13.2L25.9 33" />
        <path d="M14.2 26.4h8" />
        <path d="M33.6 13.4v19.2" />
      </g>
      <!-- 底部数据刻度 -->
      <path
        d="M10 38.4h8M21 38.4h6M30 38.4h8"
        :stroke="u('neon-stroke')"
        stroke-opacity="0.5"
        stroke-width="1.4"
        stroke-linecap="round"
      />
      <!-- 字母扫光 -->
      <g :clip-path="u('neon-clip')">
        <rect class="neon-ai-scan" x="8" y="11" width="32" height="2.4" rx="1.2" fill="#ffffff" opacity="0.5" />
      </g>
    </g>

    <!-- 风格 4：未来终端光标 -->
    <g v-else class="tech-terminal">
      <!-- 终端窗口面板 -->
      <path
        d="M11 7.5h26l5.5 5.5v22l-5.5 5.5H11L5.5 35V13L11 7.5Z"
        :fill="u('term-body')"
        :stroke="u('term-stroke')"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
      <!-- 窗口标题栏分隔线与状态点 -->
      <path d="M9 15h30" :stroke="u('term-stroke')" stroke-opacity="0.35" stroke-width="1" />
      <circle cx="12.2" cy="11.3" r="1.1" fill="#8ff4ff" />
      <circle cx="16" cy="11.3" r="1.1" fill="#5a9dff" />
      <circle cx="19.8" cy="11.3" r="1.1" fill="#c6a3ff" />
      <path
        d="M33.5 11.3h3.5"
        :stroke="u('term-stroke')"
        stroke-opacity="0.6"
        stroke-width="1.3"
        stroke-linecap="round"
      />
      <!-- 命令提示符 > -->
      <path
        d="M12.5 20.5l6.2 4.1-6.2 4.1"
        :stroke="u('term-stroke')"
        stroke-width="2.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <!-- 闪烁光标下划线 -->
      <rect class="term-cursor" x="21.5" y="26.2" width="10.5" height="2.8" rx="1.4" :fill="u('term-stroke')" />
      <!-- 底部数据流 -->
      <path
        d="M12.5 34.5h7M22.5 34.5h10"
        stroke="#8ff4ff"
        stroke-opacity="0.45"
        stroke-width="1.5"
        stroke-linecap="round"
      />
      <path
        d="M38 20v12"
        :stroke="u('term-stroke')"
        stroke-opacity="0.3"
        stroke-width="1.2"
        stroke-dasharray="2 3"
        stroke-linecap="round"
      />
      <!-- 终端扫描线 -->
      <g :clip-path="u('term-clip')">
        <rect class="term-scan" x="7" y="10" width="34" height="1.8" rx="0.9" fill="#c4fcff" opacity="0.45" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.ai-tech-icon {
  display: block;
  filter: drop-shadow(0 0 8px rgba(96, 228, 255, 0.72));
}
/* 风格 1：机甲面罩目镜呼吸、扫描线循环与顶部信标闪烁 */
.tech-mecha {
  filter: drop-shadow(0 0 4px rgba(86, 224, 255, 0.55));
}
.mecha-visor {
  filter: drop-shadow(0 0 4px rgba(126, 240, 255, 0.95));
  animation: ai-mecha-visor 3.2s ease-in-out infinite;
}
.mecha-scan {
  animation: ai-mecha-scan 3.4s ease-in-out infinite;
}
.mecha-beacon {
  filter: drop-shadow(0 0 4px rgba(200, 252, 255, 0.95));
  animation: ai-mecha-beacon 1.8s ease-in-out infinite;
}
@keyframes ai-mecha-visor {
  0%,
  100% {
    opacity: 0.82;
  }
  50% {
    opacity: 1;
  }
}
@keyframes ai-mecha-scan {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  15% {
    opacity: 0.65;
  }
  75% {
    opacity: 0.4;
  }
  100% {
    opacity: 0;
    transform: translateY(21px);
  }
}
@keyframes ai-mecha-beacon {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

/* 风格 2：漩涡正反旋转、光晕呼吸与粒子闪烁 */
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

/* 风格 3：霓虹字母呼吸发光与扫光循环 */
.tech-neon-ai {
  filter: drop-shadow(0 0 5px rgba(86, 224, 255, 0.55));
}
.neon-letters {
  filter: drop-shadow(0 0 4px rgba(126, 240, 255, 0.85));
  animation: ai-neon-breathe 2.8s ease-in-out infinite;
}
.neon-ai-scan {
  animation: ai-neon-scan 2.8s ease-in-out infinite;
}
@keyframes ai-neon-breathe {
  0%,
  100% {
    opacity: 0.88;
  }
  50% {
    opacity: 1;
  }
}
@keyframes ai-neon-scan {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  15% {
    opacity: 0.55;
  }
  75% {
    opacity: 0.4;
  }
  100% {
    opacity: 0;
    transform: translateY(20px);
  }
}

/* 风格 4：终端光标闪烁与扫描线循环 */
.tech-terminal {
  filter: drop-shadow(0 0 5px rgba(86, 224, 255, 0.5));
}
.term-cursor {
  filter: drop-shadow(0 0 4px rgba(150, 242, 255, 0.95));
  animation: ai-term-blink 1.1s steps(1) infinite;
}
.term-scan {
  animation: ai-term-scan 3.2s ease-in-out infinite;
}
@keyframes ai-term-blink {
  0%,
  49% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0.15;
  }
}
@keyframes ai-term-scan {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  15% {
    opacity: 0.5;
  }
  75% {
    opacity: 0.35;
  }
  100% {
    opacity: 0;
    transform: translateY(24px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .mecha-visor,
  .mecha-scan,
  .mecha-beacon,
  .vortex-glow,
  .vortex-ring,
  .vortex-spin,
  .vortex-spin-rev,
  .vortex-core,
  .vortex-particles circle,
  .neon-letters,
  .neon-ai-scan,
  .term-cursor,
  .term-scan {
    animation: none;
  }
}
</style>
