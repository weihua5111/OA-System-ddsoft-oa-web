<script setup lang="ts">
/**
 * 厂商接入配置弹窗。20261225：按预置模板或自定义 OpenAI 兼容接口填写接入信息，
 * 支持补充推荐模型、保存后立即测试连通性，以及逐个测试已有模型。
 */
import { computed, reactive, ref, watch } from "vue";
import {
  NAlert,
  NButton,
  NCheckbox,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage,
} from "naive-ui";
import {
  createModel,
  createProvider,
  testModel,
  updateProvider,
} from "@/service/api/ai";
import { useAuth } from "@/hooks/business/auth";
import type { AiModel, AiProvider } from "@/types/api/ai";
import { AI_PERMS } from "../perms";
import { errText } from "../shared";
import type { ProviderPreset } from "./presets";
import type { ConnectionTestState, EditableModel } from "./types";

const props = defineProps<{
  show: boolean;
  provider: AiProvider | null;
  preset: ProviderPreset | null;
  existingModels: AiModel[];
}>();

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (
    e: "saved",
    payload: { providerId: string; test: ConnectionTestState | null },
  ): void;
  (
    e: "tested",
    payload: { providerId: string; test: ConnectionTestState },
  ): void;
}>();

defineOptions({ name: "AiProviderConfigModal" });

const MODEL_TYPE_OPTIONS = [
  { label: "对话 CHAT", value: "CHAT" },
  { label: "向量 EMBEDDING", value: "EMBEDDING" },
  { label: "重排 RERANK", value: "RERANK" },
  { label: "视觉 VISION", value: "VISION" },
];
const TYPE_LABEL: Record<string, string> = {
  CHAT: "对话",
  EMBEDDING: "向量",
  RERANK: "重排",
  VISION: "视觉",
};

const message = useMessage();
const { hasAuth } = useAuth();

const API_URL_PLACEHOLDER = "https://api.example.com/v1";

const form = reactive({
  code: "",
  name: "",
  baseUrl: "",
  apiKey: "",
  timeoutSeconds: 60,
  maxOutputTokens: 4096,
  enabled: true,
});

// 显式更新函数：模板使用 :value + @update:value，避免 v-model 成员表达式在
// Volar 模板类型检查中被误判为 ref 解包（运行时与 v-model 完全等价）。
function setFormCode(value: string | null): void {
  form.code = value as string;
}
function setFormName(value: string | null): void {
  form.name = value as string;
}
function setFormBaseUrl(value: string | null): void {
  form.baseUrl = value as string;
}
function setFormApiKey(value: string | null): void {
  form.apiKey = value as string;
}
function setFormTimeoutSeconds(value: number | null): void {
  form.timeoutSeconds = value as number;
}
function setFormMaxOutputTokens(value: number | null): void {
  form.maxOutputTokens = value as number;
}
function setFormEnabled(value: boolean): void {
  form.enabled = value;
}
function typeLabelOf(modelType: string): string {
  return TYPE_LABEL[modelType] ?? modelType;
}
const candidates = ref<EditableModel[]>([]);
const modelTests = ref<Record<string, ConnectionTestState>>({});
const testingModelId = ref("");
const saving = ref(false);
const error = ref("");

let rowSeq = 0;
function nextRowKey(): string {
  rowSeq += 1;
  return `m-${rowSeq}`;
}

const visible = computed({
  get: () => props.show,
  set: (value: boolean) => emit("update:show", value),
});
const isEdit = computed(() => Boolean(props.provider));
const modalTitle = computed(() => {
  const name = props.provider?.name || props.preset?.name || "自定义模型服务";
  return isEdit.value ? `管理模型接入 · ${name}` : `配置接入 · ${name}`;
});
const isLocalBaseUrl = computed(() =>
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(?::\d+)?(\/|$)/i.test(
    form.baseUrl.trim(),
  ),
);
const apiKeyPlaceholder = computed(() => {
  if (isEdit.value) {
    return `已配置：${props.provider?.apiKeyMasked || "已保存"}（留空保持不变）`;
  }
  return isLocalBaseUrl.value ? "本地 / 内网服务可不填" : "请输入 API Key";
});
const keyHint = computed(
  () =>
    props.preset?.keyHint ||
    "任意 OpenAI 兼容服务均可接入；无需鉴权的本地网关可留空 API Key。",
);
const canExecuteModel = computed(() => hasAuth(AI_PERMS.modelExecute.code));

function initForm(): void {
  error.value = "";
  modelTests.value = {};
  testingModelId.value = "";
  const p = props.provider;
  const preset = props.preset;
  if (p) {
    form.code = p.code;
    form.name = p.name;
    form.baseUrl = p.baseUrl;
    form.apiKey = "";
    form.timeoutSeconds = Number(p.timeoutSeconds) || 60;
    form.maxOutputTokens = Number(p.maxOutputTokens) || 4096;
    form.enabled = p.status === "0";
  } else if (preset) {
    form.code = preset.code;
    form.name = preset.name;
    form.baseUrl = preset.baseUrl;
    form.apiKey = "";
    form.timeoutSeconds = 60;
    form.maxOutputTokens = 4096;
    form.enabled = true;
  } else {
    form.code = "";
    form.name = "自定义模型服务";
    form.baseUrl = "http://localhost:8000/v1";
    form.apiKey = "";
    form.timeoutSeconds = 60;
    form.maxOutputTokens = 4096;
    form.enabled = true;
  }

  const existingKeys = new Set(props.existingModels.map((m) => m.modelKey));
  const rows: EditableModel[] = [];
  if (preset) {
    for (const m of preset.models) {
      if (!(isEdit.value && existingKeys.has(m.modelKey))) {
        rows.push({
          key: nextRowKey(),
          modelKey: m.modelKey,
          displayName: m.displayName,
          modelType: m.modelType || "CHAT",
          contextLength: m.contextLength,
          maxOutput: m.maxOutput,
          checked: !isEdit.value,
        });
      }
    }
  } else {
    rows.push({
      key: nextRowKey(),
      modelKey: "",
      displayName: "",
      modelType: "CHAT",
      contextLength: 131072,
      maxOutput: 8192,
      checked: !isEdit.value,
    });
  }
  candidates.value = rows;
}

watch(
  () => props.show,
  (show) => {
    if (show) initForm();
  },
  { immediate: true },
);

function addCandidate(): void {
  candidates.value.push({
    key: nextRowKey(),
    modelKey: "",
    displayName: "",
    modelType: "CHAT",
    contextLength: 131072,
    maxOutput: 8192,
    checked: true,
  });
}

function removeCandidate(index: number): void {
  candidates.value.splice(index, 1);
}

async function testExisting(model: AiModel): Promise<void> {
  if (!canExecuteModel.value) {
    message.warning("当前账号缺少模型测试权限（ai:model:execute）");
    return;
  }
  testingModelId.value = model.id;
  let state: ConnectionTestState;
  try {
    const res = await testModel(model.id);
    state = {
      state: "ok",
      message: res.reply ? `连接正常：${res.reply}` : "连接正常",
      durationMs: res.durationMs,
    };
    message.success(
      `「${model.displayName || model.modelKey}」连接正常（${res.durationMs}ms）`,
    );
  } catch (e) {
    state = { state: "fail", message: errText(e) };
    message.error(state.message);
  } finally {
    testingModelId.value = "";
  }
  modelTests.value = { ...modelTests.value, [model.id]: state };
  if (props.provider)
    emit("tested", { providerId: props.provider.id, test: state });
}

async function runConnectionTest(
  modelId: string,
): Promise<ConnectionTestState> {
  try {
    const res = await testModel(modelId);
    return {
      state: "ok",
      message: res.reply ? `连接正常：${res.reply}` : "连接正常",
      durationMs: res.durationMs,
    };
  } catch (e) {
    return { state: "fail", message: errText(e) };
  }
}

function validate(selected: EditableModel[]): string {
  if (!/^[A-Za-z0-9_.-]{2,32}$/.test(form.code.trim())) {
    return "厂商标识需为 2-32 位字母、数字或 _ . -";
  }
  if (!form.name.trim()) return "请输入厂商名称";
  if (!/^https?:\/\//i.test(form.baseUrl.trim()))
    return "接口地址需以 http:// 或 https:// 开头";
  if (!isEdit.value && !isLocalBaseUrl.value && !form.apiKey.trim())
    return "请输入 API Key";
  for (const row of selected) {
    if (!row.modelKey.trim()) return "已勾选的模型必须填写模型标识";
  }
  if (!isEdit.value && selected.length === 0) return "请至少选择或添加一个模型";
  if (
    isEdit.value &&
    props.existingModels.length === 0 &&
    selected.length === 0
  ) {
    return "该厂商还没有模型，请至少添加一个模型";
  }
  if (selected.length > 0 && !hasAuth(AI_PERMS.modelAdd.code)) {
    return "当前账号缺少模型新增权限（ai:model:add）";
  }
  return "";
}

interface CreatedModelsResult {
  added: number;
  firstChatId: string;
  firstAnyId: string;
  failedCount: number;
  firstError: string;
}

function buildProviderBody() {
  return {
    code: form.code.trim(),
    name: form.name.trim(),
    type: "OPENAI_COMPATIBLE",
    baseUrl: form.baseUrl.trim(),
    apiKey: form.apiKey.trim(),
    timeoutSeconds: Number(form.timeoutSeconds) || 60,
    maxOutputTokens: Number(form.maxOutputTokens) || 4096,
    status: form.enabled ? "0" : "1",
    remark: props.preset
      ? `页面快速接入（${props.preset.region}）`
      : "自定义模型服务",
  };
}

async function saveProvider() {
  const body = buildProviderBody();
  return props.provider
    ? updateProvider(props.provider.id, body)
    : createProvider(body);
}

function planModels(
  selected: EditableModel[],
): Array<{ row: EditableModel; isDefault: boolean }> {
  let hasDefaultChat = props.existingModels.some(
    (m) => m.modelType === "CHAT" && m.isDefault === "1",
  );
  let hasDefaultEmbedding = props.existingModels.some(
    (m) => m.modelType === "EMBEDDING" && m.isDefault === "1",
  );
  return selected.map((row) => {
    const type = row.modelType || "CHAT";
    let isDefault = false;
    if (type === "CHAT" && !hasDefaultChat) {
      isDefault = true;
      hasDefaultChat = true;
    } else if (type === "EMBEDDING" && !hasDefaultEmbedding) {
      isDefault = true;
      hasDefaultEmbedding = true;
    }
    return { row, isDefault };
  });
}

async function createModels(
  providerId: string,
  selected: EditableModel[],
): Promise<CreatedModelsResult> {
  const plan = planModels(selected);
  const settled = await Promise.allSettled(
    plan.map((item) =>
      createModel({
        providerId,
        modelKey: item.row.modelKey.trim(),
        displayName: item.row.displayName.trim() || item.row.modelKey.trim(),
        modelType: item.row.modelType || "CHAT",
        contextLength: Number(item.row.contextLength) || 131072,
        maxOutput: Number(item.row.maxOutput) || Number(form.maxOutputTokens) || 4096,
        inputPrice: 0,
        outputPrice: 0,
        isDefault: item.isDefault ? "1" : "0",
        status: "0",
        remark: props.preset
          ? `来自「${props.preset.name}」推荐模型`
          : "页面自定义接入",
      }),
    ),
  );
  const createdIds = new Map<string, string>();
  const succeededRowKeys = new Set<string>();
  let failedCount = 0;
  let firstError = "";
  let firstChatId = "";
  settled.forEach((result, index) => {
    const rowKey = plan[index].row.key;
    if (result.status === "fulfilled") {
      succeededRowKeys.add(rowKey);
      createdIds.set(rowKey, result.value.id);
      if (!firstChatId && (plan[index].row.modelType || "CHAT") === "CHAT") {
        firstChatId = result.value.id;
      }
    } else {
      failedCount += 1;
      if (!firstError) firstError = errText(result.reason);
    }
  });
  if (succeededRowKeys.size) {
    candidates.value = candidates.value.filter(
      (row) => !succeededRowKeys.has(row.key),
    );
  }
  const firstAnyId =
    plan.map((item) => createdIds.get(item.row.key)).find(Boolean) || "";
  return {
    added: succeededRowKeys.size,
    firstChatId,
    firstAnyId,
    failedCount,
    firstError,
  };
}

function pickTestTargetId(created: CreatedModelsResult): string {
  const existing = props.existingModels;
  const existingActiveChat =
    existing.find(
      (m) => m.modelType === "CHAT" && m.status === "0" && m.isDefault === "1",
    ) || existing.find((m) => m.modelType === "CHAT" && m.status === "0");
  const existingAny =
    existing.find((m) => m.modelType === "CHAT") || existing[0];
  return (
    existingActiveChat?.id ||
    created.firstChatId ||
    existingAny?.id ||
    created.firstAnyId ||
    ""
  );
}

function reportSaveResult(
  test: ConnectionTestState | null,
  added: number,
): void {
  if (test?.state === "ok") {
    message.success(
      `${isEdit.value ? "保存成功" : "接入成功"}，连接正常${test.durationMs ? `（${test.durationMs}ms）` : ""}`,
    );
    return;
  }
  if (test?.state === "fail") {
    message.warning(`配置已保存，但连接测试失败：${test.message}`);
    return;
  }
  message.success(added > 0 ? `保存成功，已新增 ${added} 个模型` : "保存成功");
}

async function submit(): Promise<void> {
  const selected = candidates.value.filter((item) => item.checked);
  error.value = validate(selected);
  if (error.value) return;
  if (!isEdit.value && !hasAuth(AI_PERMS.providerAdd.code)) {
    error.value = "当前账号缺少厂商新增权限（ai:provider:add）";
    return;
  }
  if (isEdit.value && !hasAuth(AI_PERMS.providerEdit.code)) {
    error.value = "当前账号缺少厂商编辑权限（ai:provider:edit）";
    return;
  }

  saving.value = true;
  try {
    const savedProvider = await saveProvider();
    const created = await createModels(savedProvider.id, selected);
    if (created.failedCount > 0) {
      emit("saved", { providerId: savedProvider.id, test: null });
      error.value =
        created.added > 0
          ? `厂商配置已保存并创建 ${created.added} 个模型，仍有 ${created.failedCount} 个模型创建失败：${created.firstError}`
          : `厂商配置已保存，但模型创建失败：${created.firstError}`;
      return;
    }
    const testTargetId = pickTestTargetId(created);
    const test =
      testTargetId && canExecuteModel.value
        ? await runConnectionTest(testTargetId)
        : null;
    emit("saved", { providerId: savedProvider.id, test });
    reportSaveResult(test, created.added);
    visible.value = false;
  } catch (e) {
    error.value = errText(e);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="modalTitle"
    :mask-closable="false"
    :bordered="false"
    style="width: 760px; max-width: calc(100vw - 32px)"
  >
    <div class="modal-body">
      <NAlert v-if="error" type="error" :bordered="false" class="modal-alert">{{
        error
      }}</NAlert>

      <NForm
        label-placement="left"
        label-width="92"
        size="small"
        :show-feedback="false"
      >
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="厂商标识" required>
              <NInput
                :value="form.code"
                @update:value="setFormCode"
                :disabled="isEdit || Boolean(preset)"
                placeholder="2-32 位字母数字，如 my-llm"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="厂商名称" required>
              <NInput
                :value="form.name"
                @update:value="setFormName"
                placeholder="如 DeepSeek 官方"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NFormItem label="接口地址" required>
          <div class="field-block">
            <NInput
              :value="form.baseUrl"
              @update:value="setFormBaseUrl"
              :placeholder="API_URL_PLACEHOLDER"
            />
            <div v-if="preset?.note" class="form-hint">{{ preset.note }}</div>
          </div>
        </NFormItem>

        <NFormItem label="API Key" :required="!isEdit && !isLocalBaseUrl">
          <div class="field-block">
            <NInput
              :value="form.apiKey"
              @update:value="setFormApiKey"
              type="password"
              show-password-on="click"
              :placeholder="apiKeyPlaceholder"
            />
            <div class="form-hint">{{ keyHint }}</div>
          </div>
        </NFormItem>

        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="超时(秒)">
              <NInputNumber
                :value="form.timeoutSeconds"
                @update:value="setFormTimeoutSeconds"
                :min="5"
                :max="300"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="最大输出">
              <NInputNumber
                :value="form.maxOutputTokens"
                @update:value="setFormMaxOutputTokens"
                :min="256"
                :max="32768"
                :step="256"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="启用接入">
              <NSwitch
                :value="form.enabled"
                @update:value="setFormEnabled"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>

      <div v-if="existingModels.length" class="modal-block">
        <div class="block-title">已配置模型（{{ existingModels.length }}）</div>
        <div v-for="m in existingModels" :key="m.id" class="existing-row">
          <div class="existing-main">
            <span class="existing-name">{{ m.displayName || m.modelKey }}</span>
            <span class="existing-key">{{ m.modelKey }}</span>
            <NTag size="tiny" round>{{
              typeLabelOf(m.modelType)
            }}</NTag>
            <NTag v-if="m.isDefault === '1'" size="tiny" type="warning" round
              >默认</NTag
            >
            <NTag v-if="m.status !== '0'" size="tiny" round>停用</NTag>
          </div>
          <div class="existing-side">
            <span
              v-if="modelTests[m.id]"
              class="mini-state"
              :class="modelTests[m.id].state"
              :title="modelTests[m.id].message"
            >
              {{
                modelTests[m.id].state === "ok"
                  ? `正常${modelTests[m.id].durationMs ? ` · ${modelTests[m.id].durationMs}ms` : ""}`
                  : "连接失败"
              }}
            </span>
            <NButton
              text
              size="tiny"
              type="primary"
              :loading="testingModelId === m.id"
              :disabled="!canExecuteModel || testingModelId === m.id"
              @click="testExisting(m)"
            >
              测试连接
            </NButton>
          </div>
        </div>
      </div>

      <div class="modal-block">
        <div class="block-title-row">
          <div class="block-title">
            {{ isEdit ? "新增模型（可选）" : "接入模型（至少选择 1 个）" }}
            <span class="block-sub"
              >模型标识可编辑，请以对应平台控制台为准</span
            >
          </div>
          <NButton text size="small" type="primary" @click="addCandidate"
            >+ 添加自定义模型</NButton
          >
        </div>
        <div v-if="!candidates.length" class="empty-tip">
          暂无待添加模型，点击右上角「添加自定义模型」
        </div>
        <div
          v-for="(row, index) in candidates"
          :key="row.key"
          class="candidate"
          :class="{ checked: row.checked }"
        >
          <div class="candidate-line">
            <NCheckbox v-model:checked="row.checked" />
            <NInput
              v-model:value="row.modelKey"
              size="small"
              placeholder="模型标识，如 deepseek-chat"
            />
            <NInput
              v-model:value="row.displayName"
              size="small"
              placeholder="显示名称（可选）"
            />
            <NButton
              text
              size="small"
              type="error"
              @click="removeCandidate(index)"
              >移除</NButton
            >
          </div>
          <div class="candidate-meta">
            <NSelect
              v-model:value="row.modelType"
              :options="MODEL_TYPE_OPTIONS"
              size="small"
              style="width: 126px"
            />
            <span class="meta-label">上下文</span>
            <NInputNumber
              v-model:value="row.contextLength"
              :min="0"
              :step="1024"
              size="small"
              style="width: 120px"
            />
            <span class="meta-label">最大输出</span>
            <NInputNumber
              v-model:value="row.maxOutput"
              :min="0"
              :step="512"
              size="small"
              style="width: 110px"
            />
          </div>
        </div>
        <div
          v-if="isEdit && !candidates.some((item) => item.checked)"
          class="form-hint"
        >
          未勾选新增模型时，仅保存厂商配置并对已有模型执行连通性测试。
        </div>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton :disabled="saving" @click="visible = false">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit"
          >保存并测试连接</NButton
        >
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.modal-body {
  max-height: min(64vh, 640px);
  padding-right: 2px;
  overflow-y: auto;
}
.modal-alert {
  margin-bottom: 12px;
}
/* 20261228-chenweihua：加大表单项之间的垂直间距，避免输入框过于拥挤 */
.modal-body :deep(.n-form-item) {
  margin-bottom: 12px;
}
.field-block {
  width: 100%;
}
.form-hint {
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.5;
  opacity: 0.6;
}
.modal-block {
  padding: 12px;
  margin-top: 12px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.03);
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
  border-radius: 8px;
}
.block-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.block-title {
  font-size: 13px;
  font-weight: 600;
}
.block-sub {
  margin-left: 8px;
  font-size: 11px;
  font-weight: 400;
  opacity: 0.55;
}
.existing-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  margin-bottom: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
}
.existing-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.existing-name {
  font-size: 13px;
  font-weight: 500;
}
.existing-key {
  overflow: hidden;
  font-size: 12px;
  opacity: 0.6;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.existing-side {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}
.mini-state {
  font-size: 11px;
}
.mini-state.ok {
  color: #18a058;
}
.mini-state.fail {
  color: #d03050;
}
.candidate {
  padding: 10px;
  margin-top: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
  border-radius: 8px;
  transition: border-color 0.15s;
}
.candidate.checked {
  border-color: rgb(var(--primary-color, 47 124 246) / 0.45);
}
.candidate-line {
  display: grid;
  grid-template-columns: auto minmax(0, 1.2fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}
.candidate-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.meta-label {
  font-size: 12px;
  opacity: 0.65;
}
.empty-tip {
  padding: 14px 0;
  font-size: 12px;
  text-align: center;
  opacity: 0.55;
}
</style>
