<script setup lang="ts">
// F1-IDC：IP 地址新建/编辑弹框。网段内可用区间由服务端判定，前端只做基础格式校验。
// 依赖：@/service/api/asset、demo/source。被依赖：idc.vue。
// 约束：同网段同资产主 IP 唯一；后台态失败只提示不关窗，演示态只改当前会话数据。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addIp, updateIp } from '@/service/api/asset';
import type { IpAddrSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Ip, Subnet } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Ip | null; subnets: Subnet[] }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'IpModal' });

const message = useMessage();
const modalStyle = { width: '560px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const subnetOptions = computed(() =>
  props.subnets.map(s => ({ label: `${s.subnetCidr} · ${s.subnetName}`, value: s.id }))
);

const form = reactive({ id: '', subnetId: '', ip: '', mac: '', bindAssetId: '', bindPort: '', isPrimary: false });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      id: '',
      subnetId: props.subnets[0]?.id ?? '',
      ip: '',
      mac: '',
      bindAssetId: '',
      bindPort: '',
      isPrimary: false
    });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

function validIp(ip: string): boolean {
  const octets = ip.split('.');
  return octets.length === 4 && octets.every(o => /^\d{1,3}$/.test(o) && Number(o) <= 255);
}

async function save(): Promise<void> {
  if (!form.subnetId || !validIp(form.ip.trim())) {
    message.warning('请选择网段并填写合法 IPv4 地址');
    return;
  }
  const payload: IpAddrSaveDTO = {
    subnetId: form.subnetId,
    ip: form.ip.trim(),
    mac: form.mac.trim(),
    bindAssetId: form.bindAssetId.trim(),
    bindPort: form.bindPort.trim(),
    isPrimary: form.isPrimary
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateIp(form.id, payload);
      else await addIp(payload);
      message.success(props.mode === 'edit' ? 'IP 已更新（已同步后台）' : 'IP 已新增（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误（含网段区间/主 IP 唯一校验）
    }
    return;
  }
  if (form.isPrimary && payload.bindAssetId) {
    db.ips.forEach(row => {
      if (row.subnetId === form.subnetId && row.bindAssetId === form.bindAssetId && row.id !== form.id)
        row.isPrimary = false;
    });
  }
  if (props.mode === 'edit') {
    const row = db.ips.find(i => i.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.ips.unshift({ id: `IP${Date.now()}`, ...payload, status: '空闲' } as unknown as (typeof db.ips)[number]);
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? 'IP 已更新（演示数据仅存于当前会话）' : 'IP 已新增（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑 IP 地址' : '新增 IP 地址'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="100" size="small">
      <NFormItem label="所属网段">
        <NSelect v-model:value="form.subnetId" :options="subnetOptions" placeholder="选择网段" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="IPv4 地址" class="form-col">
          <NInput v-model:value="form.ip" placeholder="如：10.20.1.30" />
        </NFormItem>
        <NFormItem label="MAC 地址" class="form-col"><NInput v-model:value="form.mac" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="绑定资产 ID" class="form-col"><NInput v-model:value="form.bindAssetId" /></NFormItem>
        <NFormItem label="绑定端口" class="form-col"><NInput v-model:value="form.bindPort" /></NFormItem>
      </div>
      <NFormItem label="设为主 IP">
        <NSwitch v-model:value="form.isPrimary" />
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
