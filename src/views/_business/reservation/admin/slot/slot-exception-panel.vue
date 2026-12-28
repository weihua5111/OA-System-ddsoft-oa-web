<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 例外日页签：整日关闭 / 部分时段关闭 / 调整名额的例外列表 + 新增/编辑抽屉 + 删除确认。
 * 从 slot/index.vue 拆出（页面需保持 ≤500 行），接口仍走 slotApi.saveException / removeException。
 */
import { computed, ref } from 'vue';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect
} from 'naive-ui';
import type { FormInst } from 'naive-ui';
import { slotApi } from '@/service/api/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import { EXC_TYPE_LABEL, EXC_TYPE_OPTIONS, serviceName } from './slot-format';
import type { SlotRow, SlotService } from './slot-format';

interface ExcDraft {
  serviceId: string;
  exceptionDate: string;
  exceptionType: string;
  timeFrom: string;
  timeTo: string;
  capacity: number;
  reason: string;
}

const props = withDefaults(
  defineProps<{
    exceptions: SlotRow[];
    services: SlotService[];
    removingId: string;
    loading?: boolean;
  }>(),
  { loading: false }
);
const emit = defineEmits<{
  (e: 'changed'): void;
  (e: 'remove', id: string): void;
}>();

function defaultExc(): ExcDraft {
  return {
    serviceId: '',
    exceptionDate: '',
    exceptionType: 'close',
    timeFrom: '09:00',
    timeTo: '12:00',
    capacity: 10,
    reason: ''
  };
}

const draft = ref<ExcDraft>(defaultExc());
const showDrawer = ref(false);
const editingId = ref('');
const saving = ref(false);
const formRef = ref<FormInst | null>(null);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const formRules = {
  serviceId: [{ required: true, message: '请选择服务', trigger: ['change', 'blur'] }],
  exceptionDate: [{ required: true, message: '请填写例外日期', trigger: ['input', 'blur'] }],
  exceptionType: [{ required: true, message: '请选择例外类型', trigger: ['change', 'blur'] }]
};

const serviceOptions = computed(() => props.services.map(s => ({ label: s.name, value: s.id })));
const title = computed(() => (editingId.value ? '编辑例外日' : '新增例外日'));

function typeLabel(v: unknown): string {
  return EXC_TYPE_LABEL[String(v ?? '')] ?? String(v ?? '--');
}

function effectText(e: SlotRow): string {
  if (e.exceptionType === 'partial') return `${e.timeFrom ?? '--'}–${e.timeTo ?? '--'} 关闭`;
  if (e.exceptionType === 'capacity') return `名额调整为 ${e.capacity ?? 0}`;
  return '整日关闭';
}

function openCreate() {
  editingId.value = '';
  draft.value = defaultExc();
  showDrawer.value = true;
}

function openEdit(row: SlotRow) {
  editingId.value = row.id;
  draft.value = {
    serviceId: String(row.serviceId ?? ''),
    exceptionDate: String(row.exceptionDate ?? ''),
    exceptionType: String(row.exceptionType ?? 'close'),
    timeFrom: String(row.timeFrom ?? '09:00'),
    timeTo: String(row.timeTo ?? '12:00'),
    capacity: Number(row.capacity ?? 10),
    reason: String(row.reason ?? '')
  };
  showDrawer.value = true;
}

function validateExc(d: ExcDraft): string {
  if (!d.serviceId) return '请先选择服务';
  if (!d.exceptionDate.trim()) return '请填写例外日期';
  if (!DATE_RE.test(d.exceptionDate.trim())) return '例外日期格式应为 yyyy-MM-dd（例如 2026-12-25）';
  if (d.exceptionType === 'partial') {
    if (!TIME_RE.test(d.timeFrom.trim()) || !TIME_RE.test(d.timeTo.trim())) {
      return '部分关闭必须填写 HH:mm 格式的起止时间';
    }
    if (d.timeFrom.trim() >= d.timeTo.trim()) return '关闭结束时间必须晚于开始时间';
  }
  if (d.exceptionType === 'capacity' && !(d.capacity >= 0)) return '调整后名额不能小于 0';
  return '';
}

async function saveException() {
  if (saving.value) return;
  const d = draft.value;
  const invalid = validateExc(d);
  if (invalid) {
    window.$message?.warning(invalid);
    return;
  }
  saving.value = true;
  try {
    await formRef.value?.validate();
    const payload: Record<string, unknown> = {
      serviceId: d.serviceId,
      exceptionDate: d.exceptionDate.trim(),
      exceptionType: d.exceptionType,
      reason: d.reason.trim()
    };
    if (d.exceptionType === 'partial') {
      payload.timeFrom = d.timeFrom.trim();
      payload.timeTo = d.timeTo.trim();
    }
    if (d.exceptionType === 'capacity') payload.capacity = d.capacity;
    if (editingId.value) payload.id = editingId.value;
    const res = await slotApi.saveException(payload);
    if (!res.error) {
      showDrawer.value = false;
      window.$message?.success('例外日已保存');
      emit('changed');
    } else {
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] saveException failed:', e);
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
  }
}

function requestRemove(id: string) {
  emit('remove', id);
}
</script>

<template>
  <section class="rsv-panel sep">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="flag" :size="16" />
        例外日
      </span>
      <div class="sep__head-actions">
        <span class="rsv-faint">共 {{ exceptions.length }} 条</span>
        <NButton type="primary" size="small" @click="openCreate">
          <template #icon>
            <RsvIcon name="plus" :size="14" />
          </template>
          新增例外日
        </NButton>
      </div>
    </div>

    <div v-if="exceptions.length" class="sep__body">
      <table class="sep__table">
        <thead>
          <tr>
            <th>服务</th>
            <th>例外日期</th>
            <th>例外类型</th>
            <th>调整内容</th>
            <th>原因说明</th>
            <th class="sep__col-ops">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in exceptions" :key="e.id" class="sep__row">
            <td>{{ serviceName(services, e.serviceId) }}</td>
            <td class="sep__mono">{{ e.exceptionDate ?? e.name ?? '--' }}</td>
            <td>
              <span class="rsv-chip sep__type" :class="`is-${e.exceptionType}`">{{ typeLabel(e.exceptionType) }}</span>
            </td>
            <td class="sep__mono">{{ effectText(e) }}</td>
            <td class="sep__reason">{{ e.reason || '--' }}</td>
            <td class="sep__ops">
              <NButton quaternary type="primary" size="tiny" @click="openEdit(e)">编辑</NButton>
              <NPopconfirm @positive-click="requestRemove(e.id)">
                <template #trigger>
                  <NButton quaternary type="error" size="tiny" :loading="removingId === e.id">删除</NButton>
                </template>
                确认删除该例外日？删除后对应日期将恢复按周模板生成。
              </NPopconfirm>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="sep__empty">
      <RsvEmpty v-if="loading" icon="refresh" title="正在加载例外日…" description="正在读取例外日期列表。" />
      <RsvEmpty
        v-else
        icon="flag"
        title="暂无例外日配置"
        description="节假日停诊或设备检修导致部分时段不可约时，可通过「新增例外日」单独调整。"
      >
        <NButton type="primary" size="small" @click="openCreate">新增例外日</NButton>
      </RsvEmpty>
    </div>

    <NDrawer :show="showDrawer" :width="460" @update:show="(v: boolean) => (showDrawer = v)">
      <NDrawerContent :title="title" closable>
        <NForm ref="formRef" class="sep__form" :model="draft" :rules="formRules" label-placement="top" size="small">
          <NFormItem label="服务" path="serviceId">
            <NSelect
              class="sep__service"
              :value="draft.serviceId"
              :options="serviceOptions"
              placeholder="选择服务"
              @update:value="(v: string | null) => (draft.serviceId = v ?? '')"
            />
          </NFormItem>
          <NFormItem label="例外日期（yyyy-MM-dd）" path="exceptionDate">
            <NInput
              class="sep__date"
              :value="draft.exceptionDate"
              placeholder="如 2026-12-25"
              @update:value="(v: string) => (draft.exceptionDate = v)"
            />
          </NFormItem>
          <NFormItem label="例外类型" path="exceptionType">
            <NSelect
              class="sep__type-select"
              :value="draft.exceptionType"
              :options="EXC_TYPE_OPTIONS"
              @update:value="(v: string) => (draft.exceptionType = v)"
            />
          </NFormItem>
          <div v-if="draft.exceptionType === 'partial'" class="sep__times">
            <NFormItem label="关闭开始时间">
              <NInput
                class="sep__timeFrom"
                :value="draft.timeFrom"
                placeholder="09:00"
                @update:value="(v: string) => (draft.timeFrom = v)"
              />
            </NFormItem>
            <NFormItem label="关闭结束时间">
              <NInput
                class="sep__timeTo"
                :value="draft.timeTo"
                placeholder="12:00"
                @update:value="(v: string) => (draft.timeTo = v)"
              />
            </NFormItem>
          </div>
          <NFormItem v-if="draft.exceptionType === 'capacity'" label="调整后名额">
            <NInputNumber
              class="sep__capacity"
              :value="draft.capacity"
              :min="0"
              @update:value="(v: number | null) => (draft.capacity = v ?? 0)"
            />
          </NFormItem>
          <NFormItem label="原因说明" path="reason">
            <NInput
              class="sep__reason-input"
              :value="draft.reason"
              placeholder="如：设备检修、节假日闭馆"
              @update:value="(v: string) => (draft.reason = v)"
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <div class="sep__foot">
            <NButton size="small" @click="showDrawer = false">取消</NButton>
            <NButton type="primary" size="small" :loading="saving" @click="saveException">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>

<style scoped>
.sep {
  overflow: hidden;
}
.sep__head-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.sep__body {
  padding: 4px 10px 10px;
  overflow-x: auto;
}
.sep__table {
  width: 100%;
  border-collapse: collapse;
}
.sep__table th {
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  padding: 9px 10px;
  border-bottom: 1px solid var(--pv-border-soft);
  white-space: nowrap;
}
.sep__table td {
  padding: 9px 10px;
  font-size: 12.5px;
  color: var(--pv-text-2);
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
}
.sep__mono {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.sep__reason {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sep__col-ops {
  width: 130px;
}
.sep__type.is-close {
  color: var(--pv-error);
  background: var(--pv-error-soft);
}
.sep__type.is-partial {
  color: var(--pv-warning);
  background: var(--pv-warning-soft);
}
.sep__type.is-capacity {
  color: var(--pv-info);
  background: var(--pv-info-soft);
}
.sep__ops {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-wrap: wrap;
}
.sep__empty {
  padding: 6px 14px 16px;
}
.sep__form {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sep__times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.sep__foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 640px) {
  .sep__times {
    grid-template-columns: minmax(0, 1fr);
  }
  .sep__head-actions {
    flex-wrap: wrap;
  }
}
</style>
