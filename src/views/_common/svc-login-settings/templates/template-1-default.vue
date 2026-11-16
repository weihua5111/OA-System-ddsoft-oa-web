<script setup lang="ts">
/**
 * 模板1：经典版登录页
 *
 * 设计特色：
 *  - 柔和渐变背景（蓝紫 → 粉红），与飞书风的纯灰色背景形成鲜明对比
 *  - 顶部品牌栏 + 卡片主体分区布局（卡片顶部有彩色强调条）
 *  - 下划线风格输入框（区别于飞书风的圆角边框输入框）
 *  - 渐变按钮 + 圆形第三方图标
 * 20260812-新增：集成实际的登录表单组件，支持真实的登录功能
 */
import { computed } from 'vue';
import PwdLogin from '@/views/_builtin/login/modules/pwd-login.vue';
import type { LoginTemplateConfig } from '../types';
import { getDefaultConfig } from '../composables/useLoginSettings';
import { openTechSupportDialog } from '../tech-support-dialog';
import { esc, joinFooterLinks, techSupportHtml } from './render-utils';

const props = defineProps<{ config?: LoginTemplateConfig }>();

const config = props.config || getDefaultConfig('default');

const rootStyle = computed(
  () =>
    ({
      ...(config.backgroundImageUrl ? { background: `url(${config.backgroundImageUrl}) center/cover no-repeat` } : {}),
      '--primary': config.primaryColor || '#667eea'
    }) as Record<string, string>
);
</script>

<script lang="ts">
/**
 * 静态渲染函数：生成自包含的 HTML 文档字符串，用于 iframe srcdoc 预览。
 * 20261019-chenweihua：所有管理员可见文案统一走 esc() 转义后注入。
 */
export function renderStaticHtml(cfg: LoginTemplateConfig): string {
  const primary = cfg.primaryColor || '#667eea';
  const bg = cfg.backgroundImageUrl
    ? `background: url('${esc(cfg.backgroundImageUrl)}') center/cover no-repeat;`
    : `background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);`;

  const logoHtml = cfg.logoUrl
    ? `<img src="${esc(cfg.logoUrl)}" class="logo" alt="logo" />`
    : `<span class="logo-placeholder">${esc(cfg.logoText || 'SOFT')}</span>`;

  const thirdPartyHtml =
    cfg.wechatEnabled || cfg.qqEnabled || cfg.weiboEnabled
      ? `<div class="third-party">
      <div class="divider"><span>${esc(cfg.thirdPartyTitle)}</span></div>
      <div class="third-icons">
        ${cfg.wechatEnabled ? `<a href="${esc(cfg.wechatLink)}" class="third-icon wechat" title="${esc(cfg.wechatText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8.5 13.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm7 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/><path d="M12 2C6.48 2 2 5.58 2 10c0 2.55 1.49 4.82 3.79 6.28L5 19l3.05-1.55C9.27 17.8 10.6 18 12 18c5.52 0 10-3.58 10-8s-4.48-8-10-8z"/></svg></a>` : ''}
        ${cfg.qqEnabled ? `<a href="${esc(cfg.qqLink)}" class="third-icon qq" title="${esc(cfg.qqText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2c-3.31 0-6 2.69-6 6v2c0 1.1.9 2 2 2h.5l-.5 3c-.5 2 1 3 4 3s4.5-1 4-3l-.5-3h.5c1.1 0 2-.9 2-2V8c0-3.31-2.69-6-6-6z"/></svg></a>` : ''}
        ${cfg.weiboEnabled ? `<a href="${esc(cfg.weiboLink)}" class="third-icon weibo" title="${esc(cfg.weiboText)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="12" cy="12" r="9"/></svg></a>` : ''}
      </div>
    </div>`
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
  * { margin:0; padding:0; box-sizing:border-box; font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; }
  body { min-height:100vh; display:flex; align-items:center; justify-content:center; ${bg} position:relative; overflow:hidden; }
  .login-card { width:400px; background:rgb(var(--container-bg-color)); border-radius:16px; overflow:hidden; box-shadow:0 30px 80px rgba(0,0,0,0.25); }
  .card-accent-bar { height:4px; background:linear-gradient(90deg,var(--primary),#f093fb); }
  .card-header { text-align:center; padding:32px 36px 0; }
  .logo { width:56px; height:56px; object-fit:contain; border-radius:12px; }
  .logo-placeholder { display:inline-flex; align-items:center; justify-content:center; width:56px; height:56px; background:var(--primary); color:#fff; font-weight:700; font-size:20px; border-radius:12px; box-shadow:0 8px 20px rgba(102,126,234,0.4); }
  .system-name { font-size:20px; color:var(--text-1); margin:14px 0 4px; font-weight:600; }
  .welcome { font-size:13px; color:var(--text-2); margin:0; }
  .form { padding:28px 36px 0; }
  .field { position:relative; margin-bottom:24px; }
  .input { width:100%; height:40px; padding:0; border:none; border-bottom:1.5px solid #d1d5db; font-size:15px; color:var(--text-1); background:transparent; outline:none; box-sizing:border-box; transition:border-color .2s; }
  .input:focus { border-bottom-color:var(--primary); }
  .input-line { position:absolute; bottom:0; left:0; height:2px; width:0; background:var(--primary); transition:width .3s; }
  .row { display:flex; justify-content:space-between; align-items:center; margin-bottom:24px; font-size:13px; }
  .remember { color:var(--text-2); display:flex; align-items:center; gap:6px; cursor:pointer; }
  .remember input { accent-color:var(--primary); }
  .link { color:var(--primary); text-decoration:none; font-weight:500; }
  .submit-btn { width:100%; height:46px; background:linear-gradient(135deg,var(--primary),#764ba2); color:#fff; border:none; border-radius:10px; font-size:15px; font-weight:600; cursor:pointer; letter-spacing:6px; box-shadow:0 8px 24px rgba(102,126,234,0.4); transition:transform .15s,box-shadow .2s,filter .2s; }
  .submit-btn:hover { transform:translateY(-1px); box-shadow:0 10px 28px rgba(102,126,234,0.5); filter:brightness(1.05); }
  .register-link { display:block; text-align:center; margin-top:16px; color:var(--text-2); text-decoration:none; font-size:13px; transition:color .2s; }
  .register-link:hover { color:var(--primary); }
  .third-party { margin-top:28px; padding:0 36px 28px; }
  .divider { text-align:center; position:relative; font-size:12px; color:var(--text-3); margin-bottom:16px; }
  .divider::before, .divider::after { content:''; position:absolute; top:50%; width:35%; height:1px; background:var(--fill-3); }
  .divider::before { left:0; } .divider::after { right:0; }
  .third-icons { display:flex; justify-content:center; gap:16px; }
  .third-icon { width:40px; height:40px; display:flex; align-items:center; justify-content:center; border-radius:50%; color:#fff; text-decoration:none; transition:transform .2s,box-shadow .2s; }
  .third-icon:hover { transform:translateY(-3px); box-shadow:0 6px 16px rgba(0,0,0,0.2); }
  .third-icon.wechat { background:#07c160; }
  .third-icon.qq { background:#12b7f5; }
  .third-icon.weibo { background:#e6162d; }
  .footer { position:absolute; bottom:24px; left:0; right:0; text-align:center; font-size:12px; color:rgba(255,255,255,0.85); }
  .footer-link { color:rgba(255,255,255,0.95); margin-left:8px; text-decoration:none; }
  .footer-sep { margin:0 6px; opacity:0.5; }
  </style></head><body>
  <div class="login-card">
    <div class="card-accent-bar"></div>
    <div class="card-header">
      ${logoHtml}
      <h1 class="system-name">${esc(cfg.systemName)}</h1>
      <p class="welcome">${esc(cfg.welcomeText)}</p>
    </div>
    <div class="form">
      <div class="field"><input type="text" placeholder="${esc(cfg.usernamePlaceholder)}" class="input" /></div>
      <div class="field"><input type="password" placeholder="${esc(cfg.passwordPlaceholder)}" class="input" /></div>
      <div class="row">
        <label class="remember"><input type="checkbox" /> ${esc(cfg.rememberMeText)}</label>
        <a href="${esc(cfg.forgetPasswordLink)}" class="link">${esc(cfg.forgetPasswordText)}</a>
      </div>
      <button class="submit-btn">${esc(cfg.loginButtonText)}</button>
      <a href="${esc(cfg.registerLink)}" class="register-link">${esc(cfg.registerText)}</a>
    </div>
    ${thirdPartyHtml}
  </div>
  <div class="footer"><span>${esc(cfg.footerText)}</span>${footerLinksHtml}</div>
  </body></html>`;
}
</script>

<template>
  <div class="login-page login-default" :style="rootStyle">
    <div class="login-card">
      <div class="card-accent-bar"></div>
      <div class="card-header">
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
        <p class="welcome">{{ config.welcomeText }}</p>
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
</template>

<style scoped>
.login-default {
  min-height: 100vh;
  display: flex;
  /* 方向显式声明，不依赖 global.css 的 `.page-host > div` 兜底（那条规则给页面根强制
     flex-direction:column，本意是后台页面卡片撑高；登录页根节点正好也是 page-host 的子 div，
     模板若不写方向就会被它决定，改那条规则时外观会跟着变）。 */
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* 表单比视口高时（矮窗口/小屏）要能滚到底部的登录按钮：登录页所在空白布局是
     overflow:hidden，根节点不给滚动就等于把按钮裁到视口外。
     safe center 是兜底：普通 center 在内容溢出的可滚动容器里会把顶部裁掉且滚不回去。 */
  justify-content: safe center;
  overflow-y: auto;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  position: relative;
}

.login-card {
  width: 400px;
  background: rgb(var(--container-bg-color));
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.25);
}

.card-accent-bar {
  height: 4px;
  background: linear-gradient(90deg, var(--primary, #667eea), #f093fb);
}

.card-header {
  text-align: center;
  padding: 32px 36px 0;
}

.logo {
  width: 56px;
  height: 56px;
  object-fit: contain;
  border-radius: 12px;
}

.logo-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  background: var(--primary, #667eea);
  color: #fff;
  font-weight: 700;
  font-size: 20px;
  border-radius: 12px;
  box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
}

.system-name {
  font-size: 20px;
  color: var(--text-1);
  margin: 14px 0 4px;
  font-weight: 600;
}

.welcome {
  font-size: 13px;
  color: var(--text-2);
  margin: 0;
}

.form {
  padding: 28px 36px 32px;
}

.pwd-login-wrapper {
  /* 适配 PwdLogin 组件样式 */
}

.pwd-login-wrapper :deep(.n-button--primary) {
  background: linear-gradient(135deg, var(--primary, #667eea), #764ba2);
  border: none;
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.4);
}

.pwd-login-wrapper :deep(.n-button--primary:hover) {
  background: linear-gradient(135deg, var(--primary, #667eea), #764ba2);
  filter: brightness(1.05);
  box-shadow: 0 10px 28px rgba(102, 126, 234, 0.5);
}

.footer {
  position: absolute;
  bottom: 24px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}

.footer-link {
  color: rgba(255, 255, 255, 0.95);
  margin-left: 8px;
  text-decoration: none;
  transition: opacity 0.2s;
}

.footer-link:hover {
  opacity: 0.8;
  text-decoration: underline;
}

.footer-sep {
  margin: 0 6px;
  opacity: 0.5;
}
</style>
