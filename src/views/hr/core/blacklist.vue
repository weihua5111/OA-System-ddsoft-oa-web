<script setup lang="ts">
// 20261115-chenweihua：黑名单（FR-CORE-29 / TC-CORE-30 / TC-SEC-05）。严重违纪/失信人员标记：
// 页面级守卫 hrCan(BLACKLIST_VIEW)，无权限渲染 NEmpty（employee/deptManager 均不可见）；
// 手机号列 HrSensitive 掩码，明文查看留痕；新建时 blacklistHit 按手机号即时命中提示并拦截重复录入
// （手机号是命中比对唯一键，格式校验防脏数据绕过命中）。P0 权限粒度仅 view 码，可见即可维护，
// 写入口仍按 R31 独立复核。台账手机号一律掩码，避免敏感明文进变更台账。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/core/blacklist 路由。
// 约束：R29 授权收回即关闭残留弹窗；删除走 NPopconfirm + toast 撤销（不用 useDialog，须可无宿主挂载）。
import { computed, h, ref, watch } from 'vue';
import type { HrBlacklist } from '@/types/api/hr/core';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import HrSensitive from '../components/hr-sensitive.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { blacklistHit, maskPhone } from '../demo/logic';
import { HR_PERMS, hrCan } from './perms';

const canView = computed(() => hrCan(HR_PERMS.BLACKLIST_VIEW));

function logView(r: HrBlacklist) {
  logChange({
    entity: 'blacklist',
    entityId: r.id,
    entityName: r.name,
    field: 'phone(明文查看)',
    before: '',
    after: ''
  });
}
const columns = [
  { key: 'name', title: '姓名', width: 100 },
  {
    key: 'phone',
    title: '手机号',
    width: 160,
    render: (r: any) =>
      h(HrSensitive, { value: r.phone, kind: 'phone', canView: canView.value, onView: () => logView(r) })
  },
  { key: 'reason', title: '原因', width: 220 },
  { key: 'createBy', title: '录入人', width: 90 },
  { key: 'createTime', title: '时间', width: 160 }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editing = ref<Record<string, any> | null>(null);
const sections: HrSection[] = [
  {
    title: '黑名单信息',
    fields: [
      { key: 'name', label: '姓名', type: 'text', required: true },
      { key: 'phone', label: '手机号', type: 'text', required: true },
      { key: 'reason', label: '原因', type: 'textarea', required: true },
      { key: 'attachments', label: '依据附件', type: 'attachment' }
    ]
  }
];
// 命中提示：录入手机号即时比对现有黑名单（TC-CORE-30 同口径纯函数），弹窗内明示已存在记录。
const phoneHit = computed(() =>
  editing.value ? blacklistHit(String(editing.value.phone ?? '').trim(), hdb.blacklist) : undefined
);

// R29：授权收回即关闭残留新建弹窗，页面落到无权限空态。
watch(canView, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canView.value) {
    pushToast('error', '无黑名单管理权限');
    return;
  }
  editing.value = { name: '', phone: '', reason: '', attachments: [] };
}
async function saveBlacklist() {
  // R31：写入口独立复核权限，不信任页面守卫与弹窗残留状态。
  if (!canView.value) {
    pushToast('error', '无黑名单管理权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const name = String(model.name).trim();
  const phone = String(model.phone).trim();
  const reason = String(model.reason).trim();
  if (!name || !phone || !reason) {
    pushToast('error', '姓名、手机号、原因必填');
    return;
  }
  if (!/^1\d{10}$/.test(phone)) {
    pushToast('error', '手机号须为 11 位大陆手机号');
    return;
  }
  if (blacklistHit(phone, hdb.blacklist)) {
    pushToast('error', '该手机号已在黑名单，请勿重复录入');
    return;
  }
  const payload: HrBlacklist = {
    id: nextId('BL'),
    name,
    phone,
    reason,
    createBy: 'HR',
    // R16：录入时刻取本地时钟（toISOString 是 UTC，负偏移时区下会跨日）。
    createTime: localTimestamp(),
    attachments: model.attachments ?? []
  };
  if (await backendWrite(hdb.blacklist, 'create', payload)) {
    editing.value = null;
    return;
  }
  hdb.blacklist.push(payload);
  logChange({
    entity: 'blacklist',
    entityId: payload.id,
    entityName: name,
    field: '新增',
    before: '',
    after: `${name}/${maskPhone(phone)}`
  });
  pushToast('success', '已加入黑名单');
  editing.value = null;
}
async function removeBlacklist(row: HrBlacklist) {
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canView.value) {
    pushToast('error', '无黑名单管理权限');
    return;
  }
  if (await backendWrite(hdb.blacklist, 'remove', { ids: [row.id] })) return;
  const idx = hdb.blacklist.findIndex(b => b.id === row.id);
  if (idx < 0) return;
  const [removed] = hdb.blacklist.splice(idx, 1);
  logChange({
    entity: 'blacklist',
    entityId: removed.id,
    entityName: removed.name,
    field: '删除',
    before: `${removed.name}/${maskPhone(removed.phone)}`,
    after: ''
  });
  pushToast('success', `已移出黑名单 ${removed.name}`, () => {
    // 20261115-chenweihua：R42——撤销也是写入口：toast 存续期角色切换后点击须复核 BLACKLIST_VIEW
    // （与本页写守卫同口径）；插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕，
    // 手机号一律掩码，敏感明文不进变更台账。
    if (!hrCan(HR_PERMS.BLACKLIST_VIEW)) return;
    hdb.blacklist.splice(Math.min(idx, hdb.blacklist.length), 0, removed);
    logChange({
      entity: 'blacklist',
      entityId: removed.id,
      entityName: removed.name,
      field: '撤销删除',
      before: '',
      after: `${removed.name}/${maskPhone(removed.phone)}`
    });
  });
}

defineExpose({ editing, openCreate, saveBlacklist, removeBlacklist });
</script>

<template>
  <HrPage title="黑名单">
    <template v-if="canView">
      <HrCrudTable :rows="hdb.blacklist" :columns="columns" :search-keys="['name', 'reason', 'createBy']">
        <template #toolbar>
          <NButton size="small" type="primary" @click="openCreate">新建黑名单</NButton>
        </template>
        <template #actions="{ row }">
          <NPopconfirm positive-text="删除" @positive-click="() => removeBlacklist(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            移出黑名单「{{ row.name }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        title="新建黑名单"
        class="hr-blacklist__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <NAlert v-if="phoneHit" type="warning" :bordered="false" class="hr-blacklist__hit">
            该手机号已在黑名单：{{ phoneHit.name }}（{{ phoneHit.reason }}），请勿重复录入。
          </NAlert>
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-blacklist__save" @click="saveBlacklist">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-blacklist__denied">
      <NEmpty description="无权限查看" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-blacklist__modal) {
  width: 640px;
}
.hr-blacklist__hit {
  margin-bottom: 10px;
}
.hr-blacklist__save {
  margin-top: 12px;
}
.hr-blacklist__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
