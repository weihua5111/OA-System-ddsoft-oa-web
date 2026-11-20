<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事通高频事项区块：单一职责 —— 头部信息 + 「查看全部」入口 + 高频事项卡片网格。
 * 状态与动作由父级 BanShiTongViewer 单例注入。
 */
import type { BanShiTongConfig } from './useBanShiTong';

defineProps<{
  config: BanShiTongConfig;
  cards: Array<{
    title: string;
    tag: string;
    provider: string;
    rate: string;
    price: string;
    priceHint: string;
    bg: string;
  }>;
  onHotMattersMore: () => void;
  onDemo: (msg: string) => void;
}>();
</script>

<template>
  <section id="bst-hot" class="bst-section bst-featured">
    <div class="bst-container">
      <div class="bst-sec-head-row">
        <div class="bst-sec-head bst-sec-head-inline">
          <span class="bst-sec-tag" :style="{ color: config.hotMatters.tagColor }">{{ config.hotMatters.tag }}</span>
          <h2 class="bst-sec-title" :style="{ color: config.hotMatters.titleColor }">{{ config.hotMatters.title }}</h2>
          <p class="bst-sec-sub" :style="{ color: config.hotMatters.introColor }">{{ config.hotMatters.intro }}</p>
        </div>
        <button
          type="button"
          class="bst-sec-more"
          :style="{ color: config.hotMattersMoreColor }"
          @click="onHotMattersMore"
        >
          {{ config.hotMattersMoreText || '查看全部事项' }}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="4" y1="12" x2="20" y2="12" />
            <polyline points="13 5 20 12 13 19" />
          </svg>
        </button>
      </div>
      <div class="bst-cards">
        <article v-for="card in cards" :key="card.title" class="bst-card" @click="onDemo(card.title)">
          <div class="bst-card-img" :style="{ background: card.bg }">
            <span class="bst-card-tag">{{ card.tag }}</span>
          </div>
          <div class="bst-card-body">
            <h3 class="bst-card-title">{{ card.title }}</h3>
            <div class="bst-card-provider">
              <span class="bst-p-name">{{ card.provider }}</span>
              <span class="bst-p-rate">{{ card.rate }}</span>
            </div>
            <div class="bst-card-foot">
              <div class="bst-card-price">
                {{ card.price }}
                <small>{{ card.priceHint }}</small>
              </div>
              <span class="bst-card-arrow" aria-hidden="true">↗</span>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bst-section {
  padding: 60px 0 0;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-sec-head-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 30px;
}
.bst-sec-head {
  text-align: center;
  margin-bottom: 36px;
}
.bst-sec-head-inline {
  text-align: left;
  margin-bottom: 0;
}
.bst-sec-head-inline .bst-sec-sub {
  margin: 10px 0 0;
}
.bst-sec-tag {
  display: inline-block;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 2px;
}
.bst-sec-title {
  margin: 8px 0 0;
  font-size: 30px;
  font-weight: 700;
  color: #1a1b23;
}
.bst-sec-sub {
  margin: 12px auto 0;
  max-width: 640px;
  font-size: 14px;
  line-height: 1.7;
  color: #5e6370;
}
.bst-sec-more {
  display: flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  font-size: 14px;
  cursor: pointer;
  flex-shrink: 0;
}

/* 高频事项 */
.bst-featured {
  padding-top: 56px;
}
.bst-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.bst-card {
  display: flex;
  flex-direction: column;
  border: 1px solid #ececf1;
  border-radius: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  cursor: pointer;
  transition:
    box-shadow 0.2s,
    transform 0.2s;
}
.bst-card:hover {
  box-shadow: 0 10px 28px rgba(26, 27, 35, 0.08);
  transform: translateY(-2px);
}
.bst-card-img {
  position: relative;
  height: 68px;
}
.bst-card-tag {
  position: absolute;
  top: 12px;
  left: 14px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: #4a33b8;
  font-size: 12px;
  font-weight: 600;
}
.bst-card-body {
  padding: 14px 16px 16px;
}
.bst-card-title {
  margin: 0 0 10px;
  font-size: 16px;
  font-weight: 700;
  color: #1a1b23;
}
.bst-card-provider {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #5e6370;
}
.bst-p-rate {
  color: #9aa0ac;
}
.bst-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #ececf1;
}
.bst-card-price {
  font-size: 20px;
  font-weight: 800;
  color: #181c24;
}
.bst-card-price small {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: #969ba8;
}
.bst-card-arrow {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f3f1fa;
  color: #4a33b8;
  font-size: 14px;
}

@media (max-width: 960px) {
  .bst-cards {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
