<template>
  <n-spin :show="spinning" class="target-chart-container">
    <n-grid :cols="3" :x-gap="16" :y-gap="16" v-if="!spinning">
      <!-- 指标值展示 -->
      <n-gi v-if="showValueType && showValueType.length > 0">
        <ChartIndicator
          :oneFieldData="oneFieldData"
          :chartObj="chartObj"
          :showValueType="showValueType"
          :tags="tags"
        />
      </n-gi>

      <!-- 预警仪表盘 -->
      <n-gi v-if="chartObj.dashboardDataValue">
        <ChartGauge
          :chartObj="chartObj"
          :warningFieldValue="warningFieldValue"
        />
      </n-gi>

      <!-- 风险提示 -->
      <n-gi v-if="chartObj.riskWarning">
        <div class="chart-card">
          <div class="chart-card-header">
            <span class="chart-card-title">风险提示</span>
          </div>
          <div class="chart-card-content">
            {{ chartObj.riskWarning }}
          </div>
        </div>
      </n-gi>

      <!-- 关联指标 -->
      <n-gi v-if="associationData && associationData.length > 0">
        <ChartRelated
          :associationData="associationData"
          :chartObj="chartObj"
        />
      </n-gi>

      <!-- 单位分析 -->
      <n-gi v-if="chartObj.composeUnit == 1">
        <div class="chart-card">
          <div class="chart-card-header">
            <span class="chart-card-title">单位分析</span>
          </div>
          <div class="chart-card-content" style="height: 250px; overflow: auto">
            <div
              v-for="(item, index) in unitAnalysisData"
              :key="index"
              class="unit-item"
            >
              <n-space justify="space-between">
                <span>{{ item.department }}</span>
                <span>申请: {{ item.applyForNum }} 办理: {{ item.dealNum }}</span>
              </n-space>
            </div>
          </div>
        </div>
      </n-gi>
    </n-grid>

    <!-- 趋势分析 -->
    <n-grid
      v-if="mapAccumulate && mapAccumulate.length > 0"
      :cols="1"
      style="margin-top: 16px"
    >
      <n-gi>
        <ChartTrend :mapAccumulate="mapAccumulate" :chartObj="chartObj" />
      </n-gi>
    </n-grid>

    <!-- 办件分析 -->
    <n-grid v-if="chartObj.documentsAnalysis == 1" :cols="1" style="margin-top: 16px">
      <n-gi>
        <ChartDocuments :chartData="processAnalysisData" :chartObj="chartObj" />
      </n-gi>
    </n-grid>
  </n-spin>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useMessage, NSpin, NGrid, NGi, NSpace, NButton } from 'naive-ui';


import formDesignApi from '@/service/api/formDesign'
import ChartIndicator from './component/chart1.vue'
import ChartGauge from './component/chart2.vue'
import ChartTrend from './component/chart3.vue'
import ChartRelated from './component/chart5.vue'
import ChartDocuments from './component/chart6.vue'

defineOptions({ name: 'TargetChart' })

const route = useRoute()
const message = useMessage()

const spinning = ref(true)
const formId = computed(() => route.query.formId as string)

// 图表数据
const chartObj = ref<any>({})
const oneFieldData = ref<any>({})
const showValueType = ref<string[]>([])
const tags = ref<string[]>([])
const warningFieldValue = ref<number>(0)
const associationData = ref<any[]>([])
const mapAccumulate = ref<any[]>([])
const unitAnalysisData = ref<any[]>([])
const processAnalysisData = ref<any[]>([])

async function loadChartData() {
  try {
    const res = await formDesignApi.getFormDataReport({ formId: formId.value })
    if (res.code === 200) {
      const data = res.data
      chartObj.value = data
      warningFieldValue.value = Number(data.warningFieldValue) || 0
      oneFieldData.value = data.oneFieldData || {}
      showValueType.value = data.valueType ? JSON.parse(data.valueType) : []
      tags.value = data.label ? JSON.parse(data.label) : []
      associationData.value = data.associationData || []
    }
  } catch (error) {
    message.error('加载图表数据失败')
  }

  // 加载趋势数据
  try {
    const res1 = await formDesignApi.getFormDataTrendAnalysis({ formId: formId.value })
    if (res1.code === 200 && res1.data?.dataList) {
      mapAccumulate.value = res1.data.dataList
    }
  } catch (error) {
    console.error('加载趋势数据失败', error)
  }

  // 加载效率分析数据
  try {
    const res3 = await formDesignApi.getFormFormdesignChart({ formId: formId.value })
    if (res3.code === 200 && res3.data) {
      if (res3.data.processAnalysisData) {
        processAnalysisData.value = res3.data.processAnalysisData
      }
      if (res3.data.unitAnalysisData) {
        unitAnalysisData.value = res3.data.unitAnalysisData
      }
    }
  } catch (error) {
    console.error('加载效率分析失败', error)
  }

  spinning.value = false
}

onMounted(() => {
  loadChartData()
})
</script>

<style lang="scss" scoped>
.target-chart-container {
  width: 1440px;
  margin: 0 auto;
  overflow-x: hidden;
}

.chart-card {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;

  .chart-card-header {
    padding: 13px 26px;
    border-bottom: 1px solid #f0f0f0;
  }

  .chart-card-title {
    font-size: 18px;
    font-weight: 500;
  }

  .chart-card-content {
    padding: 16px;
  }
}

.unit-item {
  padding: 12px;
  background: #f4f7fb;
  border-radius: 4px;
  margin-bottom: 10px;
}
</style>
