<script setup lang="ts">
/**
 * 我的百科：我的文档（含草稿/归档）+ 我的收藏。
 *
 * 20261127-chenweihua：两个列表都走服务端分页（/wiki/article/mine、/wiki/article/favorites），
 * 前端不做本地过滤；删除/发布后就地刷新当前页，避免把用户弹回第一页。
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NPagination, NSpin, useDialog, useMessage } from 'naive-ui';
import {
  fetchDeleteWikiArticle,
  fetchPublishWikiArticle,
  fetchWikiMyArticles,
  fetchWikiMyFavorites
} from '@/service/api/wiki';
import { useAuth } from '@/hooks/business/auth';
import type { WikiArticleVO } from '@/types/api/wiki';
import WikiArticleItem from './components/WikiArticleItem.vue';
import { WIKI_ARTICLE_EDIT } from './shared';

defineOptions({ name: 'WikiMine' });

type TabKey = 'articles' | 'favorites';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const canWrite = hasAuth(WIKI_ARTICLE_EDIT);

const tab = ref<TabKey>('articles');
const rows = ref<WikiArticleVO[]>([]);
const total = ref(0);
const loading = ref(false);
const pageNum = ref(1);
const pageSize = 10;
const acting = ref(false);

onMounted(() => {
  load();
});

async function load() {
  loading.value = true;
  const result =
    tab.value === 'articles'
      ? await fetchWikiMyArticles(pageNum.value, pageSize)
      : await fetchWikiMyFavorites(pageNum.value, pageSize);
  loading.value = false;
  if (result.error) {
    message.error('列表加载失败');
    rows.value = [];
    total.value = 0;
    return;
  }
  rows.value = result.data.rows;
  total.value = result.data.total;
}

function switchTab(next: TabKey) {
  if (tab.value === next) return;
  tab.value = next;
  pageNum.value = 1;
  load();
}

function changePage(page: number) {
  pageNum.value = page;
  load();
}

function openArticle(id: string) {
  router.push(`/wiki/article/${id}`);
}

function editArticle(id: string) {
  router.push({ path: '/wiki/edit', query: { id } });
}

async function publish(id: string) {
  acting.value = true;
  const { error } = await fetchPublishWikiArticle(id);
  acting.value = false;
  if (error) {
    message.error(error.message || '发布失败');
    return;
  }
  message.success('已发布');
  load();
}

function confirmDelete(id: string, title: string) {
  dialog.warning({
    title: '删除文档',
    content: `确定删除《${title}》？`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      acting.value = true;
      const { error } = await fetchDeleteWikiArticle(id);
      acting.value = false;
      if (error) {
        message.error(error.message || '删除失败');
        return;
      }
      message.success('已删除');
      // 删掉当前页最后一条时回退一页，避免停在空白页
      if (rows.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
      load();
    }
  });
}
</script>

<template>
  <div class="wiki-page">
    <div class="wiki-head">
      <div class="wiki-crumb">
        <span class="wiki-crumb-link" @click="router.push('/wiki')">百科首页</span>
        <span>/</span>
        <span>我的百科</span>
      </div>
      <NButton v-if="canWrite" type="primary" @click="router.push('/wiki/edit')">新建文档</NButton>
    </div>

    <div class="wiki-tabs">
      <span class="wiki-tab" :class="{ active: tab === 'articles' }" @click="switchTab('articles')">我的文档</span>
      <span class="wiki-tab" :class="{ active: tab === 'favorites' }" @click="switchTab('favorites')">我的收藏</span>
    </div>

    <NSpin :show="loading">
      <NEmpty
        v-if="!loading && !rows.length"
        :description="tab === 'articles' ? '还没有写过文档' : '还没有收藏任何文档'"
        style="padding: 48px 0"
      />
      <div v-else class="wiki-list">
        <WikiArticleItem v-for="item in rows" :key="item.id" :article="item" show-space @open="openArticle">
          <template #actions>
            <NButton v-if="item.canEdit" size="tiny" secondary @click="editArticle(item.id)">编辑</NButton>
            <NButton
              v-if="item.canEdit && item.status === 'draft'"
              size="tiny"
              type="success"
              :disabled="acting"
              @click="publish(item.id)"
            >
              发布
            </NButton>
            <NButton
              v-if="item.canEdit"
              size="tiny"
              quaternary
              type="error"
              :disabled="acting"
              @click="confirmDelete(item.id, item.title)"
            >
              删除
            </NButton>
          </template>
        </WikiArticleItem>
      </div>
    </NSpin>

    <div v-if="total > pageSize" class="wiki-pager">
      <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="changePage" />
    </div>
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 40px;
  max-width: 1080px;
}

.wiki-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.wiki-crumb {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-crumb-link {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.wiki-tabs {
  display: flex;
  gap: 6px;
  margin: 14px 0 10px;
}

.wiki-tab {
  padding: 3px 12px;
  border-radius: 999px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.15s;
}

.wiki-tab:hover {
  color: rgb(var(--primary-color));
}

.wiki-tab.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-list {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.wiki-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
