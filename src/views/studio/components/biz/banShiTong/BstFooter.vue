<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事通页脚区块：单一职责 —— 品牌信息 + 服务热线 + 快捷入口/支持链接两列。
 * 状态与动作由父级 BanShiTongViewer 单例注入。
 */
import type { BanShiTongConfig, BanShiTongFooterLink } from './useBanShiTong';

defineProps<{
  config: BanShiTongConfig;
  namePrefix: string;
  nameAccent: string;
  onFooterLink: (link: BanShiTongFooterLink) => void;
}>();
</script>

<template>
  <footer class="bst-footer" :style="{ background: config.footer.background || '#171824' }">
    <div class="bst-container bst-footer-grid">
      <div>
        <div class="bst-logo bst-footer-brand" :style="{ color: config.footer.brandColor }">
          <img v-if="config.logoUrl" class="bst-logo-img" :src="config.logoUrl" alt="" />
          <span>
            <template v-if="namePrefix">{{ namePrefix }}</template>
            <em v-if="nameAccent">{{ nameAccent }}</em>
          </span>
        </div>
        <p class="bst-footer-desc" :style="{ color: config.footer.descColor }">{{ config.footer.desc }}</p>
        <div v-if="config.footer.hotlineLabel || config.footer.hotlineNumber" class="bst-hotline">
          <svg
            class="bst-hl-ico"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
            <rect x="3" y="14" width="4" height="6" rx="1.5" />
            <rect x="17" y="14" width="4" height="6" rx="1.5" />
            <path d="M20 20a3 3 0 0 1-3 2h-3" />
          </svg>
          <div>
            <div
              v-if="config.footer.hotlineLabel"
              class="bst-hl-txt"
              :style="{ color: config.footer.hotlineLabelColor }"
            >
              {{ config.footer.hotlineLabel }}
            </div>
            <div
              v-if="config.footer.hotlineNumber"
              class="bst-hl-num"
              :style="{ color: config.footer.hotlineNumberColor }"
            >
              {{ config.footer.hotlineNumber }}
            </div>
          </div>
        </div>
      </div>
      <div class="bst-footer-col">
        <h4 :style="{ color: config.footer.colTitleColor }">{{ config.footer.quickTitle }}</h4>
        <button
          v-for="link in config.footer.quickLinks"
          :key="link.id"
          type="button"
          :style="{ color: config.footer.linkColor }"
          @click="onFooterLink(link)"
        >
          {{ link.label }}
        </button>
      </div>
      <div class="bst-footer-col">
        <h4 :style="{ color: config.footer.colTitleColor }">{{ config.footer.supportTitle }}</h4>
        <button
          v-for="link in config.footer.supportLinks"
          :key="link.id"
          type="button"
          :style="{ color: config.footer.linkColor }"
          @click="onFooterLink(link)"
        >
          {{ link.label }}
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.bst-footer {
  margin-top: 64px;
  color: #fff;
  padding: 48px 0;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 0.8fr 0.8fr;
  gap: 40px;
}
.bst-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.5px;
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
.bst-footer-brand {
  color: #fff;
}
.bst-footer-desc {
  margin: 14px 0 18px;
  max-width: 340px;
  font-size: 13px;
  line-height: 1.8;
}
.bst-hotline {
  display: flex;
  align-items: center;
  gap: 12px;
}
.bst-hl-ico {
  color: #6c4fe0;
  flex-shrink: 0;
}
.bst-hl-txt {
  font-size: 12px;
  opacity: 0.85;
}
.bst-hl-num {
  margin-top: 2px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 1px;
}
.bst-footer-col h4 {
  margin: 0 0 16px;
  font-size: 15px;
  font-weight: 700;
}
.bst-footer-col button {
  display: block;
  border: none;
  background: none;
  text-align: left;
  padding: 6px 0;
  font-size: 13px;
  cursor: pointer;
  transition: opacity 0.15s;
}
.bst-footer-col button:hover {
  opacity: 0.75;
}

@media (max-width: 960px) {
  .bst-footer-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}
</style>
