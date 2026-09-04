<script setup lang="ts">
/**
 * 信息平台 - 我的页面
 * 路由：/info/my
 * 功能：tabs 切换「我的文章」/「我的收藏」，均支持分页加载与删除（我的文章）
 */
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { NTabPane, NTabs, NButton, NEmpty, NSpin, NTag } from 'naive-ui';

import { fetchInfoMyArticles, deleteInfoArticle } from '@/service/api/info/article';
import { fetchInfoCollections } from '@/service/api/info/interaction';
import InfoArticleCard from '@/components/Info/InfoArticleCard.vue';
import type { InfoArticle } from '@/service/api/info/types';
import { auditStatusMeta } from '@/utils/info';

defineOptions({ name: 'InfoMy' });

const router = useRouter();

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
    const res = await fetchInfoMyArticles('', myPage.value, pageSize);
    myList.value = reset ? res.list : [...myList.value, ...res.list];
    myTotal.value = res.total;
  } catch (error) {
    console.error('我的文章加载失败', error);
    window.$message.error('加载失败');
  } finally {
    myLoading.value = false;
  }
}

/** 加载我的收藏 */
async function loadCollect(reset = false) {
  if (reset) collectPage.value = 1;
  collectLoading.value = true;
  try {
    const res = await fetchInfoCollections(collectPage.value, pageSize);
    collectList.value = reset ? res.list : [...collectList.value, ...res.list];
    collectTotal.value = res.total;
  } catch (error) {
    console.error('收藏加载失败', error);
    window.$message.error('加载失败');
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
  try {
    await deleteInfoArticle(id);
    window.$message.success('删除成功');
    loadMy(true);
  } catch {
    window.$message.error('删除失败');
  }
}

/** 编辑跳转 */
function goEdit(id: string) {
  router.push(`/info/article/editor/${id}`);
}

onMounted(() => {
  loadMy(true);
});
</script>

<template>
  <div class="my-page">
    <n-tabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
      <n-tab-pane name="my" tab="我的文章">
        <n-spin :show="myLoading && myList.length === 0">
          <n-empty v-if="myList.length === 0 && !myLoading" description="还没有发布文章">
            <template #extra>
              <n-button type="primary" @click="router.push('/info/article/editor')">去发布</n-button>
            </template>
          </n-empty>
          <div v-else class="article-list">
            <div v-for="item in myList" :key="item.id" class="article-item">
              <InfoArticleCard :article="item" />
              <div class="item-actions">
                <n-tag
                  size="small"
                  :type="auditStatusMeta(item.auditStatus).type"
                >
                  {{ auditStatusMeta(item.auditStatus).text }}
                </n-tag>
                <n-button size="tiny" @click="goEdit(item.id)">编辑</n-button>
                <n-button size="tiny" type="error" secondary @click="handleDelete(item.id)">删除</n-button>
              </div>
            </div>
            <div v-if="myList.length < myTotal" class="load-more">
              <n-button :loading="myLoading" @click="handleLoadMore">加载更多</n-button>
            </div>
          </div>
        </n-spin>
      </n-tab-pane>

      <n-tab-pane name="collect" tab="我的收藏">
        <n-spin :show="collectLoading && collectList.length === 0">
          <n-empty v-if="collectList.length === 0 && !collectLoading" description="还没有收藏文章" />
          <div v-else class="article-list">
            <div v-for="item in collectList" :key="item.id" class="article-item">
              <InfoArticleCard :article="item" />
            </div>
            <div v-if="collectList.length < collectTotal" class="load-more">
              <n-button :loading="collectLoading" @click="handleLoadMore">加载更多</n-button>
            </div>
          </div>
        </n-spin>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<style scoped>
.my-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px;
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
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
</style>