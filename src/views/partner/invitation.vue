<script setup lang="ts">
// 20261113-chenweihua：邀请管理（演示，决策 D4；生成 token + 有效期，落地注册页 P1 门户）。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import { type Invitation, addInvitation, cancelInvitation, db, pushToast } from './demo/store';
import { roleLabel } from './demo/theme';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

// 20261114-chenweihua：文件名由路由约定固定为 invitation（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerInvitation' });

const keyword = ref('');
const statusFilter = ref<string | null>(null);
const addShow = ref(false);
const form = reactive({
  partnerName: '',
  roleType: 'supplier',
  inviteeContact: '',
  inviteePhone: '',
  expireDays: 7,
  inviterName: '当前用户'
});
// 20261114-chenweihua：弹框宽度放到脚本常量再绑定，模板里的静态 style 属性与全静态 style 绑定都会被 lint 拦下
const addModalStyle = { width: '520px' };
const expireDaysStyle = { width: '100%' };
const roleOptions = Object.keys(roleLabel).map(k => ({ label: roleLabel[k], value: k }));
const counts = computed(() => ({
  pending: db.invitations.filter(i => i.status === 'pending').length,
  accepted: db.invitations.filter(i => i.status === 'accepted').length,
  expired: db.invitations.filter(i => i.status === 'expired').length
}));
const filtered = computed(() =>
  db.invitations.filter(
    i =>
      (!statusFilter.value || i.status === statusFilter.value) &&
      (!keyword.value || `${i.partnerName}${i.inviteNo}${i.inviterName}`.includes(keyword.value))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
/** 顶部指标卡：key 就是状态筛选值（null＝全部），点卡片即筛选 */
const statCards = computed<
  {
    key: string | null;
    label: string;
    value: number;
    icon: string;
    tone: 'primary' | 'success' | 'warning' | 'danger' | 'default';
  }[]
>(() => [
  { key: null, label: '全部邀请', value: db.invitations.length, icon: 'mdi:book-open-outline', tone: 'primary' },
  { key: 'pending', label: '待接受', value: counts.value.pending, icon: 'mdi:timer-sand', tone: 'warning' },
  { key: 'accepted', label: '已接受', value: counts.value.accepted, icon: 'mdi:check-circle-outline', tone: 'success' },
  { key: 'expired', label: '已过期', value: counts.value.expired, icon: 'mdi:alert-circle-outline', tone: 'danger' }
]);
function openAdd(): void {
  Object.assign(form, {
    partnerName: '',
    roleType: 'supplier',
    inviteeContact: '',
    inviteePhone: '',
    expireDays: 7,
    inviterName: '当前用户'
  });
  addShow.value = true;
}
function submit(): void {
  if (!form.partnerName.trim()) return;
  const d = new Date();
  d.setDate(d.getDate() + form.expireDays);
  addInvitation({
    partnerName: form.partnerName,
    roleType: form.roleType as Invitation['roleType'],
    inviteeContact: form.inviteeContact,
    inviteePhone: form.inviteePhone,
    expireTime: d.toISOString().slice(0, 10),
    status: 'pending',
    inviterName: form.inviterName
  });
  addShow.value = false;
}
async function copyLink(i: Invitation): Promise<void> {
  const link = `${window.location.origin}/partner/register?token=${i.token}`;
  try {
    await navigator.clipboard.writeText(link);
    pushToast('success', '注册链接已复制（P1 门户落地页）');
  } catch {
    pushToast('info', link);
  }
}
const columns: DataTableColumns<Invitation> = [
  { title: '邀请编号', key: 'inviteNo', width: 140 },
  { title: '拟注册伙伴', key: 'partnerName', minWidth: 180 },
  { title: '角色', key: 'roleType', width: 100, render: i => h(PvBadge, { kind: 'role', value: i.roleType }) },
  { title: '联系人', key: 'inviteeContact', width: 100 },
  { title: '电话', key: 'inviteePhone', width: 130 },
  { title: '有效期至', key: 'expireTime', width: 120 },
  { title: '邀请人', key: 'inviterName', width: 100 },
  { title: '状态', key: 'status', width: 100, render: i => h(PvBadge, { kind: 'invitation', value: i.status }) },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: i =>
      h(NSpace, { size: 4 }, () =>
        i.status === 'pending'
          ? [
              h(NButton, { size: 'tiny', type: 'primary', onClick: () => copyLink(i) }, () => '复制链接'),
              h(
                NButton,
                { size: 'tiny', quaternary: true, type: 'error', onClick: () => cancelInvitation(i.id) },
                () => '取消'
              )
            ]
          : [h('span', { class: 'token' }, i.token)]
      )
  }
];
</script>

<template>
  <PvPage
    title="邀请管理"
    desc="生成邀请 token + 有效期 · 复制链接发给伙伴 · 伙伴自助填报后生成准入申请（注册落地页随 P1 门户上线）。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 邀请编号 / 邀请人"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
      >
        <template #actions>
          <NButton type="primary" @click="openAdd">＋ 生成邀请</NButton>
        </template>
      </PvSearchBar>
    </template>
    <NGrid cols="1 s:2 m:2 l:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="statusFilter === c.key"
          @click="statusFilter = c.key"
        />
      </NGi>
    </NGrid>
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(r: Invitation) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
    />

    <NModal
      :show="addShow"
      preset="card"
      title="生成注册邀请"
      :style="addModalStyle"
      @update:show="(v: boolean) => (addShow = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="拟注册伙伴">
          <NInput
            :value="form.partnerName"
            placeholder="企业名称（可暂填意向名）"
            @update:value="(v: unknown) => (form.partnerName = v as string)"
          />
        </NFormItem>
        <NFormItem label="邀请角色">
          <NSelect
            :value="form.roleType"
            :options="roleOptions"
            @update:value="(v: unknown) => (form.roleType = v as Invitation['roleType'])"
          />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="联系人">
              <NInput
                :value="form.inviteeContact"
                @update:value="(v: unknown) => (form.inviteeContact = v as string)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="电话">
              <NInput :value="form.inviteePhone" @update:value="(v: unknown) => (form.inviteePhone = v as string)" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="有效天数">
          <NInputNumber
            :value="form.expireDays"
            :min="1"
            :max="90"
            :style="expireDaysStyle"
            @update:value="(v: unknown) => (form.expireDays = v as number)"
          />
        </NFormItem>
        <NFormItem label="邀请人">
          <NInput :value="form.inviterName" @update:value="(v: unknown) => (form.inviterName = v as string)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addShow = false">取消</NButton>
          <NButton type="primary" @click="submit">生成邀请</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
:deep(.token) {
  font-size: 11px;
  color: var(--pv-faint);
  font-family: var(--font-mono);
}
</style>
