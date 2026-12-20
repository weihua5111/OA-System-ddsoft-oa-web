<script setup lang="ts">
// F0-5：专项台账登记/编辑弹框（计量器具 / 特种设备 / 安全附件）。
// 依赖：@/service/api/asset、demo/source。被依赖：compliance.vue。
// 约束：编号/名称/类型/检定周期必填前端先校验；证书上传单独入口，不在此处写文件。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addCompliance, updateCompliance } from '@/service/api/asset';
import type { ComplianceSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { ComplianceDevice } from '../demo/f0-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: ComplianceDevice | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'ComplianceModal' });

const modalStyle = { width: '640px' };
const message = useMessage();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({
  id: '',
  deviceNo: '',
  deviceName: '',
  type: '计量器具',
  model: '',
  serialNo: '',
  location: '',
  owner: '',
  verifyCycleMonths: 12,
  lastVerify: '',
  certNo: '',
  agency: ''
});

watch(
  () => props.show,
  v => {
    if (v) {
      Object.assign(form, {
        id: '',
        deviceNo: '',
        deviceName: '',
        type: '计量器具',
        model: '',
        serialNo: '',
        location: '',
        owner: '',
        verifyCycleMonths: 12,
        lastVerify: '',
        certNo: '',
        agency: ''
      });
      if (props.mode === 'edit' && props.record) {
        Object.assign(form, props.record);
      }
    }
  }
);

function validate(): string | null {
  if (!form.deviceNo.trim() || !form.deviceName.trim()) return '设备编号与名称为必填项';
  if (!form.verifyCycleMonths || form.verifyCycleMonths <= 0) return '检定周期必须大于 0 个月';
  if (!form.agency.trim()) return '检定机构为必填项';
  return null;
}

function nextDue(last: string, months: number): string {
  if (!last) return '';
  const d = new Date(last);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

async function save(): Promise<void> {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const payload: ComplianceSaveDTO = {
    deviceNo: form.deviceNo.trim(),
    deviceName: form.deviceName.trim(),
    type: form.type,
    model: form.model.trim(),
    serialNo: form.serialNo.trim(),
    location: form.location.trim(),
    owner: form.owner.trim(),
    verifyCycleMonths: form.verifyCycleMonths,
    lastVerify: form.lastVerify || undefined,
    certNo: form.certNo.trim(),
    agency: form.agency.trim()
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateCompliance(form.id, payload);
      else await addCompliance(payload);
      message.success(props.mode === 'edit' ? '专项台账已更新（已同步后台）' : '专项台账已登记（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  const due = nextDue(form.lastVerify, form.verifyCycleMonths);
  if (props.mode === 'edit') {
    const row = db.complianceDevices.find(d => d.id === form.id);
    if (row) {
      Object.assign(row, {
        ...payload,
        nextDue: due || row.nextDue,
        status: row.status
      });
    }
  } else {
    db.complianceDevices.unshift({
      id: `CD${Date.now()}`,
      deviceNo: payload.deviceNo!,
      deviceName: payload.deviceName!,
      type: payload.type as ComplianceDevice['type'],
      model: payload.model ?? '',
      serialNo: payload.serialNo ?? '',
      location: payload.location ?? '',
      owner: payload.owner ?? '',
      verifyCycleMonths: payload.verifyCycleMonths ?? 12,
      lastVerify: payload.lastVerify ?? '',
      nextDue: due || '',
      certNo: payload.certNo ?? '',
      agency: payload.agency!,
      status: '有效'
    });
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit'
      ? '专项台账已更新（演示数据仅存于当前会话）'
      : `专项台账已登记，下次到期 ${due || '待检定'}（演示数据仅存于当前会话）`
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑专项台账' : '登记专项台账'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="设备编号"><NInput v-model:value="form.deviceNo" placeholder="如：JL-2026-0081" /></NFormItem>
      <NFormItem label="设备名称"><NInput v-model:value="form.deviceName" /></NFormItem>
      <NFormItem label="台账类型">
        <NSelect
          v-model:value="form.type"
          :options="['计量器具', '特种设备', '安全附件'].map(v => ({ label: v, value: v }))"
        />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="型号" class="form-col"><NInput v-model:value="form.model" /></NFormItem>
        <NFormItem label="出厂编号" class="form-col"><NInput v-model:value="form.serialNo" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="安装位置" class="form-col"><NInput v-model:value="form.location" /></NFormItem>
        <NFormItem label="责任部门" class="form-col"><NInput v-model:value="form.owner" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="检定周期(月)" class="form-col">
          <NInputNumber v-model:value="form.verifyCycleMonths" :min="1" />
        </NFormItem>
        <NFormItem label="上次检定" class="form-col">
          <NInput v-model:value="form.lastVerify" placeholder="YYYY-MM-DD" />
        </NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="证书编号" class="form-col"><NInput v-model:value="form.certNo" /></NFormItem>
        <NFormItem label="检定机构" class="form-col"><NInput v-model:value="form.agency" /></NFormItem>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
</style>
