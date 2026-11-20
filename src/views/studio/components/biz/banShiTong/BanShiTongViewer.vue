<script setup lang="ts">
/**
 * 20261006-chenweihua
 * BanShiTongViewer — 办事通（Studio 重写版，单一职责拆分后主组件）。
 * 职责：仅负责「根容器布局 + 中部三个展示区块（主题分类/高频事项/集成办）组装」，
 * 顶栏/Hero/统计条/进度查询/页脚已拆分为独立子组件，全部逻辑收敛在 useBanShiTong。
 * 相对拆分前 1308 行单文件，本组件 ≤400 行，各子文件职责单一、无冗余。
 */
import { onMounted } from 'vue';
import { type BanShiTongConfig, useBanShiTong } from './useBanShiTong';
import BstNavBar from './BstNavBar.vue';
import BstHero from './BstHero.vue';
import BstHotCards from './BstHotCards.vue';
import BstTrackBar from './BstTrackBar.vue';
import BstFooter from './BstFooter.vue';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = withDefaults(
  defineProps<{
    config?: Partial<BanShiTongConfig>;
    width: number;
    height: number;
    interactive?: boolean;
  }>(),
  { config: () => ({}), interactive: false }
);

const {
  cfg,
  namePrefix,
  nameAccent,
  heroBgStyle,
  displayHotTags,
  displayThemes,
  displayHotCards,
  displayIntegrated,
  displayStats,
  statsGridStyle,
  loadStats,
  scrollTo,
  onDemo,
  onHotMattersMore,
  onFooterLink,
  onSearch,
  onHotTag,
  onTrack
  // eslint-disable-next-line vue/no-setup-props-reactivity-loss -- config 为对象引用、interactive 为布尔，composable 内闭包读取不产生响应性丢失
} = useBanShiTong({ config: props.config, interactive: props.interactive });

onMounted(() => {
  loadStats();
});
</script>

<template>
  <div
    class="bst-root"
    :class="{ 'bst-interactive': interactive }"
    :style="{
      width: width + 'px',
      height: height + 'px',
      '--bst-content-bg': cfg.contentBackground || '#FAF9F6'
    }"
  >
    <div class="bst-scroll">
      <!-- 顶栏 -->
      <BstNavBar
        :config="cfg"
        :name-prefix="namePrefix"
        :name-accent="nameAccent"
        :on-scroll-to="scrollTo"
        :on-demo="onDemo"
      />

      <!-- Hero + 动态统计条 -->
      <BstHero
        :config="cfg"
        :hero-bg-style="heroBgStyle"
        :hot-tags="displayHotTags"
        :stats="displayStats"
        :stats-grid-style="statsGridStyle"
        :on-search="onSearch"
        :on-hot-tag="onHotTag"
      />

      <!-- 主题分类 -->
      <section id="bst-categories" class="bst-section">
        <div class="bst-container">
          <div class="bst-sec-head">
            <span class="bst-sec-tag" :style="{ color: cfg.themeCategory.tagColor }">{{ cfg.themeCategory.tag }}</span>
            <h2 class="bst-sec-title" :style="{ color: cfg.themeCategory.titleColor }">
              {{ cfg.themeCategory.title }}
            </h2>
            <p class="bst-sec-sub" :style="{ color: cfg.themeCategory.introColor }">{{ cfg.themeCategory.intro }}</p>
          </div>
          <div class="bst-cats">
            <button
              v-for="cat in displayThemes"
              :key="cat.title"
              type="button"
              class="bst-cat"
              @click="onDemo(cat.title)"
            >
              <!-- icon 来自内部静态 mock，无用户输入，无需消毒 -->
              <!-- eslint-disable-next-line vue/no-v-html -->
              <div class="bst-cat-icon" v-html="sanitizeRichTextHtml(cat.icon)" />
              <h3>{{ cat.title }}</h3>
              <p>{{ cat.desc }}</p>
              <span v-if="cat.count" class="bst-count">{{ cat.count }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 高频事项 -->
      <BstHotCards :config="cfg" :cards="displayHotCards" :on-hot-matters-more="onHotMattersMore" :on-demo="onDemo" />

      <!-- 集成办 -->
      <section id="bst-things" class="bst-section">
        <div class="bst-container">
          <div class="bst-sec-head">
            <span class="bst-sec-tag" :style="{ color: cfg.integrated.tagColor }">{{ cfg.integrated.tag }}</span>
            <h2 class="bst-sec-title" :style="{ color: cfg.integrated.titleColor }">{{ cfg.integrated.title }}</h2>
            <p class="bst-sec-sub" :style="{ color: cfg.integrated.introColor }">{{ cfg.integrated.intro }}</p>
          </div>
          <div class="bst-things">
            <button
              v-for="item in displayIntegrated"
              :key="item.title"
              type="button"
              class="bst-thing"
              @click="onDemo(item.title)"
            >
              <span class="bst-th-tag">一件事集成办</span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.desc }}</p>
              <div class="bst-th-foot">{{ item.foot }}</div>
            </button>
          </div>
        </div>
      </section>

      <!-- 办件进度查询 -->
      <BstTrackBar :config="cfg" :hidden="!cfg.showFooter" :on-track="onTrack" :on-demo="onDemo" />

      <!-- 页脚 -->
      <BstFooter
        v-if="cfg.showFooter"
        :config="cfg"
        :name-prefix="namePrefix"
        :name-accent="nameAccent"
        :on-footer-link="onFooterLink"
      />
    </div>
  </div>
</template>

<style scoped>
.bst-root {
  overflow: hidden;
  background: var(--bst-content-bg, #faf9f6);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #1a1b23;
}
.bst-scroll {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}

/* 区块通用 */
.bst-section {
  padding: 60px 0 0;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-sec-head {
  text-align: center;
  margin-bottom: 36px;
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
.bst-sec-head-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 30px;
}
.bst-sec-head-inline {
  text-align: left;
  margin-bottom: 0;
}
.bst-sec-head-inline .bst-sec-sub {
  margin: 10px 0 0;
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

/* 主题分类 */
.bst-cats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}
.bst-cat {
  position: relative;
  display: block;
  text-align: left;
  padding: 22px 20px;
  border: 1px solid #ececf1;
  border-radius: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  transition:
    box-shadow 0.2s,
    transform 0.2s;
  cursor: pointer;
}
.bst-cat:hover {
  box-shadow: 0 10px 28px rgba(26, 27, 35, 0.08);
  transform: translateY(-2px);
}
.bst-cat-icon {
  display: flex;
  align-items: center;
}
.bst-cat h3 {
  margin: 14px 0 6px;
  font-size: 17px;
  font-weight: 700;
  color: #1a1b23;
}
.bst-cat p {
  margin: 0;
  font-size: 13px;
  line-height: 1.6;
  color: #5e6370;
}
.bst-count {
  position: absolute;
  top: 16px;
  right: 16px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #f3f1fa;
  color: #4a33b8;
  font-size: 12px;
  font-weight: 600;
}

/* 集成办 */
.bst-things {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.bst-thing {
  position: relative;
  text-align: left;
  padding: 22px;
  border: 1px solid #ececf1;
  border-radius: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  transition:
    box-shadow 0.2s,
    transform 0.2s;
}
.bst-thing:hover {
  box-shadow: 0 10px 28px rgba(26, 27, 35, 0.08);
  transform: translateY(-2px);
}
.bst-th-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 999px;
  background: #f3f1fa;
  color: #4a33b8;
  font-size: 12px;
  font-weight: 600;
}
.bst-thing h3 {
  margin: 12px 0 8px;
  font-size: 17px;
  font-weight: 700;
  color: #1a1b23;
}
.bst-thing p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: #5e6370;
}
.bst-th-foot {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #ececf1;
  font-size: 12px;
  color: #969ba8;
}

@media (max-width: 960px) {
  .bst-cats,
  .bst-things {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
