<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import dayjs from 'dayjs';
import { Clock, Close, Search } from '@element-plus/icons-vue';
import relativeTime from 'dayjs/plugin/relativeTime';
import { clearSearchHistory, deleteSearchHistory, getSearchHistory } from '@/views/design/api/globalSearch';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import 'dayjs/locale/zh-cn';

const emit = defineEmits<Emits>();
dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

interface Emits {
  (e: 'select', keyword: string): void;
}

const loading = ref(false);
const historyList = ref<any[]>([]);

const formatTime = (time: string) => {
  try {
    return dayjs(time).fromNow();
  } catch {
    return time;
  }
};

const handleSelect = (keyword: string) => {
  emit('select', keyword);
};

// 20260811-陈伟华-修复：成功消息必须来自后端，不允许前端"假装成功"。
const handleDelete = async (id: number) => {
  try {
    const response: any = await deleteSearchHistory(id);
    if (!isBizSuccess(response)) {
      ElMessage.error(`删除失败: ${bizErrorMessage(response)}`);
      return;
    }
    historyList.value = historyList.value.filter(item => item.id !== id);
    ElMessage.success('删除成功');
  } catch (error) {
    ElMessage.error('删除失败');
  }
};

const handleClear = async () => {
  try {
    await ElMessageBox.confirm('确定要清空所有搜索历史吗？', '提示', {
      type: 'warning'
    });
    const response: any = await clearSearchHistory();
    if (!isBizSuccess(response)) {
      ElMessage.error(`清空失败: ${bizErrorMessage(response)}`);
      return;
    }
    historyList.value = [];
    ElMessage.success('清空成功');
  } catch (error) {
    // 用户取消
  }
};

const loadHistory = async () => {
  loading.value = true;
  try {
    historyList.value = await getSearchHistory(20);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  loadHistory();
});
</script>

<template>
  <div class="search-history">
    <div class="section-header">
      <div class="header-left">
        <ElIcon :size="20"><Clock /></ElIcon>
        <h3>搜索历史</h3>
      </div>
      <ElButton text size="small" @click="handleClear">清空</ElButton>
    </div>

    <div v-loading="loading" class="history-list">
      <div
        v-for="item in historyList"
        :key="item.id"
        class="history-item"
        role="button"
        tabindex="0"
        @click="handleSelect(item.keyword)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <ElIcon><Search /></ElIcon>
        <span class="history-keyword">{{ item.keyword }}</span>
        <span class="history-time">{{ formatTime(item.searchTime) }}</span>
        <ElButton text circle size="small" :icon="Close" @click.stop="handleDelete(item.id)" />
      </div>

      <ElEmpty v-if="!loading && historyList.length === 0" description="暂无搜索历史" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.search-history {
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);

  .section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;

    .header-left {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #303133;

      h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
      }
    }
  }

  .history-list {
    min-height: 100px;

    .history-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;

      &:hover {
        background: #f5f7fa;
      }

      .el-icon {
        color: #909399;
        flex-shrink: 0;
      }

      .history-keyword {
        flex: 1;
        font-size: 14px;
        color: #606266;
      }

      .history-time {
        font-size: 12px;
        color: #909399;
        flex-shrink: 0;
      }

      .el-button {
        opacity: 0;
        transition: opacity 0.2s;
      }

      &:hover .el-button {
        opacity: 1;
      }
    }
  }
}
</style>
