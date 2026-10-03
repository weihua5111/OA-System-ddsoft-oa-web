<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { fetchLibrarySearchHot } from '@/service/api/market';

const emit = defineEmits(['search']);

const hotWords = ref<string[]>([]);

const loadHotWords = async () => {
  try {
    const words = await fetchLibrarySearchHot({ pageSize: 12 });
    hotWords.value = words;
  } catch (e) {
    hotWords.value = ['Java', 'Spring', 'Vue', '分布式', '微服务', 'Python', 'Docker', 'K8s'];
  }
};

onMounted(() => {
  loadHotWords();
});
</script>

<template>
  <div class="search-hot">
    <!-- 热搜词侧边栏（对应旧 searchHot.vue） -->
    <div class="hot-card">
      <div class="card-title">🔥 热搜词</div>
      <div class="hot-tags">
        <span
          v-for="(word, i) in hotWords"
          :key="i"
          class="hot-tag"
          role="button"
          tabindex="0"
          @click="$emit('search', word)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          {{ word }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-hot {
  margin-bottom: 16px;
}

.hot-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 18px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.card-title {
  font-size: 15px;
  font-weight: 500;
  color: #222;
  padding-bottom: 14px;
  border-bottom: 2px solid #eee;
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.hot-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hot-tag {
  padding: 5px 14px;
  background: var(--hover-bg-color);
  border-radius: 14px;
  font-size: 13px;
  color: #222;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.hot-tag:hover {
  background: #667eea;
  color: #fff;
}
</style>
