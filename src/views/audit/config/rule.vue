<script setup lang="ts">
// 20261225-chenweihua：W11 编码规则与字典。Tab1 编码规则（规则列表 + 规则段编辑 + 实时示例编号预览）；
// Tab2 字典管理（字典类型 + 字典项增删改启停）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTab,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgDesignApi } from '../api/cfg-design-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CodeRule, DictType } from '../demo/ext/cfg-design';

defineOptions({ name: 'AuditConfigRule' });

const loading = ref(false);
const err = ref('');
const activeTab = ref('code');

const rules = ref<CodeRule[]>([]);
const selectedRuleId = ref('');
const ruleDraft = reactive({
  name: '',
  prefix: '',
  datePattern: 'YYYY' as CodeRule['datePattern'],
  seqLength: 4,
  separator: '-'
});

const dictTypes = ref<DictType[]>([]);
const selectedTypeId = ref('');
const itemModal = reactive({ show: false, typeId: '', itemId: '', form: { label: '', value: '', sort: 1 } });

const DATE_OPTIONS = [
  { label: '年份（YYYY）', value: 'YYYY' },
  { label: '年月（YYYYMM）', value: 'YYYYMM' },
  { label: '年月日（YYYYMMDD）', value: 'YYYYMMDD' },
  { label: '无日期段', value: 'NONE' }
];
const SEP_OPTIONS = [
  { label: '短横线 -', value: '-' },
  { label: '下划线 _', value: '_' },
  { label: '无分隔', value: '' }
];

const selectedRule = computed(() => rules.value.find(r => r.id === selectedRuleId.value) || null);
const selectedDict = computed(() => dictTypes.value.find(d => d.id === selectedTypeId.value) || null);

const ruleSample = computed(() => {
  const now = new Date();
  const y = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePartMap: Record<string, string> = { YYYY: String(y), YYYYMM: `${y}${mm}`, YYYYMMDD: `${y}${mm}${dd}` };
  const datePart = datePartMap[ruleDraft.datePattern] || '';
  const seq = String(1).padStart(ruleDraft.seqLength, '0');
  return [ruleDraft.prefix, datePart, seq].filter(Boolean).join(ruleDraft.separator);
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [r, d] = await Promise.all([cfgDesignApi.rule.list(), cfgDesignApi.dict.list()]);
    rules.value = r;
    dictTypes.value = d;
    if (!selectedRuleId.value && r.length) selectRule(r[0].id);
    if (!selectedTypeId.value && d.length) selectedTypeId.value = d[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function selectRule(id: string): void {
  selectedRuleId.value = id;
  const r = rules.value.find(x => x.id === id);
  if (!r) return;
  ruleDraft.name = r.name;
  ruleDraft.prefix = r.prefix;
  ruleDraft.datePattern = r.datePattern;
  ruleDraft.seqLength = r.seqLength;
  ruleDraft.separator = r.separator;
}

async function saveRule(): Promise<void> {
  if (!selectedRule.value) return;
  if (!ruleDraft.name.trim()) {
    toastError('请填写规则名称');
    return;
  }
  try {
    await cfgDesignApi.rule.update(selectedRule.value.id, { ...ruleDraft });
    toastOk('编码规则已保存');
    await load();
    selectRule(selectedRule.value.id);
  } catch (e) {
    toastError(e);
  }
}

async function toggleRule(r: CodeRule): Promise<void> {
  try {
    await cfgDesignApi.rule.toggle(r.id);
    toastOk(r.enabled ? '规则已停用' : '规则已启用');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function openItemModal(typeId: string, item?: DictType['items'][number]): void {
  itemModal.typeId = typeId;
  itemModal.itemId = item?.id || '';
  itemModal.form = { label: item?.label || '', value: item?.value || '', sort: item?.sort || 1 };
  itemModal.show = true;
}

async function submitItem(): Promise<void> {
  if (!itemModal.form.label.trim()) {
    toastError('请填写字典项标签');
    return;
  }
  if (!itemModal.form.value.trim()) {
    toastError('请填写字典项值');
    return;
  }
  try {
    await cfgDesignApi.dict.itemSave(itemModal.typeId, itemModal.form);
    toastOk('字典项已保存');
    itemModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleItem(typeId: string, item: DictType['items'][number]): Promise<void> {
  try {
    await cfgDesignApi.dict.itemToggle(typeId, item.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeItem(typeId: string, item: DictType['items'][number]): Promise<void> {
  try {
    await cfgDesignApi.dict.itemRemove(typeId, item.id);
    toastOk('字典项已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

type DictItem = DictType['items'][number];

const itemColumns = [
  { title: '标签', key: 'label', minWidth: 120 },
  { title: '值', key: 'value', width: 140, render: (item: DictItem) => h('span', { class: 'mono' }, item.value) },
  { title: '排序', key: 'sort', width: 80 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: DictItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: item.status === 'ENABLE' ? 'success' : 'default' }, () =>
        item.status === 'ENABLE' ? '启用' : '停用'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (item: DictItem) => {
      const typeId = selectedDict.value?.id || '';
      return h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openItemModal(typeId, item) },
          () => '编辑'
        ),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => toggleItem(typeId, item) }, () =>
          item.status === 'ENABLE' ? '停用' : '启用'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeItem(typeId, item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除字典项「${item.label}」？`
          }
        )
      ]);
    }
  }
];
</script>

<template>
  <AuditPage title="编码规则与字典" desc="业务单据编号的前缀 / 日期段 / 流水号规则；审计枚举字典的类型与字典项维护">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTab name="code" tab="编码规则" />
        <NTab name="dict" tab="字典管理" />
      </NTabs>

      <div v-if="activeTab === 'code'" class="layout">
        <PanelCard title="规则列表" extra="共 {{ rules.length }} 条规则">
          <div class="rule-list">
            <button
              v-for="r in rules"
              :key="r.id"
              class="rule-row"
              :class="{ active: r.id === selectedRuleId }"
              @click="selectRule(r.id)"
            >
              <span class="rule-name">{{ r.name }}</span>
              <span class="rule-sample mono">{{ r.sample }}</span>
            </button>
            <div v-if="!rules.length"><NEmpty description="暂无编码规则" size="small" /></div>
          </div>
        </PanelCard>

        <PanelCard v-if="selectedRule" title="规则段编辑" :extra="selectedRule.code">
          <div class="form">
            <div class="f-row">
              <label>
                规则名称
                <i>*</i>
              </label>
              <NInput v-model:value="ruleDraft.name" size="small" maxlength="64" />
            </div>
            <div class="f-row">
              <label>前缀</label>
              <NInput v-model:value="ruleDraft.prefix" size="small" maxlength="10" placeholder="如 PRJ" />
            </div>
            <div class="f-row">
              <label>日期段</label>
              <NSelect v-model:value="ruleDraft.datePattern" size="small" :options="DATE_OPTIONS" />
            </div>
            <div class="f-row">
              <label>流水位数</label>
              <NInputNumber v-model:value="ruleDraft.seqLength" size="small" :min="2" :max="6" />
            </div>
            <div class="f-row">
              <label>分隔符</label>
              <NSelect v-model:value="ruleDraft.separator" size="small" :options="SEP_OPTIONS" />
            </div>
          </div>
          <div class="sample-box">
            <label>实时示例编号</label>
            <div class="sample mono">{{ ruleSample }}</div>
          </div>
          <div class="row-actions">
            <NButton size="small" type="primary" @click="saveRule">保存规则</NButton>
            <NButton
              size="small"
              :type="selectedRule.enabled ? 'warning' : 'success'"
              @click="toggleRule(selectedRule)"
            >
              {{ selectedRule.enabled ? '停用' : '启用' }}
            </NButton>
          </div>
        </PanelCard>
      </div>

      <div v-if="activeTab === 'dict'" class="layout">
        <PanelCard title="字典类型" extra="共 {{ dictTypes.length }} 类">
          <div class="rule-list">
            <button
              v-for="d in dictTypes"
              :key="d.id"
              class="rule-row"
              :class="{ active: d.id === selectedTypeId }"
              @click="selectedTypeId = d.id"
            >
              <span class="rule-name">{{ d.name }}</span>
              <span class="rule-sample mono">{{ d.code }}</span>
            </button>
            <div v-if="!dictTypes.length"><NEmpty description="暂无字典类型" size="small" /></div>
          </div>
        </PanelCard>

        <PanelCard v-if="selectedDict" :title="selectedDict.name" :extra="selectedDict.remark">
          <div class="head-row">
            <span class="sub">字典项（{{ selectedDict.items.length }}）</span>
            <NButton size="small" type="primary" @click="openItemModal(selectedDict.id)">新增字典项</NButton>
          </div>
          <NDataTable
            class="dt"
            :columns="itemColumns"
            :data="selectedDict.items"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: DictItem) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无字典项" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </div>
    </NSpin>

    <NModal v-model:show="itemModal.show" preset="card" title="字典项维护" style="width: 440px">
      <div class="form">
        <div class="f-row">
          <label>
            标签
            <i>*</i>
          </label>
          <NInput v-model:value="itemModal.form.label" size="small" maxlength="32" />
        </div>
        <div class="f-row">
          <label>
            值
            <i>*</i>
          </label>
          <NInput v-model:value="itemModal.form.value" size="small" maxlength="32" placeholder="大写英文编码" />
        </div>
        <div class="f-row">
          <label>排序</label>
          <NInputNumber v-model:value="itemModal.form.sort" size="small" :min="1" :max="999" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="itemModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitItem">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.rule-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rule-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.rule-row:hover {
  background: var(--pv-fill);
}
.rule-row.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.rule-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rule-sample {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.sample-box {
  margin-top: 16px;
  padding: 12px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.sample-box label {
  display: block;
  font-size: 12px;
  color: var(--pv-muted);
  margin-bottom: 6px;
}
.sample {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.row-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}
.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.sub {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
