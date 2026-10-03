<script setup lang="ts">
/**
 * 模板5：京东风格版
 *
 * 20260812-重新设计：参考京东登录页风格，白色背景+居中卡片+扫码/表单双栏+红色主题。
 * 特点：白色简洁背景、居中卡片、左右分栏（扫码+表单）、Tab切换、红色主题色。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('darktech');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#e1251b'
    }) as Record<string, string>
);
</script>

<script lang="ts">
export function renderStaticHtml(config: LoginTemplateConfig): string {
  const primary = config.primaryColor || '#e1251b';

  const logoHtml = config.logoUrl
    ? `<img src="${config.logoUrl}" class="logo-img" alt="" />`
    : `<span class="logo-placeholder">S</span>`;

  const techSupportHtml =
    '<a href="https://github.com/llm52283" class="jd-footer-link" target="_blank" rel="noopener noreferrer">技术支持</a>';
  const footerLinksHtml =
    (config.footerLinks?.length ?? 0) > 0
      ? techSupportHtml +
        config.footerLinks
          .map((l, i) => `<span class="jd-sep">|</span><a href="${l.link}" class="jd-footer-link">${l.text}</a>`)
          .join('')
      : techSupportHtml;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
:root{--primary:${primary};}
*{margin:0;padding:0;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif;}
body{min-height:100vh;background:var(--hover-bg-color);display:flex;flex-direction:column;}
.jd-header{display:flex;justify-content:space-between;align-items:center;padding:20px 40px;background:rgb(var(--container-bg-color));border-bottom:1px solid #eee;}
.jd-logo{display:flex;align-items:center;gap:12px;}
.logo-img{width:40px;height:40px;object-fit:contain;}
.logo-placeholder{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;background:var(--primary);color:#fff;font-weight:700;font-size:18px;border-radius:6px;}
.jd-title{font-size:18px;font-weight:600;color:#1f1f1f;}
.jd-help{font-size:13px;color:#666;text-decoration:none;}
.jd-help:hover{color:var(--primary);}
.jd-main{flex:1;display:flex;align-items:center;justify-content:center;padding:40px 20px;}
.jd-card{width:720px;background:rgb(var(--container-bg-color));border-radius:4px;box-shadow:0 2px 20px rgba(0,0,0,0.08);overflow:hidden;}
.jd-tabs{display:flex;border-bottom:1px solid #eee;padding:0 32px;}
.jd-tab{padding:16px 24px;font-size:15px;color:#666;cursor:pointer;position:relative;}
.jd-tab.active{color:var(--primary);font-weight:600;}
.jd-tab.active::after{content:'';position:absolute;bottom:-1px;left:50%;transform:translateX(-50%);width:40px;height:2px;background:var(--primary);}
.jd-card-body{display:flex;padding:40px 48px;gap:48px;}
.jd-qr-side{flex:1;display:flex;flex-direction:column;align-items:center;border-right:1px solid #f0f0f0;padding-right:48px;}
.jd-qr-title{font-size:16px;font-weight:600;color:#1f1f1f;margin:0 0 6px;}
.jd-qr-desc{font-size:12px;color:#999;margin:0 0 20px;}
.jd-qr-code{width:180px;height:180px;border:1px solid #eee;padding:10px;background:rgb(var(--container-bg-color));display:flex;align-items:center;justify-content:center;}
.qr-placeholder{width:100%;height:100%;background:rgb(var(--container-bg-color));display:flex;align-items:center;justify-content:center;position:relative;}
.qr-pattern{width:140px;height:140px;background:repeating-linear-gradient(90deg,#1f1f1f 0,#1f1f1f 6px,#fff 6px,#fff 12px),repeating-linear-gradient(0deg,#1f1f1f 0,#1f1f1f 6px,#fff 6px,#fff 12px);border:2px solid #1f1f1f;position:relative;}
.qr-pattern::after{content:'';position:absolute;width:8px;height:8px;background:var(--primary);top:50%;left:50%;transform:translate(-50%,-50%);}
.jd-qr-tip{font-size:12px;color:#999;margin:16px 0 0;}
.jd-form-side{flex:1;display:flex;align-items:center;}
.jd-form{width:100%;display:flex;flex-direction:column;gap:18px;}
.jd-input-group{width:100%;}
.jd-input{width:100%;height:44px;padding:0 14px;border:1px solid #ddd;border-radius:2px;font-size:14px;background:rgb(var(--container-bg-color));outline:none;box-sizing:border-box;}
.jd-input:focus{border-color:var(--primary);}
.jd-submit{width:100%;height:44px;background:var(--primary);color:#fff;border:none;border-radius:2px;font-size:15px;font-weight:500;cursor:pointer;margin-top:4px;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.jd-submit:hover{filter:brightness(0.92);}
.jd-form-links{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;font-size:12px;}
.jd-link{color:#666;text-decoration:none;cursor:pointer;}
.jd-link:hover{color:var(--primary);}
.jd-footer{text-align:center;padding:24px 20px;background:var(--hover-bg-color);}
.jd-footer-links{display:flex;justify-content:center;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;}
.jd-footer-link{color:#666;text-decoration:none;}
.jd-footer-link:hover{color:var(--primary);}
.jd-sep{color:#ddd;}
.jd-copyright{font-size:12px;color:#999;margin:0;}
</style></head><body>
<div class="jd-header">
  <div class="jd-logo">${logoHtml}<span class="jd-title">${config.systemName}</span></div>
  <a href="${config.footerLinks?.[0]?.link || '#'}" class="jd-help">登录页，快速建议</a>
</div>
<div class="jd-main">
  <div class="jd-card">
    <div class="jd-tabs"><span class="jd-tab active">密码登录</span><span class="jd-tab">短信登录</span></div>
    <div class="jd-card-body">
      <div class="jd-qr-side">
        <h3 class="jd-qr-title">${config.systemName}APP扫码登录</h3>
        <p class="jd-qr-desc">打开${config.systemName}APP，点击右上角扫一扫</p>
        <div class="jd-qr-code"><div class="qr-placeholder"><div class="qr-pattern"></div></div></div>
        <p class="jd-qr-tip">请使用APP扫码登录</p>
      </div>
      <div class="jd-form-side">
        <div class="jd-form">
          <div class="jd-input-group"><input type="text" placeholder="${config.usernamePlaceholder}" class="jd-input" /></div>
          <div class="jd-input-group"><input type="password" placeholder="${config.passwordPlaceholder}" class="jd-input" /></div>
          <button class="jd-submit">${config.loginButtonText}</button>
          <div class="jd-form-links">
            <a class="jd-link">微信登录</a>
            <a class="jd-link">QQ登录</a>
            <a href="${config.forgetPasswordLink}" class="jd-link">${config.forgetPasswordText}</a>
            <a href="${config.registerLink}" class="jd-link">${config.registerText}</a>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
<div class="jd-footer">
  <div class="jd-footer-links">${footerLinksHtml}</div>
  <p class="jd-copyright">${config.footerText}</p>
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
        <span v-else class="logo-placeholder">S</span>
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
      <a :href="config.footerLinks?.[0]?.link || '#'" class="jd-help">登录页，快速建议</a>
    </div>

    <div class="jd-main">
      <div class="jd-card">
        <div class="jd-tabs">
          <span class="jd-tab active">密码登录</span>
          <span class="jd-tab">短信登录</span>
        </div>

        <div class="jd-card-body">
          <div class="jd-qr-side">
            <h3 class="jd-qr-title">{{ config.systemName }}APP扫码登录</h3>
            <p class="jd-qr-desc">打开{{ config.systemName }}APP，点击右上角扫一扫</p>
            <div class="jd-qr-code">
              <div class="qr-placeholder">
                <div class="qr-pattern"></div>
              </div>
            </div>
            <p class="jd-qr-tip">请使用APP扫码登录</p>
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
        <a href="https://github.com/llm52283" target="_blank" rel="noopener noreferrer" class="jd-footer-link">
          技术支持
        </a>
        <template v-if="config.footerLinks?.length">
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
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
.jd-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 40px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #eee;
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
  color: #666;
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
  border-bottom: 1px solid #eee;
  padding: 0 32px;
}
.jd-tab {
  padding: 16px 24px;
  font-size: 15px;
  color: #666;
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
  border-right: 1px solid #f0f0f0;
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
  color: #999;
  margin: 0 0 20px;
}
.jd-qr-code {
  width: 180px;
  height: 180px;
  border: 1px solid #eee;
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
  color: #999;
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
  color: #666;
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
  color: #999;
  margin: 0;
}
</style>
