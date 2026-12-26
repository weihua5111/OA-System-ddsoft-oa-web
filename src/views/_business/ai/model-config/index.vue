<script setup lang="ts">
/**
 * 模型配置。20261225：替换 AI 外壳左下角原主题设置入口，提供常用国内外大模型一键接入、
 * 自定义 OpenAI 兼容服务配置、连通性测试与用量统计。
 */
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NEmpty,
  NInput,
  NSelect,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
} from "naive-ui";
import {
  fetchDashboard,
  fetchModels,
  fetchProviders,
  testModel,
} from "@/service/api/ai";
import { useAuth } from "@/hooks/business/auth";
import type { AiDashboardData, AiModel, AiProvider } from "@/types/api/ai";
import { AI_PERMS } from "../perms";
import { errText, formatCost, formatNumber } from "../shared";
import UsagePanel from "../dashboard/UsagePanel.vue";
import ProviderConfigModal from "./ProviderConfigModal.vue";
import { PROVIDER_PRESETS, REGION_OPTIONS, findPreset } from "./presets";
import type { ProviderPreset } from "./presets";
import type { ConnectionTestState } from "./types";

defineOptions({ name: "AiModelConfigPage" });

interface ProviderCard {
  key: string;
  preset: ProviderPreset | null;
  provider: AiProvider | null;
  region: string;
  name: string;
  code: string;
  description: string;
  baseUrl: string;
  short: string;
  color: string;
}

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

const canListProviders = computed(() => hasAuth(AI_PERMS.providerList.code));
const canListModels = computed(() => hasAuth(AI_PERMS.modelList.code));
const canCreateConfig = computed(
  () => hasAuth(AI_PERMS.providerAdd.code) && hasAuth(AI_PERMS.modelAdd.code),
);
const canManageConfig = computed(
  () =>
    hasAuth(AI_PERMS.providerEdit.code) ||
    hasAuth(AI_PERMS.modelAdd.code) ||
    hasAuth(AI_PERMS.modelEdit.code),
);
const canExecuteModel = computed(() => hasAuth(AI_PERMS.modelExecute.code));
const canOverview = computed(() => hasAuth(AI_PERMS.overviewList.code));
const canOpenModelService = computed(() => hasAuth(AI_PERMS.modelList.code));

const loading = ref(false);
const providers = ref<AiProvider[]>([]);
const models = ref<AiModel[]>([]);
const dashboard = ref<AiDashboardData | null>(null);
const testStates = ref<Record<string, ConnectionTestState>>({});
const testingProviderId = ref("");

const activeTab = ref("access");
const keyword = ref("");
const regionFilter = ref("ALL");
const onlyUnconfigured = ref(false);

const modal = reactive({
  show: false,
  providerId: "",
  presetCode: "",
});

const cards = computed<ProviderCard[]>(() => {
  const list: ProviderCard[] = PROVIDER_PRESETS.map((preset) => {
    const provider =
      providers.value.find(
        (p) => p.code.toLowerCase() === preset.code.toLowerCase(),
      ) || null;
    return {
      key: preset.code,
      preset,
      provider,
      region: preset.region,
      name: provider?.name || preset.name,
      code: provider?.code || preset.code,
      description: preset.description,
      baseUrl: provider?.baseUrl || preset.baseUrl,
      short: preset.short,
      color: preset.color,
    };
  });
  for (const p of providers.value) {
    if (!findPreset(p.code)) {
      list.push({
        key: `custom-${p.id}`,
        preset: null,
        provider: p,
        region: "自定义",
        name: p.name,
        code: p.code,
        description: "自定义 OpenAI 兼容模型服务",
        baseUrl: p.baseUrl,
        short: "自",
        color: "#64748b",
      });
    }
  }
  return list;
});

const filteredCards = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return cards.value.filter((card) => {
    if (regionFilter.value !== "ALL" && card.region !== regionFilter.value)
      return false;
    if (onlyUnconfigured.value && card.provider) return false;
    if (!kw) return true;
    const haystack = [
      card.name,
      card.code,
      card.baseUrl,
      card.description,
      ...(card.preset?.models.map((m) => `${m.displayName} ${m.modelKey}`) ||
        []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(kw);
  });
});

const showCustomAddCard = computed(() => {
  if (regionFilter.value !== "ALL" && regionFilter.value !== "自定义")
    return false;
  if (onlyUnconfigured.value) return true;
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return true;
  return "自定义 兼容 本地 网关 vllm ollama".includes(kw);
});

const configuredCount = computed(
  () => cards.value.filter((card) => Boolean(card.provider)).length,
);
const presetConfiguredCount = computed(
  () =>
    PROVIDER_PRESETS.filter((preset) =>
      providers.value.some(
        (p) => p.code.toLowerCase() === preset.code.toLowerCase(),
      ),
    ).length,
);
const modelCount = computed(() => models.value.length);
const enabledModelCount = computed(
  () => models.value.filter((m) => m.status === "0").length,
);
const defaultChatModel = computed(
  () =>
    models.value.find(
      (m) => m.modelType === "CHAT" && m.isDefault === "1" && m.status === "0",
    ) ||
    models.value.find((m) => m.modelType === "CHAT" && m.status === "0") ||
    null,
);
const todaySummary = computed(() => dashboard.value?.summary || null);

const modalProvider = computed(
  () => providers.value.find((p) => p.id === modal.providerId) || null,
);
const modalPreset = computed(() =>
  modal.presetCode ? findPreset(modal.presetCode) || null : null,
);
const modalExistingModels = computed(() =>
  modalProvider.value
    ? models.value.filter((m) => m.providerId === modalProvider.value?.id)
    : [],
);

function modelsFor(providerId: string): AiModel[] {
  return models.value.filter((m) => m.providerId === providerId);
}

function previewModelsFor(card: ProviderCard): string[] {
  if (card.provider)
    return modelsFor(card.provider.id).map((m) => m.displayName || m.modelKey);
  return (card.preset?.models || []).map((m) => m.displayName || m.modelKey);
}

function statusTagType(card: ProviderCard): "success" | "warning" | "default" {
  if (!card.provider) return "default";
  return card.provider.status === "0" ? "success" : "warning";
}

function statusLabel(card: ProviderCard): string {
  if (!card.provider) return "未接入";
  return card.provider.status === "0" ? "已接入" : "已停用";
}

function testStateOf(providerId: string): ConnectionTestState | undefined {
  return testStates.value[providerId];
}

function providerTest(card: ProviderCard): ConnectionTestState | undefined {
  return card.provider ? testStateOf(card.provider.id) : undefined;
}

async function load(silent = false): Promise<void> {
  if (!canListProviders.value) return;
  if (!silent) loading.value = true;
  try {
    const [pList, mList] = await Promise.all([
      fetchProviders(),
      canListModels.value ? fetchModels() : Promise.resolve([]),
    ]);
    providers.value = pList;
    models.value = mList;
    if (canOverview.value) {
      try {
        dashboard.value = await fetchDashboard();
      } catch {
        dashboard.value = null;
      }
    }
  } catch (e) {
    if (!silent) message.error(errText(e));
  } finally {
    if (!silent) loading.value = false;
  }
}

function openConfig(card: ProviderCard): void {
  if (card.provider) {
    if (!canManageConfig.value) {
      message.warning("当前账号缺少模型配置编辑权限");
      return;
    }
  } else if (!canCreateConfig.value) {
    message.warning("当前账号缺少厂商与模型新增权限");
    return;
  }
  modal.providerId = card.provider?.id || "";
  modal.presetCode =
    card.preset?.code || findPreset(card.provider?.code)?.code || "";
  modal.show = true;
}

function openCustomConfig(): void {
  if (!canCreateConfig.value) {
    message.warning("当前账号缺少厂商与模型新增权限");
    return;
  }
  modal.providerId = "";
  modal.presetCode = "";
  modal.show = true;
}

async function onModalSaved(payload: {
  providerId: string;
  test: ConnectionTestState | null;
}): Promise<void> {
  if (!modal.providerId) modal.providerId = payload.providerId;
  await load(true);
  if (payload.test) {
    testStates.value = {
      ...testStates.value,
      [payload.providerId]: payload.test,
    };
  }
}

function onModalTested(payload: {
  providerId: string;
  test: ConnectionTestState;
}): void {
  testStates.value = {
    ...testStates.value,
    [payload.providerId]: payload.test,
  };
}

async function testProviderNow(provider: AiProvider): Promise<void> {
  if (!canExecuteModel.value) {
    message.warning("当前账号缺少模型测试权限（ai:model:execute）");
    return;
  }
  const list = modelsFor(provider.id);
  const target =
    list.find(
      (m) => m.modelType === "CHAT" && m.status === "0" && m.isDefault === "1",
    ) ||
    list.find((m) => m.modelType === "CHAT" && m.status === "0") ||
    list.find((m) => m.modelType === "CHAT") ||
    list.find((m) => m.status === "0") ||
    list[0];
  if (!target) {
    message.warning("该服务尚未配置模型，请先点击「管理配置」添加模型");
    return;
  }
  testingProviderId.value = provider.id;
  testStates.value = {
    ...testStates.value,
    [provider.id]: { state: "testing", message: "正在测试连通性…" },
  };
  try {
    const res = await testModel(target.id);
    const okState: ConnectionTestState = {
      state: "ok",
      message: res.reply ? `连接正常：${res.reply}` : "连接正常",
      durationMs: res.durationMs,
    };
    testStates.value = { ...testStates.value, [provider.id]: okState };
    message.success(`「${provider.name}」连接正常（${res.durationMs}ms）`);
  } catch (e) {
    const failState: ConnectionTestState = {
      state: "fail",
      message: errText(e),
    };
    testStates.value = { ...testStates.value, [provider.id]: failState };
    message.error(failState.message);
  } finally {
    testingProviderId.value = "";
  }
}

function goModelService(): void {
  router.push("/ai/model");
}

onMounted(() => {
  load();
});

async function refresh(): Promise<void> {
  await load();
}
</script>

<template>
  <div class="model-config-page">
    <div class="page-head">
      <div>
        <h2 class="page-title">模型配置</h2>
        <p class="page-desc">
          按需接入国内外主流大模型，保存后可在智能体、工作流与调试台中直接使用；支持测试连通性与查看用量统计。
        </p>
      </div>
      <div class="head-actions">
        <NButton
          size="small"
          :loading="loading"
          :disabled="!canListProviders"
          @click="refresh"
        >
          刷新状态
        </NButton>
        <NButton
          v-if="canOpenModelService"
          size="small"
          secondary
          @click="goModelService"
        >
          模型服务明细
        </NButton>
      </div>
    </div>

    <NAlert v-if="!canListProviders" type="warning" :bordered="false">
      当前账号缺少模型服务查询权限（ai:provider:list），无法查看和配置大模型，请联系管理员授权。
    </NAlert>

    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">已接入服务</div>
        <div class="stat-value">{{ configuredCount }}</div>
        <div class="stat-sub">
          常用模板已接入 {{ presetConfiguredCount }} /
          {{ PROVIDER_PRESETS.length }} 家
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-label">可用模型</div>
        <div class="stat-value">{{ enabledModelCount }}</div>
        <div class="stat-sub">共配置 {{ modelCount }} 个模型实例</div>
      </div>
      <div class="stat-card stat-card-wide">
        <div class="stat-label">默认对话模型</div>
        <div class="stat-value stat-value-text">
          {{
            defaultChatModel
              ? defaultChatModel.displayName || defaultChatModel.modelKey
              : "未设置"
          }}
        </div>
        <div class="stat-sub">
          {{
            defaultChatModel
              ? defaultChatModel.modelKey
              : "接入模型后自动设为默认对话模型"
          }}
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-label">今日调用</div>
        <div class="stat-value">
          {{ todaySummary ? formatNumber(todaySummary.todayRuns) : "-" }}
        </div>
        <div class="stat-sub">
          <template v-if="todaySummary">
            Token {{ formatNumber(todaySummary.todayTokens) }} · 费用
            {{ formatCost(todaySummary.todayCost) }}
          </template>
          <template v-else>需要运营概览权限</template>
        </div>
      </div>
    </div>

    <NCard size="small" class="config-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="access" tab="模型接入">
          <div class="toolbar">
            <div class="toolbar-filters">
              <NInput
                v-model:value="keyword"
                size="small"
                clearable
                placeholder="搜索厂商、模型或接口地址"
                style="width: 250px"
              />
              <NSelect
                v-model:value="regionFilter"
                :options="REGION_OPTIONS"
                size="small"
                style="width: 150px"
              />
              <NCheckbox v-model:checked="onlyUnconfigured"
                >仅看未接入</NCheckbox
              >
            </div>
            <div class="toolbar-summary">
              显示 {{ filteredCards.length }} 个服务 · 已接入
              {{ configuredCount }} 个 · 模型 {{ modelCount }} 个
            </div>
          </div>

          <div
            v-if="filteredCards.length || showCustomAddCard"
            class="provider-grid"
          >
            <div
              v-for="card in filteredCards"
              :key="card.key"
              class="provider-card"
              :class="{ configured: Boolean(card.provider) }"
            >
              <div class="card-head">
                <span
                  class="provider-logo"
                  :style="{ background: card.color }"
                  >{{ card.short }}</span
                >
                <div class="card-name-wrap">
                  <div class="card-name">{{ card.name }}</div>
                  <div class="card-code">
                    {{ card.code }} · {{ card.region }}
                  </div>
                </div>
                <NTag size="small" round :type="statusTagType(card)">{{
                  statusLabel(card)
                }}</NTag>
              </div>

              <p class="card-desc">{{ card.description }}</p>
              <div class="card-url" :title="card.baseUrl">
                {{ card.baseUrl }}
              </div>

              <div class="model-preview">
                <span class="preview-label">{{
                  card.provider ? "已配模型" : "推荐模型"
                }}</span>
                <template v-if="previewModelsFor(card).length">
                  <NTag
                    v-for="name in previewModelsFor(card).slice(0, 3)"
                    :key="name"
                    size="small"
                    round
                    :bordered="false"
                  >
                    {{ name }}
                  </NTag>
                  <NTag
                    v-if="previewModelsFor(card).length > 3"
                    size="small"
                    round
                    :bordered="false"
                  >
                    +{{ previewModelsFor(card).length - 3 }}
                  </NTag>
                </template>
                <span v-else class="preview-empty">
                  {{ card.provider ? "尚未添加模型" : "点击配置后选择模型" }}
                </span>
              </div>

              <div
                v-if="providerTest(card)"
                class="conn-line"
                :class="providerTest(card)?.state"
              >
                <span class="conn-dot" />
                <span class="conn-text" :title="providerTest(card)?.message">
                  <template v-if="providerTest(card)?.state === 'testing'"
                    >正在测试连通性…</template
                  >
                  <template v-else-if="providerTest(card)?.state === 'ok'">
                    连接正常{{
                      providerTest(card)?.durationMs
                        ? ` · ${providerTest(card)?.durationMs}ms`
                        : ""
                    }}
                  </template>
                  <template v-else
                    >连接失败：{{ providerTest(card)?.message }}</template
                  >
                </span>
              </div>

              <div class="card-actions">
                <template v-if="card.provider">
                  <NButton
                    v-if="canExecuteModel"
                    size="small"
                    type="primary"
                    secondary
                    :loading="testingProviderId === card.provider.id"
                    @click="testProviderNow(card.provider)"
                  >
                    测试连接
                  </NButton>
                  <NButton
                    v-if="canManageConfig"
                    size="small"
                    secondary
                    @click="openConfig(card)"
                  >
                    管理配置
                  </NButton>
                </template>
                <NButton
                  v-else
                  size="small"
                  type="primary"
                  :disabled="!canCreateConfig"
                  @click="openConfig(card)"
                >
                  配置接入
                </NButton>
              </div>
            </div>

            <div v-if="showCustomAddCard" class="provider-card custom-card">
              <div class="card-head">
                <span class="provider-logo custom-logo">＋</span>
                <div class="card-name-wrap">
                  <div class="card-name">自定义模型服务</div>
                  <div class="card-code">OpenAI 兼容协议</div>
                </div>
              </div>
              <p class="card-desc">
                任意 OpenAI 兼容接口均可接入：本地
                Ollama、vLLM、企业私有网关或未列出的厂商，手动填写接口地址与模型标识即可。
              </p>
              <div class="card-actions custom-actions">
                <NButton
                  size="small"
                  type="primary"
                  secondary
                  :disabled="!canCreateConfig"
                  @click="openCustomConfig"
                >
                  新增自定义接入
                </NButton>
              </div>
            </div>
          </div>
          <NEmpty v-else description="没有匹配的模型服务" class="empty-state" />
        </NTabPane>

        <NTabPane name="usage" tab="用量统计" display-directive="show:lazy">
          <UsagePanel v-if="canOverview" />
          <NAlert v-else type="warning" :bordered="false">
            当前账号缺少运营概览查询权限（ai:overview:list），无法查看用量统计。
          </NAlert>
        </NTabPane>
      </NTabs>
    </NCard>

    <ProviderConfigModal
      v-model:show="modal.show"
      :provider="modalProvider"
      :preset="modalPreset"
      :existing-models="modalExistingModels"
      @saved="onModalSaved"
      @tested="onModalTested"
    />
  </div>
</template>

<style scoped>
.model-config-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
}
.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.page-title {
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  color: rgb(var(--base-text-color, 31 41 55));
}
.page-desc {
  max-width: 760px;
  margin: 5px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: rgb(var(--base-text-color, 31 41 55) / 0.58);
}
.head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.stat-card {
  padding: 14px 16px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
  border-radius: 10px;
}
.stat-label {
  font-size: 12px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.55);
}
.stat-value {
  margin-top: 6px;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
  color: rgb(var(--primary-color, 47 124 246));
}
.stat-value-text {
  overflow: hidden;
  font-size: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stat-sub {
  margin-top: 6px;
  overflow: hidden;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.5);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.config-card {
  border-radius: 10px;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.toolbar-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.toolbar-summary {
  font-size: 12px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.55);
}
.provider-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 12px;
}
.provider-card {
  display: flex;
  flex-direction: column;
  min-height: 218px;
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.09);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.provider-card:hover {
  border-color: rgb(var(--primary-color, 47 124 246) / 0.35);
  box-shadow: 0 6px 18px rgb(15 23 42 / 0.06);
  transform: translateY(-1px);
}
.provider-card.configured {
  border-color: rgb(var(--primary-color, 47 124 246) / 0.22);
}
.custom-card {
  border-style: dashed;
  background: rgb(var(--base-text-color, 31 41 55) / 0.02);
}
.card-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.provider-logo {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 36px;
  height: 36px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  border-radius: 9px;
}
.custom-logo {
  font-size: 20px;
  font-weight: 400;
  color: rgb(var(--base-text-color, 31 41 55) / 0.55);
  background: rgb(var(--base-text-color, 31 41 55) / 0.08);
}
.card-name-wrap {
  flex: 1;
  min-width: 0;
}
.card-name {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--base-text-color, 31 41 55));
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-code {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.5);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-desc {
  display: -webkit-box;
  min-height: 36px;
  margin: 10px 0 8px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: rgb(var(--base-text-color, 31 41 55) / 0.62);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-url {
  padding: 4px 8px;
  overflow: hidden;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.52);
  text-overflow: ellipsis;
  white-space: nowrap;
  background: rgb(var(--base-text-color, 31 41 55) / 0.04);
  border-radius: 5px;
}
.model-preview {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.preview-label {
  padding-top: 2px;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.45);
}
.preview-empty {
  padding-top: 2px;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.42);
}
.conn-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  font-size: 11px;
  line-height: 1.4;
  color: rgb(var(--base-text-color, 31 41 55) / 0.62);
}
.conn-dot {
  flex: 0 0 auto;
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}
.conn-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conn-line.ok {
  color: #18a058;
}
.conn-line.fail {
  color: #d03050;
}
.conn-line.testing {
  color: rgb(var(--primary-color, 47 124 246));
}
.card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.custom-actions {
  justify-content: flex-start;
  margin-top: auto;
}
.empty-state {
  padding: 36px 0;
}
@media (max-width: 1100px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }
}
</style>
