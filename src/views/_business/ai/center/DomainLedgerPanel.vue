<script setup lang="ts">
/**
 * 接入域登记台账（人工维护）。20261226-chenweihua：
 * 只补「契约推导不出来的元数据」——责任归属、接入阶段、最高允许风险、配额与数据范围；
 * 读写走 /ai/governance/domains，写入受 ai:registry:edit 门控，无权限时保持只读。
 */
import { computed, h, onMounted, reactive, ref, resolveComponent } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { createGovernanceDomain, fetchGovernanceDomains, updateGovernanceDomain } from '@/service/api/ai-center';
import { useAuth } from '@/hooks/business/auth';
import type { AiGovernanceDomain, AiGovernanceDomainDraft } from '@/types/api/ai-center';
import { AI_PERMS } from '../perms';
import {
  ACCESS_MODES,
  DATA_SCOPES,
  DOMAIN_STAGES,
  MAX_RISKS,
  SENSITIVE_LEVELS,
  accessModeLabel,
  accessModesText,
  dataScopeLabel,
  domainStageLabel,
  domainStageTone,
  parseOptionalInt,
  riskLevelTone,
  sensitiveLevelLabel,
  unregisteredDerivedDomains
} from './model';
import type { DomainRow } from './model';

const props = defineProps<{ derived?: DomainRow[] }>();

const emit = defineEmits<{ (e: 'changed'): void }>();

defineOptions({ name: 'AiCenterDomainLedgerPanel' });

type SelectOption = {
  label: string;
  value: string;
};

interface DomainForm {
  domainCode: string;
  systemName: string;
  deptName: string;
  bizOwner: string;
  techOwner: string;
  stage: string;
  maxRisk: string;
  accessModes: string[];
  dataScope: string;
  sensitiveLevel: string;
  allowExternal: boolean;
  qpsLimit: string;
  dailyQuota: string;
  effectiveFrom: string;
  effectiveTo: string;
  remark: string;
}

/** 渲染函数内的 Naive 组件由 unplugin-vue-components 编译期按需导入；双引号写法用于命中插件匹配，勿改单引号 */
// prettier-ignore
const RowTag = resolveComponent("NTag");
// prettier-ignore
const EditButton = resolveComponent("NButton");

const PAGINATION = { pageSize: 10 };
const TAG_STYLE = { borderRadius: '4px' };

const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(AI_PERMS.registryEdit.code));

const loading = ref(false);
const saving = ref(false);
const loadError = ref('');
const rows = ref<AiGovernanceDomain[]>([]);
const stageFilter = ref('');
const keyword = ref('');

function blankForm(): DomainForm {
  return {
    domainCode: '',
    systemName: '',
    deptName: '',
    bizOwner: '',
    techOwner: '',
    stage: 'PLANNING',
    maxRisk: 'L1',
    accessModes: [],
    dataScope: 'TENANT',
    sensitiveLevel: 'INTERNAL',
    allowExternal: false,
    qpsLimit: '',
    dailyQuota: '',
    effectiveFrom: '',
    effectiveTo: '',
    remark: ''
  };
}

const form = reactive<DomainForm>(blankForm());
const drawerVisible = ref(false);
const editingCode = ref('');
const formError = ref('');

const stageOptions = computed<SelectOption[]>(() => [
  { label: '全部阶段', value: '' },
  ...DOMAIN_STAGES.map(stage => ({ label: domainStageLabel(stage), value: stage }))
]);
const accessModeOptions = ACCESS_MODES.map(mode => ({ label: accessModeLabel(mode), value: mode }));
const dataScopeOptions = DATA_SCOPES.map(scope => ({ label: dataScopeLabel(scope), value: scope }));
const sensitiveOptions = SENSITIVE_LEVELS.map(level => ({ label: sensitiveLevelLabel(level), value: level }));
const riskOptions = MAX_RISKS.map(risk => ({ label: risk, value: risk }));

const hasFilter = computed(() => Boolean(stageFilter.value || (keyword.value || '').trim()));
const unregistered = computed(() => unregisteredDerivedDomains(props.derived ?? [], rows.value));
/** 未登记域可能多达几十个，横幅只列前 6 个，完整清单放进 title 提示 */
const UNREGISTERED_PREVIEW = 6;
const unregisteredPreview = computed(() => unregistered.value.slice(0, UNREGISTERED_PREVIEW).join('、'));
const unregisteredMore = computed(() => unregistered.value.length > UNREGISTERED_PREVIEW);

const filtered = computed<AiGovernanceDomain[]>(() => {
  const kw = (keyword.value || '').trim().toLowerCase();
  return rows.value.filter(row => {
    if (stageFilter.value && row.stage !== stageFilter.value) return false;
    if (!kw) return true;
    return [row.domainCode, row.systemName, row.deptName, row.bizOwner, row.techOwner].some(field =>
      String(field ?? '')
        .toLowerCase()
        .includes(kw)
    );
  });
});

function resetFilter(): void {
  stageFilter.value = '';
  keyword.value = '';
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    rows.value = await fetchGovernanceDomains();
  } catch (error) {
    rows.value = [];
    loadError.value = error instanceof Error ? error.message : '台账加载失败';
  } finally {
    loading.value = false;
  }
}

function rowKey(row: AiGovernanceDomain): string {
  return row.domainCode;
}

function toggleMode(mode: string, checked: boolean): void {
  const next = new Set(form.accessModes);
  if (checked) next.add(mode);
  else next.delete(mode);
  form.accessModes = [...next];
}

function openCreate(): void {
  editingCode.value = '';
  formError.value = '';
  Object.assign(form, blankForm());
  drawerVisible.value = true;
}

function openEdit(row: AiGovernanceDomain): void {
  editingCode.value = row.domainCode;
  formError.value = '';
  Object.assign(form, {
    domainCode: row.domainCode,
    systemName: row.systemName,
    deptName: row.deptName,
    bizOwner: row.bizOwner,
    techOwner: row.techOwner,
    stage: row.stage || 'PLANNING',
    maxRisk: row.maxRisk || 'L1',
    accessModes: [...(row.accessModes ?? [])],
    dataScope: row.dataScope || 'TENANT',
    sensitiveLevel: row.sensitiveLevel || 'INTERNAL',
    allowExternal: Boolean(row.allowExternal),
    qpsLimit: row.qpsLimit === null || row.qpsLimit === undefined ? '' : String(row.qpsLimit),
    dailyQuota: row.dailyQuota === null || row.dailyQuota === undefined ? '' : String(row.dailyQuota),
    effectiveFrom: row.effectiveFrom || '',
    effectiveTo: row.effectiveTo || '',
    remark: row.remark || ''
  } satisfies DomainForm);
  drawerVisible.value = true;
}

function toDraft(): AiGovernanceDomainDraft {
  return {
    domainCode: form.domainCode.trim().toLowerCase(),
    systemName: form.systemName.trim(),
    deptName: form.deptName.trim(),
    bizOwner: form.bizOwner.trim(),
    techOwner: form.techOwner.trim(),
    stage: form.stage,
    maxRisk: form.maxRisk,
    accessModes: [...form.accessModes],
    dataScope: form.dataScope,
    sensitiveLevel: form.sensitiveLevel,
    allowExternal: form.allowExternal,
    qpsLimit: parseOptionalInt(form.qpsLimit),
    dailyQuota: parseOptionalInt(form.dailyQuota),
    effectiveFrom: form.effectiveFrom.trim(),
    effectiveTo: form.effectiveTo.trim(),
    remark: form.remark.trim()
  };
}

function validate(draft: AiGovernanceDomainDraft): string {
  if (!draft.domainCode) return '请填写域标识';
  if (!draft.systemName) return '请填写业务系统名称';
  if (draft.effectiveFrom && draft.effectiveTo && draft.effectiveTo < draft.effectiveFrom)
    return '失效日期不能早于生效日期';
  return '';
}

async function submit(): Promise<void> {
  if (!canEdit.value || saving.value) return;
  formError.value = '';
  const draft = toDraft();
  const invalid = validate(draft);
  if (invalid) {
    formError.value = invalid;
    return;
  }
  saving.value = true;
  try {
    if (editingCode.value) await updateGovernanceDomain(editingCode.value, draft);
    else await createGovernanceDomain(draft);
    drawerVisible.value = false;
    await load();
    emit('changed');
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

const columns = computed<DataTableColumns<AiGovernanceDomain>>(() => {
  const base: DataTableColumns<AiGovernanceDomain> = [
    { title: '域标识', key: 'domainCode', width: 130, ellipsis: { tooltip: true } },
    { title: '业务系统', key: 'systemName', minWidth: 160, ellipsis: { tooltip: true } },
    { title: '所属部门', key: 'deptName', width: 110, ellipsis: { tooltip: true }, render: row => row.deptName || '-' },
    {
      title: '业务负责人',
      key: 'bizOwner',
      width: 104,
      ellipsis: { tooltip: true },
      render: row => row.bizOwner || '-'
    },
    {
      title: '技术对接人',
      key: 'techOwner',
      width: 104,
      ellipsis: { tooltip: true },
      render: row => row.techOwner || '-'
    },
    {
      title: '接入阶段',
      key: 'stage',
      width: 96,
      render: row =>
        h(
          RowTag,
          { size: 'small', type: domainStageTone(row.stage), bordered: false, style: TAG_STYLE },
          { default: () => domainStageLabel(row.stage) }
        )
    },
    {
      title: '最高风险',
      key: 'maxRisk',
      width: 92,
      render: row =>
        h(
          RowTag,
          { size: 'small', type: riskLevelTone(row.maxRisk), bordered: false, style: TAG_STYLE },
          { default: () => row.maxRisk }
        )
    },
    {
      title: '接入方式',
      key: 'accessModes',
      minWidth: 130,
      ellipsis: { tooltip: true },
      render: row => accessModesText(row.accessModes)
    },
    { title: '数据范围', key: 'dataScope', width: 90, render: row => dataScopeLabel(row.dataScope) },
    { title: '更新时间', key: 'updatedAt', width: 150, render: row => row.updatedAt || '-' }
  ];
  if (canEdit.value) {
    base.push({
      title: '操作',
      key: 'actions',
      width: 76,
      render: row =>
        h(
          EditButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openEdit(row) },
          { default: () => '编辑' }
        )
    });
  }
  return base;
});

onMounted(load);
</script>

<template>
  <div class="ledger">
    <div class="ledger-head">
      <h3 class="ledger-title">接入域登记</h3>
      <span class="ledger-desc">人工维护业务系统的责任归属、接入阶段与风险上限；调用量等指标仍由契约实时派生</span>
      <NButton v-if="canEdit" class="ledger-action" size="small" type="primary" @click="openCreate">登记接入域</NButton>
    </div>

    <p v-if="unregistered.length > 0" class="ledger-note" :title="unregistered.join('、')">
      契约中已出现 {{ unregistered.length }} 个业务域尚未登记：{{ unregisteredPreview
      }}{{ unregisteredMore ? ' 等' : '' }}
    </p>
    <p v-if="loadError" class="ledger-error">台账加载失败：{{ loadError }}（只影响本页人工台账，上方汇总仍可用）</p>

    <div class="ledger-tools">
      <NSelect v-model:value="stageFilter" class="ledger-select" size="small" :options="stageOptions" />
      <NInput
        v-model:value="keyword"
        class="ledger-keyword"
        size="small"
        clearable
        placeholder="搜索域标识 / 业务系统 / 负责人"
      />
      <NButton v-if="hasFilter" size="small" quaternary @click="resetFilter">重置筛选</NButton>
    </div>

    <div v-if="loading" class="ledger-spin"><NSpin size="small" /></div>
    <NDataTable
      v-else
      :columns="columns"
      :data="filtered"
      size="small"
      :bordered="false"
      :max-height="480"
      :row-key="rowKey"
      :pagination="PAGINATION"
    >
      <template #empty>
        <NEmpty
          :description="
            hasFilter ? '当前筛选条件下没有登记的接入域' : '尚未登记接入域，点击右上角「登记接入域」开始建档'
          "
        />
      </template>
    </NDataTable>

    <NDrawer v-model:show="drawerVisible" placement="right" :width="560">
      <NDrawerContent :title="editingCode ? `编辑接入域 · ${editingCode}` : '登记接入域'" closable>
        <div class="ledger-form">
          <div class="ledger-grid">
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-domain-code">域标识</label>
              <NInput
                id="ledger-domain-code"
                v-model:value="form.domainCode"
                size="small"
                :disabled="Boolean(editingCode)"
                placeholder="与 Action 前缀一致，如 crm"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-system-name">业务系统名称</label>
              <NInput
                id="ledger-system-name"
                v-model:value="form.systemName"
                size="small"
                placeholder="如 客户关系管理系统"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-dept">所属部门</label>
              <NInput id="ledger-dept" v-model:value="form.deptName" size="small" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-biz-owner">业务负责人</label>
              <NInput id="ledger-biz-owner" v-model:value="form.bizOwner" size="small" placeholder="负责验收" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-tech-owner">技术对接人</label>
              <NInput id="ledger-tech-owner" v-model:value="form.techOwner" size="small" placeholder="负责对接维护" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-stage">接入阶段</label>
              <NSelect id="ledger-stage" v-model:value="form.stage" size="small" :options="stageOptions.slice(1)" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-risk">最高允许风险</label>
              <NSelect id="ledger-risk" v-model:value="form.maxRisk" size="small" :options="riskOptions" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scope">数据范围</label>
              <NSelect id="ledger-scope" v-model:value="form.dataScope" size="small" :options="dataScopeOptions" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-sensitive">数据敏感级</label>
              <NSelect
                id="ledger-sensitive"
                v-model:value="form.sensitiveLevel"
                size="small"
                :options="sensitiveOptions"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-qps">QPS 上限</label>
              <NInput
                id="ledger-qps"
                v-model:value="form.qpsLimit"
                size="small"
                inputmode="numeric"
                placeholder="留空表示不限"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-daily">日调用上限</label>
              <NInput
                id="ledger-daily"
                v-model:value="form.dailyQuota"
                size="small"
                inputmode="numeric"
                placeholder="留空表示不限"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-from">生效日期</label>
              <NInput id="ledger-from" v-model:value="form.effectiveFrom" size="small" placeholder="YYYY-MM-DD" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-to">失效日期</label>
              <NInput id="ledger-to" v-model:value="form.effectiveTo" size="small" placeholder="YYYY-MM-DD" />
            </div>
          </div>

          <div class="ledger-field">
            <span class="ledger-label">接入方式</span>
            <div class="ledger-checks">
              <NCheckbox
                v-for="option in accessModeOptions"
                :key="option.value"
                :checked="form.accessModes.includes(option.value)"
                @update:checked="(checked: boolean) => toggleMode(option.value, checked)"
              >
                {{ option.label }}
              </NCheckbox>
            </div>
          </div>

          <div class="ledger-field ledger-inline">
            <span class="ledger-label">允许外发 / 训练</span>
            <NSwitch v-model:value="form.allowExternal" size="small" />
          </div>

          <div class="ledger-field">
            <label class="ledger-label" for="ledger-remark">备注</label>
            <NInput id="ledger-remark" v-model:value="form.remark" size="small" placeholder="评审结论、例外说明等" />
          </div>
        </div>

        <p v-if="formError" class="ledger-form-error">{{ formError }}</p>

        <div class="ledger-form-actions">
          <NButton size="small" :disabled="saving" @click="drawerVisible = false">取消</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="submit">
            {{ editingCode ? '保存修改' : '确认登记' }}
          </NButton>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped src="./styles/ledger.css"></style>
