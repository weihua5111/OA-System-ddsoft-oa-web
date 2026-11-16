<script setup lang="ts">
/**
 * 模板5：京东风格版
 *
 * 20260812-重新设计：参考京东登录页风格，白色背景+居中卡片+扫码/表单双栏+红色主题。
 * 特点：白色简洁背景、居中卡片、左右分栏（扫码+表单）、Tab切换、红色主题色。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 * 20261019-chenweihua：全内容可配置整改 —— 帮助文字、页签、扫码区标题/描述/提示、
 * 二维码图片、第三方链接文字、技术支持全部改读配置。
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
// render-utils 是纯函数模块，setup 与普通 script 块编译后共享同一模块作用域，这里只需引一次
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, fillSystemName, joinFooterLinks, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('darktech');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#e1251b'
    }) as Record<string, string>
);

// 20261019-chenweihua：扫码区文案默认值带 {systemName} 占位符，渲染时替换为系统名称
const qrTitleText = computed(() => fillSystemName(config.qrTitle, config.systemName));
const qrDescText = computed(() => fillSystemName(config.qrDesc, config.systemName));
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */
const fill = fillSystemName;

export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#e1251b';

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo-img" alt="" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'S')}</span>`;

  // 20261019-chenweihua：「技术支持」从页脚写死项改为可配置（jd 版用 jd-footer-link 样式）
  const techSupport = techSupportHtml(cfg.techSupportText, cfg.techSupportLink).replaceAll(
    'class="footer-link"',
    'class="jd-footer-link"'
  );
  const footerLinksHtml = joinFooterLinks(
    [
      techSupport,
      ...(cfg.footerLinks ?? []).map(l =>
        l.text?.trim() ? `<a href="${esc(l.link)}" class="jd-footer-link">${esc(l.text)}</a>` : ''
      )
    ],
    '<span class="jd-sep">|</span>'
  );

  // 扫码区文案默认值带 {systemName} 占位符，渲染时替换为系统名称
  const qrTitle = esc(fill(cfg.qrTitle, cfg.systemName));
  const qrDesc = esc(fill(cfg.qrDesc, cfg.systemName));
  const qrTip = esc(cfg.qrTip);
  // 二维码图片可换，未配置时用内置占位图案
  const qrImageHtml = cfg.qrImageUrl
    ? `<img src="${esc(cfg.qrImageUrl)}" class="qr-img" alt="" />`
    : '<div class="qr-pattern"></div>';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
  /* 20261022-chenweihua-补齐主题变量：
     这份 HTML 会被塞进 iframe srcdoc，文档里没有 OA 应用的 --container-bg-color / --hover-bg-color，
     引用它们的声明会整条失效（卡片底色变透明，深色标题文字直接压在背景图上看不见）。
     登录页在应用内恒为浅色（loginScene 强制），这里固定补浅色值，预览才与真实登录页一致。 */
:root{--primary:${primary};--container-bg-color:255 255 255;--hover-bg-color:rgba(0,0,0,0.04);}
*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;}
body{min-height:100vh;background:var(--hover-bg-color);display:flex;flex-direction:column;}
.jd-header{display:flex;justify-content:space-between;align-items:center;padding:20px 40px;background:rgb(var(--container-bg-color));border-bottom:1px solid var(--line-color);}
.jd-logo{display:flex;align-items:center;gap:12px;}
.logo-img{width:40px;height:40px;object-fit:contain;}
.logo-placeholder{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;background:var(--primary);color:#fff;font-weight:700;font-size:18px;border-radius:6px;}
.jd-title{font-size:18px;font-weight:600;color:#1f1f1f;}
.jd-help{font-size:13px;color:var(--text-2);text-decoration:none;}
.jd-help:hover{color:var(--primary);}
.jd-main{flex:1;display:flex;align-items:center;justify-content:center;padding:40px 20px;}
.jd-card{width:720px;background:rgb(var(--container-bg-color));border-radius:4px;box-shadow:0 2px 20px rgba(0,0,0,0.08);overflow:hidden;}
.jd-tabs{display:flex;border-bottom:1px solid var(--line-color);padding:0 32px;}
.jd-tab{padding:16px 24px;font-size:15px;color:var(--text-2);cursor:pointer;position:relative;}
.jd-tab.active{color:var(--primary);font-weight:600;}
.jd-tab.active::after{content:'';position:absolute;bottom:-1px;left:50%;transform:translateX(-50%);width:40px;height:2px;background:var(--primary);}
.jd-card-body{display:flex;padding:40px 48px;gap:48px;}
.jd-qr-side{flex:1;display:flex;flex-direction:column;align-items:center;border-right:1px solid var(--line-color);padding-right:48px;}
.jd-qr-title{font-size:16px;font-weight:600;color:#1f1f1f;margin:0 0 6px;}
.jd-qr-desc{font-size:12px;color:var(--text-3);margin:0 0 20px;}
.jd-qr-code{width:180px;height:180px;border:1px solid var(--line-color);padding:10px;background:rgb(var(--container-bg-color));display:flex;align-items:center;justify-content:center;}
.qr-placeholder{width:100%;height:100%;background:rgb(var(--container-bg-color));display:flex;align-items:center;justify-content:center;position:relative;}
.qr-pattern{width:140px;height:140px;background:repeating-linear-gradient(90deg,#1f1f1f 0,#1f1f1f 6px,#fff 6px,#fff 12px),repeating-linear-gradient(0deg,#1f1f1f 0,#1f1f1f 6px,#fff 6px,#fff 12px);border:2px solid #1f1f1f;position:relative;}
.qr-img{width:140px;height:140px;object-fit:contain;}
.qr-pattern::after{content:'';position:absolute;width:8px;height:8px;background:var(--primary);top:50%;left:50%;transform:translate(-50%,-50%);}
.jd-qr-tip{font-size:12px;color:var(--text-3);margin:16px 0 0;}
.jd-form-side{flex:1;display:flex;align-items:center;}
.jd-form{width:100%;display:flex;flex-direction:column;gap:18px;}
.jd-input-group{width:100%;}
.jd-input{width:100%;height:44px;padding:0 14px;border:1px solid #ddd;border-radius:2px;font-size:14px;background:rgb(var(--container-bg-color));outline:none;box-sizing:border-box;}
.jd-input:focus{border-color:var(--primary);}
.jd-submit{width:100%;height:44px;background:var(--primary);color:#fff;border:none;border-radius:2px;font-size:15px;font-weight:500;cursor:pointer;margin-top:4px;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.jd-submit:hover{filter:brightness(0.92);}
.jd-form-links{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;font-size:12px;}
.jd-link{color:var(--text-2);text-decoration:none;cursor:pointer;}
.jd-link:hover{color:var(--primary);}
.jd-footer{text-align:center;padding:24px 20px;background:var(--hover-bg-color);}
.jd-footer-links{display:flex;justify-content:center;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;}
.jd-footer-link{color:var(--text-2);text-decoration:none;}
.jd-footer-link:hover{color:var(--primary);}
.jd-sep{color:#ddd;}
.jd-copyright{font-size:12px;color:var(--text-3);margin:0;}
</style></head><body>
<div class="jd-header">
  <div class="jd-logo">${logoHtml}<span class="jd-title">${esc(cfg.systemName)}</span></div>
  <a href="${esc(cfg.footerLinks?.[0]?.link || '#')}" class="jd-help">${esc(cfg.helpText)}</a>
</div>
<div class="jd-main">
  <div class="jd-card">
    <div class="jd-tabs"><span class="jd-tab active">${esc(cfg.tabPasswordText)}</span><span class="jd-tab">${esc(cfg.tabSmsText)}</span></div>
    <div class="jd-card-body">
      <div class="jd-qr-side">
        <h3 class="jd-qr-title">${qrTitle}</h3>
        <p class="jd-qr-desc">${qrDesc}</p>
        <div class="jd-qr-code"><div class="qr-placeholder">${qrImageHtml}</div></div>
        <p class="jd-qr-tip">${qrTip}</p>
      </div>
      <div class="jd-form-side">
        <div class="jd-form">
          <div class="jd-input-group"><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="jd-input" /></div>
          <div class="jd-input-group"><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="jd-input" /></div>
          <button class="jd-submit">${esc(cfg.loginButtonText)}</button>
          <div class="jd-form-links">
            <a class="jd-link">${esc(cfg.wechatText)}</a>
            <a class="jd-link">${esc(cfg.qqText)}</a>
            <a href="${esc(cfg.forgetPasswordLink)}" class="jd-link">${esc(cfg.forgetPasswordText)}</a>
            <a href="${esc(cfg.registerLink)}" class="jd-link">${esc(cfg.registerText)}</a>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
<div class="jd-footer">
  <div class="jd-footer-links">${footerLinksHtml}</div>
  <p class="jd-copyright">${esc(cfg.footerText)}</p>
</div>
</body></html>`;
}
</script>

<template>
  <div class="login-page login-jd" :style="rootStyle">
    <div class="jd-header">
      <div class="jd-logo">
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
          class="jd-title"
        >
          {{ config.systemName }}
        </a>
        <span v-else class="jd-title">{{ config.systemName }}</span>
      </div>
      <a :href="config.footerLinks?.[0]?.link || '#'" class="jd-help">{{ config.helpText }}</a>
    </div>

    <div class="jd-main">
      <div class="jd-card">
        <div class="jd-tabs">
          <span class="jd-tab active">{{ config.tabPasswordText }}</span>
          <span class="jd-tab">{{ config.tabSmsText }}</span>
        </div>

        <div class="jd-card-body">
          <div class="jd-qr-side">
            <h3 class="jd-qr-title">{{ qrTitleText }}</h3>
            <p class="jd-qr-desc">{{ qrDescText }}</p>
            <div class="jd-qr-code">
              <div class="qr-placeholder">
                <!-- 20261019-chenweihua：二维码图片可换，未配置时回退内置占位图案 -->
                <img v-if="config.qrImageUrl" :src="config.qrImageUrl" class="qr-img" alt="" />
                <div v-else class="qr-pattern"></div>
              </div>
            </div>
            <p class="jd-qr-tip">{{ config.qrTip }}</p>
          </div>

          <div class="jd-form-side">
            <!-- 20260812-集成实际的登录表单组件 -->
            <PwdLogin :login-config="config" :hide-title="true" class="jd-login-form" />
          </div>
        </div>
      </div>
    </div>

    <div class="jd-footer">
      <div class="jd-footer-links">
        <template v-if="config.techSupportText?.trim()">
          <a
            v-if="config.techSupportLink?.trim()"
            :href="config.techSupportLink"
            target="_blank"
            rel="noopener noreferrer"
            class="jd-footer-link"
            @click.prevent="openTechSupportDialog()"
          >
            {{ config.techSupportText }}
          </a>
          <span v-else class="jd-footer-link" @click="openTechSupportDialog()">{{ config.techSupportText }}</span>
        </template>
        <template v-if="config.footerLinks?.length">
          <!-- 20261019-chenweihua-Vue 3 编译器要求 v-for 的 key 落在 <template> 上，而本仓 eslint 仍是 Vue 2 遗留规则 vue/no-v-for-template-key，两者互斥；此处按 Vue 3 正确写法并屏蔽该行规则 -->
          <!-- eslint-disable-next-line vue/no-v-for-template-key -->
          <template v-for="(link, idx) in config.footerLinks" :key="idx">
            <span class="jd-sep">|</span>
            <a :href="link.link" class="jd-footer-link">{{ link.text }}</a>
          </template>
        </template>
      </div>
      <p class="jd-copyright">{{ config.footerText }}</p>
    </div>
  </div>
</template>

<style scoped>
.login-jd {
  min-height: 100vh;
  background: var(--hover-bg-color);
  display: flex;
  flex-direction: column;
  /* 矮窗口下顶栏 + 卡片 + 页脚会高于视口，根节点必须能滚，
     否则登录按钮被外层空白布局的 overflow:hidden 裁掉、无法点击。 */
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.jd-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 40px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
}
.jd-logo {
  display: flex;
  align-items: center;
  gap: 12px;
}
.logo-img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.logo-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: var(--primary, #e1251b);
  color: #fff;
  font-weight: 700;
  font-size: 18px;
  border-radius: 6px;
}
.jd-title {
  font-size: 18px;
  font-weight: 600;
  color: #1f1f1f;
}
.jd-help {
  font-size: 13px;
  color: var(--text-2);
  text-decoration: none;
}
.jd-help:hover {
  color: var(--primary, #e1251b);
}
.jd-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
}
.jd-card {
  width: 720px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  box-shadow: 0 2px 20px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}
.jd-tabs {
  display: flex;
  border-bottom: 1px solid var(--line-color);
  padding: 0 32px;
}
.jd-tab {
  padding: 16px 24px;
  font-size: 15px;
  color: var(--text-2);
  cursor: pointer;
  position: relative;
  transition: color 0.2s;
}
.jd-tab.active {
  color: var(--primary, #e1251b);
  font-weight: 600;
}
.jd-tab.active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 50%;
  transform: translateX(-50%);
  width: 40px;
  height: 2px;
  background: var(--primary, #e1251b);
}
.jd-card-body {
  display: flex;
  padding: 40px 48px;
  gap: 48px;
}
.jd-qr-side {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-right: 1px solid var(--line-color);
  padding-right: 48px;
}
.jd-qr-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f1f1f;
  margin: 0 0 6px;
}
.jd-qr-desc {
  font-size: 12px;
  color: var(--text-3);
  margin: 0 0 20px;
}
.jd-qr-code {
  width: 180px;
  height: 180px;
  border: 1px solid var(--line-color);
  padding: 10px;
  background: rgb(var(--container-bg-color));
  display: flex;
  align-items: center;
  justify-content: center;
}
.qr-placeholder {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color));
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}
.qr-pattern {
  width: 140px;
  height: 140px;
  background:
    linear-gradient(90deg, #1f1f1f 50%, transparent 50%) 0 0 / 10px 10px,
    linear-gradient(0deg, #1f1f1f 50%, transparent 50%) 0 0 / 10px 10px,
    #fff;
  border: 2px solid #1f1f1f;
  position: relative;
}
/* 20261019-chenweihua：二维码图片可换（qrImageUrl），尺寸与占位图案一致 */
.qr-img {
  width: 140px;
  height: 140px;
  object-fit: contain;
}
.qr-pattern::before,
.qr-pattern::after {
  content: '';
  position: absolute;
  width: 20px;
  height: 20px;
  background: #1f1f1f;
}
.qr-pattern::before {
  top: -2px;
  left: -2px;
  box-shadow:
    calc(100% + 4px) 0 0 #1f1f1f,
    0 calc(100% + 4px) 0 #1f1f1f;
}
.qr-pattern::after {
  width: 8px;
  height: 8px;
  background: var(--primary, #e1251b);
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}
.jd-qr-tip {
  font-size: 12px;
  color: var(--text-3);
  margin: 16px 0 0;
}
.jd-form-side {
  flex: 1;
  display: flex;
  align-items: center;
}
.jd-login-form {
  width: 100%;
}
/* 20260812-覆盖登录表单组件的默认样式，适配京东风格 */
.jd-login-form :deep(.n-input) {
  height: 44px;
  border-radius: 2px;
}
.jd-login-form :deep(.n-input .n-input__border),
.jd-login-form :deep(.n-input .n-input__state-border) {
  border-radius: 2px;
}
.jd-login-form :deep(.n-button) {
  height: 44px;
  border-radius: 2px;
  background: var(--primary, #e1251b);
  font-size: 15px;
  font-weight: 500;
}
.jd-login-form :deep(.n-button:hover) {
  background: var(--primary, #e1251b);
  filter: brightness(0.92);
}
.jd-login-form :deep(.n-button--primary) {
  background: var(--primary, #e1251b);
}
.jd-footer {
  text-align: center;
  padding: 24px 20px;
  background: var(--hover-bg-color);
}
.jd-footer-links {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
}
.jd-footer-link {
  color: var(--text-2);
  text-decoration: none;
}
.jd-footer-link:hover {
  color: var(--primary, #e1251b);
}
.jd-sep {
  color: #ddd;
}
.jd-copyright {
  font-size: 12px;
  color: var(--text-3);
  margin: 0;
}
</style>
