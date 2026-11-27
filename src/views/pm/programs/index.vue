<script setup lang="ts">
// 20261127-chenweihua：项目组合——左树右详情；组合 KPI 聚合（加权进度/预算/项目数/RAG）+ 子项目表 + 组合 CRUD
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmProgramApi } from '@/service/api/pm';
import type { PmProgram } from '@/types/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import { pmData } from '../projects/components/pm-data';
import ProjectHealthModal from '../projects/components/ProjectHealthModal.vue';
import ProgramFormModal from './components/ProgramFormModal.vue';
import ProgramOverviewPanel from './components/ProgramOverviewPanel.vue';
import type { ProgramOverview } from './components/program-meta';

defineOptions({ name: 'PmPrograms' });

const message = useMessage();

const programs = ref<PmProgram[]>([]);
const treeLoading = ref(false);
const treeError = ref(false);
const selectedKeys = ref<string[]>([]);
const selectedId = computed(() => selectedKeys.value[0] || null);

const detail = ref<PmProgram | null>(null);
const detailLoading = ref(false);
const detailError = ref(false);
const overview = ref<ProgramOverview | null>(null);
const overviewLoading = ref(false);
const overviewError = ref(false);

function toTreeOptions(list: PmProgram[]): TreeOption[] {
  return list.map(p => ({
    key: String(p.id),
    // 20261127-chenweihua：节点名后带项目数（含子组合，后端树接口已算好），如「基础设施与安全项目集(3)」；
    // 0 个项目的组合不加括号，避免满屏 (0) 噪声
    label: p.projectCount ? `${p.name}(${p.projectCount})` : p.name,
    children: p.children?.length ? toTreeOptions(p.children) : undefined
  }));
}
const treeOptions = computed(() => toTreeOptions(programs.value));

function existsInTree(list: PmProgram[], id: string): boolean {
  return list.some(p => String(p.id) === String(id) || (p.children?.length ? existsInTree(p.children, id) : false));
}

async function loadTree(keepSelection = true) {
  treeLoading.value = true;
  treeError.value = false;
  try {
    const list = await pmData<PmProgram[]>(pmProgramApi.tree());
    if (list) {
      programs.value = list;
      const stillExists = selectedId.value ? existsInTree(list, selectedId.value) : false;
      if (!keepSelection || !stillExists) {
        selectedKeys.value = list.length ? [String(list[0].id)] : [];
      }
      if (selectedId.value) loadDetail(selectedId.value);
      else detail.value = null;
    } else {
      treeError.value = true;
    }
  } finally {
    treeLoading.value = false;
  }
}

async function loadDetail(id: string) {
  detailLoading.value = true;
  detailError.value = false;
  overview.value = null;
  try {
    detail.value = await pmData<PmProgram>(pmProgramApi.detail(id));
    detailError.value = !detail.value;
  } finally {
    detailLoading.value = false;
  }
  loadOverview(id);
}

async function loadOverview(id: string) {
  overviewLoading.value = true;
  overviewError.value = false;
  try {
    overview.value = await pmData<ProgramOverview>(pmProgramApi.overview(id));
    overviewError.value = !overview.value;
  } finally {
    overviewLoading.value = false;
  }
}

function onSelect(keys: Array<string | number>) {
  selectedKeys.value = keys.map(String);
  if (selectedId.value) loadDetail(selectedId.value);
}

onMounted(() => loadTree(false));

/* 组合 CRUD */

const formShow = ref(false);
const formProgram = ref<PmProgram | null>(null);
const formParentId = ref<string | null>(null);
const formParentName = ref('');

function openCreate() {
  formProgram.value = null;
  formParentId.value = null;
  formParentName.value = '';
  formShow.value = true;
}

function openCreateChild() {
  if (!detail.value) return;
  formProgram.value = null;
  formParentId.value = detail.value.id;
  formParentName.value = detail.value.name;
  formShow.value = true;
}

function openEdit() {
  formProgram.value = detail.value;
  formParentId.value = null;
  formParentName.value = '';
  formShow.value = true;
}

async function onSaved() {
  await loadTree();
}

async function removeProgram() {
  if (!selectedId.value) return;
  const ok = await pmData(pmProgramApi.remove(selectedId.value));
  if (ok !== null) {
    message.success('组合已删除');
    selectedKeys.value = [];
    detail.value = null;
    await loadTree(false);
  }
}

/* 健康度明细 */

const healthShow = ref(false);
const healthId = ref<string | null>(null);
const healthName = computed(() => overview.value?.projects?.find(p => String(p.id) === String(healthId.value))?.name);

function openHealth(id: string) {
  healthId.value = id;
  healthShow.value = true;
}
</script>

<template>
  <PvPage title="项目组合" desc="树形组合（≤3 层）聚合子项目：加权进度 / 预算 / RAG 分布">
    <template #actions>
      <NButton type="primary" @click="openCreate">
        <template #icon>
          <NIcon><AddOutline /></NIcon>
        </template>
        新建组合
      </NButton>
    </template>

    <div class="programs-layout">
      <aside class="pv-panel tree-panel">
        <div class="tree-head">
          <span class="tree-title">组合树</span>
          <NButton quaternary circle size="small" title="刷新" @click="loadTree()">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
          </NButton>
        </div>
        <NSpin :show="treeLoading">
          <div class="tree-body">
            <NResult v-if="treeError" status="error" title="加载失败" size="small">
              <template #footer>
                <NButton size="small" @click="loadTree()">重试</NButton>
              </template>
            </NResult>
            <NEmpty v-else-if="!programs.length && !treeLoading" description="暂无组合">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新建组合</NButton>
              </template>
            </NEmpty>
            <NTree
              v-else
              :data="treeOptions"
              :selected-keys="selectedKeys"
              block-line
              default-expand-all
              @update:selected-keys="onSelect"
            />
          </div>
        </NSpin>
      </aside>

      <section class="detail-area">
        <div v-if="!selectedId" class="pv-panel detail-empty">
          <NEmpty description="选择左侧组合查看聚合概览" />
        </div>
        <NSpin v-else-if="detailLoading" :show="true" class="detail-spin" />
        <div v-else-if="detailError" class="pv-panel">
          <NResult status="error" title="组合详情加载失败" size="small">
            <template #footer>
              <NButton size="small" @click="selectedId && loadDetail(selectedId)">重试</NButton>
            </template>
          </NResult>
        </div>
        <ProgramOverviewPanel
          v-else-if="detail"
          :program="detail"
          :overview="overview"
          :loading="overviewLoading"
          :error="overviewError"
          @edit="openEdit"
          @add-child="openCreateChild"
          @remove="removeProgram"
          @retry="selectedId && loadOverview(selectedId)"
          @health="openHealth"
        />
      </section>
    </div>

    <ProgramFormModal
      v-model:show="formShow"
      :program="formProgram"
      :parent-id="formParentId"
      :parent-name="formParentName"
      @saved="onSaved"
    />
    <ProjectHealthModal v-model:show="healthShow" :project-id="healthId" :project-name="healthName" />
  </PvPage>
</template>

<style scoped>
.pv-panel {
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
  padding: 16px 20px;
  min-width: 0;
}
/*
  20261127-chenweihua：左树右详情等高到底。
  原来 grid + align-items:start，两列各按自身内容高，短的那列底部留空、卡片底部参差。
  改成 flex 行：.programs-layout 吃满页面主体（flex:1），默认 stretch 让两列同高，
  detail 一侧内容变长时整行一起变长，树面板跟着等高，不会出现半截卡片。
*/
.programs-layout {
  display: flex;
  gap: 16px;
  flex: 1 1 auto;
  min-height: 0;
}
.tree-panel {
  flex: 0 0 280px;
  padding: 12px 12px 16px;
}
.tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 10px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 10px;
}
.tree-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.tree-body {
  min-height: 160px;
}
.detail-area {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 详情面板跟着列高走，与左侧树面板上下沿对齐 */
.detail-area > .pv-panel {
  flex: 1 1 auto;
  min-height: 0;
}
.detail-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}
.detail-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
@media (max-width: 900px) {
  .programs-layout {
    flex-direction: column;
  }
  .tree-panel {
    flex: 0 0 auto;
  }
}
</style>
