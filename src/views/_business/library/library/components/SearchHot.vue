<script setup lang="ts">
import { NIcon } from 'naive-ui';

interface HotItem {
  id?: string;
  name: string;
  hot?: number;
  [key: string]: any;
}

const props = defineProps<{
  hotList?: HotItem[];
}>();

const emit = defineEmits<{
  (e: 'search', keyword: string): void;
  (e: 'refresh'): void;
}>();

const handleSearch = (keyword: string) => {
  emit('search', keyword);
};

const handleRefresh = () => {
  emit('refresh');
};
</script>

<template>
  <div class="search-hot">
    <div class="hot-title">
      <span class="icon-redu"></span>
      <span class="title-text">热门搜索</span>
      <span
        class="refresh"
        role="button"
        tabindex="0"
        @click="handleRefresh"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <NIcon size="14" aria-hidden="true"><Refresh /></NIcon>
      </span>
    </div>
    <div class="hot-list">
      <div
        v-for="(item, i) in hotList"
        :key="i"
        class="hot-item"
        role="button"
        tabindex="0"
        @click="handleSearch(item.name)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <span class="rank" :class="[{ top: i < 3 }]">{{ i + 1 }}</span>
        <span class="name">{{ item.name }}</span>
        <span class="heat">{{ item.hot || 0 }}万</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-hot {
  width: 284px;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 20px;
}

.hot-title {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.icon-redu {
  display: inline-block;
  width: 18px;
  height: 18px;
  background: #ff6b6b;
  border-radius: 50%;
}

.title-text {
  font-size: 18px;
  font-weight: 600;
  color: #222222;
  margin-left: 10px;
}

.refresh {
  margin-left: auto;
  cursor: pointer;
  color: #999999;
  display: flex;
  align-items: center;
}

.refresh:hover {
  color: #4e80fd;
}

.hot-list {
  display: flex;
  flex-direction: column;
}

.hot-item {
  display: flex;
  align-items: center;
  padding: 10px 0;
  cursor: pointer;
  transition: background 0.2s;
}

.hot-item:hover {
  background: #f5f7ff;
}

.rank {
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

.rank.top {
  background: #ff6b6b;
  color: #ffffff;
}

.name {
  flex: 1;
  font-size: 14px;
  color: #333333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.heat {
  font-size: 12px;
  color: #999999;
  margin-left: 8px;
}
</style>
