<script setup lang="ts">
// 20261220-chenweihua：抄表录入弹框（演示态），按既有字段写入 db.meterLogs。
// 依赖：demo/index、useMessage。被依赖：MeterLogPanel.vue。
// 约束：上次读数取同资产最近一条记录，增量为负判定读数回退；只发数据，不直接写库。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { db } from '../demo';

interface MeterLogPayload {
  assetNo: string;
  assetName: string;
  unit: string;
  value: number;
  prevValue: number;
  delta: number;
  readTime: string;
  reader: string;
  abnormal: boolean;
}

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'save', payload: MeterLogPayload): void;
}>();

defineOptions({ name: 'MeterLogModal' });

const modalStyle = { width: '560px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

function nowText(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface MeterForm {
  assetNo: string;
  value: number | null;
  unit: string;
  reader: string;
  readTime: string;
}

const defaults = (): MeterForm => ({
  assetNo: '',
  value: null,
  unit: '小时',
  reader: '',
  readTime: nowText()
});
const form = reactive<MeterForm>(defaults());

watch(
  () => props.show,
  v => {
    if (v) Object.assign(form, defaults());
  }
);

const assetOptions = computed(() => db.assets.map(a => ({ label: `${a.assetNo} · ${a.name}`, value: a.assetNo })));

const prevValue = computed(() => db.meterLogs.find(l => l.assetNo === form.assetNo)?.value ?? 0);
const delta = computed(() => (form.value == null ? 0 : form.value - prevValue.value));

function onAssetChange(assetNo: string): void {
  const asset = db.assets.find(a => a.assetNo === assetNo);
  if (asset?.meterUnit) form.unit = asset.meterUnit;
}

function submit(): void {
  if (!form.assetNo) {
    message.warning('请选择抄表资产');
    return;
  }
  if (form.value == null) {
    message.warning('请填写本次读数');
    return;
  }
  if (!form.unit.trim() || !form.reader.trim()) {
    message.warning('单位与抄表人为必填项');
    return;
  }
  const asset = db.assets.find(a => a.assetNo === form.assetNo);
  emit('save', {
    assetNo: form.assetNo,
    assetName: asset?.name ?? form.assetNo,
    unit: form.unit.trim(),
    value: form.value,
    prevValue: prevValue.value,
    delta: delta.value,
    readTime: form.readTime.trim() || nowText(),
    reader: form.reader.trim(),
    abnormal: delta.value < 0
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="抄表录入" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="84" size="small">
      <NFormItem label="资产">
        <NSelect
          v-model:value="form.assetNo"
          filterable
          :options="assetOptions"
          placeholder="选择抄表资产"
          @update:value="onAssetChange"
        />
      </NFormItem>
      <NFormItem label="本次读数">
        <NInputNumber v-model:value="form.value" :min="0" />
      </NFormItem>
      <NFormItem label="单位"><NInput v-model:value="form.unit" /></NFormItem>
      <div class="meter-preview">
        上次读数：{{ prevValue }} · 增量：{{ delta }}{{ delta < 0 ? '（读数回退）' : '' }}
      </div>
      <NFormItem label="抄表人"><NInput v-model:value="form.reader" /></NFormItem>
      <NFormItem label="抄表时间"><NInput v-model:value="form.readTime" /></NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.meter-preview {
  margin: 0 0 12px 92px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
