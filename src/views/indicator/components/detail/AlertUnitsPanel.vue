<script setup lang="ts">
/**
 * 指标在线动态监测 — 预警事项区（FR-IND-05 下级单位预警/关注清单）
 * 依赖：../ImLamp.vue、../ImYoy.vue
 * 被依赖：detail.vue
 */
import { computed, h } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import type { IndicatorKind, UnitValueRow } from '@/types/api/indicator';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImYoy from '@/views/indicator/components/ImYoy.vue';
import { LAMP_META } from '../../constants';

const props = defineProps<{ units: UnitValueRow[]; dir: number; kind: IndicatorKind }>();

const router = useRouter();

const warnUnits = computed(() => props.units.filter(u => u.level === 'warn' || u.level === 'watch'));
const suffix = computed(() => (props.kind === 'rate' ? 'pp' : '%'));

const columns: DataTableColumns<UnitValueRow> = [
  { title: '单位', key: 'unitName', minWidth: 120 },
  {
    title: '状态',
    key: 'level',
    width: 90,
    align: 'center',
    render: row => h(ImLamp, { level: row.level })
  },
  {
    title: '累计同比',
    key: 'yoy',
    width: 100,
    align: 'right',
    render: row => h(ImYoy, { value: row.yoy, dir: props.dir, suffix: suffix.value })
  }
];

function goAlert() {
  router.push('/indicator/alert');
}
</script>

<template>
  <NCard size="small" :bordered="false" title="预警事项" class="im-alertunits">
    <template #header-extra>
      <NButton text type="primary" size="small" @click="goAlert">全部明细 →</NButton>
    </template>

    <NEmpty v-if="!units.length" description="无数据" class="im-alertunits__empty" />
    <p v-else-if="!warnUnits.length" class="im-alertunits__ok" :style="{ color: LAMP_META.normal.color }">
      ✓ 下级单位执行正常，无预警/关注事项。
    </p>
    <NDataTable v-else :columns="columns" :data="warnUnits" :bordered="false" size="small" :max-height="240" />
  </NCard>
</template>

<style scoped>
.im-alertunits {
  height: 100%;
}

.im-alertunits__empty {
  padding: 24px 0;
}

.im-alertunits__ok {
  margin: 0;
  padding: 12px 0;
  font-size: 13px;
}
</style>
