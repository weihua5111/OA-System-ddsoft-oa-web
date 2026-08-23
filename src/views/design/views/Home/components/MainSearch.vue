<template>
  <el-row :gutter="20" class="h-[100px] flex items-center row-home">
    <el-col :span="10" :offset="7">
      <el-input
        v-model="keyword"
        class="h-[40px]"
        :prefix-icon="Search"
        placeholder="搜索模板..."
        clearable
        @keyup.enter="handleSearch"
      >
        <template #append>
          <el-select v-model="searchSelect" placeholder="Select">
            <el-option label="精选推荐" value="1" />
            <el-option label="我的空间" value="2" />
          </el-select>
        </template>
      </el-input>
    </el-col>
  </el-row>
</template>

<script setup lang="ts">
import { Search } from '@element-plus/icons-vue'

const searchSelect = ref<string>('1')
const keyword = defineModel<string>({ default: '' })

const emit = defineEmits<{ search: [keyword: string, type: string] }>()

const handleSearch = () => {
  emit('search', keyword.value, searchSelect.value)
}
</script>