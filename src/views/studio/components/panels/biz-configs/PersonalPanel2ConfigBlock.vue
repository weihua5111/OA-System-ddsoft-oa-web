<!--
  20261217-chenweihua
  PersonalPanel2ConfigBlock — 「个人面板2」素材的【设置】面板
  四组可配项：横幅配图（上传 / 更换 / 清除）、副标题文案 + 标题颜色（主 / 副标题同色）、四张统计卡（标签 / 数值 / 单位 / 跳转地址），
  外加与【个人面板】【工作台设置-纯色横幅】同名字段的横幅配色（bannerColorMode / bannerColor）——
  本素材里它染的是整块面板（无配图时一路铺到统计卡区域），所以设置项标题写作【面板配色】。
  主标题的文字内容不在这里配：渲染侧固定按「{时段问候}，{当前登录用户} 👋」自动生成，换成谁登录就是谁的称呼；
  这里只开放它的颜色（titleColor，主标题与副标题两行一起生效），供配图当背景时改成白色等亮色保证可读。
  · 图片：走统一通道 core/specific/imageUpload —— uploadStudioImage 校验类型（png/jpg/gif/webp）与
    8MB 上限后落「相对 fileHref」进文档，渲染侧再 resolveStudioMediaUrl 补代理前缀；
    绝不把 dataURL 写进文档，否则文档体积爆炸且换环境就失效。
  · 文本：逐字符提交会把撤销栈刷满（父级 patchConfig → document.setNodeProps 每次都记一条 undo），
    所以先落本地 draft、停顿 350ms 合并成一次 commit，失焦 / 卸载立即 flush 兜底不丢字。
    合并成一次 commit 还顺带保证「一次输入停顿 = 一步撤销」，比逐字段各提交一次更好回退。
  · 回显：props 回流时只覆盖「当前没在编辑」的字段（dirty 集合），否则用户正在打的字会被旧值顶掉。
    本块实例会被 BizSpecificPanel 复用（切到另一个同类型节点不重建），靠 config 的对象身份区分
    「自己提交的回声」与「换了编辑目标」：换目标时作废未落库的增量并整体重取，
    免得把这个节点的半截输入写进那个节点（AffairsHallConfigBlock 文首第 5 条同款坑）。
  · 布局：只挂 .config-panel / .config-row / .config-label / .config-tip（整行加 .wide），
    两列网格与标签宽度全部由全局 config-block.css 提供（父级 BizSpecificPanel 已 import），
    本块只为新增的 .pp2c-* 子结构写 scoped 样式，不覆盖全局网格类。
-->
<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import { NColorPicker, NInput, NRadio, NRadioGroup } from 'naive-ui';
import { resolveStudioMediaUrl, uploadStudioImage } from '../../../core/specific/imageUpload';
import type { BusinessComponentConfig, PersonalPanel2Config } from '../../../types/business';

const props = defineProps<{ config: BusinessComponentConfig }>();
/** commit 载荷走 BizSpecificPanel.patchConfig 的契约（Record<string, unknown>），与其它设置块一致 */
const emit = defineEmits<{ (e: 'commit', patch: Record<string, unknown>): void }>();

const cfg = computed(() => props.config as unknown as PersonalPanel2Config);

/** 统计卡固定四槽位，与 PersonalPanel2Viewer 的 SLOT_ICONS 一一对应 */
const STAT_SLOTS = 4;
/** 文本防抖间隔：比常规 250ms 略长，中文输入法连打时合并得更干净 */
const COMMIT_DEBOUNCE_MS = 350;

/** 把 config.stats 摊成定长四行，缺项补空串，保证输入框下标稳定（v-model 直接按下标写） */
function readStats(c: PersonalPanel2Config) {
  const src = c.stats ?? [];
  return Array.from({ length: STAT_SLOTS }, (_, i) => ({
    label: src[i]?.label ?? '',
    value: src[i]?.value ?? '',
    unit: src[i]?.unit ?? '',
    url: src[i]?.url ?? ''
  }));
}

/** 本地草稿：文本字段以这里为准回显，提交后再由 props 对齐 */
const draft = reactive({
  subtitleText: cfg.value.subtitleText ?? '',
  bannerImage: cfg.value.bannerImage ?? '',
  stats: readStats(cfg.value)
});

/* ---------------- 防抖提交 ---------------- */

let timer: ReturnType<typeof setTimeout> | null = null;
/** 正在编辑（有未落库输入）的字段：这些字段不回写 draft，避免 props 回流打断打字 */
const dirty = new Set<string>();
/** 待提交增量：多个字段合并成一次 commit */
let pending: Record<string, unknown> = {};

/**
 * 当前草稿绑定的 config 对象。
 * 本块被 BizSpecificPanel 复用（切到另一个同类型节点不会重建实例），而父级每次写入都会换掉
 * config 对象，所以「对象身份变了」只有两种可能：自己的提交回声 / 换了编辑目标。
 * null 表示刚 emit 过、正在等回声 —— 回声认下来；非 null 时身份变化就是换节点，作废草稿整体重取。
 */
let bound: BusinessComponentConfig | null = cfg.value;

function flush() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (!Object.keys(pending).length) return;
  // 先换掉整个对象再提交：避免 delete 动态键，也保证提交期间新落入的增量归下一轮
  const patch = pending;
  pending = {};
  dirty.clear();
  // 置空 bound：下一次 config 变化是这次提交的回声，要认下来而不是当成「换节点」丢弃草稿
  bound = null;
  emit('commit', patch);
}

function schedule(key: string, patch: Record<string, unknown>) {
  Object.assign(pending, patch);
  dirty.add(key);
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, COMMIT_DEBOUNCE_MS);
}

/** 换选中节点时把未落库的增量作废（而不是提交），否则会把这个节点的半截输入写进那个节点 */
function cancelPending() {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  pending = {};
  dirty.clear();
}

/**
 * 离散操作（配色 radio / 取色器 / 配图上传与清除）立即提交。
 * 先 flush 欠着的文本：此刻用户还停在这个节点上，落库目标是对的；顺带把 dirty 清空，
 * 之后 config 身份再怎么变都不会有「半截输入漂到别的节点」的可能。
 */
function commitNow(patch: Record<string, unknown>) {
  flush();
  bound = null;
  emit('commit', patch);
}

// 卸载时把还没落库的输入补上，否则最后一次停顿不够的改动会丢
onUnmounted(flush);

watch(cfg, c => {
  if (c !== bound) {
    if (bound === null) bound = c;
    else {
      cancelPending();
      bound = c;
    }
  }
  if (!dirty.has('subtitleText')) draft.subtitleText = c.subtitleText ?? '';
  if (!dirty.has('bannerImage')) draft.bannerImage = c.bannerImage ?? '';
  if (!dirty.has('stats')) draft.stats = readStats(c);
});

function onSubtitleInput(val: string) {
  draft.subtitleText = val;
  schedule('subtitleText', { subtitleText: val });
}

/** 整组 stats 一起提交：单字段增量会被父级浅合并覆盖掉同卡其它字段，不如一次给全 */
function onStatInput(i: number, field: 'label' | 'value' | 'unit' | 'url', val: string) {
  const row = draft.stats[i];
  if (!row) return;
  row[field] = val;
  schedule('stats', { stats: draft.stats.map(s => ({ ...s })) });
}

/* ---------------- 面板配色（离散提交，无需防抖） ---------------- */

/** 配色模式：缺省按「跟随系统主题色」回显，与工作台 bannerColorMode 默认值一致 */
const colorMode = computed<'theme' | 'custom'>(() => (cfg.value.bannerColorMode === 'custom' ? 'custom' : 'theme'));
const bannerColor = computed(() => cfg.value.bannerColor ?? '');

function onModeChange(val: 'theme' | 'custom') {
  commitNow({ bannerColorMode: val });
}

/** 取色器清空回传 null：落成空串，渲染侧按「未指定」回退主题色 */
function onColorChange(val: string | null) {
  commitNow({ bannerColor: val ?? '' });
}

/* ---------------- 横幅文字颜色（离散提交，无需防抖） ---------------- */

/** 直接读 config：与 bannerColor 同理，取色器一次成值，不需要 draft / 防抖。生效范围是主标题 + 副标题两行 */
const titleColor = computed(() => cfg.value.titleColor ?? '');

/** 清空回传 null → 落空串，渲染侧回退各自的默认色（主标题深蓝灰、副标题浅灰，都不是白） */
function onTitleColorChange(val: string | null) {
  commitNow({ titleColor: val ?? '' });
}

/* ---------------- 配图上传 ---------------- */

const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
/** 预览用绝对地址；文档里存的仍是相对 fileHref */
const artPreview = computed(() => resolveStudioMediaUrl(draft.bannerImage));

async function onChoose(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // 清空选择：同一个文件第二次选也要能触发 change
  input.value = '';
  if (!file || uploading.value) return;
  uploading.value = true;
  try {
    const src = await uploadStudioImage(file);
    draft.bannerImage = src;
    commitNow({ bannerImage: src });
  } catch (e) {
    window.$message?.error?.('图片上传失败，请换一张（png / jpg / gif / webp，不超过 8MB）');
    // eslint-disable-next-line no-console -- 设置面板上传失败需输出调试信息
    console.error('[个人面板2] 横幅配图上传失败', e);
  } finally {
    uploading.value = false;
  }
}

/** 清除配图：回到主题色铺满整块面板（含统计卡区域）+ 底部 CSS 弧形色带 + 光影动效 */
function clearImage() {
  draft.bannerImage = '';
  commitNow({ bannerImage: '' });
}
</script>

<template>
  <div class="config-panel">
    <!-- 横幅配图 -->
    <div class="config-row wide">
      <span class="config-label">横幅配图：</span>
      <div class="pp2c-upload">
        <img v-if="artPreview" class="pp2c-thumb" :src="artPreview" alt="" />
        <input ref="fileInput" class="studio-sr-only" type="file" accept="image/*" @change="onChoose" />
        <button type="button" class="pp2c-btn" :disabled="uploading" @click="fileInput?.click()">
          {{ uploading ? '上传中…' : artPreview ? '更换图片' : '上传图片' }}
        </button>
        <button v-if="artPreview" type="button" class="pp2c-btn pp2c-btn--ghost" @click="clearImage">清除</button>
      </div>
    </div>
    <p class="config-tip">
      图片作为整块面板的背景铺满上下左右（等比裁切填满、不变形），问候文字与统计卡压在图上层不会被盖住；
      文字压在图上看不清时把【标题颜色】调成白色。
      留空则改由主题色铺满整个面板（一路到统计卡区域），并叠一层缓慢游移的柔光与偶尔掠过的高光，
      此时【面板配色】才看得出效果。
    </p>

    <!-- 文案 -->
    <div class="config-row">
      <span class="config-label">副标题：</span>
      <NInput
        size="small"
        :value="draft.subtitleText"
        placeholder="留空自动显示「日期 · 天气」"
        @update:value="onSubtitleInput"
        @blur="flush"
      />
    </div>

    <!-- 横幅文字颜色：主标题（问候语）与副标题两行同色；内容仍由渲染侧自动生成，这里只管颜色 -->
    <div class="config-row">
      <span class="config-label">标题颜色：</span>
      <NColorPicker
        :value="titleColor || null"
        :show-alpha="false"
        :modes="['hex']"
        size="small"
        :actions="['clear']"
        placeholder="留空用默认色（标题 / 副标题同色）"
        @update:value="onTitleColorChange"
      />
    </div>

    <!-- 面板配色：字段与【个人面板】的横幅配色同名（bannerColorMode / bannerColor），这里染的是整块面板 -->
    <div class="config-row">
      <span class="config-label">面板配色：</span>
      <NRadioGroup size="small" :value="colorMode" @update:value="onModeChange">
        <NRadio value="theme">跟随系统主题色</NRadio>
        <NRadio value="custom">指定颜色</NRadio>
      </NRadioGroup>
    </div>
    <div v-if="colorMode === 'custom'" class="config-row">
      <span class="config-label">颜色：</span>
      <NColorPicker
        :value="bannerColor || null"
        :show-alpha="false"
        :modes="['hex']"
        size="small"
        :actions="['clear']"
        placeholder="选择颜色"
        @update:value="onColorChange"
      />
    </div>

    <!-- 统计卡片 -->
    <div class="config-row wide">
      <span class="config-label">统计卡片：</span>
      <div class="pp2c-stats">
        <div v-for="(stat, i) in draft.stats" :key="i" class="pp2c-stat">
          <div class="pp2c-stat-line">
            <NInput
              size="small"
              class="pp2c-stat-label"
              :value="stat.label"
              placeholder="标签"
              @update:value="v => onStatInput(i, 'label', v)"
              @blur="flush"
            />
            <NInput
              size="small"
              class="pp2c-stat-value"
              :value="stat.value"
              placeholder="数值"
              @update:value="v => onStatInput(i, 'value', v)"
              @blur="flush"
            />
            <NInput
              size="small"
              class="pp2c-stat-unit"
              :value="stat.unit"
              placeholder="单位"
              @update:value="v => onStatInput(i, 'unit', v)"
              @blur="flush"
            />
          </div>
          <NInput
            size="small"
            class="pp2c-stat-url"
            :value="stat.url"
            placeholder="点击跳转地址（留空则不可点）"
            @update:value="v => onStatInput(i, 'url', v)"
            @blur="flush"
          />
        </div>
      </div>
    </div>
    <p class="config-tip">
      四行自上而下对应「待我办理 / 我已办理 / 我的申请 / 抄送给我」四个槽位（默认已按此填好标签、单位与跳转 tab）。
      数值留空即自动显示当前登录人在审批页对应 tab 的真实角标数（同一次 /workflow/task/counts，不额外发请求）；
      填了文字就固定按文字显示。跳转地址填站内路径（如 /workflow/workflow/approval?tab=todo）或完整链接，
      预览时点击该卡即在新浏览器窗口打开。
    </p>
  </div>
</template>

<style scoped>
/* 上传行：缩略图 + 按钮组横向排布，缩略图按比例裁切展示，避免长图把面板撑高 */
.pp2c-upload {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.pp2c-thumb {
  width: 96px;
  height: 40px;
  object-fit: cover;
  background: rgb(20 40 80 / 4%);
  border: 1px solid rgb(20 40 80 / 10%);
  border-radius: 6px;
}

.pp2c-btn {
  padding: 4px 10px;
  font-size: 12px;
  color: #333639;
  white-space: nowrap;
  cursor: pointer;
  background: #fff;
  border: 1px solid rgb(224 224 230);
  border-radius: 6px;
  transition:
    color 0.2s,
    border-color 0.2s;
}

.pp2c-btn:hover:not(:disabled) {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
}

.pp2c-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.pp2c-btn--ghost {
  color: #8a94a6;
}

/* 统计卡编辑：每卡两行 —— 上行「标签 / 数值 / 单位」三段，下行整宽填跳转地址 */
.pp2c-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pp2c-stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pp2c-stat-line {
  display: flex;
  gap: 6px;
  align-items: center;
}

.pp2c-stat-label {
  flex: 1;
  min-width: 0;
}

.pp2c-stat-value {
  width: 64px;
  flex: none;
}

.pp2c-stat-unit {
  width: 52px;
  flex: none;
}

.pp2c-stat-url {
  width: 100%;
}
</style>
