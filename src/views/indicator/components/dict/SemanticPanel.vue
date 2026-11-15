<script setup lang="ts">
/**
 * 指标在线动态监测 — 指标语义层面板（规划文档 FE-P0-01 / A1 / A3）
 *
 * 依赖：data/service、data/analytics（无）
 * 被依赖：components/dict/DictDetailDrawer.vue
 * 约束：语义层四层（实体→维度→度量→指标）只读展示，口径的增改在 CaliberPanel；
 *       可加性是比率指标能否跨维度相加的硬约束，必须显性呈现，不能只藏在说明里。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { SemanticEntity, UnitConversion } from '@/types/api/indicator';
import ImState from '@/views/indicator/components/ImState.vue';
import { DS } from '@/views/indicator/data/service';
import { errText } from '../../utils';

const props = defineProps<{ indicatorId: string }>();

const loading = ref(false);
const semantics = ref<SemanticEntity | null>(null);
const conversions = ref<UnitConversion[]>([]);

const message = useMessage();

const ADDITIVE_TEXT: Record<string, string> = {
  additive: '可加：各维度值可直接相加',
  semi: '半可加：时间维度可加，维度维度不可加',
  'non-additive': '不可加：比率类指标跨维度相加无意义，只可加权平均'
};

const layers = computed(() => {
  const s = semantics.value;
  if (!s) return [];
  return [
    { key: '实体', name: s.entity, desc: `粒度：${s.grain}` },
    { key: '维度', name: s.dimensions.map(d => d.name).join('、') || '—', desc: '可分组维度' },
    { key: '度量', name: s.measure, desc: `聚合方式：${s.measureType}` },
    { key: '指标', name: props.indicatorId, desc: '业务口径' }
  ];
});

async function load() {
  if (!props.indicatorId) return;
  loading.value = true;
  try {
    const [sem, conv] = await Promise.all([
      DS.get('indicatorSemantics', { id: props.indicatorId }),
      DS.get('unitConversions')
    ]);
    semantics.value = sem;
    conversions.value = conv;
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(() => props.indicatorId, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-sem">
      <template v-if="semantics">
        <div class="im-sem__layers">
          <div v-for="(layer, i) in layers" :key="layer.key" class="im-sem__layer">
            <div class="im-sem__layer-head">
              <span class="im-sem__layer-key">{{ layer.key }}</span>
              <span v-if="i < layers.length - 1" class="im-sem__arrow">→</span>
            </div>
            <div class="im-sem__layer-name">{{ layer.name }}</div>
            <div class="im-sem__layer-desc">{{ layer.desc }}</div>
          </div>
        </div>

        <NAlert :type="semantics.additive === 'non-additive' ? 'warning' : 'info'" :bordered="false" size="small">
          <span class="im-sem__additive">可加性：{{ ADDITIVE_TEXT[semantics.additive] }}</span>
        </NAlert>

        <NDivider title-placement="left">业务限定条件</NDivider>
        <ul class="im-sem__filters">
          <li v-for="f in semantics.filters" :key="f">{{ f }}</li>
        </ul>

        <NDivider title-placement="left">责任人</NDivider>
        <NDescriptions :column="2" label-placement="left" bordered size="small">
          <NDescriptionsItem label="业务责任人">{{ semantics.ownerBiz }}</NDescriptionsItem>
          <NDescriptionsItem label="数据责任人">{{ semantics.ownerData }}</NDescriptionsItem>
          <NDescriptionsItem label="源端系统">{{ semantics.srcSystem }}</NDescriptionsItem>
          <NDescriptionsItem label="物理表">{{ semantics.table }}</NDescriptionsItem>
        </NDescriptions>

        <NDivider title-placement="left">单位换算表</NDivider>
        <p class="im-sem__hint">跨层级对比时按此换算，换算关系由平台统一维护。</p>
        <NDataTable
          :data="conversions"
          :columns="[
            { title: '原单位', key: 'from', width: 110 },
            { title: '目标单位', key: 'to', width: 110 },
            { title: '换算系数', key: 'factor', width: 110, render: (row: UnitConversion) => row.factor },
            { title: '适用层级', key: 'levels' }
          ]"
          :bordered="false"
          size="small"
        >
          <template #empty>
            <ImState status="empty" text="暂无换算关系" hint="可在单位换算表中登记该指标的换算规则" />
          </template>
        </NDataTable>
      </template>
      <ImState v-else status="empty" text="该指标暂无语义层定义" hint="可先登记实体、粒度与度量，再配置可加性" />
    </div>
  </NSpin>
</template>

<style scoped>
.im-sem {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-sem__layers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.im-sem__layer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 6px;
}

.im-sem__layer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.im-sem__layer-key {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-sem__arrow {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.35);
}

.im-sem__layer-name {
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
  word-break: break-all;
}

.im-sem__layer-desc {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-sem__additive {
  font-size: 12px;
}

.im-sem__filters {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-sem__hint {
  margin: 0 0 8px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

@media (width <= 860px) {
  .im-sem__layers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
