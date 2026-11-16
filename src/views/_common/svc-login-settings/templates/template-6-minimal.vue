<script setup lang="ts">
/**
 * 模板6：极简白色版
 *
 * 20260812-新建：纯白极简 + 细线留白 + 优雅质感。
 * 特点：大量留白、细线分隔、优雅字体、微妙阴影。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, firstChar, joinFooterLinks, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('minimal');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#1a1a1a'
    }) as Record<string, string>
);
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */
export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#1a1a1a';

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo" alt="" />`
    : `<span class="logo-mark">${esc(cfg.logoText || 'S')}</span>`;

  // 20261019-chenweihua：社交圆钮文字取配置文字首字符（「微」「Q」），hover 标题用完整文字
  const socialHtml =
    cfg.wechatEnabled || cfg.qqEnabled || cfg.weiboEnabled
      ? `<div class="divider-row"><span class="divider-line"></span><span class="divider-text">${esc(cfg.thirdPartyTitle)}</span><span class="divider-line"></span></div><div class="social-row">${cfg.wechatEnabled ? `<a href="${esc(cfg.wechatLink)}" class="social-btn" title="${esc(cfg.wechatText)}">${esc(firstChar(cfg.wechatText, '微'))}</a>` : ''}${cfg.qqEnabled ? `<a href="${esc(cfg.qqLink)}" class="social-btn" title="${esc(cfg.qqText)}">${esc(firstChar(cfg.qqText, 'Q'))}</a>` : ''}${cfg.weiboEnabled ? `<a href="${esc(cfg.weiboLink)}" class="social-btn" title="${esc(cfg.weiboText)}">${esc(firstChar(cfg.weiboText, '微'))}</a>` : ''}</div>`
      : '';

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

  // 表单副标题与注册行前缀从写死改为可配置
  const formHintHtml = cfg.formSubtitle?.trim() ? `<p class="form-hint">${esc(cfg.formSubtitle)}</p>` : '';
  const registerRowHtml =
    cfg.registerPrefix?.trim() || cfg.registerText?.trim()
      ? `<div class="signup-row"><span>${esc(cfg.registerPrefix)}</span><a href="${esc(cfg.registerLink)}" class="signup-link">${esc(cfg.registerText)}</a></div>`
      : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
  /* 20261022-chenweihua-补齐主题变量：
     这份 HTML 会被塞进 iframe srcdoc，文档里没有 OA 应用的 --container-bg-color / --hover-bg-color，
     引用它们的声明会整条失效（卡片底色变透明，深色标题文字直接压在背景图上看不见）。
     登录页在应用内恒为浅色（loginScene 强制），这里固定补浅色值，预览才与真实登录页一致。 */
:root{--primary:${primary};--container-bg-color:255 255 255;--hover-bg-color:rgba(0,0,0,0.04);}
*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Helvetica Neue',sans-serif;}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--hover-bg-color);}
.login-container{width:420px;padding:48px 44px;background:rgb(var(--container-bg-color));border-radius:4px;}
.brand-section{text-align:center;margin-bottom:40px;}
.logo-wrapper{margin-bottom:14px;}
.logo-mark{display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;background:var(--primary);color:#fff;font-size:20px;font-weight:600;border-radius:8px;}
.logo{width:48px;height:48px;object-fit:contain;}
.brand-name{font-size:16px;font-weight:500;color:var(--text-1);margin:0;letter-spacing:0.5px;}
.form-section{margin-bottom:32px;}
.form-title{font-size:24px;font-weight:600;color:var(--text-1);margin:0 0 6px;}
.form-hint{font-size:14px;color:var(--text-3);margin:0 0 28px;}
.input-group{margin-bottom:20px;}
.field-label{display:block;font-size:12px;font-weight:500;color:#555;margin-bottom:8px;letter-spacing:0.3px;}
.field-input{width:100%;height:44px;padding:0 12px;border:none;border-bottom:1px solid #ddd;background:transparent;font-size:15px;color:var(--text-1);outline:none;box-sizing:border-box;}
.field-input:focus{border-bottom-color:var(--primary);border-bottom-width:2px;}
.field-input::placeholder{color:var(--text-4);}
.form-options{display:flex;justify-content:space-between;align-items:center;margin-bottom:28px;font-size:13px;}
.option-check{display:flex;align-items:center;gap:8px;color:var(--text-2);cursor:pointer;}
.option-check input[type="checkbox"]{appearance:none;width:16px;height:16px;border:1px solid #ccc;border-radius:3px;cursor:pointer;position:relative;}
.option-check input[type="checkbox"]:checked{background:var(--primary);border-color:var(--primary);}
.option-check input[type="checkbox"]:checked::after{content:'✓';color:#fff;font-size:11px;position:absolute;top:-1px;left:3px;font-weight:700;}
.option-link{color:var(--primary);text-decoration:none;border-bottom:1px solid transparent;}
.primary-btn{width:100%;height:48px;background:var(--primary);color:#fff;border:none;border-radius:4px;font-size:15px;font-weight:500;letter-spacing:1px;cursor:pointer;transition:filter 0.2s;}
.primary-btn:hover{filter:brightness(0.92);}
.signup-row{text-align:center;margin-top:20px;font-size:13px;color:var(--text-3);}
.signup-link{color:var(--primary);text-decoration:none;font-weight:500;margin-left:4px;}
.divider-row{display:flex;align-items:center;gap:12px;margin:28px 0 18px;}
.divider-line{flex:1;height:1px;background:var(--hover-bg-color);}
.divider-text{font-size:12px;color:#aaa;}
.social-row{display:flex;justify-content:center;gap:16px;}
.social-btn{width:40px;height:40px;border-radius:50%;background:var(--hover-bg-color);display:flex;align-items:center;justify-content:center;color:var(--text-2);text-decoration:none;font-size:13px;font-weight:500;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.social-btn:hover{background:var(--primary);color:#fff;}
.footer-section{text-align:center;font-size:12px;color:#aaa;}
.footer-link{color:var(--text-3);text-decoration:none;margin-left:4px;}
.footer-link:hover{color:var(--primary);}
.footer-sep{margin:0 6px;opacity:0.5;}
</style></head><body>
<div class="login-container">
  <div class="brand-section">${logoHtml}<h1 class="brand-name">${esc(cfg.systemName)}</h1></div>
  <div class="form-section">
    <h2 class="form-title">${esc(cfg.welcomeText)}</h2>
    ${formHintHtml}
    <div class="input-group"><label class="field-label">${esc(cfg.usernameLabel)}</label><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="field-input" /></div>
    <div class="input-group"><label class="field-label">${esc(cfg.passwordLabel)}</label><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="field-input" /></div>
    <div class="form-options"><label class="option-check"><input type="checkbox" /><span>${esc(cfg.rememberMeText)}</span></label><a href="${esc(cfg.forgetPasswordLink)}" class="option-link">${esc(cfg.forgetPasswordText)}</a></div>
    <button class="primary-btn">${esc(cfg.loginButtonText)}</button>
    ${registerRowHtml}
    ${socialHtml}
  </div>
  <div class="footer-section"><span>${esc(cfg.footerText)}</span>${footerLinksHtml}</div>
</div>
</body></html>`;
}
</script>

<template>
  <div class="login-page login-minimal" :style="rootStyle">
    <div class="login-container">
      <div class="brand-section">
        <div class="logo-wrapper">
          <a v-if="config.logoUrl && config.logoLink" :href="config.logoLink" target="_blank" rel="noopener noreferrer">
            <img :src="config.logoUrl" class="logo" alt="" />
          </a>
          <img v-else-if="config.logoUrl" :src="config.logoUrl" class="logo" alt="" />
          <span v-else class="logo-mark">{{ config.logoText || 'S' }}</span>
        </div>
        <a
          v-if="config.systemNameLink"
          :href="config.systemNameLink"
          target="_blank"
          rel="noopener noreferrer"
          class="brand-name"
        >
          {{ config.systemName }}
        </a>
        <h1 v-else class="brand-name">{{ config.systemName }}</h1>
      </div>

      <div class="form-section">
        <h2 class="form-title">{{ config.welcomeText }}</h2>
        <p v-if="config.formSubtitle?.trim()" class="form-hint">{{ config.formSubtitle }}</p>

        <!-- 20260812-集成实际的登录表单组件 -->
        <PwdLogin :login-config="config" :hide-title="true" class="pwd-login-wrapper" />
      </div>

      <div class="footer-section">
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
</template>

<style scoped>
.login-minimal {
  min-height: 100vh;
  background: var(--hover-bg-color);
  display: flex;
  /* 方向显式声明，避免被 global.css 的 `.page-host > div { flex-direction:column }` 左右
     （登录页根节点是 page-host 的直接子 div，不写方向就等于让那条后台页面规则决定外观）。 */
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* 矮窗口下表单比视口高时能滚到登录按钮（登录页外层布局 overflow:hidden）；
     safe center 兜底普通 center 在可滚动容器里裁掉顶部的问题。 */
  justify-content: safe center;
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif;
}
.login-container {
  width: 420px;
  padding: 48px 44px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}
.brand-section {
  text-align: center;
  margin-bottom: 40px;
}
.logo-wrapper {
  margin-bottom: 14px;
}
.logo-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  background: var(--primary, #1a1a1a);
  color: #fff;
  font-size: 20px;
  font-weight: 600;
  border-radius: 8px;
}
.logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
}
.brand-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0;
  letter-spacing: 0.5px;
}
.form-section {
  margin-bottom: 32px;
}
.form-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 6px;
}
.form-hint {
  font-size: 14px;
  color: var(--text-3);
  margin: 0 0 28px;
}
.input-group {
  margin-bottom: 20px;
}
.field-label {
  display: block;
  font-size: 12px;
  font-weight: 500;
  color: #555;
  margin-bottom: 8px;
  letter-spacing: 0.3px;
}
.field-input {
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: none;
  border-bottom: 1px solid #ddd;
  background: transparent;
  font-size: 15px;
  color: var(--text-1);
  outline: none;
  transition: border-color 0.2s;
  box-sizing: border-box;
}
.field-input:focus {
  border-bottom-color: var(--primary, #1a1a1a);
  border-bottom-width: 2px;
}
.field-input::placeholder {
  color: var(--text-4);
}
.form-options {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 28px;
  font-size: 13px;
}
.option-check {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-2);
  cursor: pointer;
}
.option-check input[type='checkbox'] {
  appearance: none;
  width: 16px;
  height: 16px;
  border: 1px solid #ccc;
  border-radius: 3px;
  cursor: pointer;
  position: relative;
}
.option-check input[type='checkbox']:checked {
  background: var(--primary, #1a1a1a);
  border-color: var(--primary, #1a1a1a);
}
.option-check input[type='checkbox']:checked::after {
  content: '✓';
  color: #fff;
  font-size: 11px;
  position: absolute;
  top: -1px;
  left: 3px;
  font-weight: 700;
}
.option-link {
  color: var(--primary, #1a1a1a);
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: border-color 0.2s;
}
.option-link:hover {
  border-bottom-color: var(--primary, #1a1a1a);
}
.primary-btn {
  width: 100%;
  height: 48px;
  background: var(--primary, #1a1a1a);
  color: #fff;
  border: none;
  border-radius: 4px;
  font-size: 15px;
  font-weight: 500;
  letter-spacing: 1px;
  cursor: pointer;
  transition: filter 0.2s;
}
.primary-btn:hover {
  filter: brightness(0.92);
}
.signup-row {
  text-align: center;
  margin-top: 20px;
  font-size: 13px;
  color: var(--text-3);
}
.signup-link {
  color: var(--primary, #1a1a1a);
  text-decoration: none;
  font-weight: 500;
  margin-left: 4px;
}
.divider-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 28px 0 18px;
}
.divider-line {
  flex: 1;
  height: 1px;
  background: var(--hover-bg-color);
}
.divider-text {
  font-size: 12px;
  color: #aaa;
}
.social-row {
  display: flex;
  justify-content: center;
  gap: 16px;
}
.social-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.social-btn:hover {
  background: var(--primary, #1a1a1a);
  color: #fff;
}
.footer-section {
  text-align: center;
  font-size: 12px;
  color: #aaa;
}
.footer-link {
  color: var(--text-3);
  text-decoration: none;
  margin-left: 4px;
}
.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}
.footer-link:hover {
  color: var(--primary, #1a1a1a);
}
</style>
