<!--
  20261008-chenweihua
  LoginPageViewer — 登录页面（业务组件 biz-loginPage）

  意图：只做**登录框本身**（20261008 按需求收窄）。不含左侧品牌区
  （logo / 系统名 / 插画 / 波浪 / 标语），也不含卡片下方的页脚（版权与页脚链接）。
  表单直接复用真实登录组件，预览态即可真的登录，不再维护第二套静态 HTML 预览。

  7 种登录框样式与「登录页面设置」的 7 套模板一一对应，只取各自的**框内视觉**
  （卡片底色/圆角/阴影、输入框形态、按钮形态、第三方图标形态），
  左侧品牌区与整页背景不在本组件范围内。

  依赖：_builtin/login/modules/pwd-login.vue（真实登录表单）、types/business/loginPage（配置与默认值）
  被依赖：components/biz/businessContainer/BusinessContainerViewer.vue（viewerMap 的 loginPage 键）

  约束：
    1. 整页背景 / 背景图 / 装饰插画 / 主题色都不进本组件 —— 背景归画布背景层，主题色跟全局。
       所以 7 种样式都用**各自的兜底主色**（与对应模板的默认主色同值），不读 primaryColor。
    2. interactive 由上层按「是否预览态」透传：编辑态 false（表单不抢指针、也不打验证码/租户接口），
       预览态 true（可输入、可提交）。默认 true 保持与真实登录页一致。
    3. 卡片铺满节点盒（width/height: 100%），尺寸完全由画布决定，不写死 px、不自己撑开。
       —— 原模板里卡片是定宽（400/420px）居中，放进画布会留一圈空白，这里改成撑满。
    4. <style> 故意**不加 scoped**：真实登录表单在 PwdLogin 内部，要改输入框间距与按钮外观
       必须穿透组件边界。所有选择器都以 `.lp-viewer` 打头限定，不会污染画布上的其他节点。
-->
<script setup lang="ts">
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import {
  DEFAULT_LOGIN_PAGE_CONFIG,
  LOGIN_PAGE_FORM_GAP_DEFAULT,
  LOGIN_PAGE_FORM_GAP_MAX,
  LOGIN_PAGE_FORM_GAP_MIN,
  type LoginPageConfig
} from '../../../types/business/loginPage';
import type { BusinessComponentConfig } from '../../../types/business';

interface Props {
  config: BusinessComponentConfig;
  width?: number;
  height?: number;
  /** 是否可交互（预览态 true，编辑态 false） */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  width: 0,
  height: 0,
  interactive: true
});

/**
 * 配置兜底：字段全可选，缺项一律落回默认值。
 * 不用展开成新对象存起来 —— 设置面板每次 commit 都会整体换掉 props.config，
 * 这里做成 computed 才能跟着 store 的实时值走（节点是普通对象，缓存会读到旧值）。
 */
const page = computed<LoginPageConfig>(() => ({
  ...DEFAULT_LOGIN_PAGE_CONFIG,
  ...(props.config as LoginPageConfig)
}));

/** 7 种样式各自的根类，与下面样式表一一对应 */
const styleClass = computed(() => `is-${page.value.loginStyle ?? 'system'}`);

/**
 * 输入框间距（px）：设置面板可调，这里夹紧到合法区间再交给 CSS。
 * 存进文档的值可能来自手填或旧数据，不夹紧会被撑破卡片。
 */
const formGap = computed(() => {
  const raw = Number(page.value.formGap);
  if (!Number.isFinite(raw)) return LOGIN_PAGE_FORM_GAP_DEFAULT;
  return Math.min(LOGIN_PAGE_FORM_GAP_MAX, Math.max(LOGIN_PAGE_FORM_GAP_MIN, Math.round(raw)));
});

const rootStyle = computed(() => {
  const style: Record<string, string> = {
    width: props.width ? `${props.width}px` : '100%',
    height: props.height ? `${props.height}px` : '100%',
    // 编辑态不接管指针：节点要能被 es-drager 正常拖拽、被画布正常选中
    pointerEvents: props.interactive ? 'auto' : 'none',
    // 间距走 CSS 变量，样式表不用为每个取值写一条规则
    '--lp-form-gap': `${formGap.value}px`
  };
  // 自定义登录按钮颜色：配置了才覆盖，样式表各按钮规则用 var(--lp-btn-bg, 默认色) 兜底
  const btnColor = String(page.value.loginButtonColor ?? '').trim();
  if (btnColor) style['--lp-btn-bg'] = btnColor;
  return style;
});

/** 登录标题：可配置，缺省回「登录到您的账户」 */
const loginTitle = computed(() => String(page.value.loginTitle ?? '登录到您的账户').trim() || '登录到您的账户');

/**
 * 登录副标题：可配置；留空时回退旧拼接格式「{欢迎语}，请输入您的账户信息」，
 * 兼容 20261008 之前没有 loginSubtitle 字段的存量数据。
 */
const loginSubtitle = computed(() => {
  const custom = String(page.value.loginSubtitle ?? '').trim();
  if (custom) return custom;
  const welcome = String(page.value.welcomeText ?? '').trim();
  return welcome ? `${welcome}，请输入您的账户信息` : '请输入您的账户信息';
});

/** 预览态才把 config 交给真实登录表单；编辑态给 null，表单回落 i18n 默认文案避免属性缺失告警 */
const loginConfig = computed(() => (props.interactive ? page.value : null));
</script>

<template>
  <div class="lp-viewer" :class="styleClass" :style="rootStyle">
    <div class="lp-card">
      <div class="lp-card__head">
        <h2 class="lp-card__title">{{ loginTitle }}</h2>
        <p class="lp-card__sub">{{ loginSubtitle }}</p>
      </div>

      <PwdLogin :login-config="loginConfig" :interactive="interactive" :hide-title="true" class="lp-card__form" />
    </div>
  </div>
</template>

<style>
/*
  ── 公共骨架 ─────────────────────────────────────────────────────────
  卡片铺满节点盒：尺寸交给画布，内部只负责留白。
  主色取 #0e42d2（系统当前版标识色），由各样式按需覆盖。
*/
.lp-viewer {
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.lp-viewer .lp-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: 0;
  padding: 36px 32px;
  overflow: auto;
}

.lp-viewer .lp-card__head {
  margin-bottom: 22px;
}

.lp-viewer .lp-card__title {
  margin: 0 0 6px;
  font-size: 28px;
  font-weight: 600;
  color: #1f2937;
}

.lp-viewer .lp-card__sub {
  margin: 0;
  font-size: 14px;
  color: #858585;
}

/*
  ── 输入框上下间距（设置面板可调，默认 12px）─────────────────────────
  这里必须动 NFormItem 自己的两个 min-height，光改 margin 是没用的。

  NaiveUI 的 form-item 内部是 grid（无 gap），间距由两块撑出来（size=large）：
    .n-form-item-blank             min-height: var(--n-blank-height)    = 40px
    .n-form-item-feedback-wrapper  min-height: var(--n-feedback-height) = 26px
                                   + padding-top 4px
  也就是说，光靠这两块，任意两个输入框之间天然就有 30px 空白
  （feedback 26+4），再加一层 margin 只会更大。整页模板里这个松紧合适，
  挪进登录框就显得空。

  「间距」这个配置项管的是**视觉总距离**，它由两段构成：
    margin-bottom(固定 8px) + feedback-wrapper 的 min-height
  所以 feedback 高度取 max(0, 间距 - 8)，两者相加正好等于用户设定的值。

  报错文案不会被裁：min-height 只是下限，文案出现时按 line-height 自动撑开。
*/
.lp-viewer .lp-card__form > .mb-5px,
.lp-viewer .lp-card__form > .pb-18px {
  margin-bottom: 0 !important;
  padding-bottom: 0 !important;
}

.lp-viewer .lp-card__form .n-form-item {
  margin-bottom: 8px;
  padding-bottom: 0;
}

.lp-viewer .lp-card__form .n-form-item:last-child {
  margin-bottom: 0;
}

.lp-viewer .lp-card__form .n-form-item-feedback-wrapper {
  min-height: max(0px, calc(var(--lp-form-gap, 12px) - 8px)) !important;
}

.lp-viewer .lp-card__form .n-form-item-feedback {
  padding: 0 !important;
  line-height: 1.4;
}

/* 按钮与第三方区之间留一口气，别贴在一起 */
.lp-viewer .lp-card__form .n-divider {
  margin: 14px 0 12px;
}

/* ===================================================================
   样式 1 / 7：system —— 系统当前版（默认）
   方角输入框 + 实心主色按钮 + 灰底圆形第三方图标
   =================================================================== */
.lp-viewer.is-system {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.lp-viewer.is-system .lp-card__title {
  font-size: 32px;
}

.lp-viewer.is-system .lp-card__sub {
  font-size: 16px;
}

.lp-viewer.is-system .lp-card__form .n-input {
  --n-border-radius: 4px !important;
  --n-height: 40px !important;
  --n-font-size: 14px !important;
}

.lp-viewer.is-system .lp-card__form .n-button {
  --n-border-radius: 4px !important;
  --n-height: 40px !important;
  --n-font-size: 16px !important;
}

.lp-viewer.is-system .lp-card__form .n-button--primary-type {
  background-color: var(--lp-btn-bg, #0e42d2) !important;
}

/* ===================================================================
   样式 2 / 7：default —— 经典版
   顶部彩色强调条 + 下划线式输入框 + 渐变按钮
   =================================================================== */
.lp-viewer.is-default {
  position: relative;
  background: rgb(var(--container-bg-color, 255 255 255));
}

/* 强调条：卡片顶部 4px 渐变 */
.lp-viewer.is-default .lp-card::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  height: 4px;
  background: linear-gradient(90deg, #667eea, #f093fb);
}

.lp-viewer.is-default .lp-card {
  position: relative;
  justify-content: center;
  padding-top: 40px;
}

.lp-viewer.is-default .lp-card__head {
  text-align: center;
}

.lp-viewer.is-default .lp-card__sub {
  font-size: 13px;
}

/* 下划线式输入框：去掉边框与底色，只留下边线 */
.lp-viewer.is-default .lp-card__form .n-input {
  --n-border: none !important;
  --n-border-hover: none !important;
  --n-border-focus: none !important;
  --n-border-radius: 0 !important;
  --n-height: 40px !important;
  --n-font-size: 15px !important;
  --n-color: transparent !important;
  --n-color-focus: transparent !important;
  --n-box-shadow-focus: none !important;
}

.lp-viewer.is-default .lp-card__form .n-input__border,
.lp-viewer.is-default .lp-card__form .n-input__state-border {
  border: none !important;
  border-bottom: 1.5px solid #d1d5db !important;
  border-radius: 0 !important;
}

.lp-viewer.is-default .lp-card__form .n-input.n-input--focus .n-input__state-border {
  border-bottom-color: #667eea !important;
}

.lp-viewer.is-default .lp-card__form .n-button {
  --n-border-radius: 10px !important;
  --n-height: 46px !important;
  --n-font-size: 15px !important;
  letter-spacing: 4px;
}

.lp-viewer.is-default .lp-card__form .n-button--primary-type {
  background: var(--lp-btn-bg, linear-gradient(135deg, #667eea, #764ba2)) !important;
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.4);
}

/* ===================================================================
   样式 3 / 7：feishu —— 飞书风
   顶部灰色标题栏 + 圆角边框输入框 + 圆角渐变按钮
   =================================================================== */
.lp-viewer.is-feishu {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.lp-viewer.is-feishu .lp-card {
  padding-top: 0;
}

/* 窗口标题栏：把副标题做成灰底通栏 */
.lp-viewer.is-feishu .lp-card__head {
  margin: 0 -32px 24px;
  padding: 14px 32px;
  text-align: center;
  background: #f7f7fa;
  border-bottom: 1px solid #e5e5ea;
}

.lp-viewer.is-feishu .lp-card__title {
  font-size: 22px;
  font-weight: 500;
}

.lp-viewer.is-feishu .lp-card__sub {
  margin-top: 4px;
  font-size: 13px;
}

.lp-viewer.is-feishu .lp-card__form .n-input {
  --n-border-radius: 10px !important;
  --n-height: 42px !important;
  --n-font-size: 14px !important;
  --n-border: 1px solid #d2d2d7 !important;
  --n-border-hover: 1px solid #0066ff !important;
  --n-border-focus: 1px solid #0066ff !important;
}

.lp-viewer.is-feishu .lp-card__form .n-button {
  --n-border-radius: 10px !important;
  --n-height: 44px !important;
  --n-font-size: 15px !important;
}

.lp-viewer.is-feishu .lp-card__form .n-button--primary-type {
  background: var(--lp-btn-bg, linear-gradient(135deg, #0066ff, #00a6ff)) !important;
  box-shadow: 0 4px 14px rgba(0, 102, 255, 0.3);
}

/* ===================================================================
   样式 4 / 7：modern —— 现代版
   浅灰底卡片 + 白底圆角输入框 + 主色渐变按钮
   =================================================================== */
.lp-viewer.is-modern {
  background: #f5f7fb;
}

.lp-viewer.is-modern .lp-card {
  padding: 40px 36px;
}

.lp-viewer.is-modern .lp-card__title {
  font-size: 30px;
}

.lp-viewer.is-modern .lp-card__head {
  margin-bottom: 26px;
}

.lp-viewer.is-modern .lp-card__form .n-input {
  --n-border-radius: 10px !important;
  --n-height: 44px !important;
  --n-font-size: 14px !important;
  --n-color: rgba(255, 255, 255, 0.8) !important;
  --n-color-focus: #fff !important;
  --n-border: 1px solid #e5e7eb !important;
  --n-border-hover: 1px solid #0e42d2 !important;
  --n-border-focus: 1px solid #0e42d2 !important;
}

.lp-viewer.is-modern .lp-card__form .n-button {
  --n-border-radius: 10px !important;
  --n-height: 46px !important;
  --n-font-size: 15px !important;
  letter-spacing: 1px;
}

.lp-viewer.is-modern .lp-card__form .n-button--primary-type {
  background: var(--lp-btn-bg, linear-gradient(135deg, #0e42d2, #4b7bec)) !important;
  box-shadow: 0 4px 14px rgba(14, 66, 210, 0.3);
}

/* ===================================================================
   样式 5 / 7：darktech —— 京东风格版
   顶部红色页签条 + 2px 小圆角输入框 + 红色实心按钮
   =================================================================== */
.lp-viewer.is-darktech {
  position: relative;
  background: rgb(var(--container-bg-color, 255 255 255));
}

/* 顶部页签条：模拟「密码登录 / 短信登录」那一行的视觉 */
.lp-viewer.is-darktech .lp-card::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  height: 3px;
  background: #e1251b;
}

.lp-viewer.is-darktech .lp-card {
  position: relative;
  padding-top: 40px;
}

.lp-viewer.is-darktech .lp-card__title {
  font-size: 26px;
}

.lp-viewer.is-darktech .lp-card__head {
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.lp-viewer.is-darktech .lp-card__form .n-input {
  --n-border-radius: 2px !important;
  --n-height: 44px !important;
  --n-font-size: 14px !important;
  --n-border: 1px solid #d9d9d9 !important;
  --n-border-hover: 1px solid #e1251b !important;
  --n-border-focus: 1px solid #e1251b !important;
}

.lp-viewer.is-darktech .lp-card__form .n-button {
  --n-border-radius: 2px !important;
  --n-height: 44px !important;
  --n-font-size: 16px !important;
}

.lp-viewer.is-darktech .lp-card__form .n-button--primary-type {
  background-color: var(--lp-btn-bg, #e1251b) !important;
}

/* ===================================================================
   样式 6 / 7：minimal —— 极简白色版
   纯白无阴影 + 只有下边线的输入框 + 近黑按钮
   =================================================================== */
.lp-viewer.is-minimal {
  background: rgb(var(--container-bg-color, 255 255 255));
}

.lp-viewer.is-minimal .lp-card {
  padding: 44px 40px;
}

.lp-viewer.is-minimal .lp-card__title {
  font-size: 26px;
  font-weight: 500;
  letter-spacing: 1px;
}

.lp-viewer.is-minimal .lp-card__head {
  margin-bottom: 26px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.lp-viewer.is-minimal .lp-card__sub {
  font-size: 13px;
  color: #9ca3af;
}

/* 无边框、只有下边线 */
.lp-viewer.is-minimal .lp-card__form .n-input {
  --n-border: none !important;
  --n-border-hover: none !important;
  --n-border-focus: none !important;
  --n-border-radius: 0 !important;
  --n-height: 42px !important;
  --n-font-size: 14px !important;
  --n-color: transparent !important;
  --n-color-focus: transparent !important;
  --n-box-shadow-focus: none !important;
}

.lp-viewer.is-minimal .lp-card__form .n-input__border,
.lp-viewer.is-minimal .lp-card__form .n-input__state-border {
  border: none !important;
  border-bottom: 1px solid #e5e7eb !important;
  border-radius: 0 !important;
}

.lp-viewer.is-minimal .lp-card__form .n-input.n-input--focus .n-input__state-border {
  border-bottom-color: #1a1a1a !important;
}

.lp-viewer.is-minimal .lp-card__form .n-button {
  --n-border-radius: 3px !important;
  --n-height: 44px !important;
  --n-font-size: 15px !important;
  letter-spacing: 2px;
}

.lp-viewer.is-minimal .lp-card__form .n-button--primary-type {
  background-color: var(--lp-btn-bg, #1a1a1a) !important;
}

/* ===================================================================
   样式 7 / 7：gradient —— 渐变玻璃版
   浅紫渐变底卡片 + 大圆角输入框 + 紫色按钮
   =================================================================== */
.lp-viewer.is-gradient {
  background: linear-gradient(160deg, #f4f2ff 0%, #eef3ff 50%, #f7f1ff 100%);
}

.lp-viewer.is-gradient .lp-card {
  padding: 40px 36px;
}

.lp-viewer.is-gradient .lp-card__title {
  font-size: 30px;
  color: #3b2f6b;
}

.lp-viewer.is-gradient .lp-card__sub {
  color: #8b86a8;
}

.lp-viewer.is-gradient .lp-card__form .n-input {
  --n-border-radius: 10px !important;
  --n-height: 46px !important;
  --n-font-size: 14px !important;
  --n-border: 1px solid #d8d4ef !important;
  --n-border-hover: 1px solid #7c3aed !important;
  --n-border-focus: 1px solid #7c3aed !important;
}

.lp-viewer.is-gradient .lp-card__form .n-button {
  --n-border-radius: 10px !important;
  --n-height: 48px !important;
  --n-font-size: 16px !important;
  letter-spacing: 1px;
}

.lp-viewer.is-gradient .lp-card__form .n-button--primary-type {
  background: var(--lp-btn-bg, linear-gradient(135deg, #7c3aed, #a855f7)) !important;
  box-shadow: 0 4px 16px rgba(124, 58, 237, 0.3);
}
</style>
