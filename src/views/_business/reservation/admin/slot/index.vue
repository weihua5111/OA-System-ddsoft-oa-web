<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 时段与排班页 /reservation/admin/slot：页头 + 统计 + 周模板/例外日双页签 + 批量生成。
 * 列表与抽屉逻辑拆到 slot-rule-panel.vue / slot-exception-panel.vue，本页只做数据加载与编排。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NDatePicker, NSelect, NTabPane, NTabs, NTag } from 'naive-ui';
import { serviceApi, slotApi } from '@/service/api/reservation';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';
import SlotExceptionPanel from './slot-exception-panel.vue';
import SlotRulePanel from './slot-rule-panel.vue';
import type { SlotRow, SlotService } from './slot-format';

const rules = ref<SlotRow[]>([]);
const exceptions = ref<SlotRow[]>([]);
const services = ref<SlotService[]>([]);
const loading = ref(false);
const activeTab = ref<'rules' | 'exceptions'>('rules');

const genRuleId = ref('');
const genFrom = ref('');
const genTo = ref('');
const generating = ref(false);
const genResult = ref<number | null>(null);
const removingId = ref('');

const RULE_OPTIONS = computed(() =>
  rules.value.map(r => ({ label: String(r.ruleName ?? r.name ?? r.id), value: r.id }))
);
const stats = computed(() => ({
  rules: rules.value.length,
  enabled: rules.value.filter(r => String(r.status ?? '0') !== '1').length,
  exceptions: exceptions.value.length,
  services: services.value.length
}));

async function load() {
  loading.value = true;
  try {
    const [r, e, s] = await Promise.all([
      slotApi.rulePage({ pageNum: 1, pageSize: 50 }),
      slotApi.exceptionPage({ pageNum: 1, pageSize: 50 }),
      serviceApi.page({ pageNum: 1, pageSize: 100 })
    ]);
    rules.value = (r?.error ? [] : (r?.data?.rows ?? [])) as SlotRow[];
    exceptions.value = (e?.error ? [] : (e?.data?.rows ?? [])) as SlotRow[];
    const svcRows = s?.error ? [] : (s?.data?.rows ?? []);
    services.value = svcRows.map(x => ({ id: String(x.id ?? ''), name: String(x.name ?? '') })).filter(x => x.id);
  } catch (err) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] load failed:', err);
    rules.value = [];
    exceptions.value = [];
    services.value = [];
  } finally {
    loading.value = false;
  }
}

function setTab(v: string) {
  activeTab.value = v === 'exceptions' ? 'exceptions' : 'rules';
}

async function generate() {
  if (generating.value) return;
  if (!genRuleId.value || !genFrom.value || !genTo.value) {
    window.$message?.warning('请先选择周模板并填写起止日期');
    return;
  }
  generating.value = true;
  try {
    const res = await slotApi.generate({ slotRuleId: genRuleId.value, from: genFrom.value, to: genTo.value });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '生成失败');
      genResult.value = null;
      return;
    }
    genResult.value = res.data ?? null;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] generate failed:', e);
    window.$message?.error((e as Error)?.message || '生成失败');
    genResult.value = null;
  } finally {
    generating.value = false;
  }
}

/** 删除周模板 / 例外日：removingId 跨两张表互斥，避免并发删除互相覆盖列表 */
async function removeRule(id: string) {
  if (removingId.value) return;
  removingId.value = id;
  try {
    const res = await slotApi.removeRule(id);
    if (!res.error) {
      window.$message?.success('周模板已删除');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '删除失败');
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[slot] removeRule failed:', e);
    window.$message?.error((e as Error)?.message || '删除失败');
  } finally {
    removingId.value = '';
  }
}

async function removeException(id: string) {
  if (removingId.value) return;
  removingId.value = id;
  try {
    const res = await slotApi.removeException(id);
    if (!res.error) {
      window.$message?.success('例外日已删除');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '删除失败');
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[slot] removeException failed:', e);
    window.$message?.error((e as Error)?.message || '删除失败');
  } finally {
    removingId.value = '';
  }
}

onMounted(load);
</script>

<template>
  <div class="rsv-page sl">
    <RsvPageHead
      title="时段排班"
      icon="clock"
      subtitle="维护服务的周模板时段与例外日（闭馆/检修/名额调整），并按日期区间批量生成可预约时段"
    >
      <template #actions>
        <NButton secondary size="small" :loading="loading" @click="load">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats">
      <RsvStat label="周模板规则" :value="stats.rules" hint="已配置的时段规则数" icon="clock" />
      <RsvStat label="启用规则" :value="stats.enabled" hint="状态为启用的规则数" icon="check" tone="success" />
      <RsvStat label="例外日" :value="stats.exceptions" hint="闭馆/检修/名额调整" icon="flag" tone="warning" />
      <RsvStat label="已配置服务" :value="stats.services" hint="服务下拉可选数量" icon="layers" tone="info" />
    </div>

    <NTabs class="sl__tabs" type="line" size="small" :value="activeTab" @update:value="setTab">
      <NTabPane name="rules" tab="周模板规则">
        <template #tab>周模板规则</template>
        <SlotRulePanel
          :rules="rules"
          :services="services"
          :removing-id="removingId"
          :loading="loading"
          @changed="load"
          @remove="removeRule"
        />
      </NTabPane>
      <NTabPane name="exceptions" tab="例外日">
        <template #tab>例外日</template>
        <SlotExceptionPanel
          :exceptions="exceptions"
          :services="services"
          :removing-id="removingId"
          :loading="loading"
          @changed="load"
          @remove="removeException"
        />
      </NTabPane>
    </NTabs>

    <section class="rsv-panel sl__gen-panel">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="bolt" :size="16" />
          批量生成时段
        </span>
        <span class="rsv-faint">只提交模板与日期区间，展开逻辑在后端；已存在的日期不会重复生成</span>
      </div>
      <div class="rsv-panel__body sl__gen">
        <NSelect
          class="sl__rule"
          :value="genRuleId"
          :options="RULE_OPTIONS"
          size="small"
          placeholder="选择周模板"
          @update:value="(v: string) => (genRuleId = v)"
        />
        <NDatePicker
          :formatted-value="genFrom || null"
          type="date"
          size="small"
          placeholder="开始日期"
          value-format="yyyy-MM-dd"
          @update:formatted-value="(v: string | null) => (genFrom = v ?? '')"
        />
        <NDatePicker
          :formatted-value="genTo || null"
          type="date"
          size="small"
          placeholder="结束日期"
          value-format="yyyy-MM-dd"
          @update:formatted-value="(v: string | null) => (genTo = v ?? '')"
        />
        <NButton class="sl__gen-btn" type="primary" size="small" :loading="generating" @click="generate">
          批量生成
        </NButton>
        <NTag v-if="genResult !== null" type="success" size="small" class="sl__result">已生成 {{ genResult }} 期</NTag>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sl__tabs :deep(.n-tabs-nav) {
  margin-bottom: 10px;
}
.sl__gen {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.sl__rule {
  width: 220px;
}
.sl__result {
  margin-left: 2px;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 640px) {
  .sl__rule {
    flex: 1 1 100%;
    width: auto;
  }
  .sl__gen :deep(.n-date-picker) {
    flex: 1 1 130px;
  }
}
</style>
