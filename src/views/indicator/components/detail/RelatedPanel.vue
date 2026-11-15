<script setup lang="ts">
/**
 * 指标在线动态监测 — 拓展应用区（FR-IND-10 关联指标 / 关联应用）
 * 依赖：../ImYoy.vue
 * 被依赖：detail.vue
 */
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { IndicatorRow, Scene } from '@/types/api/indicator';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { fmtNum } from '../../utils';

defineProps<{ related: IndicatorRow[]; scenes: Scene[] }>();

const emit = defineEmits<{ openIndicator: [id: string]; openScene: [id: string] }>();

const message = useMessage();
const tab = ref('relInd');

function setTab(key: string) {
  tab.value = key;
}

function openIndicator(row: IndicatorRow) {
  if (row.status !== '启用') {
    message.warning('关联指标模型未上线，暂不可跳转');
    return;
  }
  emit('openIndicator', row.id);
}

function openScene(sc: Scene) {
  emit('openScene', sc.id);
}
</script>

<template>
  <NCard size="small" :bordered="false" title="拓展应用">
    <NTabs :value="tab" type="line" size="small" @update:value="setTab">
      <NTabPane name="relInd" tab="关联指标">
        <div class="im-rel__grid">
          <NCard
            v-for="r in related"
            :key="r.id"
            size="small"
            hoverable
            class="im-rel__card"
            :class="{ 'im-rel__card--off': r.status !== '启用' }"
            @click="openIndicator(r)"
          >
            <h5 class="im-rel__name">{{ r.name }}{{ r.status !== '启用' ? '（未上线）' : '' }}</h5>
            <div class="im-rel__num">
              {{ fmtNum(r.derive.cum, r.precision) }}
              <small class="im-rel__unit">{{ r.unit }}</small>
            </div>
            <div class="im-rel__sub">
              同比
              <ImYoy :value="r.derive.yoy" :dir="r.dir" :suffix="r.kind === 'rate' ? 'pp' : '%'" />
            </div>
          </NCard>
          <NEmpty v-if="!related.length" description="暂无关联指标" class="im-rel__empty" />
        </div>
      </NTabPane>

      <NTabPane name="relApp" tab="关联应用">
        <div class="im-rel__grid">
          <NCard v-for="sc in scenes" :key="sc.id" size="small" hoverable class="im-rel__card" @click="openScene(sc)">
            <h5 class="im-rel__name">{{ sc.name }}</h5>
            <div class="im-rel__sub">{{ sc.domain }} · {{ sc.level }}</div>
            <div class="im-rel__sub">访问量 {{ fmtNum(sc.visits, 0) }}</div>
          </NCard>
          <NEmpty v-if="!scenes.length" description="暂无关联应用" class="im-rel__empty" />
        </div>
      </NTabPane>
    </NTabs>
  </NCard>
</template>

<style scoped>
.im-rel__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
  min-height: 108px;
}

.im-rel__card {
  cursor: pointer;
}

.im-rel__card--off {
  opacity: 0.6;
}

.im-rel__name {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-rel__num {
  font-size: 18px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-rel__unit {
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-rel__sub {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.6);
}

.im-rel__empty {
  grid-column: 1 / -1;
  align-self: center;
}
</style>
