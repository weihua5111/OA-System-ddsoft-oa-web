<script setup lang="tsx">
/**
 * UI Schema 管理与分享。20261225：对接后端 UiSchemaController（/ui-schema/*）。
 * 覆盖视图列表、生成/校验/保存/更新、pin、share（ACL + 过期时间）、revoke 与分享 token 解析预览；
 * 预览统一复用现有 UiSchemaRenderer（受白名单约束，不做任何脚本/HTML 注入）。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchSharedUiSchema,
  fetchUiSchemaViews,
  generateUiSchema,
  pinUiSchemaView,
  revokeUiSchemaShare,
  saveUiSchemaView,
  shareUiSchemaView,
  updateUiSchemaView,
  validateUiSchema
} from '@/service/api/ui-schema';
import { useAuth } from '@/hooks/business/auth';
import type {
  UiSchemaAcl,
  UiSchemaGenerateResult,
  UiSchemaNode,
  UiSchemaShareResult,
  UiSchemaSharedResult,
  UiSchemaValidateResult,
  UiSchemaView
} from '@/types/api/ui-schema';
import { copyText, errText, fmtTime, parseJsonObject, prettyJson, timestampToDateStr } from '../shared';
import UiSchemaRenderer from '../ui-schema/UiSchemaRenderer.vue';
import { UI_SCHEMA_ADMIN_PERMS } from './perms';

defineOptions({ name: 'AiUiSchemaAdminPage' });

type TagType = 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary';

interface RendererActionEvent {
  action: string;
  payload: Record<string, unknown>;
  label: string;
  fallbackRoute?: string;
}

const message = useMessage();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(UI_SCHEMA_ADMIN_PERMS.read.code));
const canEdit = computed(() => hasAuth(UI_SCHEMA_ADMIN_PERMS.edit.code));

const DEFAULT_SCHEMA_TEXT = JSON.stringify(
  {
    component: 'page',
    title: 'AI 原生工作台',
    children: [
      {
        component: 'section',
        title: '概览',
        children: [
          { component: 'stat', label: '任务类型', value: 'generic' },
          {
            component: 'button',
            label: '交给智能体执行',
            action: 'agent.task.create',
            payload: { taskType: 'generic' }
          }
        ]
      },
      {
        component: 'card',
        title: '引用来源',
        children: [{ component: 'text', value: '由知识检索运行时填充引用' }]
      }
    ],
    fallbackRoute: '/workai/legacy'
  },
  null,
  2
);

function toLocalIso(ts: number | null | undefined): string | null {
  if (!ts) return null;
  const text = timestampToDateStr(ts);
  return text ? text.replace(' ', 'T') : null;
}

function splitIds(text: string): string[] {
  return text
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function viewStatusLabel(status?: string | null): string {
  const map: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布' };
  return map[status || ''] || status || '-';
}

function viewStatusType(status?: string | null): TagType {
  if (status === 'PUBLISHED') return 'success';
  return 'default';
}

function onRendererAction(event: RendererActionEvent): void {
  if (event.action === 'none') {
    if (event.fallbackRoute) {
      message.info(`「${event.label}」绑定降级路由：${event.fallbackRoute}`);
    } else {
      message.info(`「${event.label}」未绑定可执行动作`);
    }
    return;
  }
  message.info(`预览动作「${event.action}」已通过白名单校验；管理页预览不执行真实动作`);
}

function onRendererFallback(info: { component: string; path: string }): void {
  message.warning(`渲染器遇到未知组件「${info.component || '空'}」（${info.path}），已降级展示`);
}

async function copyAndTip(text: string, label: string): Promise<void> {
  const ok = await copyText(text);
  if (ok) message.success(`${label}已复制`);
  else message.warning('复制失败，请手动选择复制');
}

// ==================== 视图列表 ====================
const activeTab = ref('views');
const views = ref<UiSchemaView[]>([]);
const viewsLoading = ref(false);

async function loadViews(): Promise<void> {
  if (!canRead.value) return;
  viewsLoading.value = true;
  try {
    views.value = await fetchUiSchemaViews();
  } catch (e) {
    message.error(errText(e));
  } finally {
    viewsLoading.value = false;
  }
}

const viewColumns: DataTableColumns<UiSchemaView> = [
  {
    title: '视图',
    key: 'name',
    minWidth: 190,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, `#${row.viewId} · owner ${row.owner ?? '-'}`)
      ])
  },
  { title: '版本', key: 'version', width: 75, align: 'right', render: row => `v${row.version}` },
  {
    title: '状态',
    key: 'status',
    width: 95,
    render: row =>
      h(NTag, { size: 'small', type: viewStatusType(row.status), round: true }, () => viewStatusLabel(row.status))
  },
  {
    title: '固定',
    key: 'pinned',
    width: 85,
    render: row =>
      h(NTag, { size: 'small', type: row.pinned ? 'primary' : 'default', round: true }, () =>
        row.pinned ? '已固定' : '未固定'
      )
  },
  {
    title: '失效',
    key: 'invalidated',
    width: 85,
    render: row =>
      h(NTag, { size: 'small', type: row.invalidated ? 'error' : 'default', round: true }, () =>
        row.invalidated ? '已失效' : '有效'
      )
  },
  {
    title: '分享 token / 过期时间',
    key: 'shareToken',
    width: 220,
    ellipsis: { tooltip: true },
    render: row =>
      row.shareToken ? `${row.shareToken}${row.shareExpiresAt ? `（至 ${fmtTime(row.shareExpiresAt)}）` : ''}` : '-'
  },
  {
    title: '降级路由',
    key: 'fallbackRoute',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.fallbackRoute || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 330,
    fixed: 'right',
    render: row => {
      const buttons = [
        h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openPreview(row) }, () => '预览')
      ];
      if (canEdit.value) {
        buttons.push(
          h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openEdit(row) }, () => '编辑')
        );
      }
      const shareable = row.status === 'PUBLISHED' && !row.invalidated;
      if (canEdit.value && shareable && !row.pinned) {
        buttons.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => onPin(row) },
            {
              trigger: () => h(NButton, { text: true, size: 'small', type: 'primary' }, () => '固定'),
              default: () => `固定「${row.name}」v${row.version}？固定后渲染宿主可按名称解析到该视图。`
            }
          )
        );
      }
      if (canEdit.value && shareable) {
        buttons.push(
          h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openShare(row) }, () => '分享')
        );
      }
      if (canEdit.value && row.shareToken) {
        buttons.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => onRevoke(row) },
            {
              trigger: () => h(NButton, { text: true, size: 'small', type: 'warning' }, () => '撤销分享'),
              default: () => `撤销「${row.name}」的分享链接？已发出的 token 将立即失效。`
            }
          )
        );
      }
      return h(NSpace, { size: 6 }, () => buttons);
    }
  }
];

async function onPin(row: UiSchemaView): Promise<void> {
  try {
    await pinUiSchemaView(row.viewId);
    message.success(`已固定「${row.name}」`);
    await loadViews();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onRevoke(row: UiSchemaView): Promise<void> {
  try {
    await revokeUiSchemaShare(row.viewId);
    message.success(`已撤销「${row.name}」的分享`);
    await loadViews();
  } catch (e) {
    message.error(errText(e));
  }
}

// ---- 预览弹框 ----
const showPreview = ref(false);
const previewTitle = ref('');
const previewSchema = ref<UiSchemaNode | null>(null);

function openPreview(row: UiSchemaView): void {
  previewTitle.value = `${row.name} · v${row.version}`;
  previewSchema.value = (row.schema || null) as UiSchemaNode | null;
  showPreview.value = true;
}

// ---- 编辑更新 ----
const showEdit = ref(false);
const editSaving = ref(false);
const editView = ref<UiSchemaView | null>(null);
const editSchemaText = ref('');
const editPublish = ref(false);

function openEdit(row: UiSchemaView): void {
  editView.value = row;
  editSchemaText.value = prettyJson(row.schema ?? {});
  editPublish.value = row.status === 'PUBLISHED';
  showEdit.value = true;
}

async function saveEdit(): Promise<void> {
  if (!editView.value) return;
  const schema = parseJsonObject(editSchemaText.value);
  if (!schema) {
    message.warning('Schema 需为合法 JSON 对象');
    return;
  }
  editSaving.value = true;
  try {
    const res = await updateUiSchemaView(editView.value.viewId, {
      schema,
      publish: editPublish.value
    });
    message.success(`已更新为 v${res.version}${res.invalidated ? '（旧分享与固定引用已失效，需重新固定/分享）' : ''}`);
    showEdit.value = false;
    await loadViews();
  } catch (e) {
    message.error(errText(e));
  } finally {
    editSaving.value = false;
  }
}

// ---- 分享 ----
interface ShareForm {
  aclPublic: boolean;
  aclUsers: string;
  aclDepts: string;
  aclRoles: string;
  expiresAtTs: number | null;
}

const showShare = ref(false);
const shareSaving = ref(false);
const shareView = ref<UiSchemaView | null>(null);
const shareResult = ref<UiSchemaShareResult | null>(null);
const shareForm = ref<ShareForm>({
  aclPublic: false,
  aclUsers: '',
  aclDepts: '',
  aclRoles: '',
  expiresAtTs: null
});

function openShare(row: UiSchemaView): void {
  shareView.value = row;
  shareResult.value = null;
  const rec = (row.shareAcl || {}) as Record<string, unknown>;
  shareForm.value = {
    aclPublic: rec.public === true,
    aclUsers: Array.isArray(rec.users) ? rec.users.map(String).join(', ') : '',
    aclDepts: Array.isArray(rec.depts) ? rec.depts.map(String).join(', ') : '',
    aclRoles: Array.isArray(rec.roles) ? rec.roles.map(String).join(', ') : '',
    expiresAtTs: null
  };
  showShare.value = true;
}

async function submitShare(): Promise<void> {
  if (!shareView.value) return;
  shareSaving.value = true;
  try {
    const acl: UiSchemaAcl = {
      public: shareForm.value.aclPublic,
      users: splitIds(shareForm.value.aclUsers),
      depts: splitIds(shareForm.value.aclDepts),
      roles: splitIds(shareForm.value.aclRoles)
    };
    shareResult.value = await shareUiSchemaView(shareView.value.viewId, {
      acl,
      expiresAt: toLocalIso(shareForm.value.expiresAtTs)
    });
    message.success('分享已创建');
    await loadViews();
  } catch (e) {
    message.error(errText(e));
  } finally {
    shareSaving.value = false;
  }
}

// ==================== 生成与校验 ====================
const schemaText = ref(DEFAULT_SCHEMA_TEXT);
const generateForm = ref({ intent: '', taskType: 'generic' });
const generating = ref(false);
const generateResult = ref<UiSchemaGenerateResult | null>(null);

const parsedSchema = computed<UiSchemaNode | null>(() => {
  if (!schemaText.value.trim()) return null;
  const obj = parseJsonObject(schemaText.value);
  if (!obj || typeof obj.component !== 'string') return null;
  return obj as UiSchemaNode;
});

const validating = ref(false);
const validateResult = ref<UiSchemaValidateResult | null>(null);

const saveForm = ref({ name: '', publish: false });
const saving = ref(false);

async function onGenerate(): Promise<void> {
  const intent = generateForm.value.intent.trim();
  if (!intent) {
    message.warning('请填写生成意图 intent');
    return;
  }
  generating.value = true;
  try {
    const res = await generateUiSchema({
      intent,
      taskType: generateForm.value.taskType.trim() || undefined
    });
    generateResult.value = res;
    schemaText.value = prettyJson(res.schema);
    validateResult.value = null;
    message.success('已生成受白名单约束的 UI Schema 模板');
  } catch (e) {
    message.error(errText(e));
  } finally {
    generating.value = false;
  }
}

async function onValidate(): Promise<void> {
  const schema = parseJsonObject(schemaText.value);
  if (!schema) {
    message.warning('Schema 需为合法 JSON 对象');
    return;
  }
  validating.value = true;
  try {
    validateResult.value = await validateUiSchema(schema);
  } catch (e) {
    validateResult.value = null;
    message.error(errText(e));
  } finally {
    validating.value = false;
  }
}

async function onSaveView(): Promise<void> {
  const name = saveForm.value.name.trim();
  if (!name) {
    message.warning('请填写视图名称（name 是宿主按 uiSchemaId 解析的键）');
    return;
  }
  const schema = parseJsonObject(schemaText.value);
  if (!schema) {
    message.warning('Schema 需为合法 JSON 对象');
    return;
  }
  saving.value = true;
  try {
    const res = await saveUiSchemaView({ name, schema, publish: saveForm.value.publish });
    message.success(`视图「${res.name}」已保存为 #${res.viewId}（${viewStatusLabel(res.status)}，v${res.version}）`);
    saveForm.value.name = '';
    await loadViews();
    activeTab.value = 'views';
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

// ==================== 分享 token 解析 ====================
const sharedTokenInput = ref('');
const sharedLoading = ref(false);
const sharedResult = ref<UiSchemaSharedResult | null>(null);

function normalizeToken(raw: string): string {
  const text = raw.trim().split('?')[0];
  if (!text) return '';
  const parts = text.split('/').filter(Boolean);
  return parts.length ? parts[parts.length - 1] : text;
}

async function onResolveShared(): Promise<void> {
  const token = normalizeToken(sharedTokenInput.value);
  if (!token) {
    message.warning('请输入分享 token 或分享链接');
    return;
  }
  sharedLoading.value = true;
  sharedResult.value = null;
  try {
    sharedResult.value = await fetchSharedUiSchema(token);
  } catch (e) {
    message.error(errText(e));
  } finally {
    sharedLoading.value = false;
  }
}

onMounted(async () => {
  await loadViews();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">UI Schema 管理与分享</h2>
        <p class="ai-page-desc">
          生成、校验、保存、固定与安全分享声明式 UI Schema；预览统一走白名单渲染器（契约：/ui-schema/*）
        </p>
      </div>
    </div>

    <NAlert v-if="!canRead" type="warning" :bordered="false">
      当前账号缺少 system:config:list 权限，无法查看或管理 UI Schema 视图。
    </NAlert>

    <NCard v-else size="small">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="views">
          <template #tab>
            <span>视图列表</span>
          </template>
          <div class="tab-toolbar">
            <span class="tab-hint">
              共 {{ views.length }} 条视图（最近 100 条）；编辑会递增版本并使旧分享/固定引用失效
            </span>
            <NSpace>
              <NButton size="small" :loading="viewsLoading" @click="loadViews">刷新</NButton>
              <NButton size="small" type="primary" @click="activeTab = 'compose'">生成 / 校验</NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="viewColumns"
            :data="views"
            :loading="viewsLoading"
            :row-key="row => row.viewId"
            :scroll-x="1380"
            size="small"
          />
        </NTabPane>

        <NTabPane name="compose">
          <template #tab>
            <span>生成与校验</span>
          </template>
          <div class="tab-toolbar">
            <span class="tab-hint">
              组件白名单：page/section/card/stat/table/form/input/select/button/text/tabs/chart；动作需在动作白名单内
            </span>
          </div>
          <NForm label-placement="left" label-width="88" size="small">
            <NFormItem label="生成意图">
              <NInput
                v-model:value="generateForm.intent"
                type="textarea"
                :rows="2"
                placeholder="描述要生成的工作台意图，如：审批待办汇总与知识检索入口"
              />
            </NFormItem>
            <NFormItem label="任务类型">
              <NInput v-model:value="generateForm.taskType" placeholder="generic" style="width: 220px" />
              <NButton type="primary" size="small" :loading="generating" style="margin-left: 8px" @click="onGenerate">
                生成 Schema
              </NButton>
            </NFormItem>
          </NForm>

          <div v-if="generateResult" class="tag-row">
            <NTag size="small" round>renderMode: {{ generateResult.renderMode }}</NTag>
            <NTag size="small" round :type="generateResult.streaming ? 'success' : 'default'">
              streaming: {{ generateResult.streaming ? '是' : '否' }}
            </NTag>
            <NTag size="small" round>chunks: {{ (generateResult.chunks || []).join(' → ') || '-' }}</NTag>
            <NTag size="small" round>whitelistBound: {{ generateResult.whitelistBound ? '是' : '否' }}</NTag>
            <NTag size="small" round>actionBound: {{ generateResult.actionBound ? '是' : '否' }}</NTag>
            <NTag size="small" round>fallbackRoute: {{ generateResult.fallbackRoute || '-' }}</NTag>
            <NTag v-if="generateResult.citationSlot" size="small" round>
              引用插槽：{{ generateResult.citationSlot.source }}/{{ generateResult.citationSlot.binding }} （已填充：{{
                generateResult.citationSlot.populated ? '是' : '否'
              }}）
            </NTag>
          </div>
          <p v-if="generateResult?.streamingNote" class="section-tip">{{ generateResult.streamingNote }}</p>

          <div class="schema-layout">
            <div>
              <h3 class="section-title">Schema JSON</h3>
              <NInput
                v-model:value="schemaText"
                type="textarea"
                :rows="16"
                placeholder="粘贴或编辑受白名单约束的 UI Schema JSON"
              />
              <NSpace align="center" style="margin-top: 8px" wrap>
                <NButton size="small" type="primary" :loading="validating" @click="onValidate">校验 Schema</NButton>
                <NInput
                  v-model:value="saveForm.name"
                  size="small"
                  placeholder="视图名称（name）"
                  style="width: 200px"
                />
                <span class="tab-hint">发布：</span>
                <NSwitch v-model:value="saveForm.publish" size="small" />
                <NButton size="small" :loading="saving" @click="onSaveView">保存为视图</NButton>
              </NSpace>

              <div v-if="validateResult" class="result-box">
                <div class="tag-row">
                  <NTag size="small" round :type="validateResult.valid ? 'success' : 'error'">
                    {{ validateResult.valid ? '校验通过' : '校验未通过' }}
                  </NTag>
                  <NTag v-if="validateResult.actionPolicySource" size="small" round>
                    动作策略来源：{{ validateResult.actionPolicySource }}
                  </NTag>
                </div>
                <ul v-if="validateResult.errors?.length" class="error-list">
                  <li v-for="(err, idx) in validateResult.errors" :key="idx">{{ err }}</li>
                </ul>
                <div class="tag-row">
                  <NTag v-for="c in validateResult.componentWhitelist || []" :key="`c-${c}`" size="small" round>
                    {{ c }}
                  </NTag>
                </div>
                <div class="tag-row">
                  <NTag
                    v-for="a in validateResult.actionWhitelist || []"
                    :key="`a-${a}`"
                    size="small"
                    round
                    type="info"
                  >
                    {{ a }}
                  </NTag>
                </div>
              </div>
            </div>

            <div>
              <h3 class="section-title">渲染预览（UiSchemaRenderer）</h3>
              <div class="preview-box">
                <UiSchemaRenderer
                  v-if="parsedSchema"
                  :node="parsedSchema"
                  @action="onRendererAction"
                  @fallback="onRendererFallback"
                />
                <div v-else class="preview-empty">Schema 不是合法 JSON 对象或缺少 component</div>
              </div>
            </div>
          </div>
        </NTabPane>

        <NTabPane name="shared">
          <template #tab>
            <span>分享 token 解析</span>
          </template>
          <div class="tab-toolbar">
            <span class="tab-hint">
              GET /ui-schema/shared/{token}：后端校验租户、发布状态、失效/过期与 ACL 后返回 schema
            </span>
          </div>
          <NSpace align="center" style="margin-bottom: 10px">
            <NInput
              v-model:value="sharedTokenInput"
              size="small"
              clearable
              placeholder="输入分享 token（uiv_...）或 /ui/shared/... 链接"
              style="width: 420px"
              @keyup.enter="onResolveShared"
            />
            <NButton size="small" type="primary" :loading="sharedLoading" @click="onResolveShared">解析预览</NButton>
          </NSpace>

          <div v-if="sharedResult">
            <div class="tag-row">
              <NTag size="small" round>{{ sharedResult.name }} · v{{ sharedResult.version }}</NTag>
              <NTag size="small" round :type="viewStatusType(sharedResult.status)">
                {{ viewStatusLabel(sharedResult.status) }}
              </NTag>
              <NTag size="small" round>ACL 继承：{{ sharedResult.aclInherited ? '是' : '否' }}</NTag>
              <NTag v-if="sharedResult.aclInheritedFrom" size="small" round>
                来源：{{ sharedResult.aclInheritedFrom }}
              </NTag>
              <NTag size="small" round :type="sharedResult.aclNarrowed ? 'warning' : 'default'">
                ACL 收窄：{{ sharedResult.aclNarrowed ? '是' : '否' }}
              </NTag>
              <NTag size="small" round>过期时间：{{ fmtTime(sharedResult.shareExpiresAt) }}</NTag>
              <NTag size="small" round>fallbackRoute：{{ sharedResult.fallbackRoute || '-' }}</NTag>
            </div>
            <p class="section-tip">权限边界：{{ sharedResult.permissionBoundary }}</p>
            <div class="preview-box">
              <UiSchemaRenderer
                v-if="sharedResult.schema"
                :node="sharedResult.schema"
                @action="onRendererAction"
                @fallback="onRendererFallback"
              />
              <div v-else class="preview-empty">分享视图未返回 schema</div>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <NModal v-model:show="showPreview" preset="card" :title="`预览：${previewTitle}`" style="width: 720px">
      <div class="preview-box">
        <UiSchemaRenderer
          v-if="previewSchema"
          :node="previewSchema"
          @action="onRendererAction"
          @fallback="onRendererFallback"
        />
        <div v-else class="preview-empty">该视图没有 schema</div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showPreview = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="showEdit"
      preset="card"
      :title="`编辑视图：${editView?.name ?? ''}（当前 v${editView?.version ?? '-'}）`"
      style="width: 720px"
    >
      <p class="form-hint">
        更新仅递增版本并持久化新 schema，不保存历史版本快照、不支持版本回滚；保存后旧分享与固定引用会失效。
      </p>
      <NForm label-placement="left" label-width="96">
        <NFormItem label="视图名称">
          <span>{{ editView?.name }}</span>
        </NFormItem>
        <NFormItem label="Schema" required>
          <NInput
            v-model:value="editSchemaText"
            type="textarea"
            :rows="14"
            placeholder="受白名单约束的 UI Schema JSON"
          />
        </NFormItem>
        <NFormItem label="发布状态">
          <NSpace align="center">
            <NSwitch v-model:value="editPublish" />
            <span class="tab-hint">{{ editPublish ? '保存为 PUBLISHED' : '保存为 DRAFT' }}</span>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEdit = false">取消</NButton>
          <NButton type="primary" :loading="editSaving" @click="saveEdit">保存更新</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="showShare"
      preset="card"
      :title="`分享视图：${shareView?.name ?? ''}（v${shareView?.version ?? '-'}）`"
      style="width: 600px"
    >
      <p class="form-hint">
        首次分享按本次 ACL 授权；再次分享只会与上一次分享 ACL 取交集（只允许收窄，不允许放大）。 过期时间按后端
        LocalDateTime 解析。
      </p>
      <NForm label-placement="left" label-width="96">
        <NFormItem label="公开可见">
          <NSwitch v-model:value="shareForm.aclPublic" />
        </NFormItem>
        <NFormItem label="用户 ID">
          <NInput v-model:value="shareForm.aclUsers" placeholder="多个用户 ID 用逗号分隔" />
        </NFormItem>
        <NFormItem label="部门 ID">
          <NInput v-model:value="shareForm.aclDepts" placeholder="多个部门 ID 用逗号分隔" />
        </NFormItem>
        <NFormItem label="角色">
          <NInput v-model:value="shareForm.aclRoles" placeholder="多个角色编码用逗号分隔" />
        </NFormItem>
        <NFormItem label="过期时间">
          <NDatePicker v-model:value="shareForm.expiresAtTs" type="datetime" clearable style="width: 220px" />
        </NFormItem>
      </NForm>
      <div v-if="shareResult" class="result-box">
        <div class="token-line">
          <span class="token-label">shareToken：</span>
          <span>{{ shareResult.shareToken }}</span>
          <NButton size="tiny" secondary @click="copyAndTip(shareResult.shareToken, 'token')">复制</NButton>
        </div>
        <div class="token-line">
          <span class="token-label">shareUrl：</span>
          <span>{{ shareResult.shareUrl }}</span>
          <NButton size="tiny" secondary @click="copyAndTip(shareResult.shareUrl, '链接')">复制</NButton>
        </div>
        <div class="tag-row">
          <NTag size="small" round>ACL 继承：{{ shareResult.aclInherited ? '是' : '否' }}</NTag>
          <NTag v-if="shareResult.aclInheritedFrom" size="small" round>来源：{{ shareResult.aclInheritedFrom }}</NTag>
          <NTag size="small" round :type="shareResult.aclNarrowed ? 'warning' : 'default'">
            ACL 收窄：{{ shareResult.aclNarrowed ? '是' : '否' }}
          </NTag>
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showShare = false">关闭</NButton>
          <NButton type="primary" :loading="shareSaving" @click="submitShare">创建分享</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped src="./index.css"></style>
