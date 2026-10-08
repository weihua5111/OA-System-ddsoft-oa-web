<!--
  20261008-chenweihua
  LoginPageViewer — 登录页面（业务组件 biz-loginPage）
  意图：把「系统当前版」登录页整体搬进画布，右侧表单直接复用真实登录组件，
  预览态即可真的登录，不再维护第二套静态 HTML 预览（老渲染器的 renderStaticHtml 就是这样分裂的）。

  依赖：_builtin/login/modules/pwd-login.vue（真实登录表单）、types/business/loginPage（配置与默认值）、
        core/specific/imageUpload（logo 附件地址统一走 resolveStudioMediaUrl）
  被依赖：components/biz/businessContainer/BusinessContainerViewer.vue（viewerMap 的 loginPage 键）

  约束：
    1. 整页背景/背景图、装饰插画、主题色**不进本组件** —— 背景归画布背景层，主题色跟全局。
       版式自己做主色，故这里只声明布局与文案，不读 primaryColor。
    2. interactive 由上层按「是否预览态」透传：编辑态 false（表单不抢指针、也不打验证码/租户接口），
       预览态 true（可输入、可提交）。默认 true 保持与真实登录页一致。
    3. 本组件根节点 width/height: 100%，尺寸完全由画布 Overlay 决定，不许自己撑开。
-->
<script setup lang="ts">
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import { resolveStudioMediaUrl } from '../../../core/specific/imageUpload';
import { DEFAULT_LOGIN_PAGE_CONFIG, type LoginPageConfig } from '../../../types/business/loginPage';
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

const logoUrl = computed(() => resolveStudioMediaUrl(page.value.logoUrl ?? ''));

const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%',
  // 编辑态不接管指针：节点要能被 es-drager 正常拖拽、被画布正常选中
  pointerEvents: props.interactive ? ('auto' as const) : ('none' as const)
}));

/** 预览态才把 config 交给真实登录表单；编辑态给 null，表单回落 i18n 默认文案避免属性缺失告警 */
const loginConfig = computed(() => (props.interactive ? page.value : null));
</script>

<template>
  <div class="lp-viewer" :style="rootStyle">
    <!-- 左侧品牌区：logo + 系统名 + 插画 + 标语 + 波浪装饰 -->
    <div class="lp-hero">
      <div class="lp-hero__top">
        <a v-if="logoUrl && page.logoLink" :href="page.logoLink" target="_blank" rel="noopener noreferrer">
          <img :src="logoUrl" alt="logo" class="lp-hero__logo" />
        </a>
        <img v-else-if="logoUrl" :src="logoUrl" alt="logo" class="lp-hero__logo" />
        <span v-else class="lp-hero__logo-ph">SOFT</span>
        <a
          v-if="page.systemNameLink"
          :href="page.systemNameLink"
          target="_blank"
          rel="noopener noreferrer"
          class="lp-hero__title"
        >
          {{ page.systemName }}
        </a>
        <h3 v-else class="lp-hero__title">{{ page.systemName }}</h3>
      </div>

      <div class="lp-hero__illust">
        <svg viewBox="0 0 200 160" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="30" width="160" height="100" rx="12" fill="rgba(14,66,210,0.08)" />
          <rect x="40" y="50" width="60" height="8" rx="4" fill="rgba(14,66,210,0.2)" />
          <rect x="40" y="68" width="100" height="8" rx="4" fill="rgba(14,66,210,0.15)" />
          <rect x="40" y="86" width="80" height="8" rx="4" fill="rgba(14,66,210,0.15)" />
          <rect x="40" y="104" width="50" height="14" rx="7" fill="rgba(14,66,210,0.25)" />
          <circle cx="160" cy="50" r="12" fill="rgba(14,66,210,0.15)" />
        </svg>
      </div>

      <div class="lp-hero__bottom">
        <h1 class="lp-hero__slogan">{{ page.welcomeText }}</h1>
        <p class="lp-hero__sub">{{ page.systemName }} · 高效协同 · 智能办公</p>
      </div>

      <div class="lp-hero__wave">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" width="100%" height="100%">
          <path
            d="M0,60 C320,100 640,20 960,60 C1280,100 1440,40 1440,40 L1440,120 L0,120 Z"
            fill="rgba(14,66,210,0.06)"
          />
          <path
            d="M0,80 C320,40 640,100 960,60 C1280,20 1440,80 1440,80 L1440,120 L0,120 Z"
            fill="rgba(14,66,210,0.04)"
          />
        </svg>
      </div>
    </div>

    <!-- 右侧表单区：标题 + 真实登录表单 + 页脚 -->
    <div class="lp-form">
      <div class="lp-form__box">
        <div class="lp-form__head">
          <h2 class="lp-form__title">登录到您的账户</h2>
          <p class="lp-form__sub">{{ page.welcomeText }}，请输入您的账户信息</p>
        </div>

        <div class="lp-form__body">
          <PwdLogin :login-config="loginConfig" :interactive="interactive" :hide-title="true" class="lp-form__pwd" />
        </div>

        <div class="lp-form__footer">
          <span>{{ page.footerText }}</span>
          <template v-if="page.footerLinks?.length">
            <span v-for="(link, idx) in page.footerLinks" :key="idx" class="lp-form__item">
              <span class="lp-form__sep">·</span>
              <a :href="link.link" class="lp-form__link">{{ link.text }}</a>
            </span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/*
  主色固定标识色 #0e42d2，与系统当前版登录页一致。
  组件不读 primaryColor：主题色归画布与全局主题，避免设计稿里同一页出现两套主色。
*/
.lp-viewer {
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: #fff;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

/* ---------- 左侧品牌区 ---------- */
.lp-hero {
  position: relative;
  display: flex;
  flex: 0 0 65%;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: linear-gradient(160deg, #e8f0ff 0%, #dbe6ff 40%, #c5d8ff 100%);
}

.lp-hero__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 30px;
}

.lp-hero__logo {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.lp-hero__logo-ph {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: #0e42d2;
  border-radius: 8px;
}

.lp-hero__title {
  margin: 0;
  font-size: 20px;
  font-weight: 400;
  color: #1f2937;
  text-decoration: none;
}

.lp-hero__illust {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
  padding: 20px 40px;
}

.lp-hero__illust > svg {
  width: 100%;
  max-width: 400px;
  max-height: 100%;
}

.lp-hero__bottom {
  position: relative;
  z-index: 2;
  padding: 0 40px 40px;
  text-align: center;
}

.lp-hero__slogan {
  margin: 0 0 8px;
  font-size: 24px;
  font-weight: 400;
  color: #1f2937;
}

.lp-hero__sub {
  margin: 0;
  font-size: 14px;
  color: #6b7280;
}

.lp-hero__wave {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 120px;
  pointer-events: none;
}

/* ---------- 右侧表单区 ---------- */
.lp-form {
  display: flex;
  flex: 1 1 35%;
  align-items: center;
  justify-content: center;
  min-width: 0;
  padding: 24px;
  background: #fff;
}

.lp-form__box {
  position: relative;
  width: 100%;
  max-width: 400px;
}

.lp-form__head {
  margin-bottom: 28px;
}

.lp-form__title {
  margin: 0 0 8px;
  font-size: 32px;
  font-weight: 600;
  color: #1f2937;
}

.lp-form__sub {
  margin: 0;
  font-size: 16px;
  color: #858585;
}

.lp-form__footer {
  margin-top: 28px;
  padding-top: 16px;
  font-size: 14px;
  color: #999;
  text-align: center;
  border-top: 1px solid #f0f0f5;
}

.lp-form__link {
  color: #0e42d2;
  text-decoration: none;
}

.lp-form__link:hover {
  text-decoration: underline;
}

.lp-form__sep {
  margin: 0 6px;
  opacity: 0.5;
}
</style>
