<script setup lang="ts">
/**
 * 指标在线动态监测 — 质量规则与亮灯口径（FR-DQ-11~13）
 * 依赖：../../data/service、../../constants
 * 被依赖：../../quality.vue
 */
import { h, onMounted, ref, watch } from 'vue';
import { NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { QualityRule } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { QUALITY_LAMP_COLOR } from '../../constants';
import { errText } from '../../utils';

withDefaults(defineProps<{ hint?: string }>(), {
  hint: '四性判别规则由质量引擎统一执行，结果写入上方矩阵与异常明细'
});

const store = useIndicatorStore();

const loading = ref(false);
const rules = ref<QualityRule[]>([]);

const message = useMessage();

const columns: DataTableColumns<QualityRule> = [
  {
    title: '质量性质',
    key: 'nature',
    width: 110,
    render: r => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => r.nature })
  },
  { title: '监测项', key: 'item', width: 240 },
  { title: '判别规则', key: 'rule', minWidth: 320 }
];

async function load() {
  loading.value = true;
  try {
    rules.value = await DS.get('qualityRules');
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <div class="im-qru">
    <NCard size="small" :bordered="false">
      <span class="im-qru__hint">{{ hint }}</span>
    </NCard>

    <NCard size="small" :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="rules"
          size="small"
          :row-key="(r: QualityRule) => `${r.nature}-${r.item}`"
        >
          <template #empty>
            <NEmpty description="暂无质量规则" />
          </template>
        </NDataTable>
      </NSpin>
    </NCard>

    <NCard size="small" :bordered="false" title="亮灯口径说明">
      <div class="im-qru__spec">
        <div>
          ① 四性顺序固定为：
          <b>及时性 → 完整性 → 合理性 → 一致性</b>
          ，任何页面不得调换。
        </div>
        <div>
          ② 灯色：
          <span :style="{ color: QUALITY_LAMP_COLOR.red }">红＝本级异常</span>
          ·
          <span :style="{ color: QUALITY_LAMP_COLOR.yellow }">黄＝下级异常/关注</span>
          ·
          <span :style="{ color: QUALITY_LAMP_COLOR.green }">绿＝正常</span>
          ·
          <span :style="{ color: QUALITY_LAMP_COLOR.gray }">灰＝未出数</span>
          。
        </div>
        <div>③ 合理性含 7 种判别方式：按率、按值、阈值、对标指标、对标倍率、对标线性函数、对标算数公式。</div>
        <div>④ 一致性比对「源系统 → 数据中心 → 运管平台」三端数值，任一不一致即亮灯并生成异常。</div>
        <div>⑤ 异常处置走质量工单闭环：发起 → 审批 → 处理反馈 → 运监确认；闭环率纳入月度质量通报。</div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.im-qru {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-qru__hint {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-qru__spec {
  font-size: 12px;
  line-height: 2.1;
  color: rgb(var(--base-text-color) / 0.75);
}
</style>
