<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务详情资源列表：卡片展示名称/类型/标签/状态，点选回写选中资源，支持直接带资源跳下单。
 */
import { NButton } from 'naive-ui';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { RESOURCE_KIND_LABEL, RESOURCE_TYPE_LABEL } from '../shared/meta';

defineProps<{
  resources: Api.Reservation.Resource[];
  selectedId: string;
}>();

const emit = defineEmits<{
  (e: 'update:selectedId', id: string): void;
  (e: 'book', resource: Api.Reservation.Resource): void;
}>();

const STATUS_LABEL: Record<string, string> = { enabled: '可用', disabled: '停用', maintenance: '维护中' };

function statusLabel(status?: string) {
  return status ? (STATUS_LABEL[status] ?? status) : '';
}
</script>

<template>
  <section class="rsv-panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="box" :size="16" />
        可选资源
      </span>
      <span class="res-count">共 {{ resources.length }} 项</span>
    </div>
    <div class="rsv-panel__body">
      <div v-if="resources.length" class="res-grid">
        <article v-for="r in resources" :key="r.id" class="res-card" :class="{ 'is-active': selectedId === r.id }">
          <button type="button" class="res-card__pick" @click="emit('update:selectedId', r.id)">
            <span class="res-card__icon" aria-hidden="true">
              <RsvIcon name="box" :size="18" />
            </span>
            <span class="res-card__body">
              <strong class="res-card__name">{{ r.name }}</strong>
              <span class="res-card__meta">
                <span class="rsv-chip">
                  {{ RESOURCE_KIND_LABEL[r.resourceKind] ?? RESOURCE_TYPE_LABEL[r.resourceType] ?? '资源' }}
                </span>
                <span
                  v-if="r.status"
                  class="rsv-chip"
                  :class="r.status === 'enabled' ? 'rsv-chip--success' : 'rsv-chip--warning'"
                >
                  {{ statusLabel(r.status) }}
                </span>
              </span>
              <span v-if="r.summary" class="res-card__summary">{{ r.summary }}</span>
              <span v-if="r.tagNames?.length" class="res-card__tags">
                <span v-for="tg in r.tagNames" :key="tg" class="rsv-chip">
                  <RsvIcon name="tag" :size="11" />
                  {{ tg }}
                </span>
              </span>
            </span>
            <span v-if="selectedId === r.id" class="res-card__check" aria-hidden="true">
              <RsvIcon name="check" :size="15" />
            </span>
          </button>
          <div class="res-card__foot">
            <span class="res-card__state">{{ selectedId === r.id ? '已选为本次预约资源' : '点击卡片选择资源' }}</span>
            <NButton size="tiny" secondary type="primary" @click="emit('book', r)">预约该资源</NButton>
          </div>
        </article>
      </div>
      <RsvEmpty v-else icon="box" title="暂无可选资源" description="该服务暂未关联可预约资源，可直接进入下单页继续" />
    </div>
  </section>
</template>

<style scoped>
.res-count {
  font-size: 12px;
  color: var(--pv-muted);
}
.res-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}
.res-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 2px);
  background: var(--pv-surface);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.res-card.is-active {
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-sm);
}
.res-card__pick {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: inherit;
  font: inherit;
}
.res-card__pick:hover {
  background: var(--pv-fill);
}
.res-card__icon {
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
.res-card__body {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  flex: 1;
}
.res-card__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pv-text);
}
.res-card__meta,
.res-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.res-card__summary {
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
.res-card__check {
  flex: none;
  color: var(--pv-primary);
}
.res-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.res-card__state {
  font-size: 11.5px;
  color: var(--pv-muted);
}
</style>
