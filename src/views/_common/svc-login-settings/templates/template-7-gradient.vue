<script setup lang="ts">
/**
 * 模板7：渐变玻璃版
 *
 * 20260812-新建：彩色渐变 + 玻璃质感 + 活力动感。
 * 特点：大面积渐变背景、模糊玻璃卡片、动态光效、圆润设计。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, firstChar, joinFooterLinks, nl2br, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('gradient');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#667eea'
    }) as Record<string, string>
);
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入；
 * 表单标题/副标题、品牌描述、特性列表、输入框标签、注册行前缀全部改读配置。
 */
/**
 * 20261019-chenweihua：社交圆钮区。
 * 圆钮里只显示配置文字的首字符（「微信登录」→ 微），完整文字放到 title 里做 hover 提示；
 * 三家都没启用则整块不渲染。
 */
function socialIconsHtml(cfg: LoginTemplateConfig): string {
  if (!cfg.wechatEnabled && !cfg.qqEnabled && !cfg.weiboEnabled) return '';
  type SocialBtn = { enabled?: boolean; link: string; text: string; fallback: string };
  const btn = ({ enabled, link, text, fallback }: SocialBtn) =>
    enabled
      ? `<a href="${esc(link)}" class="third-icon" title="${esc(text)}">${esc(firstChar(text, fallback))}</a>`
      : '';
  const icons =
    btn({ enabled: cfg.wechatEnabled, link: cfg.wechatLink, text: cfg.wechatText, fallback: '微' }) +
    btn({ enabled: cfg.qqEnabled, link: cfg.qqLink, text: cfg.qqText, fallback: 'Q' }) +
    btn({ enabled: cfg.weiboEnabled, link: cfg.weiboLink, text: cfg.weiboText, fallback: '微' });
  return `<div class="divider"><span>${esc(cfg.thirdPartyTitle)}</span></div><div class="third-icons">${icons}</div>`;
}

/** 品牌区描述段落：\n 换行，空则不渲染 */
function heroDescBlockHtml(cfg: LoginTemplateConfig): string {
  return cfg.heroDesc?.trim() ? `<p class="hero-desc">${nl2br(cfg.heroDesc)}</p>` : '';
}

/** 品牌区特性列表：空列表不渲染整个区块 */
function heroFeaturesHtml(cfg: LoginTemplateConfig): string {
  const features = cfg.featureItems ?? [];
  if (!features.length) return '';
  const items = features
    .map(item => `<div class="feature-item"><span class="feature-icon">✓</span><span>${esc(item)}</span></div>`)
    .join('');
  return `<div class="hero-features">${items}</div>`;
}

export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo-img" alt="" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'S')}</span>`;

  const socialHtml = socialIconsHtml(cfg);

  // 20261019-chenweihua：「技术支持」从页脚写死项改为可配置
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

  const primary = cfg.primaryColor || '#667eea';

  const hexToRgb = (hex: string) => {
    const m = hex.replace('#', '').match(/.{2}/g);
    if (!m) return null;
    return [Number.parseInt(m[0], 16), Number.parseInt(m[1], 16), Number.parseInt(m[2], 16)];
  };
  const rgb = hexToRgb(primary);
  const rgba = (a: number) => (rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})` : primary);

  // 品牌描述与特性列表、表单标题/副标题、注册行全部从写死改为可配置（为空即不渲染）
  const heroDescHtml = heroDescBlockHtml(cfg);
  const featuresHtml = heroFeaturesHtml(cfg);
  const formTitleHtml = cfg.formTitle?.trim() ? `<h2 class="form-title">${esc(cfg.formTitle)}</h2>` : '';
  const formSubtitleHtml = cfg.formSubtitle?.trim() ? `<p class="form-subtitle">${esc(cfg.formSubtitle)}</p>` : '';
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
*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;}
.login-gradient{min-height:100vh;display:flex;}
.hero-side{flex:1;background:linear-gradient(135deg,#667eea 0%,#5b8def 40%,#7b6ff0 100%);display:flex;flex-direction:column;position:relative;overflow:hidden;color:#fff;}
.hero-bg-decoration{position:absolute;inset:0;pointer-events:none;overflow:hidden;}
.blob{position:absolute;border-radius:50%;filter:blur(60px);opacity:0.5;}
.blob-1{width:350px;height:350px;background:#f093fb;top:-100px;left:-80px;}
.blob-2{width:280px;height:280px;background:#4facfe;bottom:-60px;right:-60px;}
.blob-3{width:200px;height:200px;background:#43e97b;top:45%;right:15%;opacity:0.3;}
.hero-content{position:relative;z-index:2;padding:48px 56px;display:flex;flex-direction:column;justify-content:center;flex:1;}
.hero-logo{display:flex;align-items:center;gap:14px;margin-bottom:48px;}
.logo-img{width:44px;height:44px;object-fit:contain;border-radius:10px;}
.logo-placeholder{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;background:var(--primary);border:1px solid rgba(255,255,255,0.3);color:#fff;font-weight:700;font-size:20px;border-radius:10px;}
.hero-title{font-size:20px;font-weight:600;}
.hero-slogan{font-size:36px;font-weight:700;line-height:1.3;margin:0 0 16px;}
.hero-desc{font-size:15px;line-height:1.8;opacity:0.9;margin:0 0 40px;}
.hero-features{display:flex;flex-direction:column;gap:16px;}
.feature-item{display:flex;align-items:center;gap:12px;font-size:14px;opacity:0.95;}
.feature-icon{width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;}
.form-side{width:480px;display:flex;align-items:center;justify-content:center;background:rgb(var(--container-bg-color));}
.form-container{width:100%;max-width:380px;padding:48px 40px;}
.form-header{margin-bottom:32px;}
.form-title{font-size:28px;font-weight:700;color:var(--text-1);margin:0 0 8px;}
.form-subtitle{font-size:14px;color:var(--text-2);margin:0;}
.form-body{display:flex;flex-direction:column;gap:18px;}
.input-group{display:flex;flex-direction:column;gap:8px;}
.input-label{font-size:13px;font-weight:500;color:var(--text-2);}
.input{width:100%;height:46px;padding:0 16px;border:1px solid #d1d5db;border-radius:10px;font-size:14px;background:rgb(var(--container-bg-color));outline:none;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.input:focus{border-color:var(--primary);box-shadow:0 0 0 3px ${rgba(0.15)};}
.form-row{display:flex;justify-content:space-between;align-items:center;font-size:13px;margin:-4px 0 4px;}
.remember{display:flex;align-items:center;gap:8px;color:var(--text-2);cursor:pointer;}
.checkbox{accent-color:var(--primary);}
.forget-link{color:var(--primary);text-decoration:none;font-weight:500;}
.submit-btn{width:100%;height:48px;background:var(--primary);color:#fff;border:none;border-radius:10px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px ${rgba(0.3)};letter-spacing:2px;}
.submit-btn:hover{filter:brightness(0.92);}
.register-row{text-align:center;margin-top:4px;font-size:13px;color:var(--text-2);}
.register-link{color:var(--primary);text-decoration:none;font-weight:500;margin-left:4px;}
.third-party{margin-top:24px;}
.divider{text-align:center;position:relative;font-size:12px;color:var(--text-3);margin-bottom:16px;}
.divider::before,.divider::after{content:'';position:absolute;top:50%;width:35%;height:1px;background:var(--fill-3);}
.divider::before{left:0;}
.divider::after{right:0;}
.third-icons{display:flex;justify-content:center;gap:16px;}
.third-icon{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--text-2);background:var(--fill-2);border:1px solid var(--line-color);text-decoration:none;font-size:14px;font-weight:600;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.third-icon:hover{color:var(--primary);border-color:var(--primary);transform:translateY(-2px);box-shadow:0 4px 12px ${rgba(0.2)};}
.footer{text-align:center;font-size:12px;color:var(--text-3);margin-top:20px;}
.footer-link{color:var(--primary);text-decoration:none;margin-left:4px;}
.footer-sep{margin:0 6px;opacity:0.5;}
</style></head><body>
<div class="login-gradient">
  <div class="hero-side">
    <div class="hero-bg-decoration">
      <div class="blob blob-1"></div>
      <div class="blob blob-2"></div>
      <div class="blob blob-3"></div>
    </div>
    <div class="hero-content">
      <div class="hero-logo">${logoHtml}<span class="hero-title">${esc(cfg.systemName)}</span></div>
      <h2 class="hero-slogan">${esc(cfg.welcomeText)}</h2>
      ${heroDescHtml}
      ${featuresHtml}
    </div>
  </div>
  <div class="form-side">
    <div class="form-container">
      <div class="form-header">
        ${formTitleHtml}
        ${formSubtitleHtml}
      </div>
      <div class="form-body">
        <div class="input-group"><label class="input-label">${esc(cfg.usernameLabel)}</label><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="input" /></div>
        <div class="input-group"><label class="input-label">${esc(cfg.passwordLabel)}</label><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="input" /></div>
        <div class="form-row"><label class="remember"><input type="checkbox" class="checkbox" /><span>${esc(cfg.rememberMeText)}</span></label><a href="${esc(cfg.forgetPasswordLink)}" class="forget-link">${esc(cfg.forgetPasswordText)}</a></div>
        <button class="submit-btn">${esc(cfg.loginButtonText)}</button>
        ${registerRowHtml}
      </div>
      ${socialHtml ? `<div class="third-party">${socialHtml}</div>` : ''}
      <div class="footer"><span>${esc(cfg.footerText)}</span>${footerLinksHtml}</div>
    </div>
  </div>
</div>
</body></html>`;
}
</script>

<template>
  <div class="login-page login-gradient" :style="rootStyle">
    <div class="hero-side">
      <div class="hero-bg-decoration">
        <div class="blob blob-1"></div>
        <div class="blob blob-2"></div>
        <div class="blob blob-3"></div>
      </div>
      <div class="hero-content">
        <div class="hero-logo">
          <a v-if="config.logoUrl && config.logoLink" :href="config.logoLink" target="_blank" rel="noopener noreferrer">
            <img :src="config.logoUrl" class="logo-img" alt="" />
          </a>
          <img v-else-if="config.logoUrl" :src="config.logoUrl" class="logo-img" alt="" />
          <span v-else class="logo-placeholder">{{ config.logoText || 'S' }}</span>
          <a
            v-if="config.systemNameLink"
            :href="config.systemNameLink"
            target="_blank"
            rel="noopener noreferrer"
            class="hero-title"
          >
            {{ config.systemName }}
          </a>
          <span v-else class="hero-title">{{ config.systemName }}</span>
        </div>
        <h2 class="hero-slogan">{{ config.welcomeText }}</h2>
        <!-- 20261019-chenweihua：品牌描述与特性列表从写死改为可配置，\n 由 pre-line 渲染成换行 -->
        <p v-if="config.heroDesc?.trim()" class="hero-desc">{{ config.heroDesc }}</p>
        <div v-if="config.featureItems?.length" class="hero-features">
          <div v-for="(item, idx) in config.featureItems" :key="idx" class="feature-item">
            <span class="feature-icon">✓</span>
            <span>{{ item }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="form-side">
      <div class="form-container">
        <div class="form-header">
          <h2 v-if="config.formTitle?.trim()" class="form-title">{{ config.formTitle }}</h2>
          <p v-if="config.formSubtitle?.trim()" class="form-subtitle">{{ config.formSubtitle }}</p>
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
.login-gradient {
  min-height: 100vh;
  display: flex;
  /* 分栏方向必须显式写死 row：登录页根节点是 .page-host 的直接子 div，会被
     global.css 的 `.page-host > div { flex-direction:column }` 命中，
     只声明 display:flex 时品牌区与表单区会被竖排。窄屏回退见文末 @media。
     scoped 特异性 0,2,0 > 全局 0,1,1，无需 !important。 */
  flex-direction: row;
  /* 矮窗口/窄屏（走文末 @media 变竖排）时表单会比视口高，根节点必须能滚，
     否则登录按钮被外层空白布局的 overflow:hidden 裁掉、无法点击。 */
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.hero-side {
  flex: 1;
  background: linear-gradient(135deg, #667eea 0%, #5b8def 40%, #7b6ff0 100%);
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  color: #fff;
}
.hero-bg-decoration {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.5;
}
.blob-1 {
  width: 350px;
  height: 350px;
  background: #f093fb;
  top: -100px;
  left: -80px;
}
.blob-2 {
  width: 280px;
  height: 280px;
  background: #4facfe;
  bottom: -60px;
  right: -60px;
}
.blob-3 {
  width: 200px;
  height: 200px;
  background: #43e97b;
  top: 45%;
  right: 15%;
  opacity: 0.3;
}
.hero-content {
  position: relative;
  z-index: 2;
  padding: 48px 56px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
}
.hero-logo {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 48px;
}
.logo-img {
  width: 44px;
  height: 44px;
  object-fit: contain;
  border-radius: 10px;
}
.logo-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: var(--primary);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff;
  font-weight: 700;
  font-size: 20px;
  border-radius: 10px;
}
.hero-title {
  font-size: 20px;
  font-weight: 600;
}
.hero-slogan {
  font-size: 36px;
  font-weight: 700;
  line-height: 1.3;
  margin: 0 0 16px;
}
.hero-desc {
  font-size: 15px;
  line-height: 1.8;
  opacity: 0.9;
  margin: 0 0 40px;
  /* 20261019-chenweihua：品牌描述改为配置项后用 \n 表达换行，靠 pre-line 渲染 */
  white-space: pre-line;
}
.hero-features {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.feature-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  opacity: 0.95;
}
.feature-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}
.form-side {
  width: 480px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color));
}
.form-container {
  width: 100%;
  max-width: 380px;
  padding: 48px 40px;
}
.form-header {
  margin-bottom: 32px;
}
.form-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 8px;
}
.form-subtitle {
  font-size: 14px;
  color: var(--text-2);
  margin: 0;
}
.form-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.input-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
}
.input {
  width: 100%;
  height: 46px;
  padding: 0 16px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-size: 14px;
  background: rgb(var(--container-bg-color));
  outline: none;
  box-sizing: border-box;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 15%, transparent);
}
.form-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  margin: -4px 0 4px;
}
.remember {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-2);
  cursor: pointer;
}
.checkbox {
  width: 16px;
  height: 16px;
  accent-color: var(--primary);
  cursor: pointer;
}
.forget-link {
  color: var(--primary);
  text-decoration: none;
  font-weight: 500;
}
.submit-btn {
  width: 100%;
  height: 48px;
  background: var(--primary);
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 4px 16px color-mix(in srgb, var(--primary) 30%, transparent);
  letter-spacing: 2px;
}
.submit-btn:hover {
  filter: brightness(0.92);
}
.register-row {
  text-align: center;
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-2);
}
.register-link {
  color: var(--primary);
  text-decoration: none;
  font-weight: 500;
  margin-left: 4px;
}
.third-party {
  margin-top: 24px;
}
.divider {
  text-align: center;
  position: relative;
  font-size: 12px;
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
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.third-icon:hover {
  color: var(--primary);
  border-color: var(--primary);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--primary) 20%, transparent);
}
.footer {
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  margin-top: 20px;
}
.footer-link {
  color: var(--primary);
  text-decoration: none;
  margin-left: 4px;
}
.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}

/* 窄屏回退：方向改为 row 后必须显式给出竖排断点，否则窄窗口下品牌区与
   480px 的表单区会并排硬挤（此前是全局 column 意外兜住了窄屏）。 */
@media (max-width: 900px) {
  .login-gradient {
    flex-direction: column;
  }
  .hero-side {
    min-height: 200px;
  }
  .form-side {
    width: 100%;
  }
}
</style>
