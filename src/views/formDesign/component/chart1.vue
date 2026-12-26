<script setup lang="ts">
import { NDivider, NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';

const props = withDefaults(defineProps<Props>(), {
  oneFieldData: () => ({}),
  chartObj: () => ({}),
  showValueType: () => [],
  tags: () => []
});

defineOptions({ name: 'ChartIndicator' });

interface Props {
  oneFieldData: {
    currentValue?: number | string;
    accumulateValue?: number | string;
    averageValue?: number | string;
    yoyCurrentValue?: number | string;
    qoqCurrentValue?: number | string;
    yoyAccumulateValue?: number | string;
    qoqAccumulateValue?: number | string;
    yoyAverageValue?: number | string;
    qoqAverageValue?: number | string;
  };
  chartObj: {
    oneFieldName?: string;
    oneUnit?: string;
    firstPrompt?: string;
    straight?: number | string;
  };
  showValueType: string[];
  tags: string[];
}

const colorList = ['#ffe6e6', '#e8f9d9', '#ecf6ff', '#feeff8'];

function hasValueType(type: string) {
  return props.showValueType.includes(type);
}
</script>

<template>
  <div>
    <div class="chart-header">
      <span class="header-title">{{ chartObj.oneFieldName }}</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.firstPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.firstPrompt }}
      </NTooltip>
      <span v-if="chartObj.oneUnit" class="header-right">单位：{{ chartObj.oneUnit }}</span>
    </div>
    <div class="chart-content">
      <div class="chart-data">
        <div v-if="hasValueType('1')">
          <div class="chart-finish">{{ oneFieldData.currentValue }}</div>
          <div>当期值</div>
        </div>
        <div v-if="hasValueType('2')">
          <div class="chart-finish">{{ oneFieldData.accumulateValue }}</div>
          <div>累计值</div>
        </div>
        <div v-if="hasValueType('3')">
          <div class="chart-finish">{{ oneFieldData.averageValue }}</div>
          <div>平均值</div>
        </div>

        <NDivider />

        <div v-if="hasValueType('1')">
          <div v-if="oneFieldData.yoyCurrentValue && oneFieldData.yoyCurrentValue != 0">
            同比：
            <span
              :style="{
                color:
                  Number(oneFieldData.yoyCurrentValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.yoyCurrentValue }} %
            </span>
          </div>
          <div v-if="oneFieldData.qoqCurrentValue && oneFieldData.qoqCurrentValue != 0">
            环比：
            <span
              :style="{
                color:
                  Number(oneFieldData.qoqCurrentValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.qoqCurrentValue }} %
            </span>
          </div>
        </div>
        <div v-if="hasValueType('2')">
          <div v-if="oneFieldData.yoyAccumulateValue && oneFieldData.yoyAccumulateValue != 0">
            同比：
            <span
              :style="{
                color:
                  Number(oneFieldData.yoyAccumulateValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.yoyAccumulateValue }} %
            </span>
          </div>
          <div v-if="oneFieldData.qoqAccumulateValue && oneFieldData.qoqAccumulateValue != 0">
            环比：
            <span
              :style="{
                color:
                  Number(oneFieldData.qoqAccumulateValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.qoqAccumulateValue }} %
            </span>
          </div>
        </div>
        <div v-if="hasValueType('3')">
          <div v-if="oneFieldData.yoyAverageValue && oneFieldData.yoyAverageValue != 0">
            同比：
            <span
              :style="{
                color:
                  Number(oneFieldData.yoyAverageValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.yoyAverageValue }} %
            </span>
          </div>
          <div v-if="oneFieldData.qoqAverageValue && oneFieldData.qoqAverageValue != 0">
            环比：
            <span
              :style="{
                color:
                  Number(oneFieldData.qoqAverageValue) > 0
                    ? chartObj.straight == 2
                      ? '#ff4d4f'
                      : '#52c41a'
                    : chartObj.straight == 2
                      ? '#52c41a'
                      : '#ff4d4f'
              }"
            >
              {{ oneFieldData.qoqAverageValue }} %
            </span>
          </div>
        </div>
      </div>
      <div style="margin-top: 16px; margin-left: 35px">
        <span v-for="(item, idx) in tags" :key="idx" class="chart-label" :style="{ background: colorList[idx] }">
          {{ item }}
        </span>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart-header {
  background: #fff;
  border-radius: 12px 12px 0 0;
  padding: 13px 26px;
  line-height: 21px;
  display: flex;
  align-items: center;
  gap: 8px;
  .header-title {
    font-size: 18px;
    font-weight: 500;
    text-align: left;
  }
  .header-right {
    margin-left: auto;
    color: #333;
  }
}
.chart-content {
  background: #fff;
  border-radius: 0 0 12px 12px;
  padding: 30px 0;
  height: 250px;
  .chart-data {
    display: flex;
    justify-content: space-around;
    flex-wrap: wrap;
    text-align: center;
  }
  .chart-finish {
    font-size: 36px;
    font-weight: 700;
    color: #1890ff;
  }
}
.chart-label {
  margin-right: 10px;
  border-radius: 15%;
  padding: 2px 5px;
  display: inline-block;
}
.cursor-pointer {
  cursor: pointer;
  margin-left: 10px;
}
</style>
