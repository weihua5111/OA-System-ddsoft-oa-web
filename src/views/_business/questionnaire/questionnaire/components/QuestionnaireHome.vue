<template>
  <div class="questionnaire-home">
    <n-grid :cols="3" :x-gap="24" :y-gap="24">
      <!-- 待答问卷卡片 -->
      <n-gi>
        <n-card class="stat-card" hoverable @click="handleGoBacklog">
          <div class="stat-content">
            <div class="stat-icon">
              <n-icon size="48" color="#1890ff" aria-hidden="true"><clipboard-outline /></n-icon>
            </div>
            <div class="stat-info">
              <div class="stat-number">{{ notSubmitCount }}</div>
              <div class="stat-label">要我参与的</div>
            </div>
          </div>
        </n-card>
      </n-gi>

      <!-- 已完成问卷卡片 -->
      <n-gi>
        <n-card class="stat-card" hoverable @click="handleGoParticipation(1)">
          <div class="stat-content">
            <div class="stat-icon">
              <n-icon size="48" color="#52c41a" aria-hidden="true"><checkmark-circle-outline /></n-icon>
            </div>
            <div class="stat-info">
              <div class="stat-number">{{ submitCompleteCount }}</div>
              <div class="stat-label">我已参与的</div>
            </div>
          </div>
        </n-card>
      </n-gi>

      <!-- 问卷管理卡片 -->
      <n-gi>
        <n-card class="stat-card" hoverable @click="handleGoList">
          <div class="stat-content">
            <div class="stat-icon">
              <n-icon size="48" color="#faad14" aria-hidden="true"><construct-outline /></n-icon>
            </div>
            <div class="stat-info">
              <div class="stat-number">{{ myCreateCount }}</div>
              <div class="stat-label">问卷管理</div>
            </div>
          </div>
        </n-card>
      </n-gi>
    </n-grid>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { NGrid, NGi, NCard, NIcon } from 'naive-ui';


import { getHomeTotalNum } from '@/service/api/questionnaire'

const emit = defineEmits<{
  (e: 'go-to-list'): void
  (e: 'go-to-backlog'): void
  (e: 'go-to-participation'): void
}>()

const notSubmitCount = ref(0)
const submitCompleteCount = ref(0)
const myCreateCount = ref(0)

onMounted(() => {
  loadStats()
})

const loadStats = async () => {
  try {
    const res = await getHomeTotalNum()
    if (res) {
      notSubmitCount.value = res.totalQuestionnaires || 0
      submitCompleteCount.value = res.totalSubmissions || 0
      myCreateCount.value = res.activeQuestionnaires || 0
    }
  } catch (error) {
    console.error('加载统计数据失败', error)
  }
}

const handleGoBacklog = () => {
  emit('go-to-backlog')
}

const handleGoParticipation = (type: number) => {
  emit('go-to-participation')
}

const handleGoList = () => {
  emit('go-to-list')
}
</script>

<style scoped>
.questionnaire-home {
  padding: 16px 0;
}

.stat-card {
  height: 150px;
  cursor: pointer;
}

.stat-content {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 20px;
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.stat-number {
  font-size: 42px;
  color: #1890ff;
  font-weight: 600;
  line-height: 1;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 8px;
}
</style>
