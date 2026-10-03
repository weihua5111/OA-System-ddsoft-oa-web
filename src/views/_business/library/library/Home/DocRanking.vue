<script setup lang="ts">
import { computed, ref } from 'vue';

interface RankingItem {
  id: string;
  title: string;
  author?: string;
  viewCount?: number;
  downloadCount?: number;
  collectCount?: number;
  [key: string]: any;
}

interface TabItem {
  name: string;
  field: string;
}

const props = defineProps<{
  list?: RankingItem[];
  tabList?: TabItem[];
}>();

const activeTab = ref(0);

const showList = computed(() => {
  if (!props.list || !props.tabList || !props.tabList[activeTab.value]) {
    return [];
  }
  const field = props.tabList[activeTab.value].field;
  return [...(props.list || [])]
    .sort((a, b) => {
      if (field === 'viewCount') return (b.viewCount || 0) - (a.viewCount || 0);
      if (field === 'downloadCount') return (b.downloadCount || 0) - (a.downloadCount || 0);
      if (field === 'collectCount') return (b.collectCount || 0) - (a.collectCount || 0);
      return 0;
    })
    .slice(0, 10);
});

const switchTab = (index: number) => {
  activeTab.value = index;
};

const goDetail = (id: string) => {
  window.open(`/library/detail/${id}`, '_blank');
};
</script>

<template>
  <div class="doc-ranking">
    <div class="ranking-title">
      <span class="icon-paihang"></span>
      <span class="title-text">文档排行</span>
    </div>
    <div class="ranking-tabs">
      <div
        v-for="(item, i) in tabList"
        :key="i"
        class="tabs-item"
        :class="[{ active: activeTab === i }]"
        role="button"
        tabindex="0"
        @click="switchTab(i)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        {{ item.name }}
      </div>
    </div>
    <div class="ranking-list">
      <div
        v-for="(item, i) in showList"
        :key="i"
        class="ranking-item"
        role="button"
        tabindex="0"
        @click="goDetail(item.id)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="rank-num" :class="[{ top: i < 3 }]">{{ i + 1 }}</div>
        <div class="rank-info">
          <div class="rank-title">{{ item.title }}</div>
          <div class="rank-meta">
            <span>{{ item.author || '匿名' }}</span>
            <span class="dot">·</span>
            <span>{{ item.viewCount || 0 }}浏览</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.doc-ranking {
  width: 284px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 20px;
}

.ranking-title {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.icon-paihang {
  display: inline-block;
  width: 18px;
  height: 18px;
  background: #ff8e3f;
  border-radius: 4px;
}

.title-text {
  font-size: 18px;
  font-weight: 600;
  color: #222222;
  margin-left: 10px;
}

.ranking-tabs {
  display: flex;
  border-bottom: 1px solid #eeeeee;
  margin-bottom: 16px;
}

.tabs-item {
  font-size: 14px;
  color: #666666;
  padding-bottom: 10px;
  margin-right: 20px;
  cursor: pointer;
  position: relative;
}

.tabs-item.active {
  color: #4e80fd;
  font-weight: 500;
}

.tabs-item.active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 100%;
  height: 2px;
  background: #4e80fd;
}

.ranking-list {
  display: flex;
  flex-direction: column;
}

.ranking-item {
  display: flex;
  align-items: center;
  padding: 10px 0;
  cursor: pointer;
  transition: background 0.2s;
}

.ranking-item:hover {
  background: #f5f7ff;
}

.rank-num {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: #eeeeee;
  color: #666666;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  flex-shrink: 0;
}

.rank-num.top {
  background: #4e80fd;
  color: #ffffff;
}

.rank-info {
  flex: 1;
  overflow: hidden;
}

.rank-title {
  font-size: 14px;
  color: #333333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}

.rank-meta {
  font-size: 12px;
  color: #999999;
  display: flex;
  align-items: center;
}

.dot {
  margin: 0 4px;
}
</style>
