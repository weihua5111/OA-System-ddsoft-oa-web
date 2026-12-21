<script setup lang="ts">
// DCIM 非机房层级的轻量视图：园区/楼宇/楼层/模块用 DOM 卡片，端口层用端口面板。
// 依赖：pro-types、demo/dcim-types。被依赖：DcimRoom3D.vue。
// 约束：节点与端口均为演示数据，界面显式标注，不冒充真实台账或真实采集。
import type { IdcDevice } from '../../../demo/dcim-types';
import type { DcimLevel, LevelNode } from '../pro-types';

defineProps<{
  level: DcimLevel;
  nodes: LevelNode[];
  selectedId: string;
  portDevice: IdcDevice | null;
}>();
const emit = defineEmits<{ (e: 'pick', id: string): void }>();

const demoPorts = ['GE0/0/1', 'GE0/0/2', 'GE0/0/3', 'GE0/0/4', 'GE0/0/5', 'GE0/0/6', '10G0/0/1', '10G0/0/2'];
</script>

<template>
  <div class="pro-level-view">
    <div v-if="level === 'port'" class="pro-port-panel">
      <div class="pro-level-head">
        <b>端口面板 · {{ portDevice?.name ?? '未选择设备' }}</b>
        <span class="pro-demo-tag">演示模拟 · 非真实采集</span>
      </div>
      <div class="pro-port-grid">
        <div v-for="port in demoPorts" :key="port" class="pro-port-cell">
          <b>{{ port }}</b>
          <span>up · 演示</span>
        </div>
      </div>
    </div>
    <div v-else class="pro-level-cards">
      <div class="pro-level-head">
        <b>{{ level === 'zone' ? '模块（机柜列）' : '层级节点' }}</b>
        <span class="pro-demo-tag">演示模拟 · 非真实台账</span>
      </div>
      <button
        v-for="node in nodes"
        :key="node.id"
        type="button"
        class="pro-level-card"
        :class="{ active: node.id === selectedId }"
        @click="emit('pick', node.id)"
      >
        <b>{{ node.name }}</b>
        <span>{{ node.meta }}</span>
      </button>
    </div>
  </div>
</template>
