<script setup lang="ts">
import { NCol, NIcon, NRow, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';

const props = withDefaults(defineProps<Props>(), {
  associationData: () => [],
  chartObj: () => ({})
});

defineOptions({ name: 'ChartRelated' });

interface AssociationItem {
  formId: string | number;
  fieldName: string;
  currentValue?: number | string;
  accumulate?: number | string;
}

interface Props {
  associationData: AssociationItem[];
  chartObj: {
    relatedPrompt?: string;
  };
}

function goToTarget(data: AssociationItem) {
  window.open(`/formDesign/targetChart?formId=${data.formId}`, '_blank');
}
</script>

<template>
  <div>
    <div class="chart-header">
      <span class="header-title">关联指标</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.relatedPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.relatedPrompt }}
      </NTooltip>
    </div>
    <div class="chart-content">
      <div
        v-for="(item, index) in associationData"
        :key="index"
        class="chart-item"
        role="button"
        tabindex="0"
        @click="goToTarget(item)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="chart-indicator"></span>
        <NRow style="text-align: center">
          <NCol :span="14">
            <div class="chart-num" :title="item.fieldName">{{ item.fieldName }}</div>
          </NCol>
          <NCol :span="5">
            <div>
              <span style="color: #333">当期值:</span>
              <span class="chart-num">{{ item.currentValue }}</span>
            </div>
          </NCol>
          <NCol :span="5">
            <div>
              <span style="color: #333">累计值:</span>
              <span class="chart-num">{{ item.accumulate }}</span>
            </div>
          </NCol>
        </NRow>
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
  }
}
.chart-content {
  background: #fff;
  padding: 8px 20px 25px;
  border-radius: 0 0 12px 12px;
  height: 250px;
  position: relative;
  overflow: auto;
  .chart-item {
    height: 49px;
    background: #f4f7fb;
    border-radius: 4px;
    line-height: 49px;
    margin-bottom: 10px;
    cursor: pointer;
    position: relative;
    padding-left: 10px;
    display: flex;
    align-items: center;
    &:hover {
      background: #e8f0fb;
    }
  }
  .chart-indicator {
    position: absolute;
    width: 4px;
    height: 49px;
    background: #4389f9;
    left: 0;
    top: 0;
    border-radius: 4px 0 0 4px;
  }
  .chart-num {
    text-align: left;
    color: #333;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.cursor-pointer {
  cursor: pointer;
  margin-left: 10px;
}
</style>
