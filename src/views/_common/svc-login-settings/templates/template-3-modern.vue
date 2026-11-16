<script setup lang="ts">
/**
 * 模板3：现代分栏版登录页
 *
 * 20260812-新建：左右分栏布局 + 玻璃质感卡片 + 主题色联动。
 * 与模板1（居中卡片）、模板2（窗口式）视觉差异明显。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 * 20261019-chenweihua：全内容可配置整改 —— 品牌描述、特性列表、
 * 表单副标题、输入框标签、注册行前缀、技术支持、第三方按钮文字全部改读配置。
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
// render-utils 是纯函数模块，setup 与普通 script 块编译后共享同一模块作用域，这里只需引一次。
// 20261022-chenweihua：hexToRgba / lightenColor 原来定义在 setup 块里，但普通 script 块的
// renderStaticHtml 要用它们 —— setup 块里的顶层函数是 setup() 的局部变量，模块级代码取不到，
// 一调就抛 ReferenceError。纯函数必须放在模块级（render-utils）再 import。
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, hexToRgba, joinFooterLinks, lightenColor, nl2br, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('modern');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#0e42d2'
    }) as Record<string, string>
);
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */
/**
 * 20261019-chenweihua：第三方登录图标区。
 * 三家都没启用则整块不渲染；图标用内置 SVG，链接与提示文字读配置。
 */
function thirdPartyBlockHtml(cfg: LoginTemplateConfig): string {
  if (!cfg.wechatEnabled && !cfg.qqEnabled && !cfg.weiboEnabled) return '';
  const icon = (href: string, title: string, svg: string) =>
    `<a href="${esc(href)}" class="third-icon" title="${esc(title)}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">${svg}</svg></a>`;
  const icons =
    (cfg.wechatEnabled
      ? icon(
          cfg.wechatLink,
          cfg.wechatText,
          '<path d="M8.5 13.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M12 2C6.48 2 2 5.58 2 10c0 2.55 1.49 4.82 3.79 6.28L5 19l3.05-1.55C9.27 17.8 10.6 18 12 18c5.52 0 10-3.58 10-8s-4.48-8-10-8z"/>'
        )
      : '') +
    (cfg.qqEnabled
      ? icon(
          cfg.qqLink,
          cfg.qqText,
          '<path d="M12 2c-3.31 0-6 2.69-6 6v2c0 1.1.9 2 2 2h.5l-.5 3c-.5 2 1 3 4 3s4.5-1 4-3l-.5-3h.5c1.1 0 2-.9 2-2V8c0-3.31-2.69-6-6-6z"/>'
        )
      : '') +
    (cfg.weiboEnabled ? icon(cfg.weiboLink, cfg.weiboText, '<circle cx="12" cy="12" r="9"/>') : '');
  return `<div class="third-party"><div class="divider"><span>${esc(cfg.thirdPartyTitle)}</span></div><div class="third-icons">${icons}</div></div>`;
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
    .map(item => `<div class="feature-item"><span class="feature-dot"></span><span>${esc(item)}</span></div>`)
    .join('');
  return `<div class="hero-features">${items}</div>`;
}

export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#0e42d2';

  const primaryLight = lightenColor(primary);

  const heroBg = cfg.backgroundImageUrl
    ? `background: linear-gradient(135deg, ${hexToRgba(primary, 0.85)}, ${hexToRgba(primaryLight, 0.85)}), url('${cfg.backgroundImageUrl}') center/cover no-repeat;`
    : `background: linear-gradient(135deg, ${primary} 0%, ${primaryLight} 100%);`;

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo-img" alt="logo" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'S')}</span>`;

  const thirdPartyHtml = thirdPartyBlockHtml(cfg);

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

  // 20261019-chenweihua：品牌描述与特性列表从写死改为可配置；空列表不渲染整个区块
  const heroDescHtml = heroDescBlockHtml(cfg);
  const featuresHtml = heroFeaturesHtml(cfg);

  // 表单副标题拼在系统名之后，两者都为空则不渲染该行
  const formSubtitleText = `${cfg.systemName ?? ''}${cfg.formSubtitle ?? ''}`.trim();
  const formSubtitleHtml = formSubtitleText ? `<p class="form-subtitle">${esc(formSubtitleText)}</p>` : '';
  const registerRowHtml =
    cfg.registerPrefix?.trim() || cfg.registerText?.trim()
      ? `<div class="register-row"><span>${esc(cfg.registerPrefix)}</span><a href="${esc(cfg.registerLink)}" class="register-link">${esc(cfg.registerText)}</a></div>`
      : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
  /* 20261022-chenweihua-补齐主题变量：
     这份 HTML 会被塞进 iframe srcdoc，文档里没有 OA 应用的 --container-bg-color / --hover-bg-color，
     引用它们的声明会整条失效（卡片底色变透明，深色标题文字直接压在背景图上看不见）。
     登录页在应用内恒为浅色（loginScene 强制），这里固定补浅色值，预览才与真实登录页一致。 */
  :root{--primary:${primary};--primary-light:${primaryLight};--container-bg-color:255 255 255;--hover-bg-color:rgba(0,0,0,0.04);}
  * { margin:0; padding:0; box-sizing:border-box; font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; }
  body { min-height:100vh; display:flex; }
  /* 20261109-chenweihua：宽度对调——左侧品牌区 65%，右侧表单区 35% */
  .hero-side { flex:0 0 65%; ${heroBg} display:flex; align-items:center; justify-content:center; position:relative; overflow:hidden; color:#fff; }
  .hero-content { position:relative; z-index:2; padding:40px; max-width:480px; }
  .hero-logo { display:flex; align-items:center; gap:14px; margin-bottom:48px; }
  .logo-img { width:48px; height:48px; object-fit:contain; border-radius:12px; background:rgba(255,255,255,0.2); backdrop-filter:blur(10px); }
  .logo-placeholder { display:inline-block; width:48px; height:48px; line-height:48px; text-align:center; background:rgba(255,255,255,0.2); border-radius:12px; font-weight:700; font-size:22px; }
  .hero-title { font-size:22px; font-weight:600; }
  .hero-slogan { font-size:36px; font-weight:700; line-height:1.3; margin-bottom:20px; }
  .hero-desc { font-size:15px; line-height:1.8; opacity:0.85; margin-bottom:40px; }
  .hero-features { display:flex; flex-direction:column; gap:14px; }
  .feature-item { display:flex; align-items:center; gap:12px; font-size:14px; opacity:0.9; }
  .feature-dot { width:8px; height:8px; border-radius:50%; background:rgb(var(--container-bg-color)); box-shadow:0 0 12px rgba(255,255,255,0.8); }
  .hero-decoration { position:absolute; inset:0; pointer-events:none; }
  .deco-circle { position:absolute; border-radius:50%; background:rgba(255,255,255,0.08); }
  .deco-1 { width:320px; height:320px; top:-100px; right:-100px; }
  .deco-2 { width:200px; height:200px; bottom:-60px; left:-60px; }
  .deco-3 { width:120px; height:120px; top:40%; right:20%; background:rgba(255,255,255,0.05); }
  /* 20261109-chenweihua：宽度对调，35% 并设最小宽度保证表单不被压扁 */
  .form-side { flex:0 0 35%; min-width:480px; display:flex; align-items:center; justify-content:center; background:var(--surface-bg-color); }
  /* 20261109-chenweihua：固定宽度 360px，由父 flex justify-content:center 水平居中 */
  .form-container { width:360px; background:transparent; padding:0; box-shadow:none; backdrop-filter:none; -webkit-backdrop-filter:none; }
  .form-header { margin-bottom:28px; }
  .form-title { font-size:24px; font-weight:700; color:var(--text-1); margin-bottom:6px; }
  .form-subtitle { font-size:13px; color:var(--text-2); }
  .input-group { margin-bottom:18px; }
  .input-label { display:block; font-size:13px; font-weight:500; color:var(--text-2); margin-bottom:6px; }
  .input { width:100%; height:44px; padding:0 14px; border:1px solid var(--line-color); border-radius:10px; font-size:14px; background:rgba(255,255,255,0.8); outline:none; box-sizing:border-box; transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
  .input:focus { border-color:var(--primary); box-shadow:0 0 0 4px ${hexToRgba(primary, 0.1)}; background:rgb(var(--container-bg-color)); }
  .form-row { display:flex; justify-content:space-between; align-items:center; margin-bottom:22px; font-size:13px; }
  .remember { display:flex; align-items:center; gap:6px; color:var(--text-2); cursor:pointer; }
  .checkbox { width:16px; height:16px; accent-color:var(--primary); cursor:pointer; }
  .forget-link { color:var(--primary); text-decoration:none; font-size:13px; }
  .submit-btn { width:100%; height:46px; background:linear-gradient(135deg,var(--primary),var(--primary-light)); color:#fff; border:none; border-radius:10px; font-size:15px; font-weight:600; cursor:pointer; letter-spacing:2px; transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s; box-shadow:0 4px 14px ${hexToRgba(primary, 0.3)}; }
  .submit-btn:hover { transform:translateY(-1px); filter:brightness(0.9); box-shadow:0 6px 20px ${hexToRgba(primary, 0.4)}; }
  .register-row { text-align:center; margin-top:18px; font-size:13px; color:var(--text-2); }
  .register-link { color:var(--primary); text-decoration:none; margin-left:4px; font-weight:500; }
  .third-party { margin-top:28px; }
  .divider { text-align:center; position:relative; font-size:12px; color:var(--text-3); margin-bottom:16px; }
  .divider::before, .divider::after { content:''; position:absolute; top:50%; width:35%; height:1px; background:var(--fill-3); }
  .divider::before { left:0; } .divider::after { right:0; }
  .third-icons { display:flex; justify-content:center; gap:18px; }
  .third-icon { width:42px; height:42px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:var(--text-2); background:rgba(255,255,255,0.8); border:1px solid var(--line-color); text-decoration:none; transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s; }
  .third-icon:hover { color:var(--primary); border-color:var(--primary); transform:translateY(-2px); box-shadow:0 4px 12px ${hexToRgba(primary, 0.2)}; }
  .footer { margin-top:28px; padding-top:18px; text-align:center; font-size:12px; color:var(--text-3); border-top:1px solid #f3f4f6; }
  .footer-link { color:var(--primary); margin-left:8px; text-decoration:none; }
  .footer-sep { margin:0 6px; opacity:0.5; }
  </style></head><body>
  <div class="hero-side">
    <div class="hero-content">
      <div class="hero-logo">
        ${logoHtml}
        <span class="hero-title">${esc(cfg.systemName)}</span>
      </div>
      <h2 class="hero-slogan">${esc(cfg.welcomeText)}</h2>
      ${heroDescHtml}
      ${featuresHtml}
    </div>
    <div class="hero-decoration">
      <div class="deco-circle deco-1"></div>
      <div class="deco-circle deco-2"></div>
      <div class="deco-circle deco-3"></div>
    </div>
  </div>
  <div class="form-side">
    <div class="form-container">
      <div class="form-header">
        <h2 class="form-title">${esc(cfg.welcomeText)}</h2>
        ${formSubtitleHtml}
      </div>
      <div class="form-body">
        <div class="input-group"><label class="input-label">${esc(cfg.usernameLabel)}</label><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="input" /></div>
        <div class="input-group"><label class="input-label">${esc(cfg.passwordLabel)}</label><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="input" /></div>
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
  <div class="login-page login-modern" :style="rootStyle">
    <!-- 左侧品牌展示区 -->
    <div
      class="hero-side"
      :style="
        config.backgroundImageUrl
          ? {
              background: `linear-gradient(135deg, ${hexToRgba(config.primaryColor || '#0e42d2', 0.85)}, ${hexToRgba(lightenColor(config.primaryColor || '#0e42d2'), 0.85)}), url('${config.backgroundImageUrl}') center/cover no-repeat`
            }
          : {}
      "
    >
      <div class="hero-content">
        <div class="hero-logo">
          <a v-if="config.logoUrl && config.logoLink" :href="config.logoLink" target="_blank" rel="noopener noreferrer">
            <img :src="config.logoUrl" alt="logo" class="logo-img" />
          </a>
          <img v-else-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo-img" />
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
            <span class="feature-dot"></span>
            <span>{{ item }}</span>
          </div>
        </div>
      </div>
      <div class="hero-decoration">
        <div class="deco-circle deco-1"></div>
        <div class="deco-circle deco-2"></div>
        <div class="deco-circle deco-3"></div>
      </div>
    </div>

    <!-- 右侧登录表单区 -->
    <div class="form-side">
      <div class="form-container">
        <div class="form-header">
          <h2 class="form-title">{{ config.welcomeText }}</h2>
          <p v-if="`${config.systemName ?? ''}${config.formSubtitle ?? ''}`.trim()" class="form-subtitle">
            {{ config.systemName }}{{ config.formSubtitle }}
          </p>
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
.login-modern {
  min-height: 100vh;
  display: flex;
  /* 分栏方向必须显式写死 row：登录页根节点正是 .page-host 的直接子 div，会被
     global.css 的 `.page-host > div { display:flex; flex-direction:column }` 命中
     （那条规则本意是让后台页面的卡片自适应剩余高度），只声明 display:flex 时
     方向沿用全局的 column —— 左侧品牌区被顶成整宽横幅、表单区掉到下方窄条。
     scoped 编译后特异性 0,2,0 > 全局 0,1,1，不加 !important 也能压住；
     窄屏回退见文末 @media。同性质处理见 wecom/index.vue、wecom-services.vue。 */
  flex-direction: row;
  /* 矮窗口/窄屏（走文末 @media 变竖排）时表单会比视口高，根节点必须能滚，
     否则登录按钮被外层空白布局的 overflow:hidden 裁掉、无法点击。 */
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
/* 20261109-chenweihua：宽度对调——左侧品牌区 65% */
.hero-side {
  flex: 0 0 65%;
  background: linear-gradient(
    135deg,
    var(--primary, #0e42d2) 0%,
    color-mix(in srgb, var(--primary, #0e42d2), white 50%) 100%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  color: #fff;
}
.hero-content {
  position: relative;
  z-index: 2;
  padding: 40px;
  max-width: 480px;
}
.hero-logo {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 48px;
}
.logo-img {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
}
.logo-placeholder {
  display: inline-block;
  width: 48px;
  height: 48px;
  line-height: 48px;
  text-align: center;
  background: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  font-weight: 700;
  font-size: 22px;
}
.hero-title {
  font-size: 22px;
  font-weight: 600;
}
.hero-slogan {
  font-size: 36px;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 20px;
}
.hero-desc {
  font-size: 15px;
  line-height: 1.8;
  opacity: 0.85;
  margin-bottom: 40px;
  /* 20261019-chenweihua：品牌描述改为配置项后用 \n 表达换行，靠 pre-line 渲染 */
  white-space: pre-line;
}
.hero-features {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.feature-item {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
  opacity: 0.9;
}
.feature-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 0 12px rgba(255, 255, 255, 0.8);
}
.hero-decoration {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.deco-circle {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}
.deco-1 {
  width: 320px;
  height: 320px;
  top: -100px;
  right: -100px;
}
.deco-2 {
  width: 200px;
  height: 200px;
  bottom: -60px;
  left: -60px;
}
.deco-3 {
  width: 120px;
  height: 120px;
  top: 40%;
  right: 20%;
  background: rgba(255, 255, 255, 0.05);
}
/* 20261109-chenweihua：宽度对调——右侧表单区 35%，最小宽度 480px 保证表单不被压扁 */
.form-side {
  flex: 0 0 35%;
  min-width: 480px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
}
/* 20261109-chenweihua：固定宽度 360px，由父 flex justify-content:center 水平居中 */
.form-container {
  width: 360px;
  background: transparent;
  padding: 0;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.form-header {
  margin-bottom: 28px;
}
.form-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  margin-bottom: 6px;
}
.form-subtitle {
  font-size: 13px;
  color: var(--text-2);
}
.input-group {
  margin-bottom: 18px;
}
.input-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 6px;
}
.input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 1px solid var(--line-color);
  border-radius: 10px;
  font-size: 14px;
  background: rgba(255, 255, 255, 0.8);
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
  border-color: var(--primary, #0e42d2);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary, #0e42d2), transparent 90%);
  background: rgb(var(--container-bg-color));
}
.form-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
  font-size: 13px;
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
  font-size: 13px;
}
.submit-btn {
  width: 100%;
  height: 46px;
  background: linear-gradient(135deg, var(--primary, #0e42d2), color-mix(in srgb, var(--primary, #0e42d2), white 50%));
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  letter-spacing: 2px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  box-shadow: 0 4px 14px color-mix(in srgb, var(--primary, #0e42d2), transparent 70%);
}
.submit-btn:hover {
  transform: translateY(-1px);
  filter: brightness(0.9);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--primary, #0e42d2), transparent 60%);
}
.register-row {
  text-align: center;
  margin-top: 18px;
  font-size: 13px;
  color: var(--text-2);
}
.register-link {
  color: var(--primary, #0e42d2);
  text-decoration: none;
  margin-left: 4px;
  font-weight: 500;
}
.third-party {
  margin-top: 28px;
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
  gap: 18px;
}
.third-icon {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  background: rgba(255, 255, 255, 0.8);
  border: 1px solid var(--line-color);
  text-decoration: none;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.third-icon:hover {
  color: var(--primary, #0e42d2);
  border-color: var(--primary, #0e42d2);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px color-mix(in srgb, var(--primary, #0e42d2), transparent 80%);
}
.footer {
  margin-top: 28px;
  padding-top: 18px;
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  border-top: 1px solid #f3f4f6;
}
.footer-link {
  color: var(--primary, #0e42d2);
  margin-left: 8px;
  text-decoration: none;
}
.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}

/* 20261109-chenweihua：限定在本模板内覆盖「忘记密码」链接字号，
   不改 pwd-login.vue 全局（会波及其他登录模板） */
.form-container :deep(.n-a.text-18px) {
  font-size: 16px;
}

@media (max-width: 900px) {
  .login-modern {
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
