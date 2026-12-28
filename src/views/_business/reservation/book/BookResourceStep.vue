<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约向导·选资源步：富资源卡（名称/类型/标签/简介），点选回写 resourceId。
 */
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { RESOURCE_KIND_LABEL, RESOURCE_TYPE_LABEL } from '../shared/meta';

defineProps<{
  resources: Api.Reservation.Resource[];
  selectedId: string;
}>();

const emit = defineEmits<{
  (e: 'update:selectedId', id: string): void;
}>();
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="box" :size="16" />
        选择资源
      </span>
      <span class="res-hint">选择本次预约使用的资源</span>
    </div>
    <div class="rsv-panel__body">
      <div v-if="resources.length" class="res-grid">
        <button
          v-for="r in resources"
          :key="r.id"
          type="button"
          class="rsv-book__pick"
          :class="{ 'is-active': selectedId === r.id }"
          @click="emit('update:selectedId', r.id)"
        >
          <span class="pick__top">
            <span class="pick__icon" aria-hidden="true">
              <RsvIcon name="box" :size="18" />
            </span>
            <span class="pick__main">
              <strong class="pick__name">{{ r.name }}</strong>
              <span class="pick__meta">
                <span class="rsv-chip">{{ RESOURCE_KIND_LABEL[r.resourceKind] ?? '资源' }}</span>
                <span class="rsv-chip">{{ RESOURCE_TYPE_LABEL[r.resourceType] ?? '综合服务' }}</span>
              </span>
            </span>
            <span v-if="selectedId === r.id" class="pick__check" aria-hidden="true">
              <RsvIcon name="check" :size="16" />
            </span>
          </span>
          <span v-if="r.summary" class="pick__summary">{{ r.summary }}</span>
          <span v-if="r.tagNames?.length" class="pick__tags">
            <span v-for="tg in r.tagNames" :key="tg" class="rsv-chip">{{ tg }}</span>
          </span>
        </button>
      </div>
      <RsvEmpty v-else icon="box" title="暂无可选资源" description="该服务未配置资源或资源未开放，可直接进入下一步" />
    </div>
  </section>
</template>

<style scoped>
.res-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.res-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}
.rsv-book__pick {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  padding: 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 2px);
  background: var(--pv-surface);
  text-align: left;
  cursor: pointer;
  color: inherit;
  font: inherit;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.15s ease;
}
.rsv-book__pick:hover {
  border-color: var(--pv-primary);
  transform: translateY(-1px);
  box-shadow: var(--pv-shadow-sm);
}
.rsv-book__pick.is-active {
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-sm);
  background: var(--pv-primary-softer);
}
.pick__top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.pick__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: var(--pv-radius);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.pick__main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}
.pick__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pv-text);
}
.pick__meta,
.pick__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.pick__check {
  flex: none;
  color: var(--pv-primary);
}
.pick__summary {
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
</style>
