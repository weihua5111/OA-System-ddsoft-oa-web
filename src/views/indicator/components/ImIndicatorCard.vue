<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标卡片
 * 依赖：../charts、../constants、../store
 * 被依赖：首页关键指标、指标监测列表
 */
import { computed } from 'vue';
import { useMessage } from 'naive-ui';
import type { IndicatorRow, LampKey } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { sparkOption } from '../charts';
import { DOMAIN_COLOR } from '../constants';
import { useIndicatorStore } from '../store';
import { fmtNum } from '../utils';

const props = defineProps<{ row: IndicatorRow; level: LampKey }>();
const emit = defineEmits<{ (e: 'open', id: string): void }>();

const message = useMessage();
const store = useIndicatorStore();

const favorite = computed(() => store.isFavorite(props.row.id));

const sparkVals = computed(() => props.row.month.thisYear.filter((v): v is number => v !== null));

const sparkOpt = computed(() => sparkOption(sparkVals.value, DOMAIN_COLOR[props.row.domain]));

const yoySuffix = computed(() => (props.row.kind === 'rate' ? 'pp' : '%'));

async function toggleFavorite() {
  await store.toggleFavorite(props.row.id);
  message.success(favorite.value ? '已添加关注' : '已取消关注');
}

function open() {
  emit('open', props.row.id);
}
</script>

<template>
  <NCard size="small" :bordered="false" class="im-ind-card" hoverable @click="open">
    <div class="im-ind-card__top">
      <NTooltip>
        <template #trigger>
          <span class="im-ind-card__name">{{ row.name }}</span>
        </template>
        {{ row.name }}（{{ row.code }}）
      </NTooltip>
      <NButton text size="tiny" class="im-ind-card__fav" @click.stop="toggleFavorite">
        {{ favorite ? '★' : '☆' }}
      </NButton>
    </div>

    <div class="im-ind-card__val">
      {{ fmtNum(row.derive.cur, row.precision) }}
      <small>{{ row.unit }}</small>
    </div>

    <div class="im-ind-card__meta">
      <span>
        同比
        <ImYoy :value="row.derive.yoy" :dir="row.dir" :suffix="yoySuffix" />
      </span>
      <ImLamp :level="level" />
    </div>

    <ImChart :option="sparkOpt" height="26px" />

    <div class="im-ind-card__meta im-ind-card__meta--sub">
      <span>{{ row.source }} · {{ row.cycle }}</span>
      <span>{{ row.dept }}</span>
    </div>
  </NCard>
</template>

<style scoped>
.im-ind-card {
  cursor: pointer;
}

/* 20261115-chenweihua：内容区常态描边走主题分隔线并按卡片圆角裁切，悬停时描边转主色，强化可点击反馈 */
.im-ind-card :deep(.n-card-content) {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  transition: border-color 0.2s;
}

.im-ind-card:hover :deep(.n-card-content) {
  border-color: rgb(var(--primary-color) / 0.45);
}

.im-ind-card__top {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.im-ind-card__name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgb(var(--base-text-color));
}

.im-ind-card__fav {
  flex: none;
  font-size: 14px;
  color: rgb(var(--primary-color));
}

.im-ind-card__val {
  margin: 6px 0 4px;
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-ind-card__val small {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-ind-card__meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-ind-card__meta--sub {
  margin-top: 4px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}
</style>
