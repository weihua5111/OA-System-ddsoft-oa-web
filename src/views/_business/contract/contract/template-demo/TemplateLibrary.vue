<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NTab,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { createTemplate, deleteTemplate, getTemplateById, getTemplateCategories, getTemplateList } from '../demo/api';
import { RISK_LEVEL_MAP } from '../demo/constants';
import PageBar from '../demo/PageBar.vue';
import type { ContractTemplate } from '../demo/types';

const router = useRouter();
const message = useMessage();

const keyword = ref('');
const category = ref('');
const categories = ref<string[]>([]);
const list = ref<ContractTemplate[]>([]);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const r = await getTemplateList({
      page: 1,
      pageSize: 200,
      keyword: keyword.value || undefined,
      category: category.value || undefined
    });
    list.value = r.list;
  } finally {
    loading.value = false;
  }
}
async function loadCats() {
  categories.value = await getTemplateCategories();
}
function search() {
  load();
}
onMounted(() => {
  load();
  loadCats();
});

/* ------------------------------ 预览 ------------------------------ */
const showPreview = ref(false);
const preview = ref<ContractTemplate | null>(null);
async function openPreview(row: ContractTemplate) {
  preview.value = (await getTemplateById(row.id)) ?? row;
  showPreview.value = true;
}
function useTemplate(row: ContractTemplate) {
  // 20261204-chenweihua：留在外壳内新建，templateId 由起草页消费
  // （ContractCreate.vue 会按模板类别预填合同类型、带入结算条款与关键条款）。
  router.push({ path: '/oa/contract/homes/add', query: { type: 'add', templateId: row.id } });
}

/* ------------------------------ 新增 ------------------------------ */
const showCreate = ref(false);
const tplForm = ref({ name: '', category: '销售合同', riskLevel: 'medium', description: '', sectionsText: '' });

async function create() {
  const f = tplForm.value;
  if (!f.name.trim()) {
    message.warning('请填写模板名称');
    return;
  }
  const sections = f.sectionsText
    .split(/\n{2,}/)
    .map((block: string, i: number) => ({
      title: `第 ${i + 1} 节`,
      content: block.trim()
    }))
    .filter(s => s.content);
  await createTemplate({
    name: f.name,
    category: f.category,
    riskLevel: f.riskLevel as ContractTemplate['riskLevel'],
    description: f.description,
    sections: sections.length ? sections : [{ title: '正文', content: '（待补充条款内容）' }]
  });
  message.success('模板已创建');
  showCreate.value = false;
  load();
  loadCats();
}

async function remove(row: ContractTemplate) {
  const ok = await deleteTemplate(row.id);
  if (ok) {
    message.success('模板已删除');
    load();
    loadCats();
  }
}

const filtered = computed(() => list.value);
const categoryCount = computed(() => {
  const m = new Map<string, number>();
  list.value.forEach(t => m.set(t.category, (m.get(t.category) ?? 0) + 1));
  return m;
});

function handleAction(k: string) {
  if (k === 'create') showCreate.value = true;
  else {
    load();
    loadCats();
  }
}
</script>

<template>
  <div class="ct-demo-page">
    <PageBar kicker="CONTRACT TEMPLATE" title="合同模板库" subtitle="按业务线沉淀的标准条款与文本模板，起草时一键套用">
      <NButton size="small" @click="handleAction('refresh')">刷新</NButton>
      <NButton size="small" type="primary" @click="handleAction('create')">新建模板</NButton>
    </PageBar>

    <NAlert type="info" :show-icon="false" class="mb-4">
      <span class="text-13px text-gray-600">
        模板由法务与业务部门共同维护，套用后将自动带入对应条款语料；审批流程不在本演示范围内，模板发布即时生效。
      </span>
    </NAlert>

    <div class="mb-3 flex flex-wrap items-center gap-2">
      <NTabs v-model:value="category" type="segment" size="small" class="shrink-0" @update:value="search">
        <NTab name="">全部（{{ list.length }}）</NTab>
        <NTab v-for="c in categories" :key="c" :name="c">{{ c }}（{{ categoryCount.get(c) ?? 0 }}）</NTab>
      </NTabs>
      <!--
 20261204-chenweihua：分类页签占满一行后，搜索框和「查询」会被 flex-wrap 拆到两行，
           且按钮单独落在最左边。收成一个 ml-auto 的整组，换行时也贴右对齐。 
-->
      <div class="ml-auto flex items-center gap-2">
        <NInput
          v-model:value="keyword"
          placeholder="模板名称/描述"
          clearable
          class="!w-44"
          size="small"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
      </div>
    </div>

    <NGrid :cols="24" :x-gap="14" :y-gap="14" responsive="screen" item-responsive>
      <NGridItem v-for="t in filtered" :key="t.id" span="24 m:12 l:8">
        <NCard size="small" :bordered="true" class="h-full">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="truncate text-14px font-semibold">{{ t.name }}</div>
              <div class="mt-0.5 text-12px text-gray-500">
                {{ t.category }} · 使用 {{ t.useCount }} 次 · 更新 {{ t.updatedAt }}
              </div>
            </div>
            <NTag
              size="small"
              :type="({ low: 'success', medium: 'warning', high: 'error' } as const)[t.riskLevel]"
              :bordered="false"
            >
              {{ RISK_LEVEL_MAP[t.riskLevel].label }}
            </NTag>
          </div>
          <div class="mt-2 h-10 overflow-hidden text-13px text-gray-600 leading-5">{{ t.description }}</div>
          <NDivider class="!mb-3 !mt-2" />
          <div class="flex items-center justify-between">
            <NButton size="small" text type="primary" @click="openPreview(t)">预览条款</NButton>
            <div class="flex items-center gap-2">
              <NButton size="tiny" type="primary" secondary @click="useTemplate(t)">套用起草</NButton>
              <NPopconfirm @positive-click="remove(t)">
                <template #trigger>
                  <NButton size="tiny" quaternary type="error">删除</NButton>
                </template>
                删除后不可恢复，确定删除「{{ t.name }}」？
              </NPopconfirm>
            </div>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>
    <NEmpty v-if="!loading && !filtered.length" description="暂无匹配模板" class="py-12" />

    <!-- 预览抽屉 -->
    <NDrawer v-model:show="showPreview" :width="560">
      <NDrawerContent :title="preview?.name ?? '模板预览'" closable>
        <template v-if="preview">
          <div class="mb-3 text-13px text-gray-500">
            {{ preview.category }} · {{ RISK_LEVEL_MAP[preview.riskLevel].label }} · 更新于 {{ preview.updatedAt }}
          </div>
          <div v-if="preview.description" class="mb-3 text-13px text-gray-600">{{ preview.description }}</div>
          <NEmpty v-if="!preview.sections.length" description="模板暂无条款" />
          <NCollapse v-else accordion>
            <NCollapseItem v-for="(s, i) in preview.sections" :key="i" :title="s.title" :name="String(i)">
              <div class="whitespace-pre-wrap text-13px text-gray-700">{{ s.content }}</div>
            </NCollapseItem>
          </NCollapse>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建模板弹窗 -->
    <NModal v-model:show="showCreate" preset="card" title="新建合同模板" style="width: 640px">
      <NForm label-placement="top">
        <NFormItem label="模板名称" required>
          <NInput v-model:value="tplForm.name" placeholder="如：软件销售与服务合同模板" />
        </NFormItem>
        <div class="grid grid-cols-2 gap-x-4">
          <NFormItem label="分类">
            <NSelect
              v-model:value="tplForm.category"
              :options="[...categories.map(c => ({ label: c, value: c })), { label: '通用', value: '通用' }]"
              tag
              filterable
            />
          </NFormItem>
          <NFormItem label="风险等级">
            <NSelect
              v-model:value="tplForm.riskLevel"
              :options="Object.entries(RISK_LEVEL_MAP).map(([v, m]) => ({ label: m.label, value: v }))"
            />
          </NFormItem>
        </div>
        <NFormItem label="模板说明">
          <NInput v-model:value="tplForm.description" type="textarea" :rows="2" placeholder="适用范围与使用说明" />
        </NFormItem>
        <NFormItem label="条款正文">
          <NInput
            v-model:value="tplForm.sectionsText"
            type="textarea"
            :rows="6"
            placeholder="按空行分段，每段作为一个条款小节"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="create">创建</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
