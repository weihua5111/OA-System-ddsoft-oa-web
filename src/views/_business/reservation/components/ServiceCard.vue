<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务卡片（广场 / 活动报名共用）：图标瓦片 + 名称 + 简介 + 元信息标签 + 详情与主操作。
 * 仅负责展示和上抛事件，路由跳转由页面决定。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { RESOURCE_TYPE_LABEL, SLOT_MODE_LABEL, bizMeta, sceneIcon, sceneLabel } from '../shared/meta';
import RsvIcon from './RsvIcon.vue';

const props = withDefaults(
  defineProps<{
    service: Api.Reservation.ServiceCatalogItem;
    /** 是否属于当前门户形态（打「当前门户」标记） */
    current?: boolean;
    /** 卡片主按钮文案，缺省按形态取（立即预约/立即报名/…） */
    cta?: string;
  }>(),
  { current: false, cta: '' }
);

const emit = defineEmits<{
  (e: 'open', id: string): void;
  (e: 'book', id: string): void;
}>();

const meta = computed(() => bizMeta(props.service.bizForm));
const icon = computed(() => sceneIcon(props.service.sceneId, meta.value.icon));
const desc = computed(() => props.service.description || props.service.summary || '暂无服务说明');
const scene = computed(() => props.service.sceneName || sceneLabel(props.service.sceneId));
const slotLabel = computed(() => SLOT_MODE_LABEL[props.service.slotMode] ?? '在线预约');
const resLabel = computed(() => RESOURCE_TYPE_LABEL[props.service.resourceType] ?? '综合服务');
const buttonText = computed(() => props.cta || meta.value.cta);

/** 主按钮点击：阻止冒泡到卡片（避免同时触发打开详情），事件缺省时（测试 stub）也能安全执行 */
function onBook(e?: MouseEvent) {
  e?.stopPropagation?.();
  emit('book', props.service.id);
}
</script>

<template>
  <article
    class="rsv-svc card"
    :class="[`tone-${meta.tone}`, { 'is-current': current }]"
    :data-service-id="service.id"
    @click="emit('open', service.id)"
  >
    <header class="card__top">
      <span class="card__tile" aria-hidden="true">
        <RsvIcon :name="icon" :size="22" />
      </span>
      <div class="card__badges">
        <span v-if="current" class="rsv-chip rsv-chip--primary">当前门户</span>
        <span class="rsv-chip">{{ meta.short }}</span>
      </div>
    </header>

    <h3 class="card__title">{{ service.name }}</h3>
    <p class="card__desc">{{ desc }}</p>

    <div class="card__meta">
      <span class="rsv-chip">
        <RsvIcon name="layers" :size="12" />
        {{ scene }}
      </span>
      <span class="rsv-chip">{{ slotLabel }}</span>
      <span class="rsv-chip">{{ resLabel }}</span>
    </div>

    <footer class="card__foot">
      <button type="button" class="card__more" @click.stop="emit('open', service.id)">
        查看详情
        <RsvIcon name="arrowright" :size="13" />
      </button>
      <NButton size="small" type="primary" round :data-test="'book-' + service.id" @click="onBook">
        {{ buttonText }}
      </NButton>
    </footer>
  </article>
</template>

<style scoped>
.rsv-svc {
  --tile: var(--pv-primary);
  --tile-soft: var(--pv-primary-soft);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  cursor: pointer;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
  animation: rsv-svc-in 0.26s ease-out both;
}
.rsv-svc:hover {
  transform: translateY(-2px);
  border-color: var(--tile);
  box-shadow: var(--pv-shadow-md);
}
.rsv-svc.is-current {
  border-color: var(--tile);
}
.rsv-svc.tone-info {
  --tile: var(--pv-info);
  --tile-soft: var(--pv-info-soft);
}
.rsv-svc.tone-success {
  --tile: var(--pv-success);
  --tile-soft: var(--pv-success-soft);
}
.rsv-svc.tone-warning {
  --tile: var(--pv-warning);
  --tile-soft: var(--pv-warning-soft);
}
.rsv-svc.tone-danger {
  --tile: var(--pv-error);
  --tile-soft: var(--pv-error-soft);
}
.card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.card__tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--tile);
  background: var(--tile-soft);
}
.card__badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}
.card__title {
  margin: 0;
  font-size: 15.5px;
  font-weight: 650;
  line-height: 1.4;
  color: var(--pv-text);
}
.card__desc {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--pv-muted);
}
.card__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--pv-border-soft);
}
.card__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 12.5px;
  color: var(--pv-muted);
  transition: color 0.15s ease;
}
.card__more:hover {
  color: var(--tile);
}
@keyframes rsv-svc-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>
