<template>
  <div class="conference-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '会议管理' }}</span>
      <el-button size="small" type="primary">新建会议</el-button>
    </div>
    <div class="panel-content">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="全部" name="all"></el-tab-pane>
        <el-tab-pane label="待开始" name="pending">
          <div v-for="m in meetingList" :key="m.id" class="meeting-item">
            <div class="meeting-info">
              <div class="meeting-title">{{ m.title }}</div>
              <div class="meeting-meta">
                <span><el-icon><Clock /></el-icon> {{ m.time }}</span>
                <span><el-icon><Location /></el-icon> {{ m.room }}</span>
              </div>
            </div>
            <el-tag size="small" :type="m.status === '待开始' ? 'primary' : 'success'">{{ m.status }}</el-tag>
          </div>
        </el-tab-pane>
        <el-tab-pane label="已结束" name="ended"></el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

// 20260429-支持动态标题配置
withDefaults(defineProps<{
  showBuiltinTitle?: boolean
  builtinTitle?: string
  builtinMore?: {
    enabled?: boolean
    text?: string
    url?: string
    openMode?: 'modal' | 'newWindow'
    modalSize?: {
      sizeMode?: 'default' | 'custom'
      width?: number
      height?: number
    }
  }
}>(), {
  showBuiltinTitle: true,
  builtinMore: () => ({ enabled: true })
})

const activeTab = ref('pending')
const meetingList = ref([
  { id: 1, title: '项目评审会议', time: '10:00', room: '会议室A', status: '待开始' },
  { id: 2, title: '周例会', time: '14:00', room: '会议室B', status: '待开始' },
  { id: 3, title: '技术分享', time: '16:00', room: '会议室C', status: '已结束' },
])
</script>

<style scoped>
* { margin: 0; padding: 0; box-sizing: border-box; }
.conference-panel-viewer { width: 100%; min-height: 100%; background: #fff; overflow-y: auto; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
.panel-header { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid #eee; }
.title { font-weight: 600; color: #333; }
.panel-content { padding: 12px 16px; }
.meeting-item { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid #f5f5f5; }
.meeting-title { font-weight: 500; color: #333; margin-bottom: 6px; }
.meeting-meta { display: flex; gap: 12px; font-size: 12px; color: #999; }
</style>
