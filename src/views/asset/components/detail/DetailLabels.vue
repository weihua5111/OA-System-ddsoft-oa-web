<script setup lang="ts">
// 20261220-chenweihua：资产详情「标签」列表 + 生成/重打（留痕原因）+ 浏览器打印。
// 依赖：asset-detail 标签接口、use-asset-detail 映射、DetailQrCode。
// 被依赖：ledger-detail.vue。约束：重打原因必填（DAMAGE/LOST/INFO_CHANGED/FIRST_PRINT）。
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { generateAssetDetailLabel, getAssetDetailLabels } from '@/service/api/asset-detail';
import type { AssetLabelGenerateDTO, AssetLabelVO } from '@/types/api/asset-detail';
import { isBackendMode } from '../../demo/source';
import {
  errorText,
  labelReasonLabel,
  labelStatusLabel,
  labelTypeLabel,
  textOrDash
} from '../../composables/use-asset-detail';
import DetailQrCode from './DetailQrCode.vue';

const props = defineProps<{ assetId: string; assetName?: string; assetNo?: string }>();

const backendMode = computed(() => isBackendMode());
const rows = ref<AssetLabelVO[]>([]);
const loading = ref(false);
const error = ref('');
let seq = 0;

const genShow = ref(false);
const generating = ref(false);
const genForm = ref<{
  reason: AssetLabelGenerateDTO['reason'];
  labelType: NonNullable<AssetLabelGenerateDTO['labelType']>;
}>({ reason: 'FIRST_PRINT', labelType: 'QRCODE' });

const printShow = ref(false);
const printLabel = ref<AssetLabelVO | null>(null);
const genModalStyle = { width: '420px' };
const printModalStyle = { width: '460px' };

const reasonOptions = Object.entries(labelReasonLabel).map(([value, label]) => ({ label, value }));
const labelTypeOptions = Object.entries(labelTypeLabel).map(([value, label]) => ({ label, value }));

async function load(): Promise<void> {
  if (!isBackendMode()) {
    seq += 1;
    rows.value = [];
    loading.value = false;
    error.value = '';
    return;
  }
  const id = props.assetId;
  if (!id) {
    rows.value = [];
    error.value = '缺少资产 ID';
    return;
  }
  seq += 1;
  const current = seq;
  loading.value = true;
  error.value = '';
  try {
    const list = await getAssetDetailLabels(id);
    if (current !== seq) return;
    rows.value = Array.isArray(list) ? list : [];
  } catch (e) {
    if (current !== seq) return;
    rows.value = [];
    error.value = errorText(e);
  } finally {
    if (current === seq) loading.value = false;
  }
}

watch([() => props.assetId, () => isBackendMode()], load, { immediate: true });
onBeforeUnmount(() => {
  seq += 1;
});

function openGenerate(): void {
  const hasActive = rows.value.some(item => item.status === 'ACTIVE');
  genForm.value = { reason: hasActive ? 'INFO_CHANGED' : 'FIRST_PRINT', labelType: 'QRCODE' };
  genShow.value = true;
}

async function submitGenerate(): Promise<void> {
  if (!isBackendMode()) {
    // 演示态不允许发写请求
    genShow.value = false;
    return;
  }
  if (generating.value) return;
  generating.value = true;
  try {
    const created = await generateAssetDetailLabel(props.assetId, {
      reason: genForm.value.reason,
      labelType: genForm.value.labelType
    });
    genShow.value = false;
    window.$message?.success('标签已生成');
    await load();
    const target =
      created && created.id ? created : (rows.value.find(item => item.status === 'ACTIVE') ?? rows.value[0]);
    if (target) {
      printLabel.value = target;
      printShow.value = true;
    }
  } catch (e) {
    window.$message?.error(errorText(e));
  } finally {
    generating.value = false;
  }
}

function openPrint(row: AssetLabelVO): void {
  printLabel.value = row;
  printShow.value = true;
}

function printNow(): void {
  window.print();
}

function labelTypeText(value?: string | null): string {
  if (!value) return '—';
  return labelTypeLabel[value] ?? value;
}

function statusText(value?: string | null): string {
  if (!value) return '—';
  return labelStatusLabel[value] ?? value;
}

function reasonText(value?: string | null): string {
  if (!value) return '—';
  return labelReasonLabel[value] ?? value;
}
</script>

<template>
  <div class="labels-panel">
    <div class="labels-toolbar">
      <NButton v-if="backendMode" size="small" type="primary" @click="openGenerate">生成 / 重打标签</NButton>
      <span class="labels-tip">重打必须选择原因并留痕；一张卡片仅一张有效主标签</span>
    </div>

    <NAlert v-if="!backendMode" type="info" :bordered="false">
      演示数据未提供标签；切到后台态可查看与生成真实标签。
    </NAlert>

    <div v-if="loading" class="state-box">
      <NSpin size="small" />
      <span>正在加载标签…</span>
    </div>

    <div v-else-if="error" class="state-box">
      <NAlert type="error" :bordered="false">{{ error || '请求失败，请稍后重试' }}</NAlert>
      <NButton size="small" type="primary" @click="load">重试</NButton>
    </div>

    <template v-else-if="rows.length">
      <div v-for="row in rows" :key="row.id" class="label-row">
        <div class="label-main">
          <div class="label-head">
            <strong>{{ textOrDash(row.labelNo) }}</strong>
            <NTag size="small" :bordered="false" :type="row.status === 'ACTIVE' ? 'success' : 'default'">
              {{ statusText(row.status) }}
            </NTag>
            <NTag v-if="row.isPrimary === '1'" size="small" :bordered="false" type="info">主标签</NTag>
          </div>
          <span class="label-meta">
            {{ labelTypeText(row.labelType) }} · {{ reasonText(row.reason) }} · {{ textOrDash(row.createTime) }}
          </span>
          <span class="label-payload">{{ textOrDash(row.qrPayload) }}</span>
        </div>
        <NButton size="tiny" @click="openPrint(row)">打印</NButton>
      </div>
    </template>

    <NEmpty v-else description="暂无标签，可点击「生成 / 重打标签」创建" size="small" />

    <NModal v-model:show="genShow" preset="card" title="生成 / 重打标签" :style="genModalStyle" :mask-closable="false">
      <NForm label-placement="left" label-width="88" size="small">
        <NFormItem label="重打原因" required>
          <NSelect v-model:value="genForm.reason" :options="reasonOptions" />
        </NFormItem>
        <NFormItem label="标签类型">
          <NSelect v-model:value="genForm.labelType" :options="labelTypeOptions" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton size="small" @click="genShow = false">取消</NButton>
          <NButton size="small" type="primary" :loading="generating" @click="submitGenerate">生成</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="printShow" preset="card" title="标签打印" :style="printModalStyle">
      <div v-if="printLabel" class="label-print-area">
        <div class="lp-title">{{ textOrDash(assetName) }}</div>
        <div class="lp-no">{{ textOrDash(assetNo) }}</div>
        <div class="lp-qr">
          <DetailQrCode v-if="printLabel.qrPayload" :text="printLabel.qrPayload" :size="168" />
          <span v-else class="lp-qr-empty">无二维码内容</span>
        </div>
        <div class="lp-meta">标签号：{{ textOrDash(printLabel.labelNo) }}</div>
        <div class="lp-meta">
          类型：{{ labelTypeText(printLabel.labelType) }} · 原因：{{ reasonText(printLabel.reason) }}
        </div>
        <div class="lp-payload">{{ textOrDash(printLabel.qrPayload) }}</div>
      </div>
      <template #footer>
        <NSpace justify="end" class="label-print-actions">
          <NButton size="small" @click="printShow = false">关闭</NButton>
          <NButton size="small" type="primary" @click="printNow">打印（浏览器打印）</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.labels-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.labels-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.labels-tip {
  font-size: 12px;
  color: var(--text-3);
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

.label-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.label-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.label-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.label-head strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.label-meta {
  font-size: 12px;
  color: var(--text-3);
}

.label-payload {
  font-size: 12px;
  color: var(--text-2);
  word-break: break-all;
}

.label-print-area {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  padding: 16px;
  text-align: center;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.lp-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.lp-no {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
}

.lp-qr {
  display: grid;
  place-items: center;
  min-height: 120px;
  margin: 6px 0;
}

.lp-qr-empty {
  font-size: 12px;
  color: var(--text-3);
}

.lp-meta {
  font-size: 12px;
  color: var(--text-2);
}

.lp-payload {
  font-size: 11px;
  color: var(--text-3);
  word-break: break-all;
}

@media print {
  :global(body *) {
    visibility: hidden;
  }

  .label-print-area,
  .label-print-area * {
    visibility: visible;
  }

  .label-print-area {
    position: fixed;
    top: 16px;
    left: 16px;
    width: 320px;
    border: 1px solid var(--line-color);
  }

  .label-print-actions {
    display: none;
  }
}
</style>
