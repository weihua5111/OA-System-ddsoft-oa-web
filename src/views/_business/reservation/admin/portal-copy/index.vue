<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 门户文案页 /reservation/admin/portal-copy：按门户分页签维护导航/操作/状态三组文案。
 * 键名来自冻结契约；主视图展示中文说明（原始键放 title），支持单条/批量保存与还原为接口原值。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NColorPicker, NInput, NSelect, NTabPane, NTabs } from 'naive-ui';
import { portalAdminApi } from '@/service/api/reservation';
import { usePortalStore } from '@/store/modules/reservation';
import { PORTAL_KEYS, PORTAL_LABELS, loadPortalConfigOnce, usePortalScope } from '@/hooks/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';

type Group = 'nav' | 'action' | 'status';
type DraftMap = Record<Group, Record<string, unknown>>;
interface StatusDraft {
  label: string;
  color: string;
}

const GROUPS: Group[] = ['nav', 'action', 'status'];
const store = usePortalStore();
const { portalKey, setActivePortalKey } = usePortalScope();
const group = ref<Group>('status');
const activeGroup = computed<Group>(() => (GROUPS.includes(group.value) ? group.value : 'status'));
const saving = ref(false);
const savingKey = ref('');
const loading = ref(false);
const loadError = ref('');
const selectedPortal = ref<string>(portalKey.value);
const portalOptions = PORTAL_KEYS.map(k => ({ label: PORTAL_LABELS[k] ?? k, value: k }));
const GROUP_LABELS: Record<Group, string> = { nav: '导航文案', action: '操作文案', status: '状态文案' };

const draft = reactive<DraftMap>({ nav: {}, action: {}, status: {} });
const baseline = ref<DraftMap>({ nav: {}, action: {}, status: {} });
const KEY_LABELS: Record<Group, Record<string, string>> = {
  nav: {
    home: '首页',
    services: '服务列表',
    my: '我的预约',
    knowledge: '知识库',
    provider_pending_confirm: '受约人待确认',
    provider_pending_service: '受约人待服务',
    provider_serving: '受约人服务中',
    provider_finished: '受约人已完工',
    wb_pending_accept: '工作台待受理',
    wb_pending_dispatch: '工作台待派单',
    wb_sla_warn: '工作台SLA预警'
  },
  action: {
    submit: '提交',
    cancel: '取消',
    reschedule: '改约',
    approval: '审批',
    confirm: '确认',
    pay: '支付',
    checkin: '签到',
    dispatch: '派单',
    transfer: '转派',
    grab: '抢单',
    provider_confirm: '受约人确认',
    applicant_confirm: '申请人确认',
    start: '开始服务',
    finish: '结束服务',
    result_confirm: '结果确认',
    review: '评价',
    execute_submit: '提交执行结果',
    reason: '原因说明'
  },
  status: {
    draft: '草稿',
    submitted: '已提交',
    accepted: '已受理',
    assigned: '已派单',
    provider_confirmed: '受约人已确认',
    confirmed: '已确认',
    pending_payment: '待支付',
    pending_service_form: '待填服务表单',
    ready: '待服务',
    servicing: '服务中',
    finished: '已完工',
    result_confirmed: '结果已确认',
    completed: '已完成',
    cancelled: '已取消',
    rejected: '已驳回',
    noshow: '爽约',
    expired: '已过期',
    passed: '已过号'
  }
};

const KEY_SETS: Record<Group, string[]> = {
  nav: Object.keys(KEY_LABELS.nav),
  action: Object.keys(KEY_LABELS.action),
  status: Object.keys(KEY_LABELS.status)
};
const keys = computed<string[]>(() => KEY_SETS[activeGroup.value] ?? KEY_SETS.status);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function snapshotDraft(): DraftMap {
  return { nav: clone(draft.nav), action: clone(draft.action), status: clone(draft.status) };
}

function itemDirty(g: Group, k: string): boolean {
  return JSON.stringify(draft[g]?.[k]) !== JSON.stringify(baseline.value[g]?.[k]);
}

const dirtyCount = computed(() => {
  let count = 0;
  GROUPS.forEach(g => {
    (KEY_SETS[g] ?? []).forEach(k => {
      if (itemDirty(g, k)) count += 1;
    });
  });
  return count;
});
const groupDirtyCount = computed(() => keys.value.filter(k => itemDirty(activeGroup.value, k)).length);

watch(portalKey, k => {
  if (!k || k === selectedPortal.value) return;
  if (dirtyCount.value > 0) window.$message?.warning('已切换门户，未保存的修改已放弃');
  selectedPortal.value = k;
  loadPage();
});

function statusLabel(k: string): string {
  return (draft.status[k] as StatusDraft | undefined)?.label ?? '';
}

function statusColor(k: string): string {
  return (draft.status[k] as StatusDraft | undefined)?.color ?? '#64748b';
}

function setStatusLabel(k: string, v: string) {
  const cur = (draft.status[k] as StatusDraft | undefined) ?? { label: '', color: '#64748b' };
  draft.status[k] = { ...cur, label: v };
}

function setStatusColor(k: string, v: string) {
  const cur = (draft.status[k] as StatusDraft | undefined) ?? { label: '', color: '#64748b' };
  draft.status[k] = { ...cur, color: v };
}

function setText(g: Group, k: string, v: string) {
  draft[g][k] = v;
}

function textValue(g: Group, k: string): string {
  return (draft[g]?.[k] as string | undefined) ?? '';
}

function savingItem(g: Group, k: string): boolean {
  return savingKey.value === `${g}:${k}`;
}

function setGroup(g: string) {
  group.value = GROUPS.includes(g as Group) ? (g as Group) : 'status';
}

function loadDraft() {
  const cfg = store.config;
  const LABEL_KEY: Record<Group, 'navLabels' | 'actionLabels' | 'statusLabels'> = {
    nav: 'navLabels',
    action: 'actionLabels',
    status: 'statusLabels'
  };
  GROUPS.forEach(g => {
    const src = (cfg?.[LABEL_KEY[g]] as Record<string, unknown>) ?? {};
    const next: Record<string, unknown> = { ...src };
    (KEY_SETS[g] ?? []).forEach(k => {
      if (g === 'status') {
        next[k] = {
          ...((src as Record<string, StatusDraft>)[k] ?? { label: '', color: '#64748b' })
        };
      } else {
        next[k] = (src as Record<string, string>)[k] ?? '';
      }
    });
    draft[g] = next;
  });
  baseline.value = snapshotDraft();
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    const res = await portalAdminApi.saveCopy({
      portalKey: selectedPortal.value,
      navLabels: clone(draft.nav),
      actionLabels: clone(draft.action),
      statusLabels: clone(draft.status)
    });
    if (!res.error) {
      baseline.value = snapshotDraft();
      window.$message?.success('门户文案已保存');
    } else {
      window.$message?.error((res.error as Error).message || '保存失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[portal-copy] save failed:', e);
    window.$message?.error((e as Error)?.message || '保存失败');
  } finally {
    saving.value = false;
    savingKey.value = '';
  }
}

async function saveOne(g: Group, k: string) {
  if (saving.value || !itemDirty(g, k)) return;
  savingKey.value = `${g}:${k}`;
  await save();
}

function resetItem(g: Group, k: string) {
  draft[g][k] = clone(baseline.value[g]?.[k]);
}

function restoreAll() {
  if (dirtyCount.value === 0) return;
  const snap = clone(baseline.value);
  draft.nav = clone(snap.nav);
  draft.action = clone(snap.action);
  draft.status = clone(snap.status);
}

function loadPage() {
  loadError.value = '';
  // 仅当作用域当前门户与所选不一致时才重载，避免重复请求
  if (store.config?.portalKey !== selectedPortal.value) {
    loading.value = true;
    return loadPortalConfigOnce(store, selectedPortal.value)
      .then(() => {
        setActivePortalKey(selectedPortal.value);
        loadDraft();
      })
      .catch(e => {
        // 20261008-审计修复：补 catch 防 Uncaught (in promise)
        // eslint-disable-next-line no-console
        console.error('[portal-copy] loadPortalConfig failed:', e);
        loadError.value = '加载门户文案失败，当前显示默认文案';
        window.$message?.error('加载门户文案失败，当前显示默认文案');
        loadDraft();
      })
      .finally(() => {
        loading.value = false;
      });
  }
  loadDraft();
  return Promise.resolve();
}

async function changePortal(v: string) {
  selectedPortal.value = v;
  await loadPage();
}
onMounted(loadPage);
</script>

<template>
  <div class="rsv-page pc">
    <RsvPageHead
      title="门户文案"
      icon="text"
      subtitle="按门户覆盖导航、操作按钮与订单状态文案；修改后点击保存生效，未保存项会逐条标记并可还原"
    >
      <template #actions>
        <NButton size="small" secondary :disabled="saving || dirtyCount === 0" @click="restoreAll">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          还原全部
        </NButton>
        <NButton
          class="pc__save"
          type="primary"
          size="small"
          :loading="saving && !savingKey"
          :disabled="saving || dirtyCount === 0"
          @click="save"
        >
          保存全部
        </NButton>
      </template>
    </RsvPageHead>

    <section class="rsv-panel pc__bar">
      <div class="rsv-toolbar">
        <span class="rsv-muted pc__label">当前门户</span>
        <NSelect
          class="pc__portal-select"
          :value="selectedPortal"
          :options="portalOptions"
          size="small"
          @update:value="(v: string) => changePortal(v)"
        />
        <NTabs class="pc__tabs" type="line" size="small" :value="activeGroup" @update:value="setGroup">
          <NTabPane v-for="g in GROUPS" :key="g" :name="g" :tab="GROUP_LABELS[g]">
            <template #tab>{{ GROUP_LABELS[g] }}</template>
          </NTabPane>
        </NTabs>
        <span class="pc__dirty" :class="{ 'is-on': dirtyCount > 0 }">
          {{ dirtyCount > 0 ? `已修改 ${dirtyCount} 项未保存` : '暂无未保存修改' }}
        </span>
      </div>
      <NAlert v-if="loadError" class="pc__alert" type="warning" :bordered="false">{{ loadError }}</NAlert>
    </section>

    <section class="rsv-panel pc__panel">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="text" :size="16" />
          {{ GROUP_LABELS[activeGroup] }}
        </span>
        <span class="rsv-faint">共 {{ keys.length }} 项 · 本组已修改 {{ groupDirtyCount }} 项</span>
      </div>

      <div v-if="!keys.length" class="pc__empty">
        <RsvEmpty icon="text" title="暂无文案项" description="当前分组没有可维护的文案键。" />
      </div>

      <table v-else class="pc__table">
        <thead>
          <tr>
            <th class="pc__col-name">文案项</th>
            <th>{{ activeGroup === 'status' ? '显示名' : '文案' }}</th>
            <th v-if="activeGroup === 'status'" class="pc__col-color">颜色</th>
            <th class="pc__col-ops">保存状态 / 操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="k in keys" :key="k" class="pc__row" :class="{ 'is-dirty': itemDirty(activeGroup, k) }">
            <!-- 20261228-chenweihua：td 保持 table-cell，内部内容用 flex 包裹，避免破坏表格列对齐 -->
            <td class="pc__name">
              <div class="pc__name-wrap">
                <span class="pc__key" :title="`文案键：${k}`">{{ KEY_LABELS[activeGroup]?.[k] ?? k }}</span>
                <span v-if="itemDirty(activeGroup, k)" class="rsv-chip rsv-chip--warning pc__dirty-chip">未保存</span>
              </div>
            </td>
            <template v-if="activeGroup === 'status'">
              <td>
                <NInput
                  class="pc__status-label"
                  size="small"
                  :value="statusLabel(k)"
                  placeholder="状态显示名"
                  @update:value="(v: string) => setStatusLabel(k, v)"
                />
              </td>
              <td class="pc__color">
                <div class="pc__color-wrap">
                  <NColorPicker
                    class="pc__status-picker"
                    size="small"
                    :show-alpha="false"
                    :value="statusColor(k)"
                    @update:value="(v: string) => setStatusColor(k, v)"
                  />
                  <NInput
                    class="pc__status-color"
                    size="small"
                    :value="statusColor(k)"
                    placeholder="#64748b"
                    @update:value="(v: string) => setStatusColor(k, v)"
                  />
                </div>
              </td>
            </template>
            <td v-else>
              <NInput
                class="pc__text-input"
                size="small"
                :value="textValue(activeGroup, k)"
                placeholder="请输入显示文案"
                @update:value="(v: string) => setText(activeGroup, k, v)"
              />
            </td>
            <td class="pc__ops">
              <div class="pc__ops-wrap">
                <template v-if="itemDirty(activeGroup, k)">
                  <NButton
                    size="tiny"
                    secondary
                    type="primary"
                    :loading="savingItem(activeGroup, k)"
                    @click="saveOne(activeGroup, k)"
                  >
                    保存
                  </NButton>
                  <NButton size="tiny" quaternary @click="resetItem(activeGroup, k)">还原</NButton>
                </template>
                <span v-else class="rsv-faint pc__saved">已保存</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.pc__bar {
  padding: 12px 16px;
}
.pc__label {
  font-size: 12.5px;
}
.pc__portal-select {
  width: 168px;
}
.pc__tabs {
  flex: 1 1 260px;
  min-width: 0;
}
.pc__dirty {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.pc__dirty.is-on {
  color: var(--pv-warning);
  font-weight: 600;
}
.pc__alert {
  margin-top: 10px;
}
.pc__panel {
  overflow: hidden;
}
.pc__empty {
  padding: 8px 16px 16px;
}
/* 20261228-chenweihua：固定列宽布局，保证表头与各行单元格边界严格对齐 */
.pc__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.pc__col-name {
  width: 22%;
}
.pc__col-color {
  width: 34%;
}
.pc__col-ops {
  width: 22%;
}
.pc__table th {
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  padding: 10px 14px;
  background: var(--pv-fill);
  border-bottom: 1px solid var(--pv-border-soft);
}
.pc__table td {
  padding: 8px 14px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
}
.pc__row.is-dirty {
  background: color-mix(in srgb, var(--pv-warning) 6%, transparent);
}
.pc__name-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pc__key {
  font-size: 13px;
  color: var(--pv-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pc__dirty-chip {
  align-self: flex-start;
  font-size: 11px;
}
.pc__color-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* 20261228-chenweihua：NColorPicker 根节点拿不到 scoped 标记，普通类选择器不生效会把色条撑满整列压掉右侧 hex 输入 */
.pc__color :deep(.pc__status-picker) {
  width: 108px;
  flex: none;
}
.pc__status-color {
  flex: 1;
  min-width: 0;
}
.pc__status-label,
.pc__text-input {
  width: 100%;
}
.pc__ops-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
@media (max-width: 640px) {
  .pc__dirty {
    margin-left: 0;
    flex-basis: 100%;
  }
  .pc__table th,
  .pc__table td {
    padding: 8px 8px;
  }
}
</style>
