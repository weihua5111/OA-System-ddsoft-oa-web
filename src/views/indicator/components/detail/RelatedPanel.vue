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
  <NCard size="small" :bordered="false">
    <!-- 20261115-chenweihua：关联页签移到卡片头部，和「拓展应用」标题同一行 -->
    <template #header>
      <div class="im-rel__head">
        <span class="im-rel__heading">拓展应用</span>
        <NTabs :value="tab" type="line" size="small" class="im-rel__tabs" @update:value="setTab">
          <!-- 只借用页签条，内容在下方单独渲染；20261115-chenweihua：标签文字必须走 #tab 插槽，仅传 tab 会渲染成空白 -->
          <NTabPane name="relInd">
            <template #tab>关联指标</template>
          </NTabPane>
          <NTabPane name="relApp">
            <template #tab>关联应用</template>
          </NTabPane>
        </NTabs>
      </div>
    </template>

    <div v-if="tab === 'relInd'" class="im-rel__grid">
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

    <div v-else class="im-rel__grid">
      <NCard v-for="sc in scenes" :key="sc.id" size="small" hoverable class="im-rel__card" @click="openScene(sc)">
        <h5 class="im-rel__name">{{ sc.name }}</h5>
        <div class="im-rel__sub">{{ sc.domain }} · {{ sc.level }}</div>
        <div class="im-rel__sub">访问量 {{ fmtNum(sc.visits, 0) }}</div>
      </NCard>
      <NEmpty v-if="!scenes.length" description="暂无关联应用" class="im-rel__empty" />
    </div>
  </NCard>
</template>

<style scoped>
.im-rel__head {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.im-rel__heading {
  flex: none;
}

.im-rel__tabs {
  flex: 1 1 auto;
  min-width: 0;
}

/* 20261115-chenweihua：非 animated 时页签面板是 .n-tabs 的直接子节点（.n-tab-pane，带 8px 上内边距），
   只隐藏 .n-tabs-pane-wrapper 无效，空面板会把页签文字顶高，这里直接隐藏面板本身 */
.im-rel__tabs :deep(.n-tab-pane) {
  display: none;
}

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
