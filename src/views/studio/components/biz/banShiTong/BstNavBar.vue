<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事通顶栏导航区块：单一职责 —— 顶部导航链接 + 登录/注册操作。
 * 状态与动作由父级 BanShiTongViewer 单例注入，本组件不重复实例化 composable。
 */
import type { BanShiTongConfig } from './useBanShiTong';

defineProps<{
  config: BanShiTongConfig;
  namePrefix: string;
  nameAccent: string;
  onScrollTo: (id: string) => void;
  onDemo: (msg: string) => void;
}>();
</script>

<template>
  <header class="bst-nav">
    <div class="bst-nav-inner">
      <a class="bst-logo" href="#bst-top" @click.prevent="onScrollTo('bst-top')">
        <img v-if="config.logoUrl" class="bst-logo-img" :src="config.logoUrl" alt="" />
        <svg v-else class="bst-logo-mark" width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="30" height="30" rx="9" fill="#181C24" stroke="rgba(255,255,255,.14)" />
          <path
            d="M9 17.5l5 5L23 11"
            stroke="#6C4FE0"
            stroke-width="3"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path d="M9 24h14" stroke="#6C4FE0" stroke-width="2.4" stroke-linecap="round" />
        </svg>
        <span>
          <template v-if="namePrefix">{{ namePrefix }}</template>
          <em v-if="nameAccent">{{ nameAccent }}</em>
        </span>
      </a>
      <span v-if="config.platformName" class="bst-badge">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
        </svg>
        {{ config.platformName }}
      </span>
      <nav class="bst-nav-links" aria-label="主导航">
        <a href="#bst-categories" @click.prevent="onScrollTo('bst-categories')">
          {{ config.themeCategory.tag || '主题分类' }}
        </a>
        <a href="#bst-hot" @click.prevent="onScrollTo('bst-hot')">{{ config.hotMatters.tag || '高频事项' }}</a>
        <a href="#bst-things" @click.prevent="onScrollTo('bst-things')">{{ config.integrated.tag || '集成办' }}</a>
        <a href="#bst-track" @click.prevent="onScrollTo('bst-track')">进度查询</a>
      </nav>
      <div class="bst-nav-actions">
        <button type="button" class="bst-link-btn" @click="onDemo('login')">登录</button>
        <button type="button" class="bst-btn bst-btn-accent bst-btn-nav" @click="onDemo('register')">注册</button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bst-nav {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(6px);
  border-bottom: 1px solid #eee;
}
.bst-nav-inner {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 0 24px;
  height: 64px;
}
.bst-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #181c24;
  text-decoration: none;
  cursor: pointer;
}
.bst-logo em {
  font-style: normal;
  color: #6c4fe0;
}
.bst-logo-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.bst-logo-mark {
  flex-shrink: 0;
}
.bst-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f4f1ff;
  color: #5b38d6;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.bst-nav-links {
  display: flex;
  gap: 4px;
  margin-left: auto;
}
.bst-nav-links a {
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 14px;
  color: #3a3f4b;
  text-decoration: none;
  transition: background 0.15s;
  cursor: pointer;
}
.bst-nav-links a:hover {
  background: #f3f1fa;
  color: #4a33b8;
}
.bst-nav-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bst-link-btn {
  border: none;
  background: none;
  font-size: 14px;
  color: #3a3f4b;
  cursor: pointer;
}
.bst-btn {
  border: none;
  border-radius: 8px;
  padding: 9px 18px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s;
}
.bst-btn:hover {
  opacity: 0.88;
}
.bst-btn-accent {
  background: #4a33b8;
  color: #fff;
}
.bst-btn-nav {
  border-radius: 999px;
}

@media (max-width: 960px) {
  .bst-nav-links {
    display: none;
  }
}
</style>
