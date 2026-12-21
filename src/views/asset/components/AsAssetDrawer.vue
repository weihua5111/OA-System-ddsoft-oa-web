<script setup lang="ts">
// 20261220-chenweihua：资产详情抽屉（快速预览：真实详情 + 最近事件 + 附件/标签数 + 打开完整档案）。
// 依赖：asset-detail 接口、use-asset-detail 映射、vue-router。被依赖：ledger.vue。
// 约束：移除 ../demo 数据函数依赖；只走真实接口，失败给明确空态并提示演示数据需切后台态。
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  getAssetDetailAttachments,
  getAssetDetailCard,
  getAssetDetailEvents,
  getAssetDetailLabels
} from '@/service/api/asset-detail';
import type { AssetCardVO, AssetEventVO } from '@/types/api/asset-detail';
import { demoCard, demoEvents } from '../demo/detail';
import { setDemoMode } from '../demo/mode';
import { isBackendMode, reloadAssetData } from '../demo/source';
import {
  assetStatusLabel,
  assetStatusTone,
  criticalityLabel,
  criticalityTone,
  depMethodLabel,
  errorText,
  eventTypeLabel,
  fmtMoneyValue,
  fmtNumberValue,
  fmtRate,
  lookupLabel,
  textOrDash,
  useStatusLabel,
  warrantyState
} from '../composables/use-asset-detail';
import DetailDemoEmpty from './detail/DetailDemoEmpty.vue';

const props = defineProps<{ show: boolean; assetId: string; assetTitle?: string }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

const router = useRouter();

const drawerShow = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const card = ref<AssetCardVO | null>(null);
const loading = ref(false);
const error = ref('');
const events = ref<AssetEventVO[]>([]);
const eventTotal = ref(0);
const eventsLoading = ref(false);
const eventsError = ref('');
const attachmentCount = ref<number | null>(null);
const labelCount = ref<number | null>(null);
const backendMode = computed(() => isBackendMode());
const switching = ref(false);
let seq = 0;

const drawerTitle = computed(() => {
  if (card.value) return `${textOrDash(card.value.assetName)} · ${textOrDash(card.value.assetNo)}`;
  return props.assetTitle || '资产快速预览';
});

const statusText = computed(() => {
  const raw = card.value?.status;
  return raw ? (assetStatusLabel[raw] ?? raw) : '—';
});
const statusTone = computed(() => assetStatusTone[card.value?.status ?? ''] ?? 'default');
const useStatusText = computed(() => lookupLabel(useStatusLabel, card.value?.useStatus));
const criticalityText = computed(() => lookupLabel(criticalityLabel, card.value?.criticality));
const criticalityTagTone = computed(() => criticalityTone[card.value?.criticality ?? ''] ?? 'default');
const depMethodText = computed(() => lookupLabel(depMethodLabel, card.value?.depreciationMethod));
const warrantyText = computed(() => {
  const state = warrantyState(card.value?.warrantyEnd);
  if (state === 'yes') return '在保';
  if (state === 'no') return '已过保';
  return '—';
});
const meterText = computed(() => {
  const value = card.value?.meterValue;
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  return `${value}${card.value?.meterUnit ? ` ${card.value.meterUnit}` : ''}`;
});
const countText = (value: number | null) => (value === null ? '—' : String(value));

function resetState(): void {
  card.value = null;
  loading.value = false;
  error.value = '';
  events.value = [];
  eventTotal.value = 0;
  eventsLoading.value = false;
  eventsError.value = '';
  attachmentCount.value = null;
  labelCount.value = null;
}

async function loadLight(id: string, current: number): Promise<void> {
  eventsLoading.value = true;
  eventsError.value = '';
  try {
    const page = await getAssetDetailEvents(id, { pageNum: 1, pageSize: 5 });
    if (current !== seq) return;
    const list = Array.isArray(page?.rows) ? page.rows : [];
    events.value = [...list]
      .sort((a, b) => String(b.eventTime ?? '').localeCompare(String(a.eventTime ?? '')))
      .slice(0, 5);
    eventTotal.value = Number(page?.total ?? list.length) || list.length;
  } catch (e) {
    if (current !== seq) return;
    events.value = [];
    eventTotal.value = 0;
    eventsError.value = errorText(e);
  } finally {
    if (current === seq) eventsLoading.value = false;
  }

  const [attResult, labelResult] = await Promise.allSettled([getAssetDetailAttachments(id), getAssetDetailLabels(id)]);
  if (current !== seq) return;
  attachmentCount.value =
    attResult.status === 'fulfilled' && Array.isArray(attResult.value) ? attResult.value.length : null;
  labelCount.value =
    labelResult.status === 'fulfilled' && Array.isArray(labelResult.value) ? labelResult.value.length : null;
}

function loadDemo(): void {
  // 演示态：读演示种子，不发任何后端请求
  seq += 1;
  const id = props.assetId;
  const demo = demoCard(id);
  card.value = demo;
  error.value = demo ? '' : '演示数据里没有这张资产';
  const all = demoEvents(id);
  events.value = all.slice(0, 5);
  eventTotal.value = all.length;
  eventsError.value = '';
  attachmentCount.value = null;
  labelCount.value = null;
}

async function load(): Promise<void> {
  if (!isBackendMode()) {
    loadDemo();
    return;
  }
  const id = props.assetId;
  if (!id) {
    card.value = null;
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const data = await getAssetDetailCard(id);
    if (current !== seq) return;
    if (!data || !data.id) {
      card.value = null;
      error.value = '未返回资产数据（可能资产不存在）';
      return;
    }
    card.value = data;
  } catch (e) {
    if (current !== seq) return;
    card.value = null;
    error.value = errorText(e);
    return;
  } finally {
    if (current === seq) loading.value = false;
  }
  loadLight(id, current);
}

function openFull(): void {
  if (!props.assetId) return;
  emit('update:show', false);
  router.push(`/asset/ledger/${props.assetId}`);
}

async function onSwitchToBackend(): Promise<void> {
  if (switching.value) return;
  switching.value = true;
  try {
    setDemoMode(false);
    await reloadAssetData();
    load();
  } finally {
    switching.value = false;
  }
}

function backToLedger(): void {
  emit('update:show', false);
  if (router.currentRoute.value.path !== '/asset/ledger') router.push('/asset/ledger');
}

watch(
  () => [props.show, props.assetId, backendMode.value] as const,
  ([show, id, backend]) => {
    if (!show) return;
    resetState();
    if (switching.value) return;
    if (!backend) {
      loadDemo();
      return;
    }
    if (!id) {
      card.value = null;
      error.value = '缺少资产 ID';
      return;
    }
    load();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  seq += 1;
});
</script>

<template>
  <NDrawer v-model:show="drawerShow" :width="720" placement="right">
    <NDrawerContent :title="drawerTitle" closable>
      <NAlert v-if="!backendMode" type="info" :bordered="false" class="demo-banner">
        当前为演示数据（未连接后台），下面是演示种子。
        <NButton text type="primary" :loading="switching" @click="onSwitchToBackend">切到后台态并重试</NButton>
      </NAlert>

      <div v-if="switching || (loading && !card)" class="state-box">
        <NSpin size="medium" />
        <span>正在加载资产预览…</span>
      </div>

      <DetailDemoEmpty
        v-else-if="!backendMode && !card"
        :switching="switching"
        :compact="true"
        @switch="onSwitchToBackend"
        @back="backToLedger"
      />

      <div v-else-if="!card" class="state-box">
        <NAlert type="error" :bordered="false" title="资产档案加载失败">
          {{ error || '请求失败，请稍后重试' }}
        </NAlert>
        <div class="error-hint">若正在查看演示种子资产，请先切到后台态后重试。</div>
        <NSpace :size="8">
          <NButton size="small" type="primary" @click="load">重试</NButton>
          <NButton size="small" :disabled="!assetId" @click="openFull">打开完整档案</NButton>
        </NSpace>
      </div>

      <template v-else>
        <div class="quick-tags">
          <NTag size="small" :bordered="false" :type="statusTone">{{ statusText }}</NTag>
          <NTag size="small" :bordered="false" type="default">使用状态：{{ useStatusText }}</NTag>
          <NTag v-if="card.criticality" size="small" :bordered="false" :type="criticalityTagTone">
            {{ criticalityText }}
          </NTag>
        </div>

        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="资产编码">{{ textOrDash(card.assetNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="分类">{{ textOrDash(card.categoryPath ?? card.categoryName) }}</NDescriptionsItem>
          <NDescriptionsItem label="品牌 / 型号">
            {{ textOrDash(card.brandName) }} / {{ textOrDash(card.model) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="序列号">{{ textOrDash(card.serialNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="数量单位">{{ textOrDash(card.quantity) }} {{ card.unit || '' }}</NDescriptionsItem>
          <NDescriptionsItem label="外部编号">{{ textOrDash(card.externalNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="所属部门">{{ textOrDash(card.deptName) }}</NDescriptionsItem>
          <NDescriptionsItem label="责任人">{{ textOrDash(card.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="位置" :span="2">{{ textOrDash(card.locationPath) }}</NDescriptionsItem>
          <NDescriptionsItem label="成本中心">{{ textOrDash(card.costCenter) }}</NDescriptionsItem>
          <NDescriptionsItem label="是否在保">{{ warrantyText }}</NDescriptionsItem>
          <NDescriptionsItem label="原值">{{ fmtMoneyValue(card.originalValue) }}</NDescriptionsItem>
          <NDescriptionsItem label="净值">{{ fmtMoneyValue(card.netValue) }}</NDescriptionsItem>
          <NDescriptionsItem label="折旧方法">{{ depMethodText }}</NDescriptionsItem>
          <NDescriptionsItem label="残值率">{{ fmtRate(card.salvageRate) }}</NDescriptionsItem>
          <NDescriptionsItem label="购置 / 启用">
            {{ textOrDash(card.purchaseDate) }} / {{ textOrDash(card.enableDate) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="质保到期">{{ textOrDash(card.warrantyEnd) }}</NDescriptionsItem>
          <NDescriptionsItem label="供应商">{{ textOrDash(card.supplierName ?? card.supplierId) }}</NDescriptionsItem>
          <NDescriptionsItem label="维保周期 / 下次">
            {{ fmtNumberValue(card.maintCycle, ' 天') }} / {{ textOrDash(card.nextMaintDate) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="累计维修">
            {{ fmtNumberValue(card.repairCount, ' 次') }} · {{ fmtMoneyValue(card.repairCost) }} · 停机
            {{ fmtNumberValue(card.downtimeHours, ' 小时') }}
          </NDescriptionsItem>
          <NDescriptionsItem label="读数">{{ meterText }}</NDescriptionsItem>
          <NDescriptionsItem label="备注" :span="2">{{ textOrDash(card.remark) }}</NDescriptionsItem>
        </NDescriptions>

        <div class="count-row">
          <span>事件 {{ eventTotal }} 条</span>
          <span>附件 {{ countText(attachmentCount) }} 个</span>
          <span>标签 {{ countText(labelCount) }} 个</span>
        </div>

        <div class="recent-title">最近事件</div>
        <div v-if="eventsLoading" class="state-box state-inline">
          <NSpin size="small" />
          <span>正在加载事件…</span>
        </div>
        <div v-else-if="eventsError" class="state-box state-inline">
          <NAlert type="error" :bordered="false">{{ eventsError || '请求失败，请稍后重试' }}</NAlert>
          <NButton size="small" @click="load">重试</NButton>
        </div>
        <div v-else-if="events.length" class="event-list">
          <div v-for="item in events" :key="item.id" class="event-row">
            <span class="event-type">{{ eventTypeLabel(item.eventType) }}</span>
            <span class="event-meta">
              {{ textOrDash(item.eventTime) }} · {{ textOrDash(item.operatorName ?? item.operator) }}
            </span>
            <span v-if="item.remark" class="event-note">{{ item.remark }}</span>
          </div>
        </div>
        <NEmpty v-else description="暂无事件记录" size="small" />
      </template>

      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="drawerShow = false">关闭</NButton>
          <NButton size="small" type="primary" :disabled="!assetId" @click="openFull">打开完整档案</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.demo-banner {
  margin-bottom: 12px;
}

.state-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.state-inline {
  padding: 6px 0;
}

.error-hint {
  font-size: 12px;
  color: var(--text-3);
}

.quick-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-bottom: 12px;
}

.count-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 14px;
  font-size: 12px;
  color: var(--text-2);
}

.recent-title {
  margin: 14px 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.event-list {
  display: flex;
  flex-direction: column;
}

.event-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: baseline;
  padding: 7px 4px;
  border-bottom: 1px solid var(--line-color);
}

.event-row:last-of-type {
  border-bottom: 0;
}

.event-type {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.event-meta {
  font-size: 12px;
  color: var(--text-3);
}

.event-note {
  flex-basis: 100%;
  font-size: 12px;
  color: var(--text-2);
}
</style>
