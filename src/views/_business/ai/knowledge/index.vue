<script setup lang="tsx">
/**
 * 知识库管理。20261221-chenweihua：左侧维护知识库，右侧管理文档并做检索测试；
 * 文件仅在前端按 UTF-8 文本读取（txt/md/csv/json），PDF/Office 需先转文本再录入。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createKb,
  deleteDoc,
  deleteKb,
  fetchDocs,
  fetchKbs,
  fetchModels,
  retrieveTest,
  updateKb
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiDoc, AiKb, AiRetrieveHit } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, statusLabel, statusTagType } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import UiSchemaHost from '../ui-schema/UiSchemaHost.vue';
import DocUploadModal from './DocUploadModal.vue';

defineOptions({ name: 'AiKnowledgePage' });

interface KbForm {
  id: string;
  name: string;
  description: string;
  embeddingModelId: string | null;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
  scopeType: string;
  scopeIdsText: string;
}

const SCOPE_OPTIONS = [
  { label: '全员可见', value: 'ALL' },
  { label: '指定部门可见', value: 'DEPT' },
  { label: '指定角色可见', value: 'ROLE' },
  { label: '指定员工可见', value: 'USER' }
];

const message = useMessage();
const { hasAuth } = useAuth();

const kbs = ref<AiKb[]>([]);
const kbLoading = ref(false);
const selectedKb = ref<AiKb | null>(null);
const showKbModal = ref(false);
const savingKb = ref(false);
const kbForm = ref<KbForm>(emptyKb());
const embeddingOptions = ref<{ label: string; value: string }[]>([]);

const docs = ref<AiDoc[]>([]);
const docsLoading = ref(false);
const showDocModal = ref(false);

const retrieveQuery = ref('');
const retrieveTopK = ref(5);
const retrieving = ref(false);
const hits = ref<AiRetrieveHit[]>([]);

const kbColumns = computed<DataTableColumns<AiKb>>(() => [
  {
    title: '知识库',
    key: 'name',
    minWidth: 150,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.name),
        h('div', { class: 'cell-sub' }, row.description || '无描述')
      ])
  },
  { title: '文档', key: 'docCount', width: 70, align: 'right', render: row => row.docCount ?? '-' },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.knowledgeEdit.code)
          ? h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                onClick: (e: MouseEvent) => {
                  e.stopPropagation();
                  openEditKb(row);
                }
              },
              () => '编辑'
            )
          : null,
        hasAuth(AI_PERMS.knowledgeRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDeleteKb(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      text: true,
                      size: 'small',
                      type: 'error',
                      onClick: (e: MouseEvent) => e.stopPropagation()
                    },
                    () => '删除'
                  ),
                default: () => `删除知识库「${row.name}」将同时删除其文档，确认？`
              }
            )
          : null
      ])
  }
]);

const docColumns: DataTableColumns<AiDoc> = [
  { title: '文档名称', key: 'name', ellipsis: { tooltip: true }, minWidth: 160 },
  {
    title: '来源',
    key: 'sourceType',
    width: 80,
    render: row => ({ TEXT: '文本', FILE: '文件', URL: '网址' })[row.sourceType] || row.sourceType
  },
  { title: '字数', key: 'charCount', width: 90, align: 'right' },
  { title: '分块', key: 'chunkCount', width: 70, align: 'right' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  { title: '创建时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row =>
      hasAuth(AI_PERMS.knowledgeRemove.code)
        ? h(
            NPopconfirm,
            { onPositiveClick: () => onDeleteDoc(row) },
            {
              trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
              default: () => `确认删除文档「${row.name}」？`
            }
          )
        : null
  }
];

function emptyKb(): KbForm {
  return {
    id: '',
    name: '',
    description: '',
    embeddingModelId: null,
    chunkSize: 600,
    chunkOverlap: 80,
    topK: 4,
    scopeType: 'ALL',
    scopeIdsText: ''
  };
}

async function loadKbs(): Promise<void> {
  kbLoading.value = true;
  try {
    kbs.value = await fetchKbs();
    const still = kbs.value.find(k => k.id === selectedKb.value?.id);
    if (still) {
      selectedKb.value = still;
    } else if (kbs.value.length) {
      await selectKb(kbs.value[0]);
    } else {
      selectedKb.value = null;
      docs.value = [];
    }
  } catch (e) {
    message.error(errText(e));
  } finally {
    kbLoading.value = false;
  }
}

async function selectKb(kb: AiKb): Promise<void> {
  selectedKb.value = kb;
  hits.value = [];
  await loadDocs();
}

async function loadDocs(): Promise<void> {
  if (!selectedKb.value) return;
  docsLoading.value = true;
  try {
    docs.value = await fetchDocs(selectedKb.value.id);
  } catch (e) {
    message.error(errText(e));
  } finally {
    docsLoading.value = false;
  }
}

function openCreateKb(): void {
  kbForm.value = emptyKb();
  showKbModal.value = true;
}

function openEditKb(row: AiKb): void {
  kbForm.value = {
    id: row.id,
    name: row.name,
    description: row.description || '',
    embeddingModelId: row.embeddingModelId,
    chunkSize: row.chunkSize || 600,
    chunkOverlap: row.chunkOverlap ?? 80,
    topK: row.topK || 4,
    scopeType: row.scopeType || 'ALL',
    scopeIdsText: Array.isArray(row.scopeIds) ? row.scopeIds.join(', ') : ''
  };
  showKbModal.value = true;
}

async function saveKb(): Promise<void> {
  if (!kbForm.value.name.trim()) {
    message.warning('请填写知识库名称');
    return;
  }
  const scopeType = kbForm.value.scopeType || 'ALL';
  const scopeIds = kbForm.value.scopeIdsText
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (scopeType !== 'ALL' && !scopeIds.length) {
    message.warning('请填写可见范围对应的部门 / 角色 / 员工 ID');
    return;
  }
  savingKb.value = true;
  try {
    const body = {
      name: kbForm.value.name.trim(),
      description: kbForm.value.description.trim(),
      embeddingModelId: kbForm.value.embeddingModelId,
      chunkSize: kbForm.value.chunkSize,
      chunkOverlap: kbForm.value.chunkOverlap,
      topK: kbForm.value.topK,
      scopeType,
      scopeIds
    };
    if (kbForm.value.id) await updateKb(kbForm.value.id, body);
    else await createKb(body);
    message.success('保存成功');
    showKbModal.value = false;
    await loadKbs();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingKb.value = false;
  }
}

async function onDeleteKb(row: AiKb): Promise<void> {
  try {
    await deleteKb(row.id);
    message.success('删除成功');
    if (selectedKb.value?.id === row.id) selectedKb.value = null;
    await loadKbs();
  } catch (e) {
    message.error(errText(e));
  }
}

function openDocModal(): void {
  showDocModal.value = true;
}

async function onDeleteDoc(row: AiDoc): Promise<void> {
  try {
    await deleteDoc(row.id);
    message.success('删除成功');
    await loadKbs();
  } catch (e) {
    message.error(errText(e));
  }
}

async function runRetrieve(): Promise<void> {
  if (!selectedKb.value) return;
  if (!retrieveQuery.value.trim()) {
    message.warning('请输入检索问题');
    return;
  }
  retrieving.value = true;
  try {
    hits.value = await retrieveTest({
      kbId: selectedKb.value.id,
      query: retrieveQuery.value.trim(),
      topK: retrieveTopK.value
    });
    if (!hits.value.length) message.info('没有命中任何分块');
  } catch (e) {
    message.error(errText(e));
  } finally {
    retrieving.value = false;
  }
}

useAiPageBridge({
  context: () => ({
    page: '知识库',
    kbCount: kbs.value.length,
    selectedKb: selectedKb.value ? { id: selectedKb.value.id, name: selectedKb.value.name } : null,
    docCount: docs.value.length,
    retrieveHitCount: hits.value.length
  }),
  actions: [
    {
      code: 'knowledge.select_kb',
      name: '选择知识库',
      description: '按名称或 ID 选择知识库并加载其文档，参数：{"id":"知识库ID"} 或 {"name":"知识库名称"}',
      confirmText: '确认切换当前知识库？',
      run: async args => {
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = kbs.value.find(k => (id && k.id === id) || (name && k.name === name));
        if (!target) throw new Error('未找到该知识库，请先刷新知识库列表');
        await selectKb(target);
        return `已选择知识库「${target.name}」，加载文档 ${docs.value.length} 篇`;
      }
    },
    {
      code: 'knowledge.create_kb',
      name: '打开新增知识库',
      description: '打开新增知识库弹窗，参数：{}',
      confirmText: '确认打开新增知识库表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.knowledgeAdd.code)) throw new Error('当前账号无新增知识库权限');
        openCreateKb();
        return '已打开新增知识库表单';
      }
    },
    {
      code: 'knowledge.retrieve',
      name: '知识检索测试',
      description: '对当前选中的知识库执行检索测试，参数：{"query":"检索问题"}，{"topK":5} 可选',
      confirmText: '确认使用该问题执行检索测试？',
      run: async args => {
        if (!selectedKb.value) throw new Error('请先选择知识库');
        if (!hasAuth(AI_PERMS.knowledgeExecute.code)) throw new Error('当前账号无知识检索测试权限');
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        if (!query) throw new Error('检索问题不能为空');
        retrieveQuery.value = query;
        const topK = Number(args.topK);
        if (Number.isFinite(topK) && topK >= 1 && topK <= 20) retrieveTopK.value = Math.floor(topK);
        await runRetrieve();
        return `已检索「${query}」，命中 ${hits.value.length} 个分块`;
      }
    },
    {
      code: 'knowledge.refresh',
      name: '刷新知识库列表',
      description: '重新加载知识库列表，参数：{}',
      confirmText: '确认刷新知识库列表？',
      run: async () => {
        await loadKbs();
        return `已刷新，共 ${kbs.value.length} 个知识库`;
      }
    }
  ]
});

onMounted(async () => {
  try {
    const models = await fetchModels({ modelType: 'EMBEDDING' });
    embeddingOptions.value = models
      .filter(m => m.status === '0')
      .map(m => ({ label: m.displayName || m.modelKey, value: m.id }));
  } catch {
    embeddingOptions.value = [];
  }
  await loadKbs();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">知识库</h2>
        <p class="ai-page-desc">文档分块入库后供智能体检索增强；配置向量模型可提升语义召回</p>
      </div>
      <NButton v-if="hasAuth(AI_PERMS.knowledgeAdd.code)" type="primary" @click="openCreateKb">新建知识库</NButton>
    </div>

    <UiSchemaHost ui-schema-id="d8-knowledge-policy" compact />

    <div class="kb-layout">
      <NCard size="small" title="知识库列表" class="kb-left">
        <NDataTable
          :columns="kbColumns"
          :data="kbs"
          :loading="kbLoading"
          :row-key="row => row.id"
          :row-props="
            row => ({ class: row.id === selectedKb?.id ? 'kb-row-active' : '', onClick: () => selectKb(row) })
          "
          size="small"
        />
      </NCard>

      <NCard size="small" class="kb-right">
        <template #header>
          <span>{{ selectedKb ? `文档：${selectedKb.name}` : '文档' }}</span>
        </template>
        <template #header-extra>
          <NButton
            v-if="selectedKb && hasAuth(AI_PERMS.knowledgeUpload.code)"
            size="small"
            type="primary"
            @click="openDocModal"
          >
            添加文档
          </NButton>
        </template>

        <div v-if="!selectedKb" class="empty-tip">请先在左侧选择或新建一个知识库</div>
        <template v-else>
          <div class="kb-meta">
            <NTag size="small" :bordered="false">
              分块 {{ selectedKb.chunkSize }} / 重叠 {{ selectedKb.chunkOverlap }} / TopK {{ selectedKb.topK }}
            </NTag>
            <NTag size="small" :bordered="false" :type="selectedKb.embeddingModelId ? 'success' : 'default'">
              {{ selectedKb.embeddingModelId ? '已配置向量模型' : '关键词检索模式' }}
            </NTag>
          </div>
          <NDataTable
            :columns="docColumns"
            :data="docs"
            :loading="docsLoading"
            :row-key="row => row.id"
            size="small"
            :max-height="260"
          />

          <div class="retrieve-box">
            <div class="retrieve-title">检索测试</div>
            <NSpace align="center">
              <NInput
                v-model:value="retrieveQuery"
                placeholder="输入问题，验证知识库召回内容"
                style="flex: 1"
                @keyup.enter="runRetrieve"
              />
              <NInputNumber v-model:value="retrieveTopK" :min="1" :max="10" style="width: 90px" />
              <NButton
                type="primary"
                :loading="retrieving"
                :disabled="!hasAuth(AI_PERMS.knowledgeExecute.code)"
                @click="runRetrieve"
              >
                检索
              </NButton>
            </NSpace>
            <div v-if="hits.length" class="hit-list">
              <div v-for="(hit, idx) in hits" :key="hit.chunkId" class="hit-item">
                <div class="hit-head">
                  <span class="hit-index">#{{ idx + 1 }}</span>
                  <span class="hit-doc">{{ hit.docName }}</span>
                  <NTag size="small" round :bordered="false">score {{ Number(hit.score).toFixed(3) }}</NTag>
                </div>
                <div class="hit-content">{{ hit.content }}</div>
              </div>
            </div>
          </div>
        </template>
      </NCard>
    </div>

    <NModal
      v-model:show="showKbModal"
      preset="card"
      :title="kbForm.id ? '编辑知识库' : '新建知识库'"
      style="width: 540px"
    >
      <NForm :model="kbForm" label-placement="left" label-width="110">
        <NFormItem label="名称">
          <NInput v-model:value="kbForm.name" placeholder="如：人事制度库" maxlength="64" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="kbForm.description" type="textarea" :rows="2" maxlength="300" />
        </NFormItem>
        <NFormItem label="向量模型">
          <NSelect
            v-model:value="kbForm.embeddingModelId"
            :options="embeddingOptions"
            clearable
            placeholder="不配置则使用关键词检索"
          />
        </NFormItem>
        <NFormItem label="分块大小">
          <NInputNumber v-model:value="kbForm.chunkSize" :min="200" :max="2000" :step="100" style="width: 160px" />
        </NFormItem>
        <NFormItem label="分块重叠">
          <NInputNumber v-model:value="kbForm.chunkOverlap" :min="0" :max="500" :step="20" style="width: 160px" />
        </NFormItem>
        <NFormItem label="默认 TopK">
          <NInputNumber v-model:value="kbForm.topK" :min="1" :max="10" style="width: 160px" />
        </NFormItem>
        <NFormItem label="可见范围">
          <NSelect v-model:value="kbForm.scopeType" :options="SCOPE_OPTIONS" style="width: 220px" />
        </NFormItem>
        <NFormItem v-if="kbForm.scopeType !== 'ALL'" label="范围 ID">
          <NInput v-model:value="kbForm.scopeIdsText" placeholder="多个 ID 用逗号分隔；部门/角色/员工 ID" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showKbModal = false">取消</NButton>
          <NButton type="primary" :loading="savingKb" @click="saveKb">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <DocUploadModal v-model:show="showDocModal" :kb-id="selectedKb?.id || ''" @uploaded="loadKbs" />
  </div>
</template>

<style scoped src="./index.css"></style>
