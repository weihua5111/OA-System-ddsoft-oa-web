<script setup lang="ts">
/**
 * 指标在线动态监测 — 组成分析区（FR-IND-09）
 * 依赖：../../constants、../../utils
 * 被依赖：detail.vue
 * 约束：构成项（名称/值/占比）由后端给出，本组件只负责呈现；
 *       20261116 起由环形图改为「左侧合计节点 + 右侧构成项卡片」的树形连线布局。
 */
import { computed } from 'vue';
import type { ComposeData } from '@/types/api/indicator';
import ImNoteTip from '@/views/indicator/components/ImNoteTip.vue';
import { CATEGORY_COLORS } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{ compose: ComposeData; unit: string; precision: number }>();

/** 构成项配色：沿用原有分类色序列，改布局后仍能按颜色区分构成项 */
function colorAt(i: number) {
  return CATEGORY_COLORS[i % CATEGORY_COLORS.length];
}

/** 左侧节点的合计值：构成项由同一总量按比例拆分，求和即总量 */
const total = computed(() => props.compose.items.reduce((sum, it) => sum + it.value, 0));
</script>

<template>
  <NCard size="small" :bordered="false" class="im-compose">
    <!-- 20261115-chenweihua：口径说明移到卡片头部，和「组成分析」标题同一行 -->
    <template #header>
      <!-- 20261116-chenweihua：口径说明改为标题右侧的感叹号提示，鼠标悬浮才展示 -->
      <div class="im-compose__head">
        <span class="im-compose__heading">组成分析</span>
        <ImNoteTip :text="compose.note" />
      </div>
    </template>

    <!-- 无构成项时保持原环形图时期的空态提示，不静默显示 0 -->
    <NEmpty v-if="!compose.items.length" description="暂无组成数据" size="small" />

    <div v-else class="im-compose__tree">
      <!-- 20261116-chenweihua：左侧合计节点，展示构成维度与合计值 -->
      <div class="im-compose__root">
        <span class="im-compose__root-title">{{ compose.type }}</span>
        <b class="im-compose__root-value">
          {{ fmtNum(total, precision) }}
          <small>{{ unit }}</small>
        </b>
      </div>

      <!-- 右侧构成项：每项一张卡片，左侧连线汇聚到合计节点 -->
      <ul class="im-compose__branches">
        <li v-for="(it, i) in compose.items" :key="it.name" class="im-compose__item">
          <i class="im-compose__dot" :style="{ background: colorAt(i) }" />
          <span class="im-compose__name">{{ it.name }}</span>
          <b class="im-compose__value">
            {{ fmtNum(it.value, precision) }}
            <small>{{ unit }}</small>
          </b>
          <span class="im-compose__ratio">占 {{ fmtNum(it.ratio, 1) }}%</span>
        </li>
      </ul>
    </div>
  </NCard>
</template>

<style scoped>
.im-compose {
  height: 100%;
}

.im-compose__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.im-compose__heading {
  flex: none;
}

/* 树形容器：左侧合计节点垂直居中，右侧构成项自上而下排列 */
.im-compose__tree {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14px;
}

.im-compose__root {
  position: relative;
  flex: none;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  /* 20261116-chenweihua：节点按内容收窄，只保留最小可读宽度，给右侧构成项让出空间 */
  min-width: 84px;
  padding: 8px;
  border: 1px solid rgb(var(--primary-color) / 0.35);
  border-radius: 6px;
}

/* 合计节点到主干竖线的横向连线 */
.im-compose__root::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 100%;
  width: 14px;
  height: 1px;
  background: rgb(var(--primary-color) / 0.35);
}

.im-compose__root-title {
  font-size: 12px;
  line-height: 1.4;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-compose__root-value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-compose__root-value small {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-compose__branches {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.im-compose__item {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 5px 10px;
  border: 1px solid rgb(var(--primary-color) / 0.35);
  border-radius: 6px;
}

/* 主干竖线：首项从行中线起、末项到行中线止，中间项跨过行间距连成一条 */
.im-compose__item::before {
  content: '';
  position: absolute;
  top: -4px;
  bottom: -4px;
  left: -14px;
  width: 1px;
  background: rgb(var(--primary-color) / 0.35);
}

.im-compose__item:first-child::before {
  top: 50%;
}

.im-compose__item:last-child::before {
  bottom: 50%;
}

/* 构成项到主干竖线的横向连线 */
.im-compose__item::after {
  content: '';
  position: absolute;
  top: 50%;
  left: -14px;
  width: 14px;
  height: 1px;
  background: rgb(var(--primary-color) / 0.35);
}

.im-compose__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.im-compose__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgb(var(--base-text-color) / 0.7);
}

.im-compose__value {
  flex: none;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-compose__value small {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-compose__ratio {
  margin-left: auto;
  flex: none;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
</style>
