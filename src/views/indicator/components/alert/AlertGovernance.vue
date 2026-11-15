<script setup lang="ts">
/**
 * 指标在线动态监测 — 告警治理（规划文档 FE-P0-11 / D1~D4·D7）
 *
 * 依赖：data/service 的 alertSilences / alertInhibitions / alertRoutes / alertMeta
 * 被依赖：alert.vue 的「告警治理」页签
 * 约束：① 告警疲劳治理的四件套——分组、抑制、静默、风暴上限，必须在界面上可配置可解释；
 *       ② 元监控（检出延迟/误报率/覆盖率）来自算法检出与人工确认的对比，是检测器自身的体检；
 *       ③ 未接通的渠道一律不冒充可用。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NSwitch, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AlertInhibition, AlertRoute, AlertSilence, LampKey } from '@/types/api/indicator';
import ImState from '@/views/indicator/components/ImState.vue';
import { LAMP_META } from '@/views/indicator/constants';
import { DS } from '@/views/indicator/data/service';

const message = useMessage();
const loading = ref(false);
const silences = ref<AlertSilence[]>([]);
const inhibitions = ref<AlertInhibition[]>([]);
const routes = ref<AlertRoute[]>([]);
const meta = ref<{
  precision: number;
  recall: number;
  falseRate: number;
  coverage: number;
  missed: number;
  detected: number;
} | null>(null);

const GROUP_LIMIT = 50;

const metaCards = computed(() => {
  if (!meta.value) return [];
  return [
    { label: '检出量', value: String(meta.value.detected), hint: '算法标记的异常点总数' },
    { label: '准确率', value: `${meta.value.precision}%`, hint: '算法检出中被人工确认的比例' },
    { label: '误报率', value: `${meta.value.falseRate}%`, hint: '低于 30% 才算噪声可控' },
    { label: '覆盖率', value: `${meta.value.coverage}%`, hint: '被确认告警占全部监测期的比例' }
  ];
});

const silenceColumns = computed<DataTableColumns<AlertSilence>>(() => [
  { title: '窗口名称', key: 'name', minWidth: 150 },
  { title: '生效范围', key: 'scope', minWidth: 160 },
  { title: '原因', key: 'reason', minWidth: 180 },
  { title: '起止时间', key: 'time', minWidth: 200, render: row => `${row.from} ~ ${row.to}` },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        value: row.enabled,
        onUpdateValue: (value: boolean) => saveSilence({ ...row, enabled: value })
      })
  }
]);

const inhibitionColumns = computed<DataTableColumns<AlertInhibition>>(() => [
  { title: '规则名称', key: 'name', minWidth: 160 },
  { title: '抑制源', key: 'source', width: 130 },
  { title: '被抑制范围', key: 'target', minWidth: 150 },
  { title: '说明', key: 'reason', minWidth: 220 },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        value: row.enabled,
        onUpdateValue: (value: boolean) => saveInhibition({ ...row, enabled: value })
      })
  }
]);

const routeColumns = computed<DataTableColumns<AlertRoute>>(() => [
  {
    title: '预警级别',
    key: 'level',
    width: 100,
    align: 'center',
    render: row =>
      h(
        NTag,
        { size: 'small', bordered: false, style: { color: LAMP_META[row.level as LampKey].color } },
        { default: () => LAMP_META[row.level as LampKey].label }
      )
  },
  { title: '适用范围', key: 'scope', minWidth: 140 },
  { title: '接收人', key: 'receivers', minWidth: 180, render: row => row.receivers.join('、') },
  { title: '渠道', key: 'channel', width: 110 },
  { title: '升级时限', key: 'escalateAfter', width: 100 },
  { title: '升级动作', key: 'escalation', minWidth: 200 },
  {
    title: '状态',
    key: 'enabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        value: row.enabled,
        onUpdateValue: (value: boolean) => saveRoute({ ...row, enabled: value })
      })
  }
]);

function errText(err: unknown) {
  return err instanceof Error ? err.message : '操作失败';
}

async function saveSilence(silence: AlertSilence) {
  try {
    await DS.mutate('silenceSave', { silence });
    message.success(`静默窗口「${silence.name}」已更新`);
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

async function saveInhibition(inhibition: AlertInhibition) {
  try {
    await DS.mutate('inhibitionSave', { inhibition });
    message.success(`抑制规则「${inhibition.name}」已更新`);
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

async function saveRoute(route: AlertRoute) {
  try {
    await DS.mutate('routeSave', { route });
    message.success(`路由规则「${route.id}」已更新`);
    await load();
  } catch (err) {
    message.error(errText(err));
  }
}

async function load() {
  loading.value = true;
  try {
    const [sil, inh, rt, m] = await Promise.all([
      DS.get('alertSilences'),
      DS.get('alertInhibitions'),
      DS.get('alertRoutes'),
      DS.get('alertMeta')
    ]);
    silences.value = sil;
    inhibitions.value = inh;
    routes.value = rt;
    meta.value = m;
  } catch (err) {
    message.error(errText(err));
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-gov">
      <div class="im-gov__meta">
        <div v-for="card in metaCards" :key="card.label" class="im-gov__meta-card">
          <span class="im-gov__meta-label">{{ card.label }}</span>
          <span class="im-gov__meta-value">{{ card.value }}</span>
          <span class="im-gov__meta-hint">{{ card.hint }}</span>
        </div>
      </div>

      <NAlert type="info" :bordered="false" size="small">
        <span class="im-gov__note">
          分组：同「指标＋单位＋周期」的告警合并为一条推送；风暴上限：单指标单日最多
          {{ GROUP_LIMIT }} 条，超出部分合并为一条汇总；等待期：条件需连续命中 N 个周期才触发。
        </span>
      </NAlert>

      <section class="im-gov__block">
        <h4 class="im-gov__title">静默窗口</h4>
        <p class="im-gov__desc">计划维护、节假日、采集窗口期间临时不告警。</p>
        <NDataTable :columns="silenceColumns" :data="silences" :bordered="false" size="small" :scroll-x="900">
          <template #empty>
            <ImState status="empty" text="暂无静默窗口" hint="临时维护或已知噪声时段可在此登记静默" />
          </template>
        </NDataTable>
      </section>

      <section class="im-gov__block">
        <h4 class="im-gov__title">抑制规则</h4>
        <p class="im-gov__desc">上级单位已告警时，压制下级同指标告警，避免一次事件响几十条。</p>
        <NDataTable :columns="inhibitionColumns" :data="inhibitions" :bordered="false" size="small" :scroll-x="900">
          <template #empty>
            <ImState status="empty" text="暂无抑制规则" hint="下游指标异常时可抑制上游告警，避免告警风暴" />
          </template>
        </NDataTable>
      </section>

      <section class="im-gov__block">
        <h4 class="im-gov__title">路由与升级</h4>
        <p class="im-gov__desc">按预警级别分发给责任人；超时未处置自动升级，并可生成处置工单。</p>
        <NDataTable :columns="routeColumns" :data="routes" :bordered="false" size="small" :scroll-x="1080">
          <template #empty>
            <ImState status="empty" text="暂无路由规则" hint="可配置不同级别的通知对象与升级路径" />
          </template>
        </NDataTable>
      </section>
    </div>
  </NSpin>
</template>

<style scoped>
.im-gov {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.im-gov__meta {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.im-gov__meta-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 6px;
}

.im-gov__meta-label {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-gov__meta-value {
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-gov__meta-hint {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-gov__note {
  font-size: 12px;
  line-height: 1.6;
}

.im-gov__block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.im-gov__title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-gov__desc {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

@media (width <= 860px) {
  .im-gov__meta {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
