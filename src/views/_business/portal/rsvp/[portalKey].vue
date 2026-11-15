<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 门户入口页 /portal/:portalKey：免登录。
 * 按 PortalConfig.layoutBlocks 动态渲染首页区块（hero/banner/notice/quickEntries/serviceList），
 * 同一套代码呈现 5 个不同形态的门户。
 *
 * 依赖：portal store、service 目录接口
 * 约束：页面零业务文案，全部走 usePortalText；换肤只走 CSS 变量。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchServiceCatalog } from '@/service/api/reservation';
import { usePortalConfig, usePortalText } from '@/hooks/reservation';

const route = useRoute();
const router = useRouter();
const { config, siteName, loadPortalConfig, applyPortalTheme } = usePortalConfig();
const { t } = usePortalText();

const services = ref<Api.Reservation.ServiceCatalogItem[]>([]);

// portalKey 支持路由参数与 query 双通道（动态路由生成失败时可降级 query 传入）
const portalKey = computed(() => (route.params.portalKey as string) || (route.query.portalKey as string) || 'booking');

onMounted(async () => {
  await loadPortalConfig(portalKey.value);
  applyPortalTheme();
  const res = await fetchServiceCatalog({ pageNum: 1, pageSize: 8, bizForm: config.value?.bizForm });
  services.value = res.data?.rows ?? [];
});

watch(portalKey, async key => {
  await loadPortalConfig(key);
  applyPortalTheme();
});

/** layoutBlocks 按 enabled + order 排序后的渲染队列 */
const blocks = computed(() => {
  const list = config.value?.layoutBlocks ?? [];
  return [...list].filter(b => b.enabled).sort((a, b) => a.order - b.order);
});

const entries = computed(() => config.value?.quickEntries ?? []);
const banners = computed(() => config.value?.bannerUrls ?? []);
</script>

<template>
  <div class="rsv-portal">
    <!-- 顶栏：LOGO + 站点名（品牌全配置） -->
    <header class="rsv-portal__header">
      <img v-if="config?.logoUrl" :src="config.logoUrl" alt="logo" class="rsv-portal__logo" />
      <div class="rsv-portal__brand">
        <strong>{{ siteName }}</strong>
        <span v-if="config?.siteSubtitle">{{ config.siteSubtitle }}</span>
      </div>
      <nav class="rsv-portal__nav">
        <span>{{ t('nav', 'home') }}</span>
        <span>{{ t('nav', 'services') }}</span>
        <span>{{ t('nav', 'my') }}</span>
      </nav>
    </header>

    <main class="rsv-portal__main">
      <template v-for="b in blocks">
        <!-- 首屏 hero：标题/副标题 + 快捷入口，底纹仅此一处且极淡 -->
        <section v-if="b.type === 'hero'" :key="b.type" class="rsv-portal__hero">
          <h1>{{ config?.heroTitle || siteName }}</h1>
          <p v-if="config?.heroSubtitle">{{ config.heroSubtitle }}</p>
          <div class="rsv-portal__entries">
            <button
              v-for="e in entries"
              :key="e.route"
              type="button"
              class="rsv-portal__entry"
              @click="router.push(e.route)"
            >
              <span class="rsv-portal__entry-icon">{{ e.icon }}</span>
              <span>{{ e.title || t('action', 'book') }}</span>
            </button>
          </div>
        </section>

        <!-- 轮播 banner -->
        <section v-else-if="b.type === 'banner' && banners.length" :key="b.type" class="rsv-portal__banner">
          <img v-for="u in banners" :key="u" :src="u" alt="banner" />
        </section>

        <!-- 公告条 -->
        <section v-else-if="b.type === 'notice' && config?.noticeText" :key="b.type" class="rsv-portal__notice">
          {{ config.noticeText }}
        </section>

        <!-- 服务列表 -->
        <section v-else-if="b.type === 'serviceList'" :key="b.type" class="rsv-portal__services">
          <h2>{{ t('nav', 'services') }}</h2>
          <div class="rsv-portal__cards">
            <button
              v-for="s in services"
              :key="s.id"
              type="button"
              class="rsv-portal__card"
              @click="router.push(`/reservation/detail?serviceId=${s.id}`)"
            >
              <img v-if="s.coverUrl" :src="s.coverUrl" alt="" class="rsv-portal__cover" />
              <strong>{{ s.name }}</strong>
              <span>{{ s.summary || s.sceneName }}</span>
            </button>
          </div>
        </section>
      </template>
    </main>

    <footer class="rsv-portal__footer">{{ siteName }}</footer>
  </div>
</template>

<style scoped>
.rsv-portal {
  min-height: 100vh;
  background: #f6f8fb;
  color: var(--rsv-text, #0f172a);
  font-family: inherit;
}
.rsv-portal__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 32px;
  background: var(--surface-bg-color);
  border-bottom: 1px solid var(--rsv-border, #e8ecf2);
}
.rsv-portal__logo {
  height: 32px;
  width: auto;
}
.rsv-portal__brand {
  display: flex;
  flex-direction: column;
}
.rsv-portal__brand strong {
  font-size: 16px;
}
.rsv-portal__brand span {
  font-size: 12px;
  color: var(--text-3);
}
.rsv-portal__nav {
  margin-left: auto;
  display: flex;
  gap: 24px;
  font-size: 14px;
  color: #334155;
}
.rsv-portal__nav span {
  cursor: pointer;
}
.rsv-portal__main {
  max-width: 1080px;
  margin: 0 auto;
  padding: 24px 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.rsv-portal__hero {
  /* 门户页首屏唯一允许的底纹，透明度 <= 0.04 */
  background-image:
    linear-gradient(var(--rsv-border, #e8ecf2) 1px, transparent 1px),
    linear-gradient(90deg, var(--rsv-border, #e8ecf2) 1px, transparent 1px);
  background-size: 48px 48px;
  opacity: 1;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: var(--rsv-radius, 8px);
  background-color: var(--surface-bg-color);
  padding: 48px 40px;
}
.rsv-portal__hero h1 {
  font-size: 28px;
  margin: 0 0 8px;
}
.rsv-portal__hero p {
  color: var(--text-3);
  margin: 0 0 24px;
}
.rsv-portal__entries {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.rsv-portal__entry {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: var(--rsv-radius, 8px);
  background: var(--surface-bg-color);
  color: var(--rsv-text, #0f172a);
  cursor: pointer;
  font-size: 14px;
}
.rsv-portal__entry:hover {
  border-color: var(--rsv-primary, #0ea5e9);
  color: var(--rsv-primary, #0ea5e9);
}
.rsv-portal__banner {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 12px;
}
.rsv-portal__banner img {
  width: 100%;
  height: 140px;
  object-fit: cover;
  border-radius: var(--rsv-radius, 8px);
  border: 1px solid var(--rsv-border, #e8ecf2);
}
.rsv-portal__notice {
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  border-radius: var(--rsv-radius, 8px);
  padding: 10px 16px;
  font-size: 13px;
}
.rsv-portal__services h2 {
  font-size: 18px;
  margin: 0 0 12px;
}
.rsv-portal__cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
.rsv-portal__card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 14px;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: var(--rsv-radius, 8px);
  background: var(--surface-bg-color);
  cursor: pointer;
  text-align: left;
}
.rsv-portal__card:hover {
  border-color: var(--rsv-primary, #0ea5e9);
}
.rsv-portal__cover {
  width: 100%;
  height: 96px;
  object-fit: cover;
  border-radius: calc(var(--rsv-radius, 8px) - 2px);
}
.rsv-portal__card strong {
  font-size: 14px;
}
.rsv-portal__card span {
  font-size: 12px;
  color: var(--text-3);
}
.rsv-portal__footer {
  text-align: center;
  color: var(--text-3);
  font-size: 12px;
  padding: 24px;
}
</style>
