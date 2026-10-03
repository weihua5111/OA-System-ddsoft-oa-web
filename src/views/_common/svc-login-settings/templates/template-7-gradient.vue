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
export function renderStaticHtml(config: LoginTemplateConfig): string {
  const logoHtml = config.logoUrl
    ? `<img src="${config.logoUrl}" class="logo-img" alt="" />`
    : `<span class="logo-placeholder">S</span>`;

  const socialHtml =
    config.wechatEnabled || config.qqEnabled || config.weiboEnabled
      ? `<div class="divider"><span>${config.thirdPartyTitle}</span></div><div class="third-icons">${config.wechatEnabled ? `<a href="${config.wechatLink}" class="third-icon">微</a>` : ''}${config.qqEnabled ? `<a href="${config.qqLink}" class="third-icon">Q</a>` : ''}${config.weiboEnabled ? `<a href="${config.weiboLink}" class="third-icon">微</a>` : ''}</div>`
      : '';

  const techSupportHtml =
    '<span class="footer-sep">·</span><a href="https://github.com/llm52283" class="footer-link" target="_blank" rel="noopener noreferrer">技术支持</a>';
  const footerLinksHtml =
    (config.footerLinks?.length ?? 0) > 0
      ? techSupportHtml +
        config.footerLinks
          .map((l, i) => `<span class="footer-sep">·</span><a href="${l.link}" class="footer-link">${l.text}</a>`)
          .join('')
      : techSupportHtml;

  const primary = config.primaryColor || '#667eea';

  const hexToRgb = (hex: string) => {
    const m = hex.replace('#', '').match(/.{2}/g);
    if (!m) return null;
    return [Number.parseInt(m[0], 16), Number.parseInt(m[1], 16), Number.parseInt(m[2], 16)];
  };
  const rgb = hexToRgb(primary);
  const rgba = (a: number) => (rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})` : primary);

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><style>
:root{--primary:${primary};}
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
.form-title{font-size:28px;font-weight:700;color:#1f2937;margin:0 0 8px;}
.form-subtitle{font-size:14px;color:#6b7280;margin:0;}
.form-body{display:flex;flex-direction:column;gap:18px;}
.input-group{display:flex;flex-direction:column;gap:8px;}
.input-label{font-size:13px;font-weight:500;color:#374151;}
.input{width:100%;height:46px;padding:0 16px;border:1px solid #d1d5db;border-radius:10px;font-size:14px;background:rgb(var(--container-bg-color));outline:none;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.input:focus{border-color:var(--primary);box-shadow:0 0 0 3px ${rgba(0.15)};}
.form-row{display:flex;justify-content:space-between;align-items:center;font-size:13px;margin:-4px 0 4px;}
.remember{display:flex;align-items:center;gap:8px;color:#6b7280;cursor:pointer;}
.checkbox{accent-color:var(--primary);}
.forget-link{color:var(--primary);text-decoration:none;font-weight:500;}
.submit-btn{width:100%;height:48px;background:var(--primary);color:#fff;border:none;border-radius:10px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px ${rgba(0.3)};letter-spacing:2px;}
.submit-btn:hover{filter:brightness(0.92);}
.register-row{text-align:center;margin-top:4px;font-size:13px;color:#6b7280;}
.register-link{color:var(--primary);text-decoration:none;font-weight:500;margin-left:4px;}
.third-party{margin-top:24px;}
.divider{text-align:center;position:relative;font-size:12px;color:#9ca3af;margin-bottom:16px;}
.divider::before,.divider::after{content:'';position:absolute;top:50%;width:35%;height:1px;background:#e5e7eb;}
.divider::before{left:0;}
.divider::after{right:0;}
.third-icons{display:flex;justify-content:center;gap:16px;}
.third-icon{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#6b7280;background:#f9fafb;border:1px solid #e5e7eb;text-decoration:none;font-size:14px;font-weight:600;transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;}
.third-icon:hover{color:var(--primary);border-color:var(--primary);transform:translateY(-2px);box-shadow:0 4px 12px ${rgba(0.2)};}
.footer{text-align:center;font-size:12px;color:#9ca3af;margin-top:20px;}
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
      <div class="hero-logo">${logoHtml}<span class="hero-title">${config.systemName}</span></div>
      <h2 class="hero-slogan">${config.welcomeText}</h2>
      <p class="hero-desc">高效协同 · 智能办公 · 安全可靠<br/>一站式企业数字化解决方案</p>
      <div class="hero-features">
        <div class="feature-item"><span class="feature-icon">✓</span><span>智能流程引擎</span></div>
        <div class="feature-item"><span class="feature-icon">✓</span><span>多端协同办公</span></div>
        <div class="feature-item"><span class="feature-icon">✓</span><span>企业级安全防护</span></div>
      </div>
    </div>
  </div>
  <div class="form-side">
    <div class="form-container">
      <div class="form-header">
        <h2 class="form-title">欢迎登录</h2>
        <p class="form-subtitle">请输入您的账号信息</p>
      </div>
      <div class="form-body">
        <div class="input-group"><label class="input-label">账号</label><input type="text" placeholder="${config.usernamePlaceholder}" class="input" /></div>
        <div class="input-group"><label class="input-label">密码</label><input type="password" placeholder="${config.passwordPlaceholder}" class="input" /></div>
        <div class="form-row"><label class="remember"><input type="checkbox" class="checkbox" /><span>${config.rememberMeText}</span></label><a href="${config.forgetPasswordLink}" class="forget-link">${config.forgetPasswordText}</a></div>
        <button class="submit-btn">${config.loginButtonText}</button>
        <div class="register-row"><span>还没有账号？</span><a href="${config.registerLink}" class="register-link">${config.registerText}</a></div>
      </div>
      ${socialHtml ? `<div class="third-party">${socialHtml}</div>` : ''}
      <div class="footer"><span>${config.footerText}</span>${footerLinksHtml}</div>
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
          <span v-else class="logo-placeholder">S</span>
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
        <p class="hero-desc">
          高效协同 · 智能办公 · 安全可靠
          <br />
          一站式企业数字化解决方案
        </p>
        <div class="hero-features">
          <div class="feature-item">
            <span class="feature-icon">✓</span>
            <span>智能流程引擎</span>
          </div>
          <div class="feature-item">
            <span class="feature-icon">✓</span>
            <span>多端协同办公</span>
          </div>
          <div class="feature-item">
            <span class="feature-icon">✓</span>
            <span>企业级安全防护</span>
          </div>
        </div>
      </div>
    </div>

    <div class="form-side">
      <div class="form-container">
        <div class="form-header">
          <h2 class="form-title">欢迎登录</h2>
          <p class="form-subtitle">请输入您的账号信息</p>
        </div>
        <!-- 20260812-集成实际的登录表单组件 -->
        <div class="form-body">
          <PwdLogin :login-config="config" :hide-title="true" class="pwd-login-wrapper" />
        </div>
        <div class="footer">
          <span>{{ config.footerText }}</span>
          <span class="footer-sep">·</span>
          <a href="https://github.com/llm52283" target="_blank" rel="noopener noreferrer" class="footer-link">
            技术支持
          </a>
          <template v-if="config.footerLinks?.length">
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
  color: #1f2937;
  margin: 0 0 8px;
}
.form-subtitle {
  font-size: 14px;
  color: #6b7280;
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
  color: #374151;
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
  color: #6b7280;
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
  color: #6b7280;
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
  color: #9ca3af;
  margin-bottom: 16px;
}
.divider::before,
.divider::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 35%;
  height: 1px;
  background: #e5e7eb;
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
  color: #6b7280;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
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
  color: #9ca3af;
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
</style>
