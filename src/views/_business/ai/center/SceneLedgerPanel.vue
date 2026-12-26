<script setup lang="ts">
/**
 * FDE 场景台账（人工维护）。20261226-chenweihua：
 * 场景必须挂到已登记的接入域，维护归属域、绑定 Agent/资产、交付阶段与责任归属；
 * 读写走 /ai/governance/scenes，写入受 ai:fde:edit 门控，无权限时保持只读。
 */
import { computed, h, onMounted, reactive, ref, resolveComponent } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import {
  createGovernanceScene,
  fetchGovernanceDomains,
  fetchGovernanceScenes,
  updateGovernanceScene
} from '@/service/api/ai-center';
import { useAuth } from '@/hooks/business/auth';
import type { AiGovernanceDomain, AiGovernanceScene, AiGovernanceSceneDraft } from '@/types/api/ai-center';
import { AI_PERMS } from '../perms';
import { SCENE_STAGES, parseOptionalInt, sceneStageLabel, sceneStageTone, splitRefs } from './model';

const emit = defineEmits<{ (e: 'changed'): void }>();

defineOptions({ name: 'AiCenterSceneLedgerPanel' });

type SelectOption = {
  label: string;
  value: string;
};

interface SceneForm {
  sceneCode: string;
  sceneName: string;
  description: string;
  domainCode: string;
  stage: string;
  agentCode: string;
  agentVersion: string;
  assetRefs: string;
  fdeOwner: string;
  bizOwner: string;
  pilotScope: string;
  requiresApproval: boolean;
  targetCalls: string;
  targetSuccessRate: string;
  remark: string;
}

/** 渲染函数内的 Naive 组件由 unplugin-vue-components 编译期按需导入；双引号写法用于命中插件匹配，勿改单引号 */
// prettier-ignore
const StageTag = resolveComponent("NTag");
// prettier-ignore
const EditButton = resolveComponent("NButton");

const PAGINATION = { pageSize: 10 };
const TAG_STYLE = { borderRadius: '4px' };

const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(AI_PERMS.fdeEdit.code));

const loading = ref(false);
const saving = ref(false);
const loadError = ref('');
const scenes = ref<AiGovernanceScene[]>([]);
const domains = ref<AiGovernanceDomain[]>([]);
const stageFilter = ref('');
const keyword = ref('');

function blankForm(): SceneForm {
  return {
    sceneCode: '',
    sceneName: '',
    description: '',
    domainCode: '',
    stage: 'REQUIREMENT',
    agentCode: '',
    agentVersion: '',
    assetRefs: '',
    fdeOwner: '',
    bizOwner: '',
    pilotScope: '',
    requiresApproval: false,
    targetCalls: '',
    targetSuccessRate: '',
    remark: ''
  };
}

const form = reactive<SceneForm>(blankForm());
const drawerVisible = ref(false);
const editingCode = ref('');
const formError = ref('');

const stageOptions = computed<SelectOption[]>(() => [
  { label: '全部阶段', value: '' },
  ...SCENE_STAGES.map(stage => ({ label: sceneStageLabel(stage), value: stage }))
]);
const domainOptions = computed<SelectOption[]>(() =>
  domains.value.map(domain => ({ label: `${domain.systemName}（${domain.domainCode}）`, value: domain.domainCode }))
);

const hasFilter = computed(() => Boolean(stageFilter.value || (keyword.value || '').trim()));
const noDomain = computed(() => domains.value.length === 0);

const filtered = computed<AiGovernanceScene[]>(() => {
  const kw = (keyword.value || '').trim().toLowerCase();
  return scenes.value.filter(row => {
    if (stageFilter.value && row.stage !== stageFilter.value) return false;
    if (!kw) return true;
    return [row.sceneCode, row.sceneName, row.domainCode, row.agentCode, row.fdeOwner].some(field =>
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
    const [sceneRes, domainRes] = await Promise.all([fetchGovernanceScenes(), fetchGovernanceDomains()]);
    scenes.value = sceneRes ?? [];
    domains.value = domainRes ?? [];
  } catch (error) {
    scenes.value = [];
    loadError.value = error instanceof Error ? error.message : '台账加载失败';
  } finally {
    loading.value = false;
  }
}

function rowKey(row: AiGovernanceScene): string {
  return row.sceneCode;
}

function openCreate(): void {
  if (noDomain.value) return;
  editingCode.value = '';
  formError.value = '';
  Object.assign(form, blankForm());
  form.domainCode = domains.value[0].domainCode;
  drawerVisible.value = true;
}

function openEdit(row: AiGovernanceScene): void {
  editingCode.value = row.sceneCode;
  formError.value = '';
  Object.assign(form, {
    sceneCode: row.sceneCode,
    sceneName: row.sceneName,
    description: row.description,
    domainCode: row.domainCode,
    stage: row.stage || 'REQUIREMENT',
    agentCode: row.agentCode,
    agentVersion: row.agentVersion,
    assetRefs: (row.assetRefs ?? []).join(', '),
    fdeOwner: row.fdeOwner,
    bizOwner: row.bizOwner,
    pilotScope: row.pilotScope,
    requiresApproval: Boolean(row.requiresApproval),
    targetCalls: row.targetCalls === null || row.targetCalls === undefined ? '' : String(row.targetCalls),
    targetSuccessRate:
      row.targetSuccessRate === null || row.targetSuccessRate === undefined ? '' : String(row.targetSuccessRate),
    remark: row.remark
  } satisfies SceneForm);
  drawerVisible.value = true;
}

function toDraft(): AiGovernanceSceneDraft {
  return {
    sceneCode: form.sceneCode.trim().toLowerCase(),
    sceneName: form.sceneName.trim(),
    description: form.description.trim(),
    domainCode: form.domainCode,
    stage: form.stage,
    agentCode: form.agentCode.trim(),
    agentVersion: form.agentVersion.trim(),
    assetRefs: splitRefs(form.assetRefs),
    fdeOwner: form.fdeOwner.trim(),
    bizOwner: form.bizOwner.trim(),
    pilotScope: form.pilotScope.trim(),
    requiresApproval: form.requiresApproval,
    targetCalls: parseOptionalInt(form.targetCalls),
    targetSuccessRate: parseOptionalInt(form.targetSuccessRate),
    remark: form.remark.trim()
  };
}

function validate(draft: AiGovernanceSceneDraft): string {
  if (!draft.sceneCode) return '请填写场景标识';
  if (!draft.sceneName) return '请填写场景名称';
  if (!draft.domainCode) return '请选择所属接入域';
  if (draft.targetSuccessRate !== null && (draft.targetSuccessRate < 0 || draft.targetSuccessRate > 100)) {
    return '目标成功率需在 0-100 之间';
  }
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
    if (editingCode.value) await updateGovernanceScene(editingCode.value, draft);
    else await createGovernanceScene(draft);
    drawerVisible.value = false;
    await load();
    emit('changed');
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败';
  } finally {
    saving.value = false;
  }
}

const columns = computed<DataTableColumns<AiGovernanceScene>>(() => {
  const base: DataTableColumns<AiGovernanceScene> = [
    { title: '场景标识', key: 'sceneCode', width: 150, ellipsis: { tooltip: true } },
    { title: '场景名称', key: 'sceneName', minWidth: 150, ellipsis: { tooltip: true } },
    { title: '所属接入域', key: 'domainCode', width: 118, ellipsis: { tooltip: true } },
    {
      title: '交付阶段',
      key: 'stage',
      width: 92,
      render: row =>
        h(
          StageTag,
          { size: 'small', type: sceneStageTone(row.stage), bordered: false, style: TAG_STYLE },
          { default: () => sceneStageLabel(row.stage) }
        )
    },
    {
      title: '绑定 Agent',
      key: 'agentCode',
      minWidth: 150,
      ellipsis: { tooltip: true },
      render: row => (row.agentCode ? `${row.agentCode}${row.agentVersion ? ` · ${row.agentVersion}` : ''}` : '-')
    },
    {
      title: 'FDE 负责人',
      key: 'fdeOwner',
      width: 104,
      ellipsis: { tooltip: true },
      render: row => row.fdeOwner || '-'
    },
    {
      title: '资产引用',
      key: 'assetRefs',
      width: 84,
      align: 'right',
      render: row => `${row.assetRefs?.length ?? 0} 项`
    },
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
      <h3 class="ledger-title">FDE 场景台账</h3>
      <span class="ledger-desc">人工登记场景的归属域、绑定 Agent 与交付阶段；调用量与成功率仍由运行数据派生</span>
      <NButton
        v-if="canEdit"
        class="ledger-action"
        size="small"
        type="primary"
        :disabled="noDomain"
        :title="noDomain ? '请先在系统接入台账登记接入域' : ''"
        @click="openCreate"
      >
        新建场景
      </NButton>
    </div>

    <p v-if="noDomain" class="ledger-note">尚未登记任何接入域，请先到「系统接入台账 → 接入域登记」建域后再新建场景</p>
    <p v-if="loadError" class="ledger-error">台账加载失败：{{ loadError }}（只影响本页人工台账，上方运行指标仍可用）</p>

    <div class="ledger-tools">
      <NSelect v-model:value="stageFilter" class="ledger-select" size="small" :options="stageOptions" />
      <NInput
        v-model:value="keyword"
        class="ledger-keyword"
        size="small"
        clearable
        placeholder="搜索场景标识 / 名称 / 所属域 / Agent / 负责人"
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
      :max-height="420"
      :row-key="rowKey"
      :pagination="PAGINATION"
    >
      <template #empty>
        <NEmpty
          :description="
            hasFilter ? '当前筛选条件下没有匹配的场景' : '尚未登记 FDE 场景，点击右上角「新建场景」开始建档'
          "
        />
      </template>
    </NDataTable>

    <NDrawer v-model:show="drawerVisible" placement="right" :width="560">
      <NDrawerContent :title="editingCode ? `编辑场景 · ${editingCode}` : '新建 FDE 场景'" closable>
        <div class="ledger-form">
          <div class="ledger-grid">
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-code">场景标识</label>
              <NInput
                id="ledger-scene-code"
                v-model:value="form.sceneCode"
                size="small"
                :disabled="Boolean(editingCode)"
                placeholder="如 crm.contract-review"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-name">场景名称</label>
              <NInput
                id="ledger-scene-name"
                v-model:value="form.sceneName"
                size="small"
                placeholder="如 合同审查助手"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-domain">所属接入域</label>
              <NSelect id="ledger-scene-domain" v-model:value="form.domainCode" size="small" :options="domainOptions" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-stage">交付阶段</label>
              <NSelect
                id="ledger-scene-stage"
                v-model:value="form.stage"
                size="small"
                :options="stageOptions.slice(1)"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-agent">绑定 Agent 编码</label>
              <NInput
                id="ledger-scene-agent"
                v-model:value="form.agentCode"
                size="small"
                placeholder="如 contract-review"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-agent-ver">Agent 版本</label>
              <NInput
                id="ledger-scene-agent-ver"
                v-model:value="form.agentVersion"
                size="small"
                placeholder="如 1.2.0"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-fde">FDE 负责人</label>
              <NInput id="ledger-scene-fde" v-model:value="form.fdeOwner" size="small" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-biz">业务负责人</label>
              <NInput id="ledger-scene-biz" v-model:value="form.bizOwner" size="small" />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-pilot">试点范围</label>
              <NInput
                id="ledger-scene-pilot"
                v-model:value="form.pilotScope"
                size="small"
                placeholder="如 法务部 / 某租户"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-calls">目标调用量</label>
              <NInput
                id="ledger-scene-calls"
                v-model:value="form.targetCalls"
                size="small"
                inputmode="numeric"
                placeholder="如 300"
              />
            </div>
            <div class="ledger-field">
              <label class="ledger-label" for="ledger-scene-rate">目标成功率（%）</label>
              <NInput
                id="ledger-scene-rate"
                v-model:value="form.targetSuccessRate"
                size="small"
                inputmode="numeric"
                placeholder="0-100"
              />
            </div>
          </div>

          <div class="ledger-field">
            <label class="ledger-label" for="ledger-scene-assets">关联资产（技能 / 知识 / 能力编码，逗号分隔）</label>
            <NInput
              id="ledger-scene-assets"
              v-model:value="form.assetRefs"
              size="small"
              placeholder="如 skill.contract-compare, asset.create"
            />
          </div>

          <div class="ledger-field">
            <label class="ledger-label" for="ledger-scene-desc">场景描述</label>
            <NInput
              id="ledger-scene-desc"
              v-model:value="form.description"
              size="small"
              placeholder="面向什么业务、解决什么问题"
            />
          </div>

          <div class="ledger-field ledger-inline">
            <span class="ledger-label">写操作需人工审批</span>
            <NSwitch v-model:value="form.requiresApproval" size="small" />
          </div>

          <div class="ledger-field">
            <label class="ledger-label" for="ledger-scene-remark">备注</label>
            <NInput
              id="ledger-scene-remark"
              v-model:value="form.remark"
              size="small"
              placeholder="例外说明、验收结论等"
            />
          </div>
        </div>

        <p v-if="formError" class="ledger-form-error">{{ formError }}</p>

        <div class="ledger-form-actions">
          <NButton size="small" :disabled="saving" @click="drawerVisible = false">取消</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="submit">
            {{ editingCode ? '保存修改' : '确认新建' }}
          </NButton>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped src="./styles/ledger.css"></style>
