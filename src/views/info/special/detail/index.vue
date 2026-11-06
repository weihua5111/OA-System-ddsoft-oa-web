<script setup lang="ts">
/**
 * 信息平台 - 专题详情页
 * 路由：/info/special/detail/:id
 * 功能：专题头部展示 + 该专题下文章列表（分页加载）
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NSpin, useMessage } from 'naive-ui';
import { fetchInfoSpecialDetail } from '@/service/api/info/special';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import type { InfoArticle, InfoSpecial } from '@/service/api/info/types';
import { resolveMediaUrl } from '@/utils/info';
import InfoArticleCard from '@/components/Info/InfoArticleCard.vue';

defineOptions({ name: 'InfoSpecialDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const specialId = computed(() => String(route.params.id || ''));

const special = ref<InfoSpecial | null>(null);
const articleList = ref<InfoArticle[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(true);
const listLoading = ref(false);

/** 专题头图 */
const headerBg = computed(() =>
  resolveMediaUrl(special.value?.titleBackgroundImageUrl || special.value?.coverImageUrl || '')
);

/** 加载专题信息与文章列表 */
async function loadSpecial() {
  loading.value = true;
  try {
    special.value = (await fetchInfoSpecialDetail(specialId.value)).data;
  } catch (error) {
    console.error('专题加载失败', error);
    message.error('专题加载失败');
  } finally {
    loading.value = false;
  }
}

async function loadArticles(reset = false) {
  if (reset) page.value = 1;
  listLoading.value = true;
  try {
    const { data } = await fetchInfoArticlePage({
      special: specialId.value,
      queryType: 'portal',
      pageNo: page.value,
      pageSize
    });
    const rows = data?.list ?? [];
    articleList.value = reset ? rows : [...articleList.value, ...rows];
    total.value = Number(data?.total) || 0;
  } catch (error) {
    console.error('专题文章加载失败', error);
    message.error('文章加载失败');
  } finally {
    listLoading.value = false;
  }
}

/** 触底加载更多 */
function handleLoadMore() {
  if (listLoading.value || articleList.value.length >= total.value) return;
  page.value += 1;
  loadArticles();
}

onMounted(async () => {
  await loadSpecial();
  loadArticles(true);
});
</script>

<template>
  <div class="special-detail-page">
    <NSpin :show="loading">
      <template v-if="special">
        <!-- 专题头 -->
        <div class="special-header" :style="headerBg ? { backgroundImage: `url(${headerBg})` } : undefined">
          <div class="header-overlay" />
          <div class="header-content">
            <h1 class="special-name">{{ special.specialName }}</h1>
            <p v-if="special.description" class="special-desc">{{ special.description }}</p>
          </div>
        </div>

        <!-- 文章列表 -->
        <div class="article-panel">
          <div class="panel-title">专题文章（{{ total }}）</div>
          <NSpin :show="listLoading && articleList.length === 0">
            <NEmpty v-if="articleList.length === 0 && !listLoading" description="该专题暂无文章" />
            <div v-else class="article-list">
              <InfoArticleCard v-for="item in articleList" :key="item.id" :article="item" />
              <div v-if="articleList.length < total" class="load-more">
                <NButton :loading="listLoading" @click="handleLoadMore">加载更多</NButton>
              </div>
            </div>
          </NSpin>
        </div>
      </template>
      <NEmpty v-else-if="!loading" description="专题不存在">
        <template #extra>
          <NButton @click="router.push('/info/special')">返回专题列表</NButton>
        </template>
      </NEmpty>
    </NSpin>
  </div>
</template>

<style scoped>
.special-detail-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px;
}

.special-header {
  height: 180px;
  background-size: cover;
  background-position: center;
  border-radius: 12px;
  position: relative;
  overflow: hidden;
  margin-bottom: 20px;
}

.header-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.65), rgba(0, 0, 0, 0.1));
}

.header-content {
  position: absolute;
  left: 24px;
  bottom: 20px;
  right: 24px;
  color: #fff;
}

.special-name {
  font-size: 24px;
  font-weight: 700;
  margin: 0 0 6px;
}

.special-desc {
  font-size: 13px;
  opacity: 0.9;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.article-panel {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 14px;
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
</style>
