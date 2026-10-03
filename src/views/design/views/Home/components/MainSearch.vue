<script setup lang="ts">
import { Search } from '@element-plus/icons-vue';

const emit = defineEmits<{ search: [keyword: string, type: string] }>();
const searchSelect = ref<string>('1');
const keyword = defineModel<string>({ default: '' });

const handleSearch = () => {
  emit('search', keyword.value, searchSelect.value);
};
</script>

<template>
  <ElRow :gutter="20" class="row-home h-[100px] flex items-center">
    <ElCol :span="10" :offset="7">
      <ElInput
        v-model="keyword"
        class="h-[40px]"
        :prefix-icon="Search"
        placeholder="搜索模板..."
        clearable
        @keyup.enter="handleSearch"
      >
        <template #append>
          <ElSelect v-model="searchSelect" placeholder="Select">
            <ElOption label="精选推荐" value="1" />
            <ElOption label="我的空间" value="2" />
          </ElSelect>
        </template>
      </ElInput>
    </ElCol>
  </ElRow>
</template>
