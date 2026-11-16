<script setup lang="ts">
/**
 * 模板4：系统当前登录页风格
 *
 * 20260812-新建：复刻 _builtin/login/index.vue + pwd-login.vue 的视觉风格。
 * 左右分栏：左侧 65% 浅色背景 + logo + 系统名 + 插画 + 标题；
 *          右侧 35% 登录表单（大标题 + 副标题 + 输入框 + 按钮 + 第三方登录）。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 * 20261019-chenweihua：全内容可配置整改 —— 表单标题/副标题、品牌标语、
 * 注册行前缀、技术支持、第三方按钮文字、插画图全部改读配置，不再有写死文案。
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
// render-utils 是纯函数模块，setup 与普通 script 块编译后共享同一模块作用域，这里只需引一次
import { openTechSupportDialog } from '../tech-support-dialog';
import {
  brandTaglineHtml,
  brandTaglineText,
  esc,
  joinFooterLinks,
  joinWelcomeSubtitle,
  joinWelcomeSubtitleText,
  techSupportHtml
} from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('system');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#0e42d2'
    }) as Record<string, string>
);

/** 表单副标题：欢迎语 + 副标题拼接，欢迎语为空时自动剥掉副标题前导标点 */
const formSubtitleText = computed(() => joinWelcomeSubtitleText(config.welcomeText, config.formSubtitle));
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 复刻 _builtin/login/index.vue 的左右分栏布局风格。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */

export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#0e42d2';
  const heroBg = cfg.backgroundImageUrl
    ? `background: url('${esc(cfg.backgroundImageUrl)}') center/cover no-repeat;`
    : `background: linear-gradient(160deg, #e8f0ff 0%, #dbe6ff 40%, #c5d8ff 100%);`;

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo" alt="logo" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'SOFT')}</span>`;

  // 20261019-chenweihua：装饰插画可换图，未配置时用模板内置默认插画
  const illustrationHtml = cfg.illustrationUrl
    ? `<img src="${esc(cfg.illustrationUrl)}" class="illust-img" alt="" />`
    : `<svg viewBox="0 0 200 160" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="20" y="30" width="160" height="100" rx="12" fill="rgba(14,66,210,0.1)"/>
          <rect x="30" y="42" width="140" height="80" rx="8" fill="rgba(255,255,255,0.6)"/>
          <rect x="40" y="55" width="50" height="10" rx="5" fill="rgba(14,66,210,0.3)"/>
          <rect x="40" y="72" width="100" height="6" rx="3" fill="rgba(14,66,210,0.15)"/>
          <rect x="40" y="84" width="80" height="6" rx="3" fill="rgba(14,66,210,0.15)"/>
          <rect x="40" y="96" width="60" height="6" rx="3" fill="rgba(14,66,210,0.15)"/>
          <rect x="40" y="112" width="55" height="16" rx="8" fill="rgba(14,66,210,0.35)"/>
          <circle cx="155" cy="55" r="14" fill="rgba(14,66,210,0.2)"/>
          <circle cx="170" cy="75" r="8" fill="rgba(14,66,210,0.15)"/>
          <rect x="140" y="90" width="40" height="6" rx="3" fill="rgba(14,66,210,0.12)"/>
        </svg>`;

  const thirdIconsHtml = `
    ${cfg.wechatEnabled ? `<a href="${esc(cfg.wechatLink)}" class="third-icon" title="${esc(cfg.wechatText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8.5 13.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M12 2C6.48 2 2 5.58 2 10c0 2.55 1.49 4.82 3.79 6.28L5 19l3.05-1.55C9.27 17.8 10.6 18 12 18c5.52 0 10-3.58 10-8s-4.48-8-10-8z"/></svg></a>` : ''}
    ${cfg.qqEnabled ? `<a href="${esc(cfg.qqLink)}" class="third-icon" title="${esc(cfg.qqText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2c-3.31 0-6 2.69-6 6v2c0 1.1.9 2 2 2h.5l-.5 3c-.5 2 1 3 4 3s4.5-1 4-3l-.5-3h.5c1.1 0 2-.9 2-2V8c0-3.31-2.69-6-6-6z"/></svg></a>` : ''}
    ${cfg.weiboEnabled ? `<a href="${esc(cfg.weiboLink)}" class="third-icon" title="${esc(cfg.weiboText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="12" r="9"/></svg></a>` : ''}`;

  const thirdPartyHtml =
    cfg.wechatEnabled || cfg.qqEnabled || cfg.weiboEnabled
      ? `<div class="third-party"><div class="divider"><span>${esc(cfg.thirdPartyTitle)}</span></div><div class="third-icons">${thirdIconsHtml}</div></div>`
      : '';

  // 20261019-chenweihua：「技术支持」从页脚写死项改为可配置（文字/链接均可空，空则不渲染）
  const techSupport = techSupportHtml(cfg.techSupportText, cfg.techSupportLink);
  const footerLinksHtml = joinFooterLinks(
    [
      techSupport,
      ...(cfg.footerLinks ?? []).map(l =>
        l.text?.trim() ? `<a href="${esc(l.link)}" class="footer-link">${esc(l.text)}</a>` : ''
      )
    ],
    '<span class="footer-sep">·</span>'
  );

  // 表单标题/副标题均可为空：为空则不渲染对应行，避免留下空标签占位
  const formTitleHtml = cfg.formTitle?.trim() ? `<h2 class="form-title">${esc(cfg.formTitle)}</h2>` : '';
  const formSubtitle = joinWelcomeSubtitle(cfg.welcomeText, cfg.formSubtitle);
  const formSubtitleHtml = formSubtitle ? `<p class="form-subtitle">${formSubtitle}</p>` : '';
  const registerRowHtml =
    cfg.registerPrefix?.trim() || cfg.registerText?.trim()
      ? `<div class="register-row"><span>${esc(cfg.registerPrefix)}</span><a href="${esc(cfg.registerLink)}" class="register-link">${esc(cfg.registerText)}</a></div>`
      : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
  /* 20261022-chenweihua-补齐主题变量：
     这份 HTML 会被塞进 iframe srcdoc，文档里没有 OA 应用的 --container-bg-color / --hover-bg-color，
     引用它们的声明会整条失效（卡片底色变透明，深色标题文字直接压在背景图上看不见）。
     登录页在应用内恒为浅色（loginScene 强制），这里固定补浅色值，预览才与真实登录页一致。 */
  :root{--primary:${primary};--container-bg-color:255 255 255;--hover-bg-color:rgba(0,0,0,0.04);}
  * { margin:0; padding:0; box-sizing:border-box; font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; }
  body { min-height:100vh; display:flex; }
  .hero-side { width:65%; ${heroBg} display:flex; flex-direction:column; position:relative; overflow:hidden; }
  .hero-top { display:flex; align-items:center; gap:10px; padding:30px; position:relative; z-index:2; }
  .logo { width:32px; height:32px; object-fit:contain; }
  .logo-placeholder { display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; background:var(--primary); color:#fff; font-weight:700; font-size:13px; border-radius:8px; }
  .hero-title { font-size:20px; font-weight:400; color:var(--text-1); margin:0; }
  .hero-illust { flex:1; display:flex; align-items:center; justify-content:center; padding:20px 40px; position:relative; z-index:2; }
  .illust-placeholder { width:100%; max-width:400px; }
  .illust-img { width:100%; max-width:400px; max-height:100%; object-fit:contain; }
  .hero-bottom { padding:0 40px 80px; text-align:center; position:relative; z-index:2; }
  .hero-slogan { font-size:24px; font-weight:400; color:var(--text-1); margin:0 0 8px; }
  .hero-sub { font-size:14px; color:var(--text-2); margin:0; }
  .wave-decoration { position:absolute; bottom:0; left:0; right:0; height:120px; pointer-events:none; }
  .form-side { flex:1; display:flex; align-items:center; justify-content:center; background:rgb(var(--container-bg-color)); position:relative; }
  .form-container { width:100%; max-width:400px; padding:40px 32px; }
  .form-header { margin-bottom:28px; }
  .form-title { font-size:32px; font-weight:600; color:var(--text-1); margin:0 0 8px; }
  .form-subtitle { font-size:16px; color:#858585; margin:0; }
  .input { width:100%; height:40px; padding:0 12px; border:1px solid #d1d5db; border-radius:4px; font-size:14px; background:rgb(var(--container-bg-color)); outline:none; box-sizing:border-box; margin-bottom:16px; transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
  .input:focus { border-color:var(--primary); box-shadow:0 0 0 2px rgba(14,66,210,0.1); }
  .form-row { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; font-size:14px; }
  .remember { display:flex; align-items:center; gap:6px; color:var(--text-2); cursor:pointer; }
  .checkbox { width:16px; height:16px; accent-color:var(--primary); cursor:pointer; }
  .forget-link { color:var(--primary); text-decoration:none; font-size:14px; }
  .submit-btn { width:100%; height:40px; background:var(--primary); color:#fff; border:none; border-radius:4px; font-size:16px; font-weight:400; cursor:pointer; transition:filter 0.2s; }
  .submit-btn:hover { filter:brightness(0.9); }
  .register-row { text-align:center; margin-top:16px; font-size:14px; color:var(--text-2); }
  .register-link { color:var(--primary); text-decoration:none; margin-left:4px; }
  .third-party { margin-top:32px; }
  .divider { text-align:center; position:relative; font-size:13px; color:var(--text-3); margin-bottom:16px; }
  .divider::before, .divider::after { content:''; position:absolute; top:50%; width:35%; height:1px; background:var(--fill-3); }
  .divider::before { left:0; } .divider::after { right:0; }
  .third-icons { display:flex; justify-content:center; gap:16px; }
  .third-icon { width:36px; height:36px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--text-2); background:var(--fill-3); text-decoration:none; transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
  .third-icon:hover { color:var(--primary); background:color-mix(in srgb, var(--primary) 10%, transparent); }
  .footer { position:absolute; bottom:24px; left:0; right:0; text-align:center; font-size:14px; color:var(--text-3); }
  .footer-link { color:var(--primary); text-decoration:none; margin-left:4px; }
  .footer-sep { margin:0 6px; opacity:0.5; }
  .footer-link:hover { text-decoration:underline; }
  </style></head><body>
  <div class="hero-side">
    <div class="hero-top">
      ${logoHtml}
      <h3 class="hero-title">${esc(cfg.systemName)}</h3>
    </div>
    <div class="hero-illust">
      <div class="illust-placeholder">
        ${illustrationHtml}
      </div>
    </div>
    <div class="hero-bottom">
      <h1 class="hero-slogan">${esc(cfg.welcomeText)}</h1>
      <p class="hero-sub">${brandTaglineHtml(cfg.systemName, cfg.brandTagline)}</p>
    </div>
    <div class="wave-decoration">
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" width="100%" height="100%">
        <path d="M0,60 C320,100 640,20 960,60 C1280,100 1440,40 1440,40 L1440,120 L0,120 Z" fill="rgba(14,66,210,0.06)"/>
        <path d="M0,80 C320,40 640,100 960,60 C1280,20 1440,80 1440,80 L1440,120 L0,120 Z" fill="rgba(14,66,210,0.04)"/>
      </svg>
    </div>
  </div>
  <div class="form-side">
    <div class="form-container">
      <div class="form-header">
        ${formTitleHtml}
        ${formSubtitleHtml}
      </div>
      <div class="form-body">
        <input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="input" />
        <input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="input" />
        <div class="form-row">
          <label class="remember"><input type="checkbox" class="checkbox" /><span>${esc(cfg.rememberMeText)}</span></label>
          <a href="${esc(cfg.forgetPasswordLink)}" class="forget-link">${esc(cfg.forgetPasswordText)}</a>
        </div>
        <button class="submit-btn">${esc(cfg.loginButtonText)}</button>
        ${registerRowHtml}
      </div>
      ${thirdPartyHtml}
      <div class="footer"><span>${esc(cfg.footerText)}</span>${footerLinksHtml}</div>
    </div>
  </div>
  </body></html>`;
}
</script>

<template>
  <div class="login-page login-system" :style="rootStyle">
    <!-- 左侧品牌展示区 -->
    <div
      class="hero-side"
      :style="
        config.backgroundImageUrl ? { background: `url('${config.backgroundImageUrl}') center/cover no-repeat` } : {}
      "
    >
      <div class="hero-top">
        <a v-if="config.logoUrl && config.logoLink" :href="config.logoLink" target="_blank" rel="noopener noreferrer">
          <img :src="config.logoUrl" alt="logo" class="logo" />
        </a>
        <img v-else-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo" />
        <span v-else class="logo-placeholder">{{ config.logoText || 'SOFT' }}</span>
        <a
          v-if="config.systemNameLink"
          :href="config.systemNameLink"
          target="_blank"
          rel="noopener noreferrer"
          class="hero-title"
        >
          {{ config.systemName }}
        </a>
        <h3 v-else class="hero-title">{{ config.systemName }}</h3>
      </div>
      <div class="hero-illust">
        <div class="illust-placeholder">
          <!-- 20261019-chenweihua：插画可换图，未配置时回退模板内置默认插画 -->
          <img v-if="config.illustrationUrl" :src="config.illustrationUrl" class="illust-img" alt="" />
          <svg v-else viewBox="0 0 200 160" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="20" y="30" width="160" height="100" rx="12" fill="rgba(14,66,210,0.08)" />
            <rect x="40" y="50" width="60" height="8" rx="4" fill="rgba(14,66,210,0.2)" />
            <rect x="40" y="68" width="100" height="8" rx="4" fill="rgba(14,66,210,0.15)" />
            <rect x="40" y="86" width="80" height="8" rx="4" fill="rgba(14,66,210,0.15)" />
            <rect x="40" y="104" width="50" height="14" rx="7" fill="rgba(14,66,210,0.25)" />
            <circle cx="160" cy="50" r="12" fill="rgba(14,66,210,0.15)" />
          </svg>
        </div>
      </div>
      <div class="hero-bottom">
        <h1 class="hero-slogan">{{ config.welcomeText }}</h1>
        <p class="hero-sub">{{ brandTaglineText(config.systemName, config.brandTagline) }}</p>
      </div>
      <!-- 波浪装饰 -->
      <div class="wave-decoration">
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

    <!-- 右侧登录表单区 -->
    <div class="form-side">
      <div class="form-container">
        <div class="form-header">
          <h2 v-if="config.formTitle?.trim()" class="form-title">{{ config.formTitle }}</h2>
          <p v-if="formSubtitleText" class="form-subtitle">{{ formSubtitleText }}</p>
        </div>

        <!-- 20260812-集成实际的登录表单组件 -->
        <div class="form-body">
          <PwdLogin :login-config="config" :hide-title="true" class="pwd-login-wrapper" />
        </div>

        <div class="footer">
          <span>{{ config.footerText }}</span>
          <template v-if="config.techSupportText?.trim()">
            <span class="footer-sep">·</span>
            <a
              v-if="config.techSupportLink?.trim()"
              :href="config.techSupportLink"
              target="_blank"
              rel="noopener noreferrer"
              class="footer-link"
              @click.prevent="openTechSupportDialog()"
            >
              {{ config.techSupportText }}
            </a>
            <span v-else class="footer-link" @click="openTechSupportDialog()">{{ config.techSupportText }}</span>
          </template>
          <template v-if="config.footerLinks?.length">
            <!-- 20261019-chenweihua-Vue 3 编译器要求 v-for 的 key 落在 <template> 上，而本仓 eslint 仍是 Vue 2 遗留规则 vue/no-v-for-template-key，两者互斥；此处按 Vue 3 正确写法并屏蔽该行规则 -->
            <!-- eslint-disable-next-line vue/no-v-for-template-key -->
            <template v-for="(link, idx) in config.footerLinks" :key="idx">
              <span class="footer-sep">·</span>
              <a :href="link.link" class="footer-link">{{ link.text }}</a>
            </template>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-system {
  min-height: 100vh;
  display: flex;
  /* 分栏方向必须显式写死 row：登录页根节点是 .page-host 的直接子 div，会被
     global.css 的 `.page-host > div { flex-direction:column }` 命中，
     只声明 display:flex 时品牌区与表单区会被竖排（左栏变顶部横幅、右栏掉到下方）。
     scoped 特异性 0,2,0 > 全局 0,1,1，无需 !important；窄屏回退见文末 @media。 */
  flex-direction: row;
  /* 窄屏走文末 @media 变竖排后，品牌区 + 表单常高于视口；根节点必须能滚，
     否则登录按钮被外层空白布局的 overflow:hidden 裁掉、无法点击。 */
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.hero-side {
  width: 65%;
  background: rgb(var(--primary-color) / 0.06);
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.hero-top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 30px;
  position: relative;
  z-index: 2;
}
.logo {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.logo-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--primary, #0e42d2);
  color: #fff;
  font-weight: 700;
  font-size: 13px;
  border-radius: 8px;
}
.hero-title {
  font-size: 20px;
  font-weight: 400;
  color: var(--text-1);
  margin: 0;
}
.hero-illust {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 40px;
  position: relative;
  z-index: 2;
}
.illust-placeholder {
  width: 100%;
  max-width: 400px;
}
.illust-img {
  width: 100%;
  max-width: 400px;
  max-height: 100%;
  object-fit: contain;
}
.hero-bottom {
  padding: 0 40px 80px;
  text-align: center;
  position: relative;
  z-index: 2;
}
.hero-slogan {
  font-size: 24px;
  font-weight: 400;
  color: var(--text-1);
  margin: 0 0 8px;
}
.hero-sub {
  font-size: 14px;
  color: var(--text-2);
  margin: 0;
}
.wave-decoration {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 120px;
  pointer-events: none;
}
.form-side {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
  position: relative;
}
.form-container {
  width: 100%;
  max-width: 400px;
  padding: 40px 32px;
}
.form-header {
  margin-bottom: 28px;
}
.form-title {
  font-size: 32px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
}
.form-subtitle {
  font-size: 16px;
  color: #858585;
  margin: 0;
}
.input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  font-size: 14px;
  background: rgb(var(--container-bg-color));
  outline: none;
  box-sizing: border-box;
  margin-bottom: 16px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.input:focus {
  border-color: var(--primary, #0e42d2);
  box-shadow: 0 0 0 2px rgba(14, 66, 210, 0.1);
}
.form-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-size: 14px;
}
.remember {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  cursor: pointer;
}
.checkbox {
  width: 16px;
  height: 16px;
  accent-color: var(--primary, #0e42d2);
  cursor: pointer;
}
.forget-link {
  color: var(--primary, #0e42d2);
  text-decoration: none;
  font-size: 14px;
}
.submit-btn {
  width: 100%;
  height: 40px;
  background: var(--primary, #0e42d2);
  color: #fff;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 400;
  cursor: pointer;
  transition: filter 0.2s;
}
.submit-btn:hover {
  filter: brightness(0.9);
}
.register-row {
  text-align: center;
  margin-top: 16px;
  font-size: 14px;
  color: var(--text-2);
}
.register-link {
  color: var(--primary, #0e42d2);
  text-decoration: none;
  margin-left: 4px;
}
.third-party {
  margin-top: 32px;
}
.divider {
  text-align: center;
  position: relative;
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 16px;
}
.divider::before,
.divider::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 35%;
  height: 1px;
  background: var(--fill-3);
}
.divider::before {
  left: 0;
}
.divider::after {
  right: 0;
}
.third-icons {
  display: flex;
  justify-content: center;
  gap: 16px;
}
.third-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  background: var(--fill-3);
  text-decoration: none;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.third-icon:hover {
  color: var(--primary, #0e42d2);
  background: color-mix(in srgb, var(--primary, #0e42d2) 10%, transparent);
}
.footer {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-3);
}
.footer-link {
  color: var(--primary, #0e42d2);
  text-decoration: none;
  margin-left: 4px;
}
.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}
.footer-link:hover {
  text-decoration: underline;
}

@media (max-width: 1024px) {
  .login-system {
    flex-direction: column;
  }
  .hero-side {
    width: 100%;
    min-height: 200px;
  }
}
</style>
