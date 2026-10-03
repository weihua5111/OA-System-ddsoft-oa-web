<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { TrendCharts } from '@element-plus/icons-vue';
import { getTrendingSearches } from '@/views/design/api/globalSearch';

interface Emits {
  (e: 'select', keyword: string): void;
}

const emit = defineEmits<Emits>();

const loading = ref(false);
const trendingList = ref<string[]>([]);

const getTagType = (index: number) => {
  if (index < 3) return 'danger';
  if (index < 6) return 'warning';
  return '';
};

const handleSelect = (keyword: string) => {
  emit('select', keyword);
};

const loadTrending = async () => {
  loading.value = true;
  try {
    trendingList.value = await getTrendingSearches(10);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadTrending();
});
</script>

<template>
  <div class="trending-searches">
    <div class="section-header">
      <ElIcon :size="20"><TrendCharts /></ElIcon>
      <h3>鐑棬鎼滅储</h3>
    </div>

    <div v-loading="loading" class="trending-list">
      <ElTag
        v-for="(item, index) in trendingList"
        :key="index"
        class="trending-item"
        :type="getTagType(index)"
        effect="plain"
        @click="handleSelect(item)"
      >
        <span class="trending-rank">{{ index + 1 }}</span>
        {{ item }}
      </ElTag>
    </div>
  </div>
</template>

<style scoped lang="scss">
.trending-searches {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  .section-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
    color: #303133;

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
    }
  }

  .trending-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    min-height: 40px;

    .trending-item {
      cursor: pointer;
      transition: all 0.3s;
      font-size: 14px;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }

      .trending-rank {
        display: inline-block;
        width: 16px;
        height: 16px;
        line-height: 16px;
        text-align: center;
        background: rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        margin-right: 4px;
        font-size: 10px;
        font-weight: 600;
      }
    }
  }
}
</style>
