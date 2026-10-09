<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 时段与排班页 /reservation/admin/slot：周模板 + 例外日 + 批量生成。
 * 生成只提交 slotRuleId/from/to，展开逻辑在后端（P0 约定）。
 *
 * 依赖：slotApi（rule/exception/generate/remove）。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NDatePicker, NInput, NPopconfirm, NSelect, NTag } from 'naive-ui';
import { slotApi } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const rules = ref<Api.Reservation.ConfigRow[]>([]);
const exceptions = ref<Api.Reservation.ConfigRow[]>([]);
const genRuleId = ref('');
const genFrom = ref('');
const genTo = ref('');
const generating = ref(false);
const genResult = ref<number | null>(null);

async function load() {
  try {
    const [r, e] = await Promise.all([
      slotApi.rulePage({ pageNum: 1, pageSize: 50 }),
      slotApi.exceptionPage({ pageNum: 1, pageSize: 50 })
    ]);
    rules.value = r.data?.rows ?? [];
    exceptions.value = e.data?.rows ?? [];
  } catch (err) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] load failed:', err);
    rules.value = [];
    exceptions.value = [];
  }
}

// 行内表单状态：新增周模板 / 例外日（避免 window.prompt，保持企业级交互）
const ruleDraft = ref({ name: '', remark: '' });
const excDraft = ref({ name: '', remark: '' });
const savingRule = ref(false);
const savingExc = ref(false);

const RULE_OPTIONS = computed(() => rules.value.map(r => ({ label: r.name, value: r.id })));

async function saveRule() {
  if (savingRule.value || !ruleDraft.value.name) return;
  savingRule.value = true;
  try {
    const res = await slotApi.saveRule({ name: ruleDraft.value.name, remark: ruleDraft.value.remark });
    if (!res.error) {
      ruleDraft.value = { name: '', remark: '' };
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] saveRule failed:', e);
  } finally {
    savingRule.value = false;
  }
}

async function saveException() {
  if (savingExc.value || !excDraft.value.name) return;
  savingExc.value = true;
  try {
    const res = await slotApi.saveException({ name: excDraft.value.name, remark: excDraft.value.remark });
    if (!res.error) {
      excDraft.value = { name: '', remark: '' };
      load();
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] saveException failed:', e);
  } finally {
    savingExc.value = false;
  }
}

async function generate() {
  if (generating.value || !genRuleId.value || !genFrom.value || !genTo.value) return;
  generating.value = true;
  try {
    const res = await slotApi.generate({ slotRuleId: genRuleId.value, from: genFrom.value, to: genTo.value });
    genResult.value = res.data ?? null;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[slot] generate failed:', e);
    genResult.value = null;
  } finally {
    generating.value = false;
  }
}

/**
 * 删除周模板 / 例外日。
 * 20261009-audit 补齐：后端一直有 remove 接口而前端没有出口，
 * 配错的模板只能新增不能删（页面越用越脏）；交互用 NPopconfirm，与 AdminCrud 一致。
 */
const removingId = ref('');

async function removeRule(id: string) {
  if (removingId.value) return;
  removingId.value = id;
  try {
    const res = await slotApi.removeRule(id);
    if (!res.error) load();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[slot] removeRule failed:', e);
  } finally {
    removingId.value = '';
  }
}

async function removeException(id: string) {
  if (removingId.value) return;
  removingId.value = id;
  try {
    const res = await slotApi.removeException(id);
    if (!res.error) load();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[slot] removeException failed:', e);
  } finally {
    removingId.value = '';
  }
}

onMounted(load);
</script>

<template>
  <div class="sl">
    <NCard title="week rules" size="small">
      <div class="sl__form" @submit.prevent="saveRule">
        <NInput
          class="sl__grow"
          :value="ruleDraft.name"
          size="small"
          placeholder="rule name"
          @update:value="(v: string) => (ruleDraft.name = v)"
        />
        <NInput
          class="sl__grow"
          :value="ruleDraft.remark"
          size="small"
          placeholder="week template (json)"
          @update:value="(v: string) => (ruleDraft.remark = v)"
        />
        <NButton type="primary" size="small" :loading="savingRule" @click="saveRule">{{ t('action', 'save') }}</NButton>
      </div>
      <div v-for="r in rules" :key="r.id" class="sl__row">
        <strong>{{ r.name }}</strong>
        <span>{{ r.remark }}</span>
        <NPopconfirm @positive-click="removeRule(r.id)">
          <template #trigger>
            <NButton
              class="sl__del"
              size="tiny"
              quaternary
              type="error"
              :loading="removingId === r.id"
              data-test="rm-rule"
            >
              {{ t('action', 'delete') }}
            </NButton>
          </template>
          {{ t('action', 'confirm_delete') }}
        </NPopconfirm>
      </div>
    </NCard>

    <NCard title="exceptions" size="small">
      <div class="sl__form" @submit.prevent="saveException">
        <NInput
          class="sl__grow"
          :value="excDraft.name"
          size="small"
          placeholder="date (yyyy-MM-dd)"
          @update:value="(v: string) => (excDraft.name = v)"
        />
        <NInput
          class="sl__grow"
          :value="excDraft.remark"
          size="small"
          placeholder="override (json)"
          @update:value="(v: string) => (excDraft.remark = v)"
        />
        <NButton type="primary" size="small" :loading="savingExc" @click="saveException">
          {{ t('action', 'save') }}
        </NButton>
      </div>
      <div v-for="e in exceptions" :key="e.id" class="sl__row">
        <strong>{{ e.name }}</strong>
        <span>{{ e.remark }}</span>
        <NPopconfirm @positive-click="removeException(e.id)">
          <template #trigger>
            <NButton
              class="sl__del"
              size="tiny"
              quaternary
              type="error"
              :loading="removingId === e.id"
              data-test="rm-exc"
            >
              {{ t('action', 'delete') }}
            </NButton>
          </template>
          {{ t('action', 'confirm_delete') }}
        </NPopconfirm>
      </div>
    </NCard>

    <NCard title="generate" size="small">
      <div class="sl__gen">
        <NSelect
          class="sl__rule"
          :value="genRuleId"
          :options="RULE_OPTIONS"
          size="small"
          @update:value="(v: string) => (genRuleId = v)"
        />
        <NDatePicker
          :formatted-value="genFrom"
          type="date"
          size="small"
          value-format="yyyy-MM-dd"
          @update:formatted-value="(v: string | null) => (genFrom = v ?? '')"
        />
        <NDatePicker
          :formatted-value="genTo"
          type="date"
          size="small"
          value-format="yyyy-MM-dd"
          @update:formatted-value="(v: string | null) => (genTo = v ?? '')"
        />
        <NButton type="primary" size="small" :loading="generating" @click="generate">
          {{ t('action', 'batch_generate') }}
        </NButton>
      </div>
      <NTag v-if="genResult !== null" type="success" size="small" class="sl__result">generated: {{ genResult }}</NTag>
    </NCard>
  </div>
</template>

<style scoped>
.sl {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sl__form {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
}
.sl__grow {
  flex: 1;
}
.sl__row {
  display: flex;
  gap: 16px;
  padding: 8px 0;
  border-bottom: 1px solid var(--rsv-border, #e8ecf2);
  font-size: 13px;
}
.sl__row strong {
  width: 160px;
}
.sl__del {
  margin-left: auto;
  flex: none;
}
.sl__row span {
  color: var(--n-text-color-3, #64748b);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sl__gen {
  display: flex;
  gap: 10px;
  align-items: center;
}
.sl__rule {
  width: 200px;
}
.sl__result {
  margin-top: 10px;
}
</style>
