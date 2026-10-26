<script setup lang="ts">
/**
 * 搜索组件
 * 用于在文件库中搜索文件
 */
import { computed, ref } from 'vue';
import { NButton, NIcon, NInput, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { $t } from '@/locales';

const emit = defineEmits<{
  (e: 'search', result: any[], keyword: string): void;
  (e: 'clear'): void;
}>();

defineOptions({
  name: 'SearchCpn'
});

const message = useMessage();

// 状态
const keyword = ref('');
const searchResults = ref<any[]>([]);
const isSearching = ref(false);

// 搜索
async function handleSearch() {
  if (!keyword.value.trim()) {
    message.warning($t('fileLibrary.search.enterKeyword'));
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
      message.info($t('fileLibrary.search.noResult', { keyword: keyword.value }));
      emit('search', [], keyword.value);
      isSearching.value = false;
    }, 500);
  } catch (error) {
    console.error('搜索失败:', error);
    message.error($t('fileLibrary.search.failed'));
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
const mockResults = computed(() => [
  { id: 1, fileShowName: $t('fileLibrary.search.mockFileName'), fileType: 'file' },
  { id: 2, fileShowName: $t('fileLibrary.search.mockFolderName'), fileType: 'dir' }
]);
</script>

<template>
  <div class="search-cpn">
    <NInput
      v-model:value="keyword"
      :placeholder="$t('fileLibrary.search.placeholder')"
      clearable
      style="width: 200px"
      @keydown="handleKeydown"
    >
      <template #prefix>
        <NIcon aria-hidden="true"><Icon icon="ion:-search" aria-hidden="true" /></NIcon>
      </template>
    </NInput>
    <NButton type="primary" :loading="isSearching" style="margin-left: 8px" @click="handleSearch">
      {{ $t('common.search') }}
    </NButton>
  </div>
</template>

<style scoped lang="scss">
.search-cpn {
  display: flex;
  align-items: center;
}
</style>
