<script setup lang="ts">
/**
 * 搜索组件
 * 用于在文件库中搜索文件
 */
import { ref, computed } from 'vue';
import { NInput, NButton, NIcon, useMessage } from 'naive-ui';

import { Icon } from '@iconify/vue';;

defineOptions({
  name: 'SearchCpn'
});

const emit = defineEmits<{
  (e: 'search', result: any[], keyword: string): void;
  (e: 'clear'): void;
}>();

const message = useMessage();

// 状态
const keyword = ref('');
const searchResults = ref<any[]>([]);
const isSearching = ref(false);

// 搜索
async function handleSearch() {
  if (!keyword.value.trim()) {
    message.warning('请输入搜索关键词');
    return;
  }

  isSearching.value = true;
  
  try {
    // TODO: 调用搜索API
    // const res = await fetchSearchFile({ keyWord: keyword.value });
    // if (res.code === 0 || res.code === '0') {
    //   searchResults.value = res.data || [];
    //   emit('search', searchResults.value, keyword.value);
    // }
    
    // 模拟搜索
    setTimeout(() => {
      searchResults.value = [];
      message.info(`搜索 "${keyword.value}" 完成，暂无结果`);
      emit('search', [], keyword.value);
      isSearching.value = false;
    }, 500);
  } catch (error) {
    console.error('搜索失败:', error);
    message.error('搜索失败');
    isSearching.value = false;
  }
}

// 清除搜索
function handleClear() {
  keyword.value = '';
  searchResults.value = [];
  emit('clear');
}

// 回车搜索
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    handleSearch();
  }
}

// 模拟数据 - 实际使用时替换为API调用
const mockResults = [
  { id: 1, fileShowName: '示例文件.docx', fileType: 'file' },
  { id: 2, fileShowName: '测试文件夹', fileType: 'dir' }
];
</script>

<template>
  <div class="search-cpn">
    <n-input
      v-model:value="keyword"
      placeholder="搜索文件..."
      clearable
      @keydown="handleKeydown"
      style="width: 200px"
    >
      <template #prefix>
        <n-icon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></n-icon>
      </template>
    </n-input>
    <n-button
      type="primary"
      :loading="isSearching"
      @click="handleSearch"
      style="margin-left: 8px"
    >
      搜索
    </n-button>
  </div>
</template>

<style scoped lang="scss">
.search-cpn {
  display: flex;
  align-items: center;
}
</style>
