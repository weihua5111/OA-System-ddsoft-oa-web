<script setup lang="ts">
/**
 * 选中连线时切换直线 / 曲线 / 折线。改完立刻重排包围盒。
 * 20260919-chenweihua
 */

import { computed } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { type ConnectorRouteKind, readRouteKind } from '../../core/connector/route';

defineOptions({ name: 'StudioConnectorPanel' });

const ROUTES: { id: ConnectorRouteKind; label: string }[] = [
  { id: 'straight', label: '直线' },
  { id: 'curve', label: '曲线' },
  { id: 'elbow', label: '折线' }
];

const document = useDocumentStore();
const selection = useSelectionStore();

const node = computed(() => {
  if (selection.selectedIds.length !== 1) return null;
  const current = document.findComponent(selection.selectedIds[0]);
  return current?.type === 'connector' ? current : null;
});

const kind = computed(() => readRouteKind(node.value?.props?.route));

function setRoute(next: ConnectorRouteKind) {
  const current = node.value;
  if (!current || kind.value === next) return;
  document.setNodeProps([current.id], { route: next });
}
</script>

<template>
  <section v-if="node" class="studio-group">
    <h4 class="studio-group__title">连线</h4>
    <div class="studio-route">
      <button
        v-for="item in ROUTES"
        :key="item.id"
        type="button"
        class="studio-chip"
        :class="{ 'is-active': kind === item.id }"
        @click="setRoute(item.id)"
      >
        {{ item.label }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.studio-route {
  display: flex;
  gap: 6px;
}
</style>
