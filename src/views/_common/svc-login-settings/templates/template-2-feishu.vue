<script setup lang="ts">
/**
 * 模板2：飞书风登录页
 *
 * 20260812-新建：基于 denglu.vue 的视觉语言（圆角窗口卡片、自定义控件、毛玻璃感、-apple-system 字体栈）
 * 改造成登录表单。
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, joinFooterLinks, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('feishu');

const rootStyle = computed(
  () =>
    ({
      '--primary': config.primaryColor || '#0066ff'
    }) as Record<string, string>
);
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含 HTML 文档，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */
export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#0066ff';

  const bg = cfg.backgroundImageUrl
    ? `background: url('${esc(cfg.backgroundImageUrl)}') center/cover no-repeat;`
    : `background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);`;

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo" alt="logo" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'SOFT')}</span>`;

  const thirdIconsHtml = `
    ${cfg.wechatEnabled ? `<a href="${esc(cfg.wechatLink)}" class="third-icon wechat" title="${esc(cfg.wechatText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8.5 13.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M12 2C6.48 2 2 5.58 2 10c0 2.55 1.49 4.82 3.79 6.28L5 19l3.05-1.55C9.27 17.8 10.6 18 12 18c5.52 0 10-3.58 10-8s-4.48-8-10-8z"/></svg></a>` : ''}
    ${cfg.qqEnabled ? `<a href="${esc(cfg.qqLink)}" class="third-icon qq" title="${esc(cfg.qqText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2c-3.31 0-6 2.69-6 6v2c0 1.1.9 2 2 2h.5l-.5 3c-.5 2 1 3 4 3s4.5-1 4-3l-.5-3h.5c1.1 0 2-.9 2-2V8c0-3.31-2.69-6-6-6z"/></svg></a>` : ''}
    ${cfg.weiboEnabled ? `<a href="${esc(cfg.weiboLink)}" class="third-icon weibo" title="${esc(cfg.weiboText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="12" r="9"/></svg></a>` : ''}`;

  const thirdPartyHtml =
    cfg.wechatEnabled || cfg.qqEnabled || cfg.weiboEnabled
      ? `<div class="third-party"><div class="divider"><span>${esc(cfg.thirdPartyTitle)}</span></div><div class="third-icons">${thirdIconsHtml}</div></div>`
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

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
  /* 20261022-chenweihua-补齐主题变量：
     这份 HTML 会被塞进 iframe srcdoc，文档里没有 OA 应用的 --container-bg-color / --hover-bg-color，
     引用它们的声明会整条失效（卡片底色变透明，深色标题文字直接压在背景图上看不见）。
     登录页在应用内恒为浅色（loginScene 强制），这里固定补浅色值，预览才与真实登录页一致。 */
  :root{--primary:${primary};--container-bg-color:255 255 255;--hover-bg-color:rgba(0,0,0,0.04);}
  * { margin:0; padding:0; box-sizing:border-box; font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif; -webkit-font-smoothing:antialiased; }
  body { min-height:100vh; display:flex; align-items:center; justify-content:center; ${bg} }
  .window { width:420px; background:rgb(var(--container-bg-color)); border-radius:14px; box-shadow:0 25px 70px rgba(0,0,0,0.25); overflow:hidden; }
  .window-header { height:52px; padding:0 20px; display:flex; align-items:center; justify-content:center; background:#f7f7fa; border-bottom:1px solid #e5e5ea; }
  .window-header .title { font-size:15px; font-weight:500; color:var(--text-1); }
  .window-body { padding:32px 40px 24px; }
  .brand { text-align:center; margin-bottom:24px; }
  .logo { width:48px; height:48px; object-fit:contain; border-radius:10px; }
  .logo-placeholder { display:inline-flex; align-items:center; justify-content:center; width:52px; height:52px; background:linear-gradient(135deg,var(--primary),#00a6ff); color:#fff; font-weight:700; font-size:22px; border-radius:12px; box-shadow:0 6px 18px color-mix(in srgb,var(--primary) 35%,transparent); }
  .system-name { font-size:18px; font-weight:600; color:var(--text-1); margin-top:12px; }
  .input-wrap { margin-bottom:14px; }
  .input { width:100%; height:42px; padding:0 14px; border:1px solid #d2d2d7; border-radius:10px; font-size:14px; color:var(--text-1); background:rgb(var(--container-bg-color)); outline:none; box-sizing:border-box; transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
  .input:focus { border-color:var(--primary); box-shadow:0 0 0 4px color-mix(in srgb,var(--primary) 10%,transparent); }
  .checkbox-row { display:flex; align-items:center; gap:8px; font-size:13px; color:var(--text-1); margin:12px 0 20px; cursor:pointer; }
  .custom-checkbox { appearance:none; -webkit-appearance:none; width:18px; height:18px; border:1.5px solid #d2d2d7; border-radius:4px; background:rgb(var(--container-bg-color)); cursor:pointer; position:relative; transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s; }
  .custom-checkbox:checked { background:var(--primary); border-color:var(--primary); }
  .custom-checkbox:checked::after { content:''; position:absolute; left:5px; top:2px; width:5px; height:9px; border:solid #fff; border-width:0 2px 2px 0; transform:rotate(45deg); }
  .forget-link { margin-left:auto; color:var(--primary); text-decoration:none; font-size:13px; font-weight:500; }
  .submit-btn { width:100%; height:44px; background:linear-gradient(135deg,var(--primary),#00a6ff); color:#fff; border:none; border-radius:10px; font-size:15px; font-weight:600; cursor:pointer; transition:filter 0.2s,transform 0.2s,box-shadow 0.2s; box-shadow:0 4px 14px color-mix(in srgb,var(--primary) 30%,transparent); }
  .submit-btn:hover { transform:translateY(-1px); filter:brightness(0.92); box-shadow:0 6px 20px color-mix(in srgb,var(--primary) 40%,transparent); }
  .register-link { display:block; text-align:center; margin-top:14px; color:var(--primary); text-decoration:none; font-size:13px; font-weight:500; }
  .third-party { margin-top:24px; }
  .divider { text-align:center; position:relative; font-size:12px; color:#86868b; margin-bottom:16px; }
  .divider::before, .divider::after { content:''; position:absolute; top:50%; width:35%; height:1px; background:#e5e5ea; }
  .divider::before { left:0; } .divider::after { right:0; }
  .third-icons { display:flex; justify-content:center; gap:16px; }
  .third-icon { width:40px; height:40px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#fff; text-decoration:none; transition:transform 0.2s; }
  .third-icon:hover { transform:translateY(-2px); }
  .third-icon.wechat { background:#07c160; }
  .third-icon.qq { background:#12b7f5; }
  .third-icon.weibo { background:#e6162d; }
  .footer { padding:14px 20px; text-align:center; font-size:12px; color:#86868b; border-top:1px solid #f0f0f5; }
  .footer-sep { margin:0 6px; opacity:0.5; }
  .footer-link { color:var(--primary); margin-left:8px; text-decoration:none; }
  </style></head><body>
  <div class="window">
    <div class="window-header">
      <span class="title">${esc(cfg.welcomeText)}</span>
    </div>
    <div class="window-body">
      <div class="brand">
        ${logoHtml}
        <h1 class="system-name">${esc(cfg.systemName)}</h1>
      </div>
      <div class="form">
        <div class="input-wrap"><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="input" /></div>
        <div class="input-wrap"><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="input" /></div>
        <label class="checkbox-row">
          <input type="checkbox" class="custom-checkbox" />
          <span>${esc(cfg.rememberMeText)}</span>
          <a href="${esc(cfg.forgetPasswordLink)}" class="forget-link">${esc(cfg.forgetPasswordText)}</a>
        </label>
        <button class="submit-btn">${esc(cfg.loginButtonText)}</button>
        <a href="${esc(cfg.registerLink)}" class="register-link">${esc(cfg.registerText)}</a>
      </div>
      ${thirdPartyHtml}
    </div>
    <div class="footer"><span>${esc(cfg.footerText)}</span>${footerLinksHtml}</div>
  </div>
  </body></html>`;
}
</script>

<template>
  <div
    class="login-page login-feishu"
    :style="{
      ...rootStyle,
      background: config.backgroundImageUrl ? `url(${config.backgroundImageUrl}) center/cover no-repeat` : ''
    }"
  >
    <div class="window">
      <div class="window-header">
        <span class="title">{{ config.welcomeText }}</span>
      </div>
      <div class="window-body">
        <div class="brand">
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
            class="system-name"
          >
            {{ config.systemName }}
          </a>
          <h1 v-else class="system-name">{{ config.systemName }}</h1>
        </div>

        <!-- 20260812-集成实际的登录表单组件 -->
        <div class="form">
          <PwdLogin :login-config="config" :hide-title="true" class="pwd-login-wrapper" />
        </div>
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
</template>

<style scoped>
.login-feishu {
  min-height: 100vh;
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
  background: #e8e8ed;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
}
.window {
  width: 420px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  overflow: hidden;
}
.window-header {
  height: 52px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f7f7fa;
  border-bottom: 1px solid #e5e5ea;
}
.window-header .title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}
.window-body {
  padding: 32px 40px 24px;
}
.brand {
  text-align: center;
  margin-bottom: 24px;
}
.logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: 10px;
}
.logo-placeholder {
  display: inline-block;
  width: 48px;
  height: 48px;
  line-height: 48px;
  background: linear-gradient(135deg, var(--primary, #0066ff), #00a6ff);
  color: #fff;
  font-weight: 700;
  border-radius: 10px;
}
.system-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-top: 12px;
}
.input-wrap {
  margin-bottom: 14px;
}
.input {
  width: 100%;
  height: 40px;
  padding: 0 14px;
  border: 1px solid #d2d2d7;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-1);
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
  border-color: var(--primary, #0066ff);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary, #0066ff) 10%, transparent);
}
.checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-1);
  margin: 12px 0 20px;
  cursor: pointer;
}
.custom-checkbox {
  appearance: none;
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  border: 1.5px solid #d2d2d7;
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
  cursor: pointer;
  position: relative;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.custom-checkbox:checked {
  background: var(--primary, #0066ff);
  border-color: var(--primary, #0066ff);
}
.custom-checkbox:checked::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 5px;
  height: 9px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.forget-link {
  margin-left: auto;
  color: var(--primary, #0066ff);
  text-decoration: none;
  font-size: 13px;
}
.submit-btn {
  width: 100%;
  height: 42px;
  background: var(--primary, #0066ff);
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: filter 0.2s;
}
.submit-btn:hover {
  filter: brightness(0.92);
}
.register-link {
  display: block;
  text-align: center;
  margin-top: 14px;
  color: var(--primary, #0066ff);
  text-decoration: none;
  font-size: 13px;
}
.third-party {
  margin-top: 24px;
}
.divider {
  text-align: center;
  position: relative;
  font-size: 12px;
  color: #86868b;
  margin-bottom: 16px;
}
.divider::before,
.divider::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 35%;
  height: 1px;
  background: #e5e5ea;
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
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  text-decoration: none;
  transition: transform 0.2s;
}
.third-icon:hover {
  transform: translateY(-2px);
}
.third-icon.wechat {
  background: #07c160;
}
.third-icon.qq {
  background: #12b7f5;
}
.third-icon.weibo {
  background: #e6162d;
}
.footer {
  padding: 14px 20px;
  text-align: center;
  font-size: 12px;
  color: #86868b;
  border-top: 1px solid #f0f0f5;
}
.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}
.footer-link {
  color: var(--primary, #0066ff);
  margin-left: 8px;
  text-decoration: none;
}
</style>
