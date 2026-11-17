<script setup lang="ts">
// 20261117-chenweihua：我的证照（P4 Task 4，FR-POR-01）。本人证照只读列表（类型/证号/发证机关/有效期/
// 到期提醒），到期预警消费 P0 certificate.vue 口径——contractAlertState +30 天边界（与合同同口径），
// expireDate 空（长期有效）自然落 normal；仅看预警筛选+到期横幅汇总本人缺口。
// 本人隔离消费 P2 payslip.vue:31-34 selfUserId 投影口径（演示态 U1/后台态登录 userId，空串=未登录
// 本人集为空不泄露任何证照，服务端登录态是最终裁决）；门户是自助页，即使 hrAdmin 演示态也仅本人证照，
// 证照维护（新增/编辑/删除）是 HR CERT_EDIT 特权走 /hr/core/certificate，不在自助页承载（无写入口）。
// POR_VIEW 页面守卫；空态固定高度不塌陷（HrCrudTable 引擎口径）。
// 依赖：demo/store、demo/mode、demo/logic、core/perms、共享组件。被依赖：/hr/portal/my-cert 路由。
import { computed, h, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrStatusTag from '../components/hr-status-tag.vue';
import { hdb, localTimestamp } from '../demo/store';
import { demoMode } from '../demo/mode';
import { contractAlertState } from '../demo/logic';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何证照）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
// R16/R27/R33：预警基准日取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
const today = localTimestamp().slice(0, 10);
// 派生展示行（alert/validText 不落库，P0 certificate certRows 同口径）；userId 强制本人。
const myCerts = computed(() =>
  hdb.certificates
    .filter(c => c.userId === selfUserId.value)
    .map(c => ({
      ...c,
      alert: contractAlertState(c.expireDate, today),
      validText: `${c.issueDate || '—'} ~ ${c.expireDate || '长期'}`
    }))
);
const expiringCount = computed(() => myCerts.value.filter(r => r.alert === 'expiring').length);
const expiredCount = computed(() => myCerts.value.filter(r => r.alert === 'expired').length);
const alertOnly = ref(false);
const filtered = computed(() => myCerts.value.filter(r => !alertOnly.value || r.alert !== 'normal'));

const columns = [
  { key: 'type', title: '类型', width: 160 },
  { key: 'certNo', title: '证号', width: 140 },
  { key: 'issuer', title: '发证机关', width: 150 },
  { key: 'validText', title: '有效期', width: 210 },
  {
    key: 'alert',
    title: '到期提醒',
    width: 110,
    // normal 映射 active（生效中），与 P0 certificate 同口径，避免裸渲英文 normal。
    render: (r: any) => h(HrStatusTag, { status: r.alert === 'normal' ? 'active' : r.alert })
  }
];

defineExpose({ canView, selfUserId, myCerts, filtered, alertOnly, expiringCount, expiredCount });
</script>

<template>
  <HrPage title="我的证照">
    <template v-if="canView">
      <NAlert v-if="expiringCount || expiredCount" type="warning" :bordered="false" class="hr-my-cert__banner">
        证照 30 天内到期 {{ expiringCount }} 份
        <template v-if="expiredCount">，已到期 {{ expiredCount }} 份</template>
        ，请及时换证。
      </NAlert>
      <HrCrudTable :rows="filtered" :columns="columns" :search-keys="['type', 'certNo', 'issuer']">
        <template #toolbar>
          <NCheckbox :checked="alertOnly" @update:checked="(v: boolean) => (alertOnly = v)">仅看预警</NCheckbox>
        </template>
      </HrCrudTable>
    </template>
    <div v-else class="hr-my-cert__denied">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-my-cert__banner {
  margin-bottom: 10px;
}
.hr-my-cert__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
