<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事通 Hero 区块：单一职责 —— 顶部大 banner（文案 + 搜索 + 热门标签 + 办事指南卡片）与动态统计条。
 * 状态与动作由父级 BanShiTongViewer 单例注入。
 */
import { ref } from 'vue';
import type { BanShiTongConfig } from './useBanShiTong';

defineProps<{
  config: BanShiTongConfig;
  heroBgStyle: Record<string, string>;
  hotTags: string[];
  stats: Array<{ id: string; name: string; display: string }>;
  statsGridStyle: Record<string, string>;
  onSearch: (raw: string) => void;
  onHotTag: (tag: string) => void;
}>();

/** 搜索框本地输入状态（仅 Hero 区块使用） */
const searchKeyword = ref('');
</script>

<template>
  <section id="bst-top" class="bst-hero" :style="heroBgStyle">
    <div class="bst-container bst-hero-grid">
      <div class="bst-hero-copy">
        <h1 :style="{ color: config.sloganColor }">{{ config.slogan || '高效办成一件事' }}</h1>
        <p class="bst-hero-sub" :style="{ color: config.introColor }">{{ config.intro }}</p>
        <form class="bst-hero-search" @submit.prevent="onSearch(searchKeyword)">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            v-model="searchKeyword"
            type="text"
            :placeholder="config.searchPlaceholder"
            :style="{ color: config.searchInputColor, '--bst-ph': config.searchPlaceholderColor }"
          />
          <button class="bst-btn bst-btn-accent" type="submit">搜索</button>
        </form>
        <div class="bst-hero-tags">
          <b :style="{ color: config.hotTagsLabelColor }">{{ config.hotTagsLabel }}</b>
          <button
            v-for="tag in hotTags"
            :key="tag"
            type="button"
            class="bst-tag"
            :style="{ color: config.hotTagColor }"
            @click="onHotTag(tag)"
          >
            {{ tag }}
          </button>
        </div>
      </div>
      <div class="bst-hero-vis">
        <div class="bst-hero-card">
          <div class="bst-hc-head">
            <b>办事指南 · 热门服务</b>
            <span>更新于今日</span>
          </div>
          <div class="bst-hc-list">
            <div v-for="(tag, i) in hotTags" :key="tag" class="bst-hc-item">
              <span class="bst-hc-idx">{{ i + 1 }}</span>
              <span class="bst-hc-name">{{ tag }}</span>
              <span class="bst-hc-go">去办理 →</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- 动态数据（统计条）：与 hero 并列的根级区块。Vue3 原生支持多根 Fragment，此处有意保留 -->
  <!-- eslint-disable-next-line vue/no-multiple-template-root -->
  <section class="bst-stats">
    <div class="bst-container">
      <div class="bst-stats-grid" :style="statsGridStyle">
        <div v-for="item in stats" :key="item.id" class="bst-stat">
          <div class="bst-stat-num">{{ item.display }}</div>
          <div class="bst-stat-label">{{ item.name }}</div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bst-hero {
  color: #fff;
  padding: 64px 0 84px;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr);
  gap: 48px;
  align-items: center;
}
.bst-hero-copy h1 {
  margin: 0 0 14px;
  font-size: 40px;
  font-weight: 700;
  letter-spacing: 1px;
}
.bst-hero-sub {
  margin: 0 0 30px;
  max-width: 560px;
  font-size: 15px;
  line-height: 1.8;
}
.bst-hero-search {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 560px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
}
.bst-hero-search svg {
  flex-shrink: 0;
}
.bst-hero-search input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 15px;
}
.bst-hero-search input::placeholder {
  color: var(--bst-ph, rgba(255, 255, 255, 0.45));
}
.bst-hero-tags {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
  font-size: 13px;
}
.bst-tag {
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 999px;
  padding: 3px 12px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}
.bst-tag:hover {
  background: rgba(255, 255, 255, 0.18);
}
.bst-hero-vis {
  display: flex;
  justify-content: flex-end;
}
.bst-hero-card {
  width: 100%;
  max-width: 400px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(8px);
  padding: 18px 20px;
}
.bst-hc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 14px;
}
.bst-hc-head span {
  font-size: 12px;
  opacity: 0.7;
}
.bst-hc-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.12);
  font-size: 14px;
  cursor: default;
}
.bst-hc-item:last-child {
  border-bottom: none;
}
.bst-hc-idx {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}
.bst-hc-name {
  flex: 1;
}
.bst-hc-go {
  font-size: 12px;
  opacity: 0.85;
}

/* 统计条 */
.bst-stats {
  margin-top: -40px;
  position: relative;
  z-index: 2;
}
.bst-stats-grid {
  display: grid;
  gap: 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 16px;
  box-shadow: 0 8px 32px rgba(26, 27, 35, 0.08);
  padding: 26px 30px;
}
.bst-stat {
  text-align: center;
}
.bst-stat-num {
  font-size: 30px;
  font-weight: 800;
  color: #4a33b8;
  letter-spacing: 0.5px;
}
.bst-stat-label {
  margin-top: 6px;
  font-size: 13px;
  color: #5e6370;
}

@media (max-width: 960px) {
  .bst-hero-grid {
    grid-template-columns: 1fr;
  }
}
</style>
