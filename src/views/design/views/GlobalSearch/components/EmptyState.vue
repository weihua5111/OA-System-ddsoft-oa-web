<template>
  <div class="empty-state">
    <div class="empty-content">
      <el-icon :size="120" color="#c0c4cc">
        <Search />
      </el-icon>
      <h3>未找到相关结果</h3>
      <p v-if="keyword">没有找到与"{{ keyword }}"相关的内容</p>
      <div class="empty-suggestions">
        <p>建议：</p>
        <ul>
          <li>检查关键词拼写是否正确</li>
          <li>尝试使用更通用的关键词</li>
          <li>尝试使用不同的关键词</li>
          <li>减少筛选条件</li>
        </ul>
      </div>
      <el-button type="primary" @click="handleClear">
        清除搜索
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search } from '@element-plus/icons-vue'

interface Props {
  keyword?: string
}

interface Emits {
  (e: 'clear'): void
}

defineProps<Props>()
const emit = defineEmits<Emits>()

const handleClear = () => {
  emit('clear')
}
</script>

<style scoped lang="scss">
.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
  padding: 40px;

  .empty-content {
    text-align: center;
    max-width: 500px;

    h3 {
      margin: 24px 0 12px;
      font-size: 24px;
      color: #303133;
    }

    p {
      margin: 0 0 24px;
      color: #606266;
      font-size: 14px;
    }

    .empty-suggestions {
      background: #f5f7fa;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 24px;
      text-align: left;

      p {
        margin: 0 0 12px;
        font-weight: 600;
        color: #303133;
      }

      ul {
        margin: 0;
        padding-left: 20px;
        color: #606266;
        font-size: 14px;
        line-height: 1.8;
      }
    }
  }
}
</style>
