<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NSpin, useMessage } from 'naive-ui';
import StyleOne from './components/StyleTemplates/StyleOne.vue';
import StyleTwo from './components/StyleTemplates/StyleTwo.vue';
import StyleThree from './components/StyleTemplates/StyleThree.vue';
import StyleFour from './components/StyleTemplates/StyleFour.vue';
import StyleFive from './components/StyleTemplates/StyleFive.vue';
import StyleSix from './components/StyleTemplates/StyleSix.vue';
import StyleSeven from './components/StyleTemplates/StyleSeven.vue';
import StyleEight from './components/StyleTemplates/StyleEight.vue';

defineOptions({
  name: 'DetailPage'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);

const currentStyle = computed(() => {
  return Number(route.query.style) || 1;
});

const currentData = ref<any>(null);

// 加载数据
async function loadData() {
  const id = route.query.id;
  if (!id) {
    message.warning('缺少ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetch(`/api/appClassify/groupTreeData?groupName=${id}&typeStatus=1`);
    const data = await res.json();

    if (data.code === 0 && data.data && data.data.length > 0) {
      currentData.value = data.data[0];
    }
  } catch (error) {
    console.error('加载数据失败:', error);
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.query.style,
  () => {
    loadData();
  },
  { immediate: true }
);
</script>

<template>
  <div class="detail-page">
    <NSpin :show="loading">
      <!-- 样式1 -->
      <template v-if="currentStyle === 1">
        <StyleOne :data="currentData" />
      </template>
      <!-- 样式2 -->
      <template v-else-if="currentStyle === 2">
        <StyleTwo :data="currentData" />
      </template>
      <!-- 样式3 -->
      <template v-else-if="currentStyle === 3">
        <StyleThree :data="currentData" />
      </template>
      <!-- 样式4 -->
      <template v-else-if="currentStyle === 4">
        <StyleFour :data="currentData" />
      </template>
      <!-- 样式5 -->
      <template v-else-if="currentStyle === 5">
        <StyleFive :data="currentData" />
      </template>
      <!-- 样式6 -->
      <template v-else-if="currentStyle === 6">
        <StyleSix :data="currentData" />
      </template>
      <!-- 样式7 -->
      <template v-else-if="currentStyle === 7">
        <StyleSeven :data="currentData" />
      </template>
      <!-- 样式8 -->
      <template v-else>
        <StyleEight :data="currentData" />
      </template>
    </NSpin>
  </div>
</template>

<style scoped>
.detail-page {
  padding: 16px;
  min-height: calc(100vh - 100px);
}
</style>
