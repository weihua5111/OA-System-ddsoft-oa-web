<script setup lang="ts">
// 20261115-mavis：首页 Hero 区（左：标语 + 搜索 + 平台统计；右：轮播 + 公告/服务/资讯 tab 面板）。
// 20261115-chenweihua：右面板改「左轮播 + 右信息栏目」（参考 wecom notice-card，但为左右布局），
// 轮播数据取 portalSlides；原三组 tab 保留。
// 20261116-chenweihua：左右比例改 1:2（左 1/3、右 2/3）；会员服务面板（含招标/投标/专家入口）按需求
// 迁回中部侧栏（PqNoticeColumns 的 side-services），Hero 右侧只保留轮播 + 信息栏。
// 20261117-chenweihua：轮播与「通知公告」tab 改由「招采首页栏目配置」驱动（procurementHomeStore），
// 「平台服务/资讯动态」tab 与左栏统计保持固定。
// 依赖：procurementHomeStore（配置 + 文章）、api/carousel（轮播）、demo/procurement-home（portalNews/portalStats）。
// 被依赖：site/home.vue。
// 约束：只暴露公开字段与计数；配色走 --pv-*；tab 用受控 :value（仓库禁 v-model:xxx）。
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchCarouselById } from '@/service/api/carousel';
import { portalNews, portalStats } from '../../../demo/procurement-home';
import { articlesFor, loadProcurementHomeData, procurementConfig } from './procurementHomeStore';

defineOptions({ name: 'PqHeroPanel' });

const router = useRouter();
const keyword = ref('');
const heroTab = ref('notice');

// 20261117-chenweihua：轮播改为「招采首页栏目配置」选中的 /portal/portal/carousel 轮播，
// 每个轮播图映射成一帧（title=轮播名、subtitle=图片描述）；未配置时轮播区为空态。
interface HeroSlide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  link: string;
}

const slides = ref<HeroSlide[]>([]);
const slideIndex = ref(0);
let slideTimer: ReturnType<typeof setInterval> | null = null;

function startSlideTimer(): void {
  stopSlideTimer();
  if (slides.value.length <= 1) return;
  slideTimer = setInterval(() => {
    slideIndex.value = (slideIndex.value + 1) % slides.value.length;
  }, 5000);
}

function stopSlideTimer(): void {
  if (!slideTimer) return;
  clearInterval(slideTimer);
  slideTimer = null;
}

function slidePrev(): void {
  if (!slides.value.length) return;
  slideIndex.value = (slideIndex.value - 1 + slides.value.length) % slides.value.length;
}

function slideNext(): void {
  if (!slides.value.length) return;
  slideIndex.value = (slideIndex.value + 1) % slides.value.length;
}

/** 按配置轮播 ID 拉取轮播图并映射成 Hero 轮播帧 */
async function loadSlides(): Promise<void> {
  const carouselId = procurementConfig.value.carouselId;
  if (!carouselId) {
    slides.value = [];
    return;
  }
  try {
    const detail = await fetchCarouselById(carouselId);
    const title = detail.title || '';
    slides.value = (detail.images ?? [])
      .filter(img => img.imageUrl)
      .map((img, index) => ({
        id: String(img.id ?? index),
        image: img.imageUrl,
        title,
        subtitle: img.description || '',
        link: img.linkUrl || ''
      }));
    slideIndex.value = 0;
    startSlideTimer();
  } catch {
    slides.value = [];
  }
}

onMounted(() => {
  loadProcurementHomeData().then(loadSlides);
});
onUnmounted(stopSlideTimer);

/** 「更多」按当前栏目落到对应列表页 */
const moreLink = computed(() => {
  if (heroTab.value === 'news') return '/procurement/news';
  if (heroTab.value === 'service') return '/procurement/rules';
  return '/procurement/notices';
});

const headerNotices = computed(() =>
  articlesFor(procurementConfig.value.headerColumns)
    .slice(0, 6)
    .map(a => ({
      id: a.id,
      title: a.articleTitle || '',
      // 20261117-chenweihua：日期按需求展示完整年月日（YYYY-MM-DD）
      date: (a.createTime || '').slice(0, 10)
    }))
);
const latestNews = portalNews.slice(0, 5);

const stats = computed(() => {
  const s = portalStats();
  return [
    { label: '在办采购项目', value: s.projects, unit: '个' },
    { label: '已发布公告', value: s.publishedNotices, unit: '条' },
    { label: '在册供应商', value: s.suppliers, unit: '家' },
    { label: '结果公示', value: s.awards, unit: '项' }
  ];
});

const heroServices = [
  { label: '供应商注册', desc: '一次提交覆盖四类身份', link: '/procurement/register' },
  { label: '投标中心', desc: '报名、保证金与投标文件递交', link: '/procurement/workbench/bid' },
  { label: '专家工作台', desc: '评审任务、打分与回避声明', link: '/procurement/workbench/expert' },
  { label: '结果公示', desc: '中标候选人与异议受理', link: '/procurement/results' },
  { label: '制度与指南', desc: '办事流程与合规口径', link: '/procurement/rules' }
];

function onTabUpdate(value: string): void {
  heroTab.value = value;
}

function onKeywordUpdate(value: string): void {
  keyword.value = value;
}

function onSearch(): void {
  const q = keyword.value.trim();
  router.push({ path: '/procurement/notices', query: q ? { keyword: q } : {} });
}

function go(link: string): void {
  router.push(link);
}
</script>

<template>
  <section class="hero">
    <div class="hero-left">
      <div class="hero-eyebrow">阳光采购 · 统一门户</div>
      <h1 class="hero-title">
        高品质采购
        <br />
        <span class="hero-title-accent">高效率协同</span>
      </h1>
      <p class="hero-sub">构建线上线下数据信息一体化平台，公告、报名、投标、公示全流程在线办理</p>
      <div class="hero-search">
        <NInput
          :value="keyword"
          placeholder="搜索项目名称、公告编号或品类"
          clearable
          size="large"
          @update:value="onKeywordUpdate"
          @keyup.enter="onSearch"
        />
        <NButton type="primary" size="large" @click="onSearch">搜索</NButton>
      </div>
      <div class="hero-stats">
        <div v-for="s in stats" :key="s.label" class="stat">
          <div class="stat-value">
            {{ s.value }}
            <span class="stat-unit">{{ s.unit }}</span>
          </div>
          <div class="stat-label">{{ s.label }}</div>
        </div>
      </div>
    </div>

    <div class="hero-right">
      <!--
        20261115-chenweihua：左轮播 + 右信息栏目；轮播自动播放、hover 暂停，单帧隐藏箭头/指示点；
        图片加载失败回退主题色底，文字有底部渐变遮罩保证可读
      -->
      <div class="hero-main">
        <div class="hero-carousel" @mouseenter="stopSlideTimer" @mouseleave="startSlideTimer">
          <div v-if="!slides.length" class="hero-carousel-empty">未配置轮播</div>
          <div class="hero-carousel-track" :style="{ transform: `translateX(-${slideIndex * 100}%)` }">
            <div
              v-for="s in slides"
              :key="s.id"
              class="hero-slide"
              role="button"
              tabindex="0"
              :style="{
                backgroundImage: `linear-gradient(180deg, rgba(13, 17, 23, 0) 35%, rgba(13, 17, 23, 0.62) 100%), url('${s.image}')`
              }"
              @click="go(s.link)"
              @keydown.enter="go(s.link)"
            >
              <div class="hero-slide-text">
                <p class="hero-slide-title">{{ s.title }}</p>
                <p class="hero-slide-sub">{{ s.subtitle }}</p>
              </div>
            </div>
          </div>
          <template v-if="slides.length > 1">
            <button type="button" class="hero-arrow hero-prev" title="上一张" @click="slidePrev">
              <SvgIcon icon="mdi:chevron-left" />
            </button>
            <button type="button" class="hero-arrow hero-next" title="下一张" @click="slideNext">
              <SvgIcon icon="mdi:chevron-right" />
            </button>
            <div class="hero-dots">
              <span
                v-for="(s, i) in slides"
                :key="s.id"
                class="hero-dot"
                :class="{ active: i === slideIndex }"
                role="button"
                tabindex="0"
                @click="slideIndex = i"
                @keydown.enter="slideIndex = i"
              ></span>
            </div>
          </template>
        </div>

        <div class="hero-info">
          <div class="hero-tabs-row">
            <NTabs :value="heroTab" type="line" size="small" animated @update:value="onTabUpdate">
              <NTabPane name="notice" tab="通知公告">
                <div class="hero-list">
                  <template v-if="headerNotices.length">
                    <RouterLink
                      v-for="n in headerNotices"
                      :key="n.id"
                      :to="`/info/news/detail/${n.id}`"
                      class="hero-row"
                    >
                      <span class="hero-row-title">{{ n.title }}</span>
                      <span class="hero-row-date">{{ n.date }}</span>
                    </RouterLink>
                  </template>
                  <div v-else class="hero-empty">该栏目暂无已发布内容</div>
                </div>
              </NTabPane>
              <NTabPane name="service" tab="平台服务">
                <div class="hero-list">
                  <RouterLink v-for="s in heroServices" :key="s.label" :to="s.link" class="hero-row service">
                    <span class="hero-row-title">{{ s.label }}</span>
                    <span class="hero-row-desc">{{ s.desc }}</span>
                  </RouterLink>
                </div>
              </NTabPane>
              <NTabPane name="news" tab="资讯动态">
                <div class="hero-list">
                  <RouterLink v-for="n in latestNews" :key="n.id" to="/procurement/news" class="hero-row">
                    <span class="hero-row-title">{{ n.title }}</span>
                    <span class="hero-row-date">{{ n.publishAt.slice(0, 10) }}</span>
                  </RouterLink>
                </div>
              </NTabPane>
            </NTabs>
            <RouterLink :to="moreLink" class="hero-more">
              更多
              <SvgIcon icon="mdi:chevron-right" />
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
  display: grid;
  /* 20261116-chenweihua：按需求左 1/3、右 2/3 */
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: 16px;
  align-items: stretch;
}
.hero-left {
  padding: 24px;
  background: linear-gradient(160deg, var(--pv-primary-softer), var(--pv-surface) 58%);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
}
.hero-eyebrow {
  font-size: 12px;
  letter-spacing: 0.12em;
  color: var(--pv-primary);
  font-weight: 600;
}
.hero-title {
  margin: 10px 0 0;
  font-size: 30px;
  line-height: 1.3;
  font-weight: 700;
  color: var(--pv-text);
}
.hero-title-accent {
  color: var(--pv-primary);
}
.hero-sub {
  margin: 10px 0 18px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-muted);
  max-width: 420px;
}
.hero-search {
  display: flex;
  gap: 8px;
  max-width: 480px;
}
.hero-search .n-input {
  flex: 1 1 auto;
}
.hero-stats {
  margin-top: auto;
  padding-top: 20px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.stat-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.stat-unit {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
  margin-left: 2px;
}
.stat-label {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.hero-right {
  padding: 12px 16px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
}
/* 20261115-chenweihua：左轮播 + 右信息栏目；轮播高度随右栏拉伸，与 tab 列表底部对齐 */
.hero-main {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  gap: 12px;
  flex: 1;
  min-height: 0;
}
.hero-carousel {
  position: relative;
  min-height: 228px;
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.hero-carousel-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
  color: var(--pv-faint);
}
.hero-carousel-track {
  display: flex;
  height: 100%;
  transition: transform 0.4s ease;
}
.hero-slide {
  position: relative;
  flex: 0 0 100%;
  min-width: 100%;
  height: 100%;
  /* 图片加载失败时的兜底底色；底部渐变遮罩在内联 backgroundImage 里，保证白字可读 */
  background-color: var(--pv-primary);
  background-size: cover;
  background-position: center;
  cursor: pointer;
}
.hero-slide-text {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  /* 右侧留出指示点位置，避免文案与圆点重叠 */
  padding: 12px 40px 12px 14px;
}
.hero-slide-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hero-slide-sub {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.82);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
/* 箭头悬停才显示，避免常驻遮挡轮播内容 */
.hero-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: rgba(13, 17, 23, 0.35);
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.15s,
    background-color 0.15s;
}
.hero-carousel:hover .hero-arrow,
.hero-arrow:focus-visible {
  opacity: 1;
}
.hero-arrow:hover {
  background: rgba(13, 17, 23, 0.55);
}
.hero-prev {
  left: 8px;
}
.hero-next {
  right: 8px;
}
.hero-dots {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: flex;
  gap: 6px;
}
.hero-dot {
  width: 6px;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.45);
  cursor: pointer;
  transition:
    width 0.15s,
    background-color 0.15s;
}
.hero-dot.active {
  width: 14px;
  background: #fff;
}
.hero-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
/* NTabs 占满剩余宽度，「更多」靠 margin-left:auto 顶到 tab 行最右（同 wecom 口径） */
.hero-tabs-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.hero-tabs-row .n-tabs {
  flex: 1 1 auto;
  min-width: 0;
}
.hero-more {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
  padding-top: 6px;
  font-size: 12px;
  color: var(--pv-primary);
  text-decoration: none;
  white-space: nowrap;
}
.hero-more:hover {
  opacity: 0.8;
}
.hero-list {
  display: flex;
  flex-direction: column;
  min-height: 228px;
}
.hero-empty {
  flex: 1;
  display: grid;
  place-items: center;
  min-height: 160px;
  font-size: 12px;
  color: var(--pv-faint);
}
.hero-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  text-decoration: none;
  transition: background-color 0.15s;
}
.hero-row:last-child {
  border-bottom: 0;
}
.hero-row:hover {
  background: var(--pv-fill);
}
.hero-row-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hero-row:hover .hero-row-title {
  color: var(--pv-primary);
}
.hero-row-date {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.hero-row.service {
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}
.hero-row-desc {
  font-size: 12px;
  color: var(--pv-faint);
}
/* 20261116-chenweihua：左栏收窄为 1/3 后，中屏四列统计放不下，改两列 */
@media (max-width: 1100px) {
  .hero-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 900px) {
  .hero {
    grid-template-columns: 1fr;
  }
  .hero-title {
    font-size: 24px;
  }
}
@media (max-width: 767px) {
  .hero-left {
    padding: 16px;
  }
  .hero-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  /* 20261115-chenweihua：窄屏轮播与信息栏目改上下堆叠，轮播高度压低 */
  .hero-main {
    grid-template-columns: 1fr;
  }
  .hero-carousel {
    min-height: 160px;
  }
}
</style>
