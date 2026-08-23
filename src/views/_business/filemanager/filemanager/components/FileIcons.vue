<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :width="size"
    :height="size"
    :viewBox="viewBox"
    :fill="fillColor"
    :class="iconClass"
  >
    <!-- 文件夹图标 - Windows 11 风格 -->
    <g v-if="type === 'folder'">
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18L22 8H20C18.8954 8 18 8.89543 18 10V20H6C4.89543 20 4 19.1046 4 18V6Z"
        fill="#FCD34D"
      />
      <path
        d="M3 10C3 9.44772 3.44772 9 4 9H8L10 11H20C20.5523 11 21 11.4477 21 12V18C21 18.5523 20.5523 19 20 19H4C3.44772 19 3 18.5523 3 18V10Z"
        fill="#FBBF24"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18L22 8H20C18.8954 8 18 8.89543 18 10V12H6C4.89543 12 4 11.1046 4 10V6Z"
        fill="#FDE68A"
      />
      <path
        d="M3 10C3 9.44772 3.44772 9 4 9H8L10 11H20C20.5523 11 21 11.4477 21 12V18C21 18.5523 20.5523 19 20 19H4C3.44772 19 3 18.5523 3 18V10Z"
        fill="#FCD34D"
        opacity="0.3"
      />
    </g>

    <!-- 文件夹打开状态 -->
    <g v-else-if="type === 'folder-open'">
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18L22 8H20C18.8954 8 18 8.89543 18 10V12L14 14L10 12V10C10 8.89543 9.10457 8 8 8H6C4.89543 8 4 7.10457 4 6Z"
        fill="#FCD34D"
      />
      <path
        d="M2 16L8 18V14L14 12L20 14V18L26 16V22C26 23.1046 25.1046 24 24 24H4C2.89543 24 2 23.1046 2 22V16Z"
        fill="#FBBF24"
      />
      <path
        d="M8 18V14L14 12L20 14V18L26 16"
        stroke="#F59E0B"
        stroke-width="1"
        fill="none"
      />
    </g>

    <!-- 图片图标 -->
    <g v-else-if="type === 'image'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#FFFFFF"
        stroke="#C9CCD1"
        stroke-width="1.5"
      />
      <path
        d="M4 14L8 10L11 13L14 9L20 15"
        stroke="#10B981"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="7" cy="8" r="2" fill="#10B981" />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#F3F4F6"
      />
    </g>

    <!-- 视频图标 -->
    <g v-else-if="type === 'video'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#8B5CF6"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#A78BFA"
      />
      <polygon points="9,7 16,12 9,17" fill="#FFFFFF" />
    </g>

    <!-- 音频图标 -->
    <g v-else-if="type === 'audio'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#EC4899"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#F472B6"
      />
      <path
        d="M14 8V16M14 16C12.8954 16 12 15.1046 12 14V10C12 8.89543 12.8954 8 14 8C15.1046 8 16 8.89543 16 10V14C16 15.1046 15.1046 16 14 16Z"
        stroke="#FFFFFF"
        stroke-width="1.5"
        stroke-linecap="round"
      />
      <path d="M9 16V12" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />
    </g>

    <!-- PDF图标 -->
    <g v-else-if="type === 'pdf'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#EF4444"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#FCA5A5"
      />
      <text
        x="10"
        y="16"
        font-family="Arial, sans-serif"
        font-size="6"
        font-weight="bold"
        fill="#FFFFFF"
      >PDF</text>
    </g>

    <!-- Word图标 -->
    <g v-else-if="type === 'word'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#3B82F6"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#93C5FD"
      />
      <text
        x="8"
        y="16"
        font-family="Arial, sans-serif"
        font-size="5"
        font-weight="bold"
        fill="#FFFFFF"
      >W</text>
    </g>

    <!-- Excel图标 -->
    <g v-else-if="type === 'excel'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#22C55E"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#86EFAC"
      />
      <text
        x="7"
        y="16"
        font-family="Arial, sans-serif"
        font-size="6"
        font-weight="bold"
        fill="#FFFFFF"
      >XLS</text>
    </g>

    <!-- PPT图标 -->
    <g v-else-if="type === 'ppt'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#F97316"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#FDBA74"
      />
      <text
        x="7"
        y="16"
        font-family="Arial, sans-serif"
        font-size="6"
        font-weight="bold"
        fill="#FFFFFF"
      >PPT</text>
    </g>

    <!-- 文本图标 -->
    <g v-else-if="type === 'text'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#FFFFFF"
        stroke="#C9CCD1"
        stroke-width="1.5"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#F3F4F6"
      />
      <line x1="7" y1="9" x2="17" y2="9" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" />
      <line x1="7" y1="12" x2="17" y2="12" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" />
      <line x1="7" y1="15" x2="13" y2="15" stroke="#9CA3AF" stroke-width="1.5" stroke-linecap="round" />
    </g>

    <!-- 压缩包图标 -->
    <g v-else-if="type === 'zip'">
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#8B5CF6"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#A78BFA"
      />
      <path
        d="M10 8V12H14L10 8Z"
        fill="#FFFFFF"
      />
      <path
        d="M10 8H14L10 12"
        fill="#E9D5FF"
      />
      <rect x="8" y="13" width="8" height="4" rx="1" fill="#FFFFFF" opacity="0.3" />
    </g>

    <!-- 通用文件图标 -->
    <g v-else>
      <path
        d="M6 4C4.89543 4 4 4.89543 4 6V18C4 19.1046 4.89543 20 6 20H18C19.1046 20 20 19.1046 20 18V6C20 4.89543 19.1046 4 18 4H6Z"
        fill="#6B7280"
      />
      <path
        d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6H4Z"
        fill="#9CA3AF"
      />
      <line x1="8" y1="10" x2="16" y2="10" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />
      <line x1="8" y1="14" x2="16" y2="14" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  type?: 'folder' | 'folder-open' | 'image' | 'video' | 'audio' | 'pdf' | 
         'word' | 'excel' | 'ppt' | 'text' | 'zip' | 'file';
  size?: number | string;
  color?: string;
  iconClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'file',
  size: 24,
  color: '',
  iconClass: '',
});

const sizeValue = computed(() => {
  return typeof props.size === 'number' ? props.size : parseInt(props.size) || 24;
});

const viewBox = computed(() => '0 0 24 24');
const fillColor = computed(() => props.color || 'currentColor');
</script>

<style scoped>
svg {
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
}
</style>
