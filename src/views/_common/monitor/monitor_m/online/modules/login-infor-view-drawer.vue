<script setup lang="ts">
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';

/** 登录信息明细（与 Api.Monitor.LoginInfor 对齐，本地自包含定义） */
interface LoginInfor {
  infoId?: string | number;
  userName?: string;
  ipaddr?: string;
  loginLocation?: string;
  browser?: string;
  os?: string;
  status?: string;
  loginTime?: string;
  msg?: string;
}

const props = defineProps<{ rowData?: LoginInfor | null }>();

defineOptions({
  name: 'LoginInforViewDrawer'
});

const visible = defineModel<boolean>('visible', { required: true });
</script>

<template>
  <NDrawer v-model:show="visible" :width="480" placement="right" :title="$t('common.detail')">
    <NDrawerContent>
      <NDescriptions bordered :column="1" label-placement="left">
        <NDescriptionsItem label="用户账号">{{ rowData?.userName || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="IP地址">{{ rowData?.ipaddr || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="登录地点">{{ rowData?.loginLocation || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="浏览器">{{ rowData?.browser || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="操作系统">{{ rowData?.os || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="状态">{{ rowData?.status || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="登录时间">{{ formatCellTime(rowData?.loginTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="备注">{{ rowData?.msg || '-' }}</NDescriptionsItem>
      </NDescriptions>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
