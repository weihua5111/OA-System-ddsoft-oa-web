<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务详情 Hero 区：图标瓦片 + 名称/简介 + 场景/形态/时段模式/资源语义徽标 + 主 CTA。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import { RESOURCE_TYPE_LABEL, SLOT_MODE_HINT, SLOT_MODE_LABEL, bizMeta, sceneIcon, sceneLabel } from '../shared/meta';

const props = defineProps<{
  service: Api.Reservation.ServiceCatalogItem;
}>();

const emit = defineEmits<{
  (e: 'book'): void;
  (e: 'recurring'): void;
}>();

const { t } = usePortalText();
const meta = computed(() => bizMeta(props.service.bizForm));
const icon = computed(() => sceneIcon(props.service.sceneId, meta.value.icon));
const scene = computed(() => props.service.sceneName || sceneLabel(props.service.sceneId));
const slotLabel = computed(() => SLOT_MODE_LABEL[props.service.slotMode] ?? '在线预约');
const slotHint = computed(() => SLOT_MODE_HINT[props.service.slotMode] ?? '');
const resLabel = computed(() => RESOURCE_TYPE_LABEL[props.service.resourceType] ?? '综合服务');
</script>

<template>
  <section class="rsv-panel hero" :class="`tone-${meta.tone}`">
    <div class="hero__main">
      <span class="hero__tile" aria-hidden="true">
        <RsvIcon :name="icon" :size="30" />
      </span>
      <!-- 20261228-chenweihua：服务信息改为两行，第一行标签+标题，第二行简介+提示 -->
      <div class="hero__text">
        <div class="hero__row">
          <h1 class="hero__title">{{ service.name }}</h1>
          <div class="hero__badges">
            <span class="rsv-chip rsv-chip--primary">{{ meta.label }}</span>
            <span class="rsv-chip">
              <RsvIcon name="layers" :size="12" />
              {{ scene }}
            </span>
            <span class="rsv-chip">{{ slotLabel }}</span>
            <span class="rsv-chip">{{ resLabel }}</span>
          </div>
        </div>
        <div class="hero__row">
          <p class="hero__desc">{{ service.description || service.summary || '暂无服务说明' }}</p>
          <p v-if="slotHint" class="hero__hint">{{ slotHint }}</p>
        </div>
      </div>
    </div>
    <div class="hero__cta">
      <NButton type="primary" size="large" @click="emit('book')">
        <template #icon>
          <RsvIcon name="calplus" :size="16" />
        </template>
        {{ t('action', 'book') }}
      </NButton>
      <NButton size="large" secondary @click="emit('recurring')">
        <template #icon>
          <RsvIcon name="repeat" :size="16" />
        </template>
        周期预约
      </NButton>
    </div>
  </section>
</template>

<style scoped>
.hero {
  --tile: var(--pv-primary);
  --tile-soft: var(--pv-primary-soft);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
}
.hero.tone-info {
  --tile: var(--pv-info);
  --tile-soft: var(--pv-info-soft);
}
.hero.tone-success {
  --tile: var(--pv-success);
  --tile-soft: var(--pv-success-soft);
}
.hero.tone-warning {
  --tile: var(--pv-warning);
  --tile-soft: var(--pv-warning-soft);
}
.hero.tone-danger {
  --tile: var(--pv-error);
  --tile-soft: var(--pv-error-soft);
}
.hero__main {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
  flex: 1 1 320px;
}
.hero__tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 4px);
  color: var(--tile);
  background: var(--tile-soft);
}
.hero__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.hero__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
}
.hero__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.hero__title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pv-text);
}
.hero__desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--pv-text-2);
}
.hero__hint {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.hero__cta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
