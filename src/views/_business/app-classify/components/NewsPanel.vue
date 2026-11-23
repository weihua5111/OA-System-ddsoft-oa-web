<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NEmpty, NScrollbar, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    tabList: TabItem[];
    col?: number;
    maxHeight?: string;
    columnType?: string;
  }>(),
  {
    tabList: () => [],
    col: 24,
    maxHeight: '400px',
    columnType: ''
  }
);

const emit = defineEmits<{
  (e: 'newsClick', item: NewsItem): void;
}>();

defineOptions({
  name: 'NewsPanel'
});

interface NewsItem {
  id: string | number;
  title: string;
  content: string;
  publishDate: string;
  publisher?: string;
  important?: boolean;
}

interface TabItem {
  id: string | number;
  name: string;
  newsList?: NewsItem[];
}

const message = useMessage();
const loading = ref(false);
const activeTab = ref<string | number>('');
const newsData = ref<NewsItem[]>([]);

const currentTabData = computed(() => {
  if (!activeTab.value && props.tabList.length > 0) {
    return props.tabList[0];
  }
  return props.tabList.find(tab => tab.id === activeTab.value) || props.tabList[0];
});

// 如果有传入newsList则直接使用，否则尝试获取
const displayNewsList = computed(() => {
  if (currentTabData.value?.newsList?.length) {
    return currentTabData.value.newsList;
  }
  return newsData.value;
});

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

function handleNewsClick(item: NewsItem) {
  emit('newsClick', item);
  // 默认实现：可跳转到新闻详情
}

// 获取新闻列表
async function fetchNewsList(columnId?: string | number) {
  if (!columnId) return;

  loading.value = true;
  try {
    const res = await fetch(`/api/news/list?columnId=${columnId}&pageSize=20`);
    const data = await res.json();

    if (data.code === 0) {
      newsData.value = data.data?.records || [];
    } else {
      message.error(data.message || '加载新闻列表失败');
    }
  } catch (error) {
    console.error('加载新闻列表失败:', error);
    newsData.value = [];
  } finally {
    loading.value = false;
  }
}

function handleTabChange(tabId: string | number) {
  activeTab.value = tabId;
  // 获取当前tab对应的columnId并加载新闻
  const tab = props.tabList.find(t => String(t.id) === String(tabId));
  if (tab) {
    fetchNewsList(tab.id);
  }
}

watch(
  () => props.tabList,
  newList => {
    if (newList.length > 0) {
      const firstTab = newList[0];
      activeTab.value = firstTab.id;
      // 尝试加载第一个tab的新闻
      fetchNewsList(firstTab.id);
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (props.tabList.length > 0) {
    activeTab.value = props.tabList[0].id;
    fetchNewsList(props.tabList[0].id);
  }
});
</script>

<template>
  <NCard
    :bordered="false"
    :style="{ maxHeight }"
    style="border-radius: 12px; overflow: hidden"
    :content-style="{ padding: '0' }"
  >
    <div class="news-panel">
      <NTabs v-if="tabList.length > 1" :value="activeTab" type="line" @update:value="activeTab = $event">
        <NTabPane v-for="tab in tabList" :key="tab.id" :name="tab.id" :tab="tab.name" />
      </NTabs>
      <NDivider v-if="tabList.length > 1" style="margin: 0" />

      <NScrollbar :style="{ maxHeight: tabList.length > 1 ? `calc(${maxHeight} - 50px)` : maxHeight }">
        <div class="news-content">
          <NSpin :show="loading">
            <div v-if="displayNewsList.length === 0" class="py-48px">
              <NEmpty description="暂无公告" />
            </div>
            <div v-else class="news-list">
              <div
                v-for="item in displayNewsList"
                :key="item.id"
                class="news-item"
                role="button"
                tabindex="0"
                @click="handleNewsClick(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div v-if="item.important" class="news-badge">
                  <span class="important-tag">重要</span>
                </div>
                <div class="news-main">
                  <div class="news-title">
                    {{ item.title }}
                  </div>
                  <div class="news-meta">
                    <span v-if="item.publisher" class="publisher">{{ item.publisher }}</span>
                    <span v-if="item.publishDate" class="publish-date">{{ formatDate(item.publishDate) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </NSpin>
        </div>
      </NScrollbar>
    </div>
  </NCard>
</template>

<style scoped>
.news-panel {
  background: rgb(var(--container-bg-color));
  height: 100%;
}

.news-content {
  padding: 16px;
}

.news-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.news-item {
  position: relative;
  padding: 12px;
  background: var(--fill-2);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.news-item:hover {
  background: #f0f4f8;
  transform: translateX(4px);
}

.news-badge {
  position: absolute;
  top: 8px;
  right: 8px;
}

.important-tag {
  background: #fff2f0;
  color: #ff4d4f;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid #ffccc7;
}

.news-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.news-title {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.news-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3);
}

.publisher {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.publish-date {
  flex-shrink: 0;
  margin-left: 8px;
}
</style>
