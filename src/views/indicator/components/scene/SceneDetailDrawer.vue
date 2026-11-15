<script setup lang="ts">
/**
 * 指标在线动态监测 — 场景详情抽屉（FR-SCENE-03/04）
 * 依赖：../../data/service
 * 被依赖：../../scene.vue
 * 口径：场景未显式配置 indicators 时按「同指标域＋启用」展示，并在界面上写明来源，
 *       不让人误以为这是场景配置里存的关联清单。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { IndicatorRow, Scene } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { fmtNum } from '../../utils';

const props = defineProps<{ show: boolean; scene: Scene | null }>();

const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const router = useRouter();

const loading = ref(false);
const all = ref<IndicatorRow[]>([]);

const ROLES = [
  { level: '决策层', role: '集团/省公司领导', usage: '驾驶舱总览、趋势研判、重大事项督办' },
  { level: '管理层', role: '部门负责人 / 运监', usage: '指标分解、预警跟踪、考核对标' },
  { level: '执行层', role: '专责 / 班组', usage: '数据填报、工单办理、整改反馈' }
];

const explicit = computed(() => Boolean(props.scene?.indicators?.length));

const inds = computed(() => {
  const sc = props.scene;
  if (!sc) return [];
  if (sc.indicators?.length) {
    return sc.indicators.map(id => all.value.find(i => i.id === id)).filter((i): i is IndicatorRow => Boolean(i));
  }
  return all.value.filter(i => i.domain === sc.domain && i.status === '启用');
});

const direct = computed(() => inds.value.filter(i => i.source === '接口直采').length);

const description = computed(() => {
  const sc = props.scene;
  if (!sc) return '';
  return `${sc.name}场景面向${sc.domain}领域，覆盖 ${sc.level} 层级，属于${sc.cat}类场景。通过「指标组合＋监测规则＋可视化看板」支撑业务闭环：全景总览 → 异常定位 → 工单处置 → 复盘评价。`;
});

watch(
  () => props.show,
  async open => {
    if (!open) return;
    loading.value = true;
    try {
      all.value = (await DS.get('indicators')).list;
    } finally {
      loading.value = false;
    }
  }
);

function openIndicator(id: string) {
  emit('update:show', false);
  router.push(`/indicator/detail/${id}`);
}
</script>

<template>
  <NDrawer :show="show" :width="600" @update:show="emit('update:show', $event)">
    <NDrawerContent :title="`场景详情 · ${scene?.name ?? ''}`" closable>
      <NSpin :show="loading">
        <template v-if="scene">
          <NDivider title-placement="left">场景说明</NDivider>
          <NAlert type="info" :bordered="false">{{ description }}</NAlert>

          <NDivider title-placement="left">应用角色（分层级）</NDivider>
          <NDataTable
            :columns="[
              { title: '层级', key: 'level', width: 90 },
              { title: '角色', key: 'role', width: 170 },
              { title: '核心用法', key: 'usage' }
            ]"
            :data="ROLES"
            size="small"
            :bordered="false"
            :row-key="(r: { level: string }) => r.level"
          />

          <NDivider title-placement="left">关联指标（{{ inds.length }}）</NDivider>
          <p v-if="!explicit" class="im-sdrawer__note">
            该场景未显式配置关联指标，以下按「{{ scene.domain }}」域内启用指标展示。
          </p>
          <div v-if="inds.length" class="im-sdrawer__grid">
            <NCard
              v-for="i in inds"
              :key="i.id"
              size="small"
              hoverable
              class="im-sdrawer__card"
              @click="openIndicator(i.id)"
            >
              <div class="im-sdrawer__name">{{ i.name }}</div>
              <div class="im-sdrawer__value">
                {{ fmtNum(i.derive?.cur, i.precision) }}
                <small>{{ i.unit }}</small>
              </div>
              <div class="im-sdrawer__meta">{{ i.dept }} · {{ i.source }}</div>
            </NCard>
          </div>
          <NEmpty v-else description="该场景暂未关联指标" class="im-sdrawer__empty" />

          <NDivider title-placement="left">数据支撑度</NDivider>
          <NDescriptions :column="1" bordered size="small" label-placement="left">
            <NDescriptionsItem label="直采覆盖">{{ direct }} / {{ inds.length }} 项接口直采</NDescriptionsItem>
            <NDescriptionsItem label="穿透能力">支持 网→省→地 逐级穿透</NDescriptionsItem>
            <NDescriptionsItem label="质量保障">四性监测全量覆盖</NDescriptionsItem>
            <NDescriptionsItem label="实时性">T-1 月（实时类指标秒级）</NDescriptionsItem>
          </NDescriptions>
        </template>
        <NEmpty v-else description="场景不存在或已被移除" />
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.im-sdrawer__note {
  margin: 0 0 10px;
  font-size: 11px;
  line-height: 1.7;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sdrawer__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 10px;
  min-height: 96px;
}

.im-sdrawer__card {
  cursor: pointer;
}

.im-sdrawer__name {
  font-size: 13px;
  font-weight: 600;
}

.im-sdrawer__value {
  margin-top: 6px;
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}

.im-sdrawer__value small {
  margin-left: 4px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sdrawer__meta {
  margin-top: 2px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sdrawer__empty {
  padding: 24px 0;
}
</style>
