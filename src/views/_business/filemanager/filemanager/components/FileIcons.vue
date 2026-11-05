<script setup lang="ts">
import { computed } from 'vue';
import type { FileIconType } from './fileIconType';

/**
 * 文件类型图标 —— Windows 11（Fluent）设计语言
 *
 * 统一约定（保证整套图标协调、任意尺寸都清晰）：
 * 1. 网格：viewBox 0 0 24 24，圆角只用 Fluent 的 2 与 3.25，内容留白 2；
 * 2. 文件夹：扁平两档黄 —— 背板（含左上提耳）用较深的琥珀黄，前袋用较亮的黄，
 *    中间夹一条白纸边分层；不用渐变、不用描边，只靠色阶本身把前后袋分开；
 * 3. 其余类型一律是"一张纸"：白色纸面 + 同色系浅折角，纸面上的强调内容只随类型换色/换形，
 *    因此 pdf/word/excel/ppt/text/媒体/压缩包看起来是同一套；
 * 4. 办公文档用品牌色底条 + 白字（小尺寸时靠色块识别，大尺寸时字样清晰）；
 *    媒体/压缩包用 Fluent 图形缩小放进纸面，避免与文档类出现两种完全不同的造型。
 *
 * 文字一律 text-anchor="middle" 定位在纸面水平中线上，不依赖字体度量，
 * 因此不会再出现"PDF 歪了"这类偏移。
 */
interface Props {
  type?: FileIconType;
  size?: number | string;
  color?: string;
  iconClass?: string;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'file',
  size: 24,
  color: undefined,
  iconClass: ''
});

const fillColor = computed(() => props.color || 'currentColor');

/* -------------------------------- 公共造型 -------------------------------- */

/** 纸张主体：右上角让位给折角 */
const SHEET = 'M12 2v6a2 2 0 0 0 2 2h6v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z';
/** 折角：从 (12,2) 翻下来的那片纸 */
const FOLD = 'M12 2v6a2 2 0 0 0 2 2h6z';
/** 纸面底部的品牌色横条，沿用纸张下圆角，正好内切 */
const BAND = 'M4 14h16v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z';
const SHEET_BG = '#FFFFFF';
/** 1 道极细描边，浅色/深色主题都能兜住纸张轮廓 */
const SHEET_LINE = '#D8DBE0';
const FOLD_GRAY = '#DDE1E7';
/** 把 24 网格的 Fluent 图形等比缩小放进纸面下半部（居中于 12,16.3，约占纸面 55%） */
const GLYPH_AT = 'translate(12 16.3) scale(0.55) translate(-12 -12)';

/* ---------------------------- 文件夹（Windows 11 黄） ---------------------------- */

/**
 * 背板：简洁的文件夹形状
 */
const FOLDER_BACK = 'M2 6a2 2 0 0 1 2-2h4l2 2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z';
/** 前袋：上沿压到 y=9 */
const FOLDER_FRONT = 'M2 9h20v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z';
/** 打开的文件夹背板 */
const OPEN_BACK = 'M2 6a2 2 0 0 1 2-2h4l2 2h10a2 2 0 0 1 2 2v2H4a2 2 0 0 1-2-2z';
/** 打开的文件夹前袋 */
const OPEN_FRONT = 'M4 10h16l-2 8H6z';
/** 背板：Windows 11 深琥珀黄 */
const FOLDER_DARK = '#F0A62A';
/** 前袋：Windows 11 浅琥珀黄 */
const FOLDER_LIGHT = '#FFC93C';

/* -------------------------------- 类型配置 -------------------------------- */

/** 办公文档：底条/字样用品牌色，折角用同色系浅色 */
const DOCS: Partial<Record<FileIconType, { label: string; ink: string; fold: string }>> = {
  pdf: { label: 'PDF', ink: '#EF4444', fold: '#FEE2E2' },
  word: { label: 'DOC', ink: '#2563EB', fold: '#DBEAFE' },
  excel: { label: 'XLS', ink: '#16A34A', fold: '#DCFCE7' },
  ppt: { label: 'PPT', ink: '#EA580C', fold: '#FFEDD5' }
};
/** 媒体与压缩包：纸面内放 Fluent 图形 */
const MEDIA: Partial<Record<FileIconType, { ink: string; fold: string; path: string }>> = {
  image: {
    ink: '#059669',
    fold: '#D1FAE5',
    path: 'm11.558 13.647l-.083.07l-6.928 6.802A3.24 3.24 0 0 0 6.25 21h11.5c.625 0 1.208-.176 1.703-.481l-6.928-6.801l-.093-.078a.75.75 0 0 0-.874.007M21 6.25A3.25 3.25 0 0 0 17.75 3H6.25A3.25 3.25 0 0 0 3 6.25v11.5c0 .627.178 1.213.485 1.71l6.939-6.812l.135-.123a2.25 2.25 0 0 1 2.889.006l.128.117l6.939 6.811A3.24 3.24 0 0 0 21 17.75zm-5.75 4.5a2 2 0 1 1 0-4a2 2 0 0 1 0 4'
  },
  video: {
    ink: '#7C3AED',
    fold: '#EDE9FE',
    path: 'M2 8.25A3.25 3.25 0 0 1 5.25 5h6.5A3.25 3.25 0 0 1 15 8.25v7.5A3.25 3.25 0 0 1 11.75 19h-6.5A3.25 3.25 0 0 1 2 15.75zm17.257 9.438L16 15.44V8.562l3.257-2.249c1.161-.802 2.745.03 2.745 1.44v8.495c0 1.41-1.584 2.242-2.745 1.44'
  },
  audio: {
    ink: '#DB2777',
    fold: '#FCE7F3',
    path: 'M20 2.75a.75.75 0 0 0-.965-.718l-10 3a.75.75 0 0 0-.535.718v9.877a3.5 3.5 0 1 0 1.496 2.702L10 18.25v-7.942l8.5-2.55v5.87a3.5 3.5 0 1 0 1.496 2.702l.004-.08z'
  },
  zip: {
    ink: '#7C3AED',
    fold: '#EDE9FE',
    path: 'M3 4.5A1.5 1.5 0 0 1 4.5 3h15A1.5 1.5 0 0 1 21 4.5V6a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 6zM4 9h16v8.25A3.75 3.75 0 0 1 16.25 21h-8.5A3.75 3.75 0 0 1 4 17.25zm6.25 2a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5z'
  }
};

const doc = computed(() => DOCS[props.type]);
const media = computed(() => (doc.value ? null : MEDIA[props.type]));
const isFolder = computed(() => props.type === 'folder');
const isOpenFolder = computed(() => props.type === 'folder-open');
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    :fill="fillColor"
    xmlns="http://www.w3.org/2000/svg"
    :class="iconClass"
  >
    <!-- 文件夹：背板 → 前袋，两色平涂 -->
    <g v-if="isFolder || isOpenFolder">
      <path :d="isOpenFolder ? OPEN_BACK : FOLDER_BACK" :fill="FOLDER_DARK" />
      <path :d="isOpenFolder ? OPEN_FRONT : FOLDER_FRONT" :fill="FOLDER_LIGHT" />
    </g>

    <!-- pdf / word / excel / ppt：纸张 + 折角 + 品牌色底条白字 -->
    <g v-else-if="doc">
      <path :d="SHEET" :fill="SHEET_BG" :stroke="SHEET_LINE" stroke-width="0.75" />
      <path :d="FOLD" :fill="doc.fold" />
      <path :d="BAND" :fill="doc.ink" />
      <text
        x="12"
        y="19.7"
        text-anchor="middle"
        font-family="'Segoe UI', 'Microsoft YaHei', Arial, sans-serif"
        font-size="5"
        font-weight="700"
        fill="#FFFFFF"
      >
        {{ doc.label }}
      </text>
    </g>

    <!-- 文本：纸张 + 三行文字线 -->
    <g v-else-if="type === 'text'">
      <path :d="SHEET" :fill="SHEET_BG" :stroke="SHEET_LINE" stroke-width="0.75" />
      <path :d="FOLD" :fill="FOLD_GRAY" />
      <g stroke="#9CA3AF" stroke-width="1.6" stroke-linecap="round">
        <path d="M7.5 13h9" />
        <path d="M7.5 16h9" />
        <path d="M7.5 19h5.5" />
      </g>
    </g>

    <!-- 图片 / 视频 / 音频 / 压缩包：纸张 + 折角 + 纸面内图形 -->
    <g v-else-if="media">
      <path :d="SHEET" :fill="SHEET_BG" :stroke="SHEET_LINE" stroke-width="0.75" />
      <path :d="FOLD" :fill="media.fold" />
      <path :d="media.path" :fill="media.ink" :transform="GLYPH_AT" />
    </g>

    <!-- 其他 / 未知类型：空白纸张 -->
    <g v-else>
      <path :d="SHEET" :fill="SHEET_BG" :stroke="SHEET_LINE" stroke-width="0.75" />
      <path :d="FOLD" :fill="FOLD_GRAY" />
    </g>
  </svg>
</template>
