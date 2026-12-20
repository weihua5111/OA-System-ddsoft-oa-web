<script setup lang="ts">
// F1-IDC：网段新建/编辑弹框。CIDR 在前端做基础格式校验，可用区间由服务端按自研算法判定。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：CIDR 必须为点分十进制 + 0~32 掩码；后台态失败只提示不关窗。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addSubnet, updateSubnet } from '@/service/api/asset';
import type { SubnetSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Subnet } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Subnet | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'SubnetModal' });

const message = useMessage();
const modalStyle = { width: '540px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ id: '', subnetCidr: '', subnetName: '', gateway: '', vlanId: 1, ipVersion: 'IPv4' });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { id: '', subnetCidr: '', subnetName: '', gateway: '', vlanId: 1, ipVersion: 'IPv4' });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

function validCidr(cidr: string): boolean {
  const parts = cidr.split('/');
  if (parts.length !== 2) return false;
  const mask = Number(parts[1]);
  if (!Number.isInteger(mask) || mask < 0 || mask > 32) return false;
  const octets = parts[0].split('.');
  return octets.length === 4 && octets.every(o => /^\d{1,3}$/.test(o) && Number(o) <= 255);
}

async function save(): Promise<void> {
  if (!validCidr(form.subnetCidr.trim())) {
    message.warning('网段 CIDR 格式不正确，应为 如 10.20.1.0/24');
    return;
  }
  if (!form.subnetName.trim()) {
    message.warning('网段名称为必填项');
    return;
  }
  const payload: SubnetSaveDTO = {
    subnetCidr: form.subnetCidr.trim(),
    subnetName: form.subnetName.trim(),
    gateway: form.gateway.trim(),
    vlanId: form.vlanId,
    ipVersion: form.ipVersion
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateSubnet(form.id, payload);
      else await addSubnet(payload);
      message.success(props.mode === 'edit' ? '网段已更新（已同步后台）' : '网段已登记（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.subnets.find(s => s.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.subnets.unshift({
      id: `SN${Date.now()}`,
      subnetCidr: payload.subnetCidr,
      subnetName: payload.subnetName,
      gateway: payload.gateway ?? '',
      vlanId: payload.vlanId ?? 0,
      ipVersion: payload.ipVersion ?? 'IPv4',
      status: '启用'
    });
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '网段已更新（演示数据仅存于当前会话）' : '网段已登记（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑网段' : '新建网段'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="网段 CIDR"><NInput v-model:value="form.subnetCidr" placeholder="如：10.20.1.0/24" /></NFormItem>
      <NFormItem label="网段名称"><NInput v-model:value="form.subnetName" /></NFormItem>
      <div class="form-row">
        <NFormItem label="网关" class="form-col">
          <NInput v-model:value="form.gateway" placeholder="如：10.20.1.1" />
        </NFormItem>
        <NFormItem label="VLAN ID" class="form-col"><NInputNumber v-model:value="form.vlanId" :min="0" /></NFormItem>
      </div>
      <NFormItem label="IP 版本">
        <NSelect v-model:value="form.ipVersion" :options="['IPv4', 'IPv6'].map(v => ({ label: v, value: v }))" />
      </NFormItem>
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
