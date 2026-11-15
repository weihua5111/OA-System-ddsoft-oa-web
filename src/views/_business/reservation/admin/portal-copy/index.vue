<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 门户文案页 /reservation/admin/portal-copy：nav/action/status 三组表格编辑。
 * status 可配 18 条（键 + 显示名 + 颜色）；保存走 portal/copy/save。
 *
 * 依赖：portalAdminApi.saveCopy。
 * 约束：键名列表来自冻结契约（18 态 + nav/action 常用键），不在此处造新键。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NButton, NColorPicker, NInput, NSelect, NTabPane, NTabs } from 'naive-ui';
import { portalAdminApi } from '@/service/api/reservation';
import { usePortalStore } from '@/store/modules/reservation';
import { PORTAL_KEYS, usePortalScope } from '@/hooks/reservation';

const store = usePortalStore();
const { portalKey, setActivePortalKey } = usePortalScope();
const group = ref<'nav' | 'action' | 'status'>('status');
const dirty = ref(false);
const saving = ref(false);
// D-2（20261007）：编辑哪个门户由作用域当前 key 决定，不再写死 'booking'；运营可下拉切换五种形态。
const selectedPortal = ref<string>(portalKey.value);
const portalOptions = PORTAL_KEYS.map(k => ({ label: k, value: k }));
watch(portalKey, k => {
  selectedPortal.value = k;
});

/** 本地可编辑副本：load 时深拷贝，编辑不直接穿透到 store */
const draft = reactive<Record<string, Record<string, unknown>>>({ nav: {}, action: {}, status: {} });

const NAV_KEYS = [
  'home',
  'services',
  'my',
  'knowledge',
  'provider_pending_confirm',
  'provider_pending_service',
  'provider_serving',
  'provider_finished',
  'wb_pending_accept',
  'wb_pending_dispatch',
  'wb_sla_warn'
];
const ACTION_KEYS = [
  'submit',
  'cancel',
  'reschedule',
  'approval',
  'confirm',
  'pay',
  'checkin',
  'dispatch',
  'transfer',
  'grab',
  'provider_confirm',
  'applicant_confirm',
  'start',
  'finish',
  'result_confirm',
  'review',
  'execute_submit',
  'reason'
];
// 20261007-chenweihua 审计修复：与后端 OrderStatusEnum 的 18 个 code 严格对齐。
// 原数组含 dispatched/serving/awaiting_result_confirm/reviewed 等臆造值，
// 会让运营在门户里编辑一组永远不会被命中的状态文案。
const STATUS_KEYS = [
  'draft',
  'submitted',
  'accepted',
  'assigned',
  'provider_confirmed',
  'confirmed',
  'pending_payment',
  'pending_service_form',
  'ready',
  'servicing',
  'finished',
  'result_confirmed',
  'completed',
  'cancelled',
  'rejected',
  'noshow',
  'expired',
  'passed'
];

const KEY_SETS: Record<string, string[]> = { nav: NAV_KEYS, action: ACTION_KEYS, status: STATUS_KEYS };

const keys = computed<string[]>(() => KEY_SETS[group.value] ?? STATUS_KEYS);

function loadDraft() {
  const cfg = store.config;
  (['nav', 'action', 'status'] as const).forEach(g => {
    const LABEL_KEY: Record<string, 'navLabels' | 'actionLabels' | 'statusLabels'> = {
      nav: 'navLabels',
      action: 'actionLabels',
      status: 'statusLabels'
    };
    const src = (cfg?.[LABEL_KEY[g]] as Record<string, unknown>) ?? {};
    keys.value.forEach(k => {
      draft[g][k] =
        g === 'status'
          ? { ...((src as Record<string, { label: string; color: string }>)[k] ?? { label: '', color: '#64748b' }) }
          : ((src as Record<string, string>)[k] ?? '');
    });
  });
}

function setDirty() {
  dirty.value = true;
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    const res = await portalAdminApi.saveCopy({
      navLabels: draft.nav,
      actionLabels: draft.action,
      statusLabels: draft.status
    });
    if (!res.error) dirty.value = false;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[portal-copy] save failed:', e);
  } finally {
    saving.value = false;
  }
}

function loadPage() {
  // 仅当作用域当前门户与所选不一致时才重载，避免重复请求
  if (store.config?.portalKey !== selectedPortal.value) {
    return store
      .loadPortalConfig(selectedPortal.value)
      .then(() => {
        setActivePortalKey(selectedPortal.value);
        loadDraft();
      })
      .catch(e => {
        // 20261008-审计修复：补 catch 防 Uncaught (in promise)
        // eslint-disable-next-line no-console
        console.error('[portal-copy] loadPortalConfig failed:', e);
      });
  }
  loadDraft();
  return Promise.resolve();
}

async function changePortal(v: string) {
  selectedPortal.value = v;
  dirty.value = false;
  await loadPage();
}

onMounted(loadPage);
</script>

<template>
  <div class="pc">
    <div class="pc__tabs">
      <NSelect
        :value="selectedPortal"
        :options="portalOptions"
        size="small"
        class="pc__portal-select"
        @update:value="(v: string) => changePortal(v)"
      />
      <NTabs
        type="line"
        size="small"
        :value="group"
        @update:value="(g: string) => (group = g as 'nav' | 'action' | 'status')"
      >
        <NTabPane v-for="g in ['nav', 'action', 'status'] as const" :key="g" :name="g" :tab="g" />
      </NTabs>
      <NButton type="primary" size="small" class="pc__save" :disabled="saving || !dirty" @click="save">save</NButton>
    </div>

    <!-- status 组：键 + 显示名 + 颜色 -->
    <table v-if="group === 'status'" class="pc__table">
      <thead>
        <tr>
          <th>key</th>
          <th>label</th>
          <th>color</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="k in keys" :key="k">
          <td class="pc__key">{{ k }}</td>
          <td>
            <NInput
              size="small"
              :value="(draft.status[k] as { label: string })?.label ?? ''"
              @update:value="
                (v: string) => {
                  (draft.status[k] as { label: string }).label = v;
                  setDirty();
                }
              "
            />
          </td>
          <td class="pc__color">
            <NColorPicker
              size="small"
              class="pc__picker"
              :show-alpha="false"
              :value="(draft.status[k] as { color: string })?.color ?? '#64748b'"
              @update:value="
                (v: string) => {
                  (draft.status[k] as { color: string }).color = v;
                  setDirty();
                }
              "
            />
            <NInput
              size="small"
              :value="(draft.status[k] as { color: string })?.color ?? ''"
              @update:value="
                (v: string) => {
                  (draft.status[k] as { color: string }).color = v;
                  setDirty();
                }
              "
            />
          </td>
        </tr>
      </tbody>
    </table>

    <!-- nav/action 组：键 + 文案 -->
    <table v-else class="pc__table">
      <thead>
        <tr>
          <th>key</th>
          <th>label</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="k in keys" :key="k">
          <td class="pc__key">{{ k }}</td>
          <td>
            <NInput
              size="small"
              :value="(draft[group][k] as string) ?? ''"
              @update:value="
                (v: string) => {
                  draft[group][k] = v;
                  setDirty();
                }
              "
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.pc__tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  border-bottom: 1px solid var(--rsv-border, #e8ecf2);
  margin-bottom: 14px;
}
.pc__portal-select {
  width: 160px;
}
.pc__tab {
  border: none;
  background: transparent;
  padding: 10px 16px;
  font-size: 14px;
  color: var(--text-3);
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.pc__tab.is-active {
  color: var(--rsv-primary, #0ea5e9);
  border-bottom-color: var(--rsv-primary, #0ea5e9);
  font-weight: 600;
}
.pc__save {
  margin-left: auto;
  border: none;
  background: var(--rsv-primary, #0ea5e9);
  color: #fff;
  border-radius: 6px;
  padding: 6px 18px;
  cursor: pointer;
}
.pc__save:disabled {
  background: #e2e8f0;
  color: var(--text-3);
  cursor: default;
}
.pc__table {
  width: 100%;
  border-collapse: collapse;
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  overflow: hidden;
}
.pc__table th {
  text-align: left;
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
  padding: 10px 14px;
  border-bottom: 1px solid var(--rsv-border, #e8ecf2);
}
.pc__table td {
  padding: 7px 14px;
  border-bottom: 1px solid var(--rsv-border, #e8ecf2);
  font-size: 13px;
}
.pc__key {
  font-family: 'JetBrains Mono', Consolas, monospace;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.pc__color {
  display: flex;
  gap: 8px;
  align-items: center;
}
.pc__picker {
  width: 120px;
}
</style>
