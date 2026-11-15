<script setup lang="ts">
// 20261115-mavis：资讯动态页（行业动态 / 政策动态 / 平台公告列表，标签与关键词筛选）。
// 依赖：demo/procurement-home（portalNews 与 NEWS_TAG_LABEL）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/news。
// 约束：资讯为演示内容；筛选状态写进 URL query；配色走 --pv-*。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NEWS_TAG_LABEL, portalNews } from '../../demo/procurement-home';
import type { NewsTag } from '../../demo/procurement-home';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteNews' });

const route = useRoute();
const router = useRouter();

const TAG_OPTIONS = [
  { label: '全部', value: '' },
  ...(Object.keys(NEWS_TAG_LABEL) as NewsTag[]).map(t => ({ label: NEWS_TAG_LABEL[t], value: t }))
];

function parseTagQuery(val: unknown): NewsTag | '' {
  const found = TAG_OPTIONS.find(o => o.value === val);
  return found ? (found.value as NewsTag | '') : '';
}

const tag = ref<NewsTag | ''>(parseTagQuery(route.query.tag));
const keyword = ref(String(route.query.keyword ?? ''));

watch(
  () => route.query.tag,
  val => {
    tag.value = parseTagQuery(val);
  }
);

const filtered = computed(() => {
  const q = keyword.value.trim();
  return portalNews.filter(n => {
    if (tag.value && n.tag !== tag.value) return false;
    if (q && !`${n.title}${n.summary}`.includes(q)) return false;
    return true;
  });
});

function syncQuery(): void {
  const query: Record<string, string> = {};
  if (tag.value) query.tag = tag.value;
  const q = keyword.value.trim();
  if (q) query.keyword = q;
  router.replace({ path: '/procurement/news', query });
}

function onTagUpdate(v: unknown): void {
  tag.value = (v ?? '') as NewsTag | '';
  syncQuery();
}

function onKeywordUpdate(v: unknown): void {
  keyword.value = v as string;
}

const TAG_TYPE: Record<NewsTag, 'info' | 'success' | 'warning'> = {
  policy: 'info',
  platform: 'success',
  industry: 'warning'
};
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>资讯动态</h1>
        <p>政策动态、平台公告与行业观察</p>
      </header>

      <section class="filters">
        <NSelect
          :value="tag"
          :options="TAG_OPTIONS"
          placeholder="资讯分类"
          class="tag-select"
          @update:value="onTagUpdate"
        />
        <NInput
          :value="keyword"
          placeholder="搜索资讯标题与摘要"
          clearable
          @update:value="onKeywordUpdate"
          @keyup.enter="syncQuery"
        />
        <NButton type="primary" @click="syncQuery">查询</NButton>
      </section>

      <section class="list-wrap">
        <div v-if="filtered.length" class="list">
          <article v-for="n in filtered" :key="n.id" class="item">
            <div class="item-head">
              <NTag size="small" :bordered="false" :type="TAG_TYPE[n.tag]">{{ NEWS_TAG_LABEL[n.tag] }}</NTag>
              <span class="item-title">{{ n.title }}</span>
              <span class="item-date">{{ n.publishAt }}</span>
            </div>
            <p class="item-summary">{{ n.summary }}</p>
          </article>
        </div>
        <NEmpty v-else description="没有符合条件的资讯，换个筛选条件试试" class="empty" />
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.tag-select {
  flex: 0 1 180px;
}
.filters .n-input {
  flex: 1 1 240px;
  max-width: 360px;
}
.list-wrap {
  padding: 4px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.list {
  display: flex;
  flex-direction: column;
}
.item {
  padding: 14px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.item:last-child {
  border-bottom: 0;
}
.item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.item-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-date {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-faint);
  font-variant-numeric: tabular-nums;
}
.item-summary {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.empty {
  padding: 32px 0;
}
@media (max-width: 767px) {
  .filters .n-input,
  .tag-select {
    flex: 1 1 100%;
    max-width: none;
  }
}
</style>
