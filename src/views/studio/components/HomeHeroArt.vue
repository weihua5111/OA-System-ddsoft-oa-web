<script setup lang="ts">
/**
 * Studio 首页 Hero 区团队协作插画（黑白线稿）。
 * 线稿走 currentColor 跟随首页文字色随深浅色切换；点缀色（机器人眼睛）走系统主题色。
 */
defineOptions({ name: 'StudioHomeHeroArt' });
</script>

<template>
  <svg
    class="studio-home__art-svg"
    viewBox="0 0 420 180"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <circle cx="75" cy="50" r="18" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M58 44 Q62 28 75 30 Q90 28 92 45" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M55 70 L52 120 L98 120 L95 70 Q75 76 55 70" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M55 75 L40 95 L45 100" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M95 75 L105 80 L108 78" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="102" y="75" width="28" height="36" rx="2" stroke="currentColor" stroke-width="1.5" fill="none" />
    <line x1="108" y1="85" x2="124" y2="85" stroke="currentColor" stroke-width="1" />
    <line x1="108" y1="92" x2="124" y2="92" stroke="currentColor" stroke-width="1" />
    <line x1="108" y1="99" x2="118" y2="99" stroke="currentColor" stroke-width="1" />
    <rect x="38" y="110" width="14" height="16" rx="2" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M52 115 Q58 115 58 120 Q58 125 52 125" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M42 105 Q44 100 42 97" stroke="currentColor" stroke-width="1" fill="none" />
    <path d="M48 105 Q50 100 48 97" stroke="currentColor" stroke-width="1" fill="none" />
    <circle cx="170" cy="52" r="16" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path
      d="M156 50 Q158 34 170 36 Q184 34 186 52 L184 68 L180 64 L178 68 L174 62 L170 68 L166 64 L164 68 L160 64 L156 68 Z"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <path d="M154 70 L150 120 L190 120 L186 70 Q170 74 154 70" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M186 75 L198 62 L202 66" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="152" y="90" width="44" height="28" rx="2" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="146" y="116" width="56" height="4" rx="1" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path
      d="M205 30 Q205 22 213 22 L237 22 Q245 22 245 30 L245 44 Q245 52 237 52 L225 52 L218 58 L218 52 L213 52 Q205 52 205 44 Z"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <circle cx="218" cy="37" r="2" fill="currentColor" />
    <circle cx="225" cy="37" r="2" fill="currentColor" />
    <circle cx="232" cy="37" r="2" fill="currentColor" />
    <path d="M272 28 L268 14 L278 22 Z" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M300 28 L304 14 L294 22 Z" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="265" y="28" width="42" height="36" rx="12" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="273" y="40" width="8" height="6" rx="3" fill="currentColor" />
    <rect x="291" y="40" width="8" height="6" rx="3" fill="currentColor" />
    <rect x="275" y="42" width="2" height="2" rx="1" class="studio-home__art-accent" />
    <rect x="293" y="42" width="2" height="2" rx="1" class="studio-home__art-accent" />
    <path d="M278 52 Q286 56 294 52" stroke="currentColor" stroke-width="1.5" fill="none" />
    <line x1="286" y1="28" x2="286" y2="20" stroke="currentColor" stroke-width="1.5" />
    <circle cx="286" cy="17" r="3" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="262" y="68" width="48" height="50" rx="8" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="272" y="78" width="28" height="22" rx="3" stroke="currentColor" stroke-width="1" fill="none" />
    <line x1="276" y1="84" x2="296" y2="84" stroke="currentColor" stroke-width="0.8" />
    <line x1="276" y1="90" x2="290" y2="90" stroke="currentColor" stroke-width="0.8" />
    <path d="M262 78 L250 72 L246 76" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M310 78 L322 72 L326 76" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="248" y="95" width="76" height="26" rx="3" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="242" y="119" width="88" height="5" rx="2" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M246 76 L238 68 L234 72" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path
      d="M212 75 Q212 65 222 65 L256 65 Q266 65 266 75 L266 89 Q266 99 256 99 L230 99 L224 105 L224 99 L222 99 Q212 99 212 89 Z"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <path d="M228 78 L234 84 L248 72" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" />
    <circle cx="375" cy="52" r="16" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path
      d="M360 48 Q362 34 375 34 Q388 34 390 48 L388 42 L382 38 L376 42 L370 38 L364 42 L360 48"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <circle cx="369" cy="52" r="5" stroke="currentColor" stroke-width="1.2" fill="none" />
    <circle cx="381" cy="52" r="5" stroke="currentColor" stroke-width="1.2" fill="none" />
    <line x1="374" y1="52" x2="376" y2="52" stroke="currentColor" stroke-width="1.2" />
    <path d="M360 70 L356 120 L394 120 L390 70 Q375 74 360 70" stroke="currentColor" stroke-width="1.5" fill="none" />
    <path d="M390 75 L400 72 L402 95 L392 98 Z" stroke="currentColor" stroke-width="1.5" fill="none" />
    <line x1="394" y1="80" x2="400" y2="79" stroke="currentColor" stroke-width="0.8" />
    <line x1="394" y1="85" x2="400" y2="84" stroke="currentColor" stroke-width="0.8" />
    <line x1="394" y1="90" x2="398" y2="89" stroke="currentColor" stroke-width="0.8" />
    <path
      d="M365 100 Q359 100 356 104 Q353 108 353 114 L353 120 L405 120 L405 104 Q405 100 401 100 Z"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <path
      d="M360 94 Q355 94 352 97 Q349 100 349 105 L349 112 L401 112 L401 98 Q401 94 397 94 Z"
      stroke="currentColor"
      stroke-width="1.5"
      fill="none"
    />
    <path d="M365 94 L370 88 L380 88 L382 94" stroke="currentColor" stroke-width="1.5" fill="none" />
    <rect x="400" y="12" width="18" height="24" rx="2" stroke="currentColor" stroke-width="1.2" fill="none" />
    <line x1="404" y1="18" x2="414" y2="18" stroke="currentColor" stroke-width="0.8" />
    <line x1="404" y1="22" x2="414" y2="22" stroke="currentColor" stroke-width="0.8" />
    <line x1="404" y1="26" x2="410" y2="26" stroke="currentColor" stroke-width="0.8" />
    <path
      d="M410 45 L410 58 Q410 62 406 62 L392 62 Q388 62 388 58 L388 49 L393 49 L396 45 L402 45 L405 49 L410 49 Z"
      stroke="currentColor"
      stroke-width="1.2"
      fill="none"
    />
    <rect x="418" y="46" width="18" height="14" rx="1" stroke="currentColor" stroke-width="1.2" fill="none" />
    <circle cx="424" cy="52" r="2.5" stroke="currentColor" stroke-width="1" fill="none" />
    <path d="M420 58 L424 54 L428 58 L432 54 L434 56 L434 58 Z" stroke="currentColor" stroke-width="0.8" fill="none" />
    <path
      d="M30 40 Q30 32 38 32 L62 32 Q70 32 70 40 L70 52 Q70 60 62 60 L50 60 L44 66 L44 60 L38 60 Q30 60 30 52 Z"
      stroke="currentColor"
      stroke-width="1.2"
      fill="none"
    />
    <path d="M42 43 L48 49 L60 39" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" />
    <path
      d="M130 10 Q130 2 138 2 L172 2 Q180 2 180 10 L180 22 Q180 30 172 30 L158 30 L152 36 L152 30 L138 30 Q130 30 130 22 Z"
      stroke="currentColor"
      stroke-width="1.2"
      fill="none"
    />
    <path d="M142 13 L148 19 L162 9" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" />
    <path
      d="M20 140 L30 140 M50 140 L60 140 M80 140 L110 140 M140 140 L180 140 M210 140 L250 140 M280 140 L310 140 M340 140 L380 140 M400 140 L410 140"
      stroke="var(--sh-line-strong)"
      stroke-width="1"
      stroke-linecap="round"
    />
    <path
      d="M185 135 Q185 128 192 128 L228 128 Q235 128 235 135 L235 143 Q235 150 228 150 L208 150 L202 156 L202 150 L192 150 Q185 150 185 143 Z"
      stroke="currentColor"
      stroke-width="1.2"
      fill="none"
    />
    <path d="M197 136 L203 142 L219 130" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" />
    <path
      d="M95 50 Q115 30 145 35"
      stroke="var(--sh-line-strong)"
      stroke-width="1"
      stroke-dasharray="3 4"
      fill="none"
    />
    <path
      d="M205 48 Q230 40 260 40"
      stroke="var(--sh-line-strong)"
      stroke-width="1"
      stroke-dasharray="3 4"
      fill="none"
    />
    <path
      d="M307 38 Q340 28 370 38"
      stroke="var(--sh-line-strong)"
      stroke-width="1"
      stroke-dasharray="3 4"
      fill="none"
    />
    <path
      d="M395 22 L397 18 L399 22 L403 24 L399 26 L397 30 L395 26 L391 24 Z"
      stroke="currentColor"
      stroke-width="1"
      fill="none"
    />
    <path
      d="M415 30 L416 28 L417 30 L419 31 L417 32 L416 34 L415 32 L413 31 Z"
      stroke="currentColor"
      stroke-width="0.8"
      fill="none"
    />
  </svg>
</template>
