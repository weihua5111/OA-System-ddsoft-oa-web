<script setup lang="ts">
import { computed, useId } from 'vue';
import type { FileIconType } from './fileIconType';

/**
 * 文件类型图标 —— Windows 11（Fluent）设计语言
 *
 * 统一约定（保证整套图标协调、任意尺寸都清晰）：
 * 1. 网格：viewBox 0 0 24 24，圆角只用 Fluent 的 2 与 3.25，内容留白 2；
 * 2. 文件夹：三层叠出 Win11 资源管理器图标的样子 —— 琥珀色背板（含左上提耳）
 *    勾外轮廓 → 中间一条白纸边 → 前袋用"顶部浅黄 → 底部金黄"的对角渐变，
 *    三层都压同一圈深琥珀描边，保证 16px 下前后袋也分得开；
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

/* ---------------------------- 文件夹（Win11 黄） ---------------------------- */

/**
 * 背板：Fluent folder-24-filled 的完整外轮廓（左上提耳 + 主体），画成一整块实心。
 * 上一版用的是官方带内孔的路径，左侧 y=8~9.5 之间是镂空的，
 * 前袋一往下移就会露出透明缺口，所以这里改成单圈轮廓自己填色。
 */
const FOLDER_BACK =
  'M2 6.25A3.25 3.25 0 0 1 5.25 3h2.879a2.25 2.25 0 0 1 1.59.659L11.25 5.5h7.5A3.25 3.25 0 0 1 22 8.75v9A3.25 3.25 0 0 1 18.75 21H5.25A3.25 3.25 0 0 1 2 17.75z';
/** 夹在背板与前袋之间的白纸：左右各内缩 1.5，顶部 1.5 圆角，只露出上面一条白边 */
const FOLDER_PAPER = 'M5 7.5h14a1.5 1.5 0 0 1 1.5 1.5V18H3.5V9A1.5 1.5 0 0 1 5 7.5z';
/** 前袋：上沿压到 y=9.5（白纸因此露出 2 单位），顶部 2 圆角、底部 3.25 圆角 */
const FOLDER_FRONT =
  'M4 9.5h16a2 2 0 0 1 2 2v6.25A3.25 3.25 0 0 1 18.75 21H5.25A3.25 3.25 0 0 1 2 17.75V11.5a2 2 0 0 1 2-2z';
/** Fluent folder-open-24-filled 轮廓：后壁 + 斜向前袋 */
const OPEN_BACK =
  'M5.25 3A3.25 3.25 0 0 0 2 6.25v8.912l2.045-3.541a4.25 4.25 0 0 1 3.68-2.125H20V8.75a3.25 3.25 0 0 0-3.25-3.25h-5.19L9.72 3.659A2.25 2.25 0 0 0 8.129 3z';
const OPEN_FRONT =
  'M7.725 10.996h13.02c1.732 0 2.814 1.875 1.948 3.375l-3.036 5.258a2.75 2.75 0 0 1-2.382 1.375H4.255c-1.731 0-2.814-1.875-1.948-3.375l3.037-5.258a2.75 2.75 0 0 1 2.381-1.375';
/** 背板/提耳：比前袋略深的琥珀黄，负责勾出文件夹外轮廓 */
const FOLDER_DARK = '#F5B331';
/** 前袋渐变：左上浅黄 → 右下金黄（Win11 文件夹的高光方向） */
const FOLDER_LIGHT = '#FFEFB4';
const FOLDER_DEEP = '#F9C645';
/** 描边：比渐变最深处再压一档，16px 下也能把背板和前袋分开 */
const FOLDER_EDGE = '#E5A02A';

/**
 * 渐变 id 必须每个实例唯一：同页有几十个 FileIcons，
 * 重复 id 会让所有图标都去引用文档里第一个 defs，其中一个被卸载时行为不可控。
 */
const gradId = `folder-grad-${useId()}`;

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
    <!-- 文件夹：背板 → 白纸边 → 渐变前袋，三层叠出 Win11 资源管理器的造型 -->
    <g v-if="isFolder || isOpenFolder">
      <defs>
        <linearGradient :id="gradId" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" :stop-color="FOLDER_LIGHT" />
          <stop offset="1" :stop-color="FOLDER_DEEP" />
        </linearGradient>
      </defs>
      <path :d="isOpenFolder ? OPEN_BACK : FOLDER_BACK" :fill="FOLDER_DARK" :stroke="FOLDER_EDGE" stroke-width="0.5" />
      <!-- 打开的文件夹没有夹纸，只有闭合态才画这条白边 -->
      <path v-if="!isOpenFolder" :d="FOLDER_PAPER" fill="#FFFFFF" />
      <path
        :d="isOpenFolder ? OPEN_FRONT : FOLDER_FRONT"
        :fill="`url(#${gradId})`"
        :stroke="FOLDER_EDGE"
        stroke-width="0.5"
      />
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
