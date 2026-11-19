<script setup lang="ts">
/**
 * 信息平台 - 我的页面
 * 路由：/info/my
 * 功能：tabs 切换「我的文章」/「我的收藏」，均支持分页加载与删除（我的文章）
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { deleteInfoArticle, fetchInfoMyArticles } from '@/service/api/info/article';
import { fetchInfoCollections } from '@/service/api/info/interaction';
import type { InfoArticle } from '@/service/api/info/types';
import { auditStatusMeta, requestErrorText, settleRequest } from '@/utils/info';
import InfoArticleCard from '@/components/Info/InfoArticleCard.vue';

defineOptions({ name: 'InfoMy' });

const router = useRouter();
const message = useMessage();

/** 当前 tab：my=我的文章 collect=我的收藏 */
const activeTab = ref('my');

/** 我的文章列表 */
const myList = ref<InfoArticle[]>([]);
const myTotal = ref(0);
const myPage = ref(1);
const myLoading = ref(false);

/** 我的收藏列表 */
const collectList = ref<InfoArticle[]>([]);
const collectTotal = ref(0);
const collectPage = ref(1);
const collectLoading = ref(false);

const pageSize = 20;

/** 加载我的文章 */
async function loadMy(reset = false) {
  if (reset) myPage.value = 1;
  myLoading.value = true;
  try {
    const { data } = await fetchInfoMyArticles('', myPage.value, pageSize);
    const rows = data?.list ?? [];
    myList.value = reset ? rows : [...myList.value, ...rows];
    myTotal.value = Number(data?.total) || 0;
  } catch (error) {
    console.error('我的文章加载失败', error);
    message.error('加载失败');
  } finally {
    myLoading.value = false;
  }
}

/** 加载我的收藏 */
async function loadCollect(reset = false) {
  if (reset) collectPage.value = 1;
  collectLoading.value = true;
  try {
    const { data } = await fetchInfoCollections(collectPage.value, pageSize);
    const rows = data?.list ?? [];
    collectList.value = reset ? rows : [...collectList.value, ...rows];
    collectTotal.value = Number(data?.total) || 0;
  } catch (error) {
    console.error('收藏加载失败', error);
    message.error('加载失败');
  } finally {
    collectLoading.value = false;
  }
}

/** tab 切换：首次进入对应 tab 时加载数据 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  if (tab === 'my' && myTotal.value === 0 && myList.value.length === 0) {
    loadMy(true);
  } else if (tab === 'collect' && collectTotal.value === 0 && collectList.value.length === 0) {
    loadCollect(true);
  }
}

/** 触底加载更多 */
function handleLoadMore() {
  if (activeTab.value === 'my') {
    if (myLoading.value || myList.value.length >= myTotal.value) return;
    myPage.value += 1;
    loadMy();
  } else {
    if (collectLoading.value || collectList.value.length >= collectTotal.value) return;
    collectPage.value += 1;
    loadCollect();
  }
}

/** 删除我的文章 */
async function handleDelete(id: string) {
  const result = await settleRequest(() => deleteInfoArticle(id));
  if (!result.ok) {
    message.error(requestErrorText(result.error, '删除失败'));
    return;
  }
  message.success('删除成功');
  loadMy(true);
}

/** 编辑跳转 */
function goEdit(id: string) {
  router.push(`/info/news/publish?id=${id}`);
}

onMounted(() => {
  loadMy(true);
});
</script>

<template>
  <div class="my-page">
    <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
      <NTabPane name="my" tab="我的文章">
        <NSpin :show="myLoading && myList.length === 0">
          <NEmpty v-if="myList.length === 0 && !myLoading" description="还没有发布文章">
            <template #extra>
              <NButton type="primary" @click="router.push('/info/news/publish')">去发布</NButton>
            </template>
          </NEmpty>
          <div v-else class="article-list">
            <div v-for="item in myList" :key="item.id" class="article-item">
              <InfoArticleCard :article="item" />
              <div class="item-actions">
                <NTag size="small" :type="auditStatusMeta(item.auditStatus).type">
                  {{ auditStatusMeta(item.auditStatus).text }}
                </NTag>
                <NButton size="tiny" @click="goEdit(item.id)">编辑</NButton>
                <NButton size="tiny" type="error" secondary @click="handleDelete(item.id)">删除</NButton>
              </div>
            </div>
            <div v-if="myList.length < myTotal" class="load-more">
              <NButton :loading="myLoading" @click="handleLoadMore">加载更多</NButton>
            </div>
          </div>
        </NSpin>
      </NTabPane>

      <NTabPane name="collect" tab="我的收藏">
        <NSpin :show="collectLoading && collectList.length === 0">
          <NEmpty v-if="collectList.length === 0 && !collectLoading" description="还没有收藏文章" />
          <div v-else class="article-list">
            <div v-for="item in collectList" :key="item.id" class="article-item">
              <InfoArticleCard :article="item" />
            </div>
            <div v-if="collectList.length < collectTotal" class="load-more">
              <NButton :loading="collectLoading" @click="handleLoadMore">加载更多</NButton>
            </div>
          </div>
        </NSpin>
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped>
.my-page {
  max-width: 960px;
  margin: 0 auto;
  /* 20261119-chenweihua：外层容器已有内边距，这里再留 24px/16px 会双层留白，故去掉自身四周内边距 */
  padding: 0;
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.article-item {
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 16px;
  /* 20261119-chenweihua：标题 + 摘要 + 操作区排成一行。
     卡片占满剩余宽度，操作区靠右且与卡片首行对齐（flex-start），不再另起一行。 */
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

/* 20261119-chenweihua：以下深度选择器只作用于本页列表内的文章卡片，
   不改 InfoArticleCard 组件本身（信息门户/社区等页面仍用原来的竖排卡片）。
   卡片外壳（边框/底色/内边距/外边距）交给外层 .article-item，避免出现"卡片套卡片"的双层框。 */
.article-item :deep(.info-article-card) {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
  padding: 0;
  border: none;
  background: transparent;
}

.article-item :deep(.info-article-card:hover) {
  box-shadow: none;
}

/* 无图卡片：标题与摘要并排，作者/时间/统计整行换到第二行 */
.article-item :deep(.layout-none) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 12px;
}

.article-item :deep(.card-header) {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 40%;
}

/* 摘要由两行截断改为单行省略，才能和标题同处一行 */
.article-item :deep(.article-summary) {
  flex: 1 1 120px;
  min-width: 0;
  margin: 0;
  display: block;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.article-item :deep(.card-footer) {
  flex: 0 0 100%;
  margin-top: 6px;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 与卡片首行同行，故不再需要顶部间距；宽度固定不被长标题挤压 */
  flex-shrink: 0;
  margin-top: 0;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
</style>
