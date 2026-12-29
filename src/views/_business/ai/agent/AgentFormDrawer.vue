<script setup lang="ts">
/**
 * 智能体编辑抽屉。20261221-chenweihua：草稿保存不对外生效，需在列表页显式发布；
 * 工具支持「全部可用」或「指定工具」，全部时落库为 *。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { FormItemRule } from 'naive-ui';
import {
  createAgent,
  fetchAgent,
  fetchAutomations,
  fetchCapabilities,
  fetchKbs,
  fetchModels,
  fetchPromptVersions,
  fetchPrompts,
  fetchSkills,
  fetchWorkflows,
  updateAgent,
  updateAutomation
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAutomation, AiPrompt, AiPromptVersion, AiTool } from '@/types/api/ai';
import {
  GENERIC_AI_CAPABILITIES,
  buildGenericCapabilitiesPrompt,
  getPageAssistantDefinitionByCode
} from '@/views/_business/ai-native-shell/pageAssistantRegistry';
import { AI_PERMS } from '../perms';
import { errText } from '../shared';

const props = defineProps<{ show: boolean; agentId: string | null }>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'AiAgentFormDrawer' });

interface AgentForm {
  id: string;
  code: string;
  name: string;
  avatar: string;
  description: string;
  category: string;
  welcome: string;
  suggestionsText: string;
  systemPrompt: string;
  promptId: string | null;
  promptVersion: number | null;
  modelId: string | null;
  temperature: number;
  maxTokens: number;
  toolMode: 'ALL' | 'CUSTOM';
  toolCodes: string[];
  knowledgeIds: string[];
  workflowId: string | null;
  skillIds: string[];
  scopeType: string;
  scopeIdsText: string;
  outputSafety: boolean;
  /** 智能体发布状态：仅已发布智能体允许被自动化任务绑定为执行目标 */
  status: string;
}

const message = useMessage();
const { hasAuth } = useAuth();
const saving = ref(false);
const loading = ref(false);
const form = ref<AgentForm>(emptyForm());

// 20261230-chenweihua：自动化任务清单与本次新增绑定的任务 ID；已有绑定任务只读展示，避免误改目标
const automationList = ref<AiAutomation[]>([]);
const automationBindIds = ref<string[]>([]);
const modelOptions = ref<{ label: string; value: string }[]>([]);
const tools = ref<AiTool[]>([]);
const kbOptions = ref<{ label: string; value: string }[]>([]);
const workflowOptions = ref<{ label: string; value: string }[]>([]);
const skillOptions = ref<{ label: string; value: string }[]>([]);
const promptOptions = ref<{ label: string; value: string }[]>([]);
const promptVersionOptions = ref<{ label: string; value: number }[]>([]);
const promptVersions = ref<AiPromptVersion[]>([]);
const promptList = ref<AiPrompt[]>([]);

const rules: Record<string, FormItemRule[]> = {
  code: [
    { required: true, message: '请输入编码', trigger: ['blur', 'input'] },
    { pattern: /^[A-Za-z0-9_-]{2,64}$/, message: '2-64 位字母、数字、_ 或 -', trigger: ['blur', 'input'] }
  ],
  name: [{ required: true, message: '请输入名称', trigger: ['blur', 'input'] }]
};

const scopeOptions = [
  { label: '全员可见', value: 'ALL' },
  { label: '指定角色', value: 'ROLE' },
  { label: '指定部门', value: 'DEPT' }
];

const visible = computed({
  get: () => props.show,
  set: (value: boolean) => emit('update:show', value)
});

// 20261230-chenweihua：页面助手按编码匹配页面定义，展示「通用能力 + 页面特定能力」的固定能力构成
const pageCapabilities = computed(() => getPageAssistantDefinitionByCode(form.value.code)?.pageCapabilities || []);
// 已绑定到当前智能体的自动化任务（自动化任务以 targetType=AGENT + targetId 关联智能体）
const boundAutomations = computed(() =>
  automationList.value.filter(item => item.targetType === 'AGENT' && item.targetId === form.value.id)
);
// 可新增绑定的自动化任务：排除已绑定当前智能体的任务，绑定动作会把其执行目标改为当前智能体
const bindableAutomationOptions = computed(() =>
  automationList.value
    .filter(item => !(item.targetType === 'AGENT' && item.targetId === form.value.id))
    .map(item => ({
      label: item.targetType === 'AGENT' ? `${item.name}（当前执行目标：智能体）` : `${item.name}（当前执行目标：工作流）`,
      value: item.id
    }))
);
const canBindAutomation = computed(
  () => Boolean(form.value.id) && form.value.status === 'PUBLISHED' && hasAuth(AI_PERMS.automationEdit.code)
);
const automationBindHint = computed(() => {
  if (!form.value.id) return '保存并发布智能体后，可在编辑中绑定自动化任务';
  if (form.value.status !== 'PUBLISHED') return '当前智能体未发布，请先发布后再绑定自动化任务';
  if (!hasAuth(AI_PERMS.automationEdit.code)) return '当前账号无自动化任务编辑权限，无法绑定自动化任务';
  return '保存后所选自动化任务的执行目标将改为当前智能体；已绑定的任务可到自动化任务页调整执行目标';
});

function emptyForm(): AgentForm {
  return {
    id: '',
    code: '',
    name: '',
    avatar: '',
    description: '',
    category: '通用',
    welcome: '',
    suggestionsText: '',
    // 新建智能体默认带入通用能力说明，保证每个助手都内置固定 AI 能力
    systemPrompt: buildGenericCapabilitiesPrompt(),
    promptId: null,
    promptVersion: null,
    modelId: null,
    temperature: 0.7,
    maxTokens: 2048,
    toolMode: 'ALL',
    toolCodes: [],
    knowledgeIds: [],
    workflowId: null,
    skillIds: [],
    scopeType: 'ALL',
    scopeIdsText: '',
    outputSafety: true,
    status: ''
  };
}

async function loadOptions(): Promise<void> {
  try {
    const [models, caps, kbs, wfs, skills, prompts, automations] = await Promise.all([
      fetchModels({ modelType: 'CHAT' }),
      fetchCapabilities(),
      fetchKbs(),
      fetchWorkflows(),
      fetchSkills(),
      fetchPrompts(),
      // 自动化任务可能因权限不足无法查询，失败时降级为空列表，不影响智能体其他配置加载
      fetchAutomations().catch(() => [] as AiAutomation[])
    ]);
    automationList.value = automations;
    promptList.value = prompts;
    promptOptions.value = prompts.map(p => ({
      label: p.currentVersion ? `${p.name}（当前 v${p.currentVersion}）` : `${p.name}（未发布）`,
      value: p.id
    }));
    modelOptions.value = models
      .filter(m => m.status === '0')
      .map(m => ({ label: `${m.displayName || m.modelKey}`, value: m.id }));
    tools.value = caps;
    kbOptions.value = kbs.map(k => ({ label: k.name, value: k.id }));
    workflowOptions.value = wfs.map(w => ({
      label: `${w.name}（${w.status === 'PUBLISHED' ? '已发布' : '草稿'}）`,
      value: w.id
    }));
    skillOptions.value = skills.map(s => ({ label: s.name, value: s.id }));
  } catch (e) {
    message.error(errText(e));
  }
}

async function loadAgent(): Promise<void> {
  if (!props.agentId) {
    form.value = emptyForm();
    return;
  }
  loading.value = true;
  try {
    const a = await fetchAgent(props.agentId);
    const allTools = (a.toolCodes || []).includes('*');
    form.value = {
      id: a.id,
      code: a.code,
      name: a.name,
      avatar: a.avatar || '',
      description: a.description || '',
      category: a.category || '',
      welcome: a.welcome || '',
      suggestionsText: (a.suggestions || []).join('\n'),
      systemPrompt: a.systemPrompt || '',
      promptId: null,
      promptVersion: null,
      modelId: a.modelId,
      temperature: a.temperature ?? 0.7,
      maxTokens: a.maxTokens ?? 2048,
      toolMode: allTools ? 'ALL' : 'CUSTOM',
      toolCodes: allTools ? [] : a.toolCodes || [],
      knowledgeIds: a.knowledgeIds || [],
      workflowId: a.workflowId,
      skillIds: a.skillIds || [],
      scopeType: a.scopeType || 'ALL',
      scopeIdsText: (a.scopeIds || []).join(','),
      outputSafety: a.outputSafety !== false,
      status: a.status || ''
    };
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  async show => {
    if (show) {
      automationBindIds.value = [];
      await loadOptions();
      await loadAgent();
    }
  }
);

async function onPromptChange(id: string | null): Promise<void> {
  form.value.promptVersion = null;
  promptVersions.value = [];
  promptVersionOptions.value = [];
  if (!id) return;
  try {
    const versions = await fetchPromptVersions(id);
    promptVersions.value = versions;
    promptVersionOptions.value = versions.map(v => ({
      label: `v${v.versionNo}${v.changeNote ? ` · ${v.changeNote}` : ''}`,
      value: v.versionNo
    }));
    const prompt = promptList.value.find(p => p.id === id);
    const target = versions.find(v => v.versionNo === prompt?.currentVersion) || versions[0];
    if (target) onPromptVersionChange(target.versionNo);
    else message.warning('该提示词尚未发布版本，请先到提示词库发布版本');
  } catch (e) {
    message.error(errText(e));
  }
}

function onPromptVersionChange(versionNo: number | null): void {
  form.value.promptVersion = versionNo;
  const v = promptVersions.value.find(x => x.versionNo === versionNo);
  if (v) form.value.systemPrompt = v.content;
}

async function save(): Promise<void> {
  if (!form.value.name.trim() || !form.value.code.trim()) {
    message.warning('请填写智能体编码与名称');
    return;
  }
  saving.value = true;
  try {
    const suggestions = form.value.suggestionsText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
    const scopeIds =
      form.value.scopeType === 'ALL'
        ? []
        : form.value.scopeIdsText
            .split(/[\s,，]+/)
            .map(s => s.trim())
            .filter(Boolean);
    const body = {
      code: form.value.code.trim(),
      name: form.value.name.trim(),
      avatar: form.value.avatar.trim(),
      description: form.value.description.trim(),
      category: form.value.category.trim(),
      welcome: form.value.welcome.trim(),
      suggestions,
      systemPrompt: form.value.systemPrompt,
      promptId: form.value.promptId || undefined,
      promptVersion: form.value.promptId ? form.value.promptVersion || undefined : undefined,
      modelId: form.value.modelId,
      temperature: form.value.temperature,
      maxTokens: form.value.maxTokens,
      toolCodes: form.value.toolMode === 'ALL' ? ['*'] : form.value.toolCodes,
      knowledgeIds: form.value.knowledgeIds,
      workflowId: form.value.workflowId,
      skillIds: form.value.skillIds,
      scopeType: form.value.scopeType,
      scopeIds,
      outputSafety: form.value.outputSafety
    };
    let savedId = form.value.id;
    if (form.value.id) await updateAgent(form.value.id, body);
    else {
      const created = await createAgent(body);
      savedId = created?.id || '';
    }
    // 20261230-chenweihua：保存智能体后并行更新所选自动化任务的执行目标，避免串行等待
    const bindIds = canBindAutomation.value ? [...automationBindIds.value] : [];
    const bindResults = await Promise.all(
      bindIds.map(automationId =>
        updateAutomation(automationId, { targetType: 'AGENT', targetId: savedId })
          .then(() => true)
          .catch(() => false)
      )
    );
    const boundCount = bindResults.filter(Boolean).length;
    const bindFailedCount = bindResults.length - boundCount;
    if (bindFailedCount > 0) {
      message.warning(`智能体已保存；自动化任务绑定成功 ${boundCount} 个、失败 ${bindFailedCount} 个`);
    } else if (boundCount > 0) {
      message.success(`保存成功，已绑定 ${boundCount} 个自动化任务`);
    } else {
      message.success('保存成功');
    }
    visible.value = false;
    emit('saved');
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="640" placement="right">
    <NDrawerContent :title="form.id ? '编辑智能体' : '新增智能体'" closable>
      <NForm :model="form" :rules="rules" label-placement="top" :disabled="loading">
        <div class="form-grid">
          <NFormItem label="编码" path="code">
            <NInput v-model:value="form.code" placeholder="如 hr-assistant" :disabled="!!form.id" />
          </NFormItem>
          <NFormItem label="名称" path="name">
            <NInput v-model:value="form.name" placeholder="如 人事助手" />
          </NFormItem>
        </div>
        <div class="form-grid">
          <NFormItem label="分类">
            <NInput v-model:value="form.category" placeholder="如 人事 / 财务 / 通用" />
          </NFormItem>
          <NFormItem label="头像(可选 URL/emoji)">
            <NInput v-model:value="form.avatar" placeholder="留空使用默认图标" />
          </NFormItem>
        </div>
        <NFormItem label="描述">
          <NInput v-model:value="form.description" placeholder="一句话说明智能体能做什么、适合谁使用" maxlength="200" />
        </NFormItem>
        <NFormItem label="欢迎语">
          <NInput v-model:value="form.welcome" placeholder="打开对话时展示给用户的提示" maxlength="300" />
        </NFormItem>
        <!-- 20261230-chenweihua：推荐问题统一称「快捷指令」，发布后在侧栏页面助手空会话区体现 -->
        <NFormItem label="快捷指令（每行一条，最多 6 条）">
          <NInput v-model:value="form.suggestionsText" type="textarea" :rows="3" placeholder="如：帮我写一份请假申请" />
        </NFormItem>

        <!-- 20261230-chenweihua：内置 AI 能力由通用能力 + 页面特定能力组成，页面助手能力由模块意图固定派生 -->
        <NFormItem label="内置 AI 能力（通用能力 + 页面特定能力）">
          <div class="capability-box">
            <div class="capability-group">
              <span class="capability-label">通用能力</span>
              <div class="capability-tags">
                <NTag
                  v-for="cap in GENERIC_AI_CAPABILITIES"
                  :key="cap.code"
                  size="small"
                  round
                  :title="cap.description"
                >
                  {{ cap.name }}
                </NTag>
              </div>
            </div>
            <div v-if="pageCapabilities.length" class="capability-group">
              <span class="capability-label">页面特定能力</span>
              <div class="capability-tags">
                <NTag
                  v-for="cap in pageCapabilities"
                  :key="`${cap.code}_${cap.name}`"
                  size="small"
                  type="info"
                  round
                  :title="cap.description"
                >
                  {{ cap.name }}
                </NTag>
              </div>
            </div>
            <div v-else class="field-tip">
              非页面助手或未命中页面配置时仅内置通用能力，可通过下方工具、知识库、工作流与自动化任务扩展场景能力。
            </div>
          </div>
        </NFormItem>

        <div class="form-grid">
          <NFormItem label="对话模型">
            <NSelect
              v-model:value="form.modelId"
              :options="modelOptions"
              placeholder="留空则使用系统默认模型"
              clearable
            />
          </NFormItem>
          <NFormItem label="温度 / 最大输出">
            <NSpace>
              <NInputNumber v-model:value="form.temperature" :min="0" :max="2" :step="0.1" style="width: 100px" />
              <NInputNumber v-model:value="form.maxTokens" :min="64" :max="8192" :step="256" style="width: 120px" />
            </NSpace>
          </NFormItem>
        </div>

        <NFormItem label="系统提示词">
          <div class="block-field">
            <div class="form-grid">
              <NSelect
                v-model:value="form.promptId"
                :options="promptOptions"
                placeholder="从提示词库固定引用（可选）"
                clearable
                filterable
                @update:value="onPromptChange"
              />
              <NSelect
                :value="form.promptVersion"
                :options="promptVersionOptions"
                :disabled="!form.promptId"
                placeholder="选择提示词版本"
                @update:value="onPromptVersionChange"
              />
            </div>
            <NInput
              v-model:value="form.systemPrompt"
              type="textarea"
              :rows="6"
              placeholder="定义角色、任务边界、输出格式与禁止事项；引用提示词版本后保存时按该版本内容固定写入"
            />
          </div>
        </NFormItem>

        <!-- 20261230-chenweihua：工具即助手能力与工具，统一在智能体管理中维护，侧栏页面助手同步体现 -->
        <NFormItem label="能力与工具（可用工具）">
          <div class="block-field">
            <NRadioGroup v-model:value="form.toolMode">
              <NRadio value="ALL">全部已启用工具</NRadio>
              <NRadio value="CUSTOM">指定工具</NRadio>
            </NRadioGroup>
            <NCheckboxGroup v-if="form.toolMode === 'CUSTOM'" v-model:value="form.toolCodes" class="tool-grid">
              <NCheckbox
                v-for="tool in tools"
                :key="tool.code"
                :value="tool.code"
                :label="`${tool.name}（${tool.code}）`"
              />
            </NCheckboxGroup>
          </div>
        </NFormItem>

        <div class="form-grid">
          <NFormItem label="关联知识库">
            <NSelect v-model:value="form.knowledgeIds" :options="kbOptions" multiple clearable placeholder="可多选" />
          </NFormItem>
          <NFormItem label="关联技能">
            <NSelect v-model:value="form.skillIds" :options="skillOptions" multiple clearable placeholder="可多选" />
          </NFormItem>
        </div>

        <NFormItem label="绑定工作流（绑定后不走对话引擎，直接执行工作流）">
          <NSelect
            v-model:value="form.workflowId"
            :options="workflowOptions"
            clearable
            placeholder="不绑定则按对话模式运行"
          />
        </NFormItem>

        <!-- 20261230-chenweihua：绑定 /ai/automation 自动化任务，保存后把所选任务的执行目标改为当前智能体 -->
        <NFormItem label="绑定自动化任务（保存后执行目标改为当前智能体）">
          <div class="block-field">
            <div v-if="boundAutomations.length" class="bound-list">
              <NTag v-for="auto in boundAutomations" :key="auto.id" size="small" type="info" round>
                {{ auto.name }}
              </NTag>
            </div>
            <div v-else class="field-tip">当前智能体尚未绑定自动化任务</div>
            <NSelect
              v-model:value="automationBindIds"
              :options="bindableAutomationOptions"
              :disabled="!canBindAutomation"
              multiple
              clearable
              filterable
              placeholder="选择要绑定到当前智能体的自动化任务（可多选）"
            />
            <div class="field-tip">{{ automationBindHint }}</div>
          </div>
        </NFormItem>

        <div class="form-grid">
          <NFormItem label="可见范围">
            <NRadioGroup v-model:value="form.scopeType">
              <NRadio v-for="opt in scopeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
            </NRadioGroup>
          </NFormItem>
          <NFormItem v-if="form.scopeType !== 'ALL'" label="范围 ID（逗号分隔的角色/部门 ID）">
            <NInput v-model:value="form.scopeIdsText" placeholder="如 1001,1002" />
          </NFormItem>
        </div>
        <NFormItem label="输出安全检查">
          <div class="switch-row">
            <NSwitch v-model:value="form.outputSafety" />
            <span>开启后对回答中的手机号、邮箱、身份证、银行卡自动脱敏（流式输出与落库一致）</span>
          </div>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="visible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存草稿</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.block-field {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tool-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 12px;
  max-height: 180px;
  overflow-y: auto;
  padding: 8px;
  border: 1px solid rgba(128, 128, 128, 0.22);
  border-radius: 6px;
}
.switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  line-height: 1.5;
}
.capability-box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid rgba(128, 128, 128, 0.22);
  border-radius: 6px;
}
.capability-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.capability-label {
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--base-text-color, 31 41 55) / 70%);
}
.capability-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.bound-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.field-tip {
  font-size: 12px;
  line-height: 1.5;
  color: rgb(var(--base-text-color, 31 41 55) / 55%);
}
</style>
