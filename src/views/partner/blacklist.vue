<script setup lang="ts">
// 20261113-chenweihua：风险黑名单（演示，决策 D4；登记/解禁审批预留，关联穿透拦截）。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import { type BlacklistItem, addBlacklist, db, releaseBlacklist } from './demo/store';
import PvBadge from './components/PvBadge.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

// 20261114-chenweihua：文件名由路由约定固定为 blacklist（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerBlacklist' });

const router = useRouter();
const keyword = ref('');
const typeFilter = ref<string | null>(null);
const addShow = ref(false);
const releaseTarget = ref<BlacklistItem | null>(null);
const releaseReason = ref('');
// 20261114-chenweihua：弹框宽度放到脚本常量再绑定，模板里的静态 style 属性与全静态 style 绑定都会被 lint 拦下
const addModalStyle = { width: '520px' };
const releaseModalStyle = { width: '460px' };
const form = reactive({ partnerId: '', type: 'black' as 'black' | 'gray', reason: '', scope: '全集团' });
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const counts = computed(() => ({
  black: db.blacklist.filter(b => b.type === 'black' && b.status === 'active').length,
  gray: db.blacklist.filter(b => b.type === 'gray' && b.status === 'active').length,
  released: db.blacklist.filter(b => b.status === 'released').length
}));
const filtered = computed(() =>
  db.blacklist.filter(
    b =>
      (!keyword.value || `${b.partnerName}${b.reason}`.includes(keyword.value)) &&
      (!typeFilter.value ||
        (typeFilter.value === 'released'
          ? b.status === 'released'
          : b.type === typeFilter.value && b.status === 'active'))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
/** 顶部指标卡：key 直接就是名单口径筛选值（null＝全部记录），点卡片即筛选 */
const statCards = computed<
  {
    key: string | null;
    label: string;
    value: number;
    icon: string;
    tone: 'primary' | 'success' | 'warning' | 'danger' | 'default';
  }[]
>(() => [
  { key: null, label: '全部记录', value: db.blacklist.length, icon: 'mdi:book-open-outline', tone: 'primary' },
  { key: 'black', label: '生效黑名单', value: counts.value.black, icon: 'mdi:cancel', tone: 'danger' },
  { key: 'gray', label: '生效灰名单', value: counts.value.gray, icon: 'mdi:eye-off-outline', tone: 'warning' },
  { key: 'released', label: '已解禁', value: counts.value.released, icon: 'mdi:check-circle-outline', tone: 'success' }
]);
// 穿透预警：黑名单伙伴的关联方
const penetration = computed(() => {
  const blackIds = db.blacklist.filter(b => b.status === 'active' && b.type === 'black').map(b => b.partnerId);
  return db.relations.filter(r => blackIds.includes(r.partnerId) || blackIds.includes(r.relatedPartnerId));
});
function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? '—';
}
function openAdd(): void {
  Object.assign(form, { partnerId: db.partners[0]?.id ?? '', type: 'black', reason: '', scope: '全集团' });
  addShow.value = true;
}
function submitAdd(): void {
  if (!form.partnerId || !form.reason.trim()) return;
  addBlacklist({
    partnerId: form.partnerId,
    partnerName: pName(form.partnerId),
    type: form.type,
    reason: form.reason,
    effectiveDate: new Date().toISOString().slice(0, 10),
    status: 'active',
    scope: form.scope
  });
  addShow.value = false;
}
function submitRelease(): void {
  if (releaseTarget.value) {
    releaseBlacklist(releaseTarget.value.id, releaseReason.value || '完成整改，解禁观察。');
    releaseTarget.value = null;
    releaseReason.value = '';
  }
}
const columns: DataTableColumns<BlacklistItem> = [
  {
    title: '伙伴',
    key: 'partnerName',
    minWidth: 200,
    render: b =>
      h('a', { class: 'link-name', onClick: () => router.push(`/partner/detail/${b.partnerId}`) }, b.partnerName)
  },
  { title: '类型', key: 'type', width: 100, render: b => h(PvBadge, { kind: 'blacklist', value: b.type }) },
  { title: '事由', key: 'reason', minWidth: 240 },
  { title: '范围', key: 'scope', width: 100 },
  { title: '生效日期', key: 'effectiveDate', width: 120 },
  { title: '状态', key: 'status', width: 100, render: b => h(PvBadge, { kind: 'blacklist', value: b.status }) },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    fixed: 'right',
    render: b =>
      h(NSpace, { size: 4 }, () =>
        b.status === 'active'
          ? [
              h(
                NButton,
                {
                  size: 'tiny',
                  type: 'primary',
                  onClick: () => {
                    releaseTarget.value = b;
                    releaseReason.value = '';
                  }
                },
                () => '解禁'
              )
            ]
          : [h('span', { class: 'released-by' }, `解禁：${b.releaseBy ?? '—'}`)]
      )
  }
];
</script>

<template>
  <PvPage
    title="风险黑名单"
    desc="黑/灰名单登记 → 生效 → 全集团共享 · 关联穿透拦截 · 解禁留痕（审批预留 process_inst_id）。"
  >
    <template #nav>
      <PvSearchBar :keyword="keyword" placeholder="搜索伙伴 / 事由" @update:keyword="(v: string) => (keyword = v)">
        <template #actions>
          <NButton type="error" @click="openAdd">＋ 登记黑名单</NButton>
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
          :active="typeFilter === c.key"
          @click="typeFilter = c.key"
        />
      </NGi>
    </NGrid>

    <NAlert v-if="penetration.length" type="warning" :bordered="false" class="penetration">
      <template #header>关联穿透预警（{{ penetration.length }}）</template>
      <div v-for="r in penetration" :key="r.id" class="pen-row">
        <strong>{{ pName(r.partnerId) }}</strong>
        ↔
        <strong>{{ r.relatedName }}</strong>
        （{{ r.relationType }}）— {{ r.desc }}
      </div>
    </NAlert>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(r: BlacklistItem) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
    />

    <NModal
      :show="addShow"
      preset="card"
      title="登记黑名单 / 灰名单"
      :style="addModalStyle"
      @update:show="(v: boolean) => (addShow = v)"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            filterable
            @update:value="(v: unknown) => (form.partnerId = v as string)"
          />
        </NFormItem>
        <NFormItem label="类型">
          <NRadioGroup :value="form.type" @update:value="(v: unknown) => (form.type = v as 'black' | 'gray')">
            <NRadio value="black">黑名单（禁止合作）</NRadio>
            <NRadio value="gray">灰名单（观察限制）</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="范围">
          <NSelect
            :value="form.scope"
            :options="['全集团', '本公司'].map(s => ({ label: s, value: s }))"
            @update:value="(v: unknown) => (form.scope = v as string)"
          />
        </NFormItem>
        <NFormItem label="事由">
          <NInput
            :value="form.reason"
            type="textarea"
            :rows="3"
            placeholder="质量事故 / 违约 / 诉讼等（审批预留：对接后走黑名单流程）"
            @update:value="(v: unknown) => (form.reason = v as string)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="addShow = false">取消</NButton>
          <NButton type="error" @click="submitAdd">确认登记</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!releaseTarget"
      preset="card"
      title="解禁审批"
      :style="releaseModalStyle"
      @update:show="
        (v: boolean) => {
          if (!v) releaseTarget = null;
        }
      "
    >
      <p class="rel-name">
        解禁对象：
        <strong>{{ releaseTarget?.partnerName }}</strong>
      </p>
      <NInput
        :value="releaseReason"
        type="textarea"
        :rows="3"
        placeholder="填写解禁理由（审批预留：对接后由流程审批）"
        @update:value="(v: unknown) => (releaseReason = v as string)"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="releaseTarget = null">取消</NButton>
          <NButton type="primary" @click="submitRelease">确认解禁</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.penetration {
  border-radius: var(--pv-radius);
}
.pen-row {
  font-size: 13px;
  color: var(--pv-warning);
  padding: 4px 0;
}
.pen-row strong {
  color: var(--pv-warning);
}
:deep(.link-name) {
  color: var(--pv-primary);
  font-weight: 700;
  cursor: pointer;
}
:deep(.link-name:hover) {
  text-decoration: underline;
}
:deep(.released-by) {
  font-size: 12px;
  color: var(--pv-faint);
}
.rel-name {
  font-size: 13px;
  color: var(--pv-text-2);
  margin: 0 0 12px;
}
</style>
