<script setup lang="ts">
// 20261127-chenweihua：F10 文档 tab——左目录树 + 右文档表 + 上传登记/版本链/交付物验收/评论附件
import { computed, reactive, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { CloudUploadOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmDocApi, pmMemberApi } from '@/service/api/pm';
import type { PmDocDir, PmDocument } from '@/types/api/pm';
import DocDirTree from '../components/docs/DocDirTree.vue';
import DocDirModal from '../components/docs/DocDirModal.vue';
import DocUploadModal from '../components/docs/DocUploadModal.vue';
import DocVersionModal from '../components/docs/DocVersionModal.vue';
import DocDetailDrawer from '../components/docs/DocDetailDrawer.vue';
import DocAcceptModal from '../components/docs/DocAcceptModal.vue';
import { ACCEPT_STATUS, DOC_TYPE_LABELS, downloadOss, formatSize } from '../components/docs/doc-utils';

const props = defineProps<{ projectId: string }>();

const message = useMessage();
const dialog = useDialog();

/* ---------- 目录树 ---------- */
const dirs = ref<PmDocDir[]>([]);
const treeLoading = ref(false);
const treeError = ref('');
const selectedDirId = ref<string | null>(null);

const roles = ref<{ code: string; name: string }[]>([]);

async function loadTree() {
  treeLoading.value = true;
  treeError.value = '';
  try {
    const data = await pmDocApi.dirTree(props.projectId);
    dirs.value = data ?? [];
    // 选中目录被删除后回落到全部文档
    if (selectedDirId.value && !findDir(dirs.value, selectedDirId.value)) selectedDirId.value = null;
  } catch {
    treeError.value = '目录加载失败';
  } finally {
    treeLoading.value = false;
  }
}

async function loadRoles() {
  try {
    const data = await pmMemberApi.roles(props.projectId);
    if (data) {
      roles.value = (data as { code?: string; name?: string }[])
        .filter(r => r.code)
        .map(r => ({ code: String(r.code), name: String(r.name ?? r.code) }));
    }
  } catch {
    // 全局已提示；角色列表只影响设只读下拉
  }
}

function findDir(list: PmDocDir[], id: string): PmDocDir | null {
  for (const d of list) {
    if (String(d.id) === String(id)) return d;
    const hit = d.children?.length ? findDir(d.children, id) : null;
    if (hit) return hit;
  }
  return null;
}

const selectedDir = computed(() => (selectedDirId.value ? findDir(dirs.value, selectedDirId.value) : null));

/* ---------- 文档表 ---------- */
const rows = ref<PmDocument[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const listLoading = ref(false);
const listError = ref('');

async function loadDocs() {
  listLoading.value = true;
  listError.value = '';
  try {
    const data = await pmDocApi.page({
      projectId: props.projectId,
      dirId: selectedDirId.value ?? undefined,
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    rows.value = data?.rows ?? [];
    total.value = Number(data?.total ?? 0);
  } catch {
    listError.value = '文档列表加载失败';
  } finally {
    listLoading.value = false;
  }
}

watch(
  () => props.projectId,
  v => {
    if (!v) return;
    selectedDirId.value = null;
    pageNum.value = 1;
    loadTree();
    loadRoles();
    loadDocs();
  },
  { immediate: true }
);

watch(selectedDirId, () => {
  pageNum.value = 1;
  loadDocs();
});

function onPageChange(p: number) {
  pageNum.value = p;
  loadDocs();
}

/* ---------- 目录操作 ---------- */
const dirModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'rename' | 'readonly',
  parent: null as PmDocDir | null,
  dir: null as PmDocDir | null
});

function openDirCreate(parent: PmDocDir | null) {
  dirModal.mode = 'create';
  dirModal.parent = parent;
  dirModal.dir = null;
  dirModal.show = true;
}

function openDirRename(dir: PmDocDir) {
  dirModal.mode = 'rename';
  dirModal.dir = dir;
  dirModal.parent = null;
  dirModal.show = true;
}

function openDirReadonly(dir: PmDocDir) {
  dirModal.mode = 'readonly';
  dirModal.dir = dir;
  dirModal.parent = null;
  dirModal.show = true;
}

function onDirRemove(dir: PmDocDir) {
  // 有子目录直接前端拦截提示；有文档由后端拒绝并全局提示
  if (dir.children?.length) {
    message.warning('目录下存在子目录，请先清空后再删除');
    return;
  }
  dialog.warning({
    title: '删除目录',
    content: `确定删除目录「${dir.name}」？目录内如有文档将被拒绝删除。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await pmDocApi.removeDir(dir.id);
        message.success('目录已删除');
        loadTree();
      } catch {
        // 后端拒绝（目录非空等）全局已提示
      }
    }
  });
}

/* ---------- 上传登记 / 新版本 ---------- */
const uploadShow = ref(false);
const versionShow = ref(false);
const versionDoc = ref<PmDocument | null>(null);

function openVersion(doc: PmDocument) {
  versionDoc.value = doc;
  versionShow.value = true;
}

function onDocSaved() {
  loadDocs();
}

/* ---------- 交付物验收 ---------- */
const acceptShow = ref(false);
const acceptDoc = ref<PmDocument | null>(null);

function openAccept(doc: PmDocument) {
  acceptDoc.value = doc;
  acceptShow.value = true;
}

/* ---------- 删除文档 / 详情抽屉 ---------- */
async function removeDoc(doc: PmDocument) {
  try {
    await pmDocApi.remove(doc.id);
    message.success('文档已删除');
    loadDocs();
  } catch {
    // 全局已提示
  }
}

const drawerShow = ref(false);
const drawerDocId = ref<string | null>(null);

function openDetail(doc: PmDocument) {
  drawerDocId.value = doc.id;
  drawerShow.value = true;
}

function acceptTag(status?: string) {
  return ACCEPT_STATUS[status ?? 'pending'] ?? { label: status ?? '—', type: 'default' as const };
}
</script>

<template>
  <div class="docs-tab">
    <DocDirTree
      class="docs-left"
      :dirs="dirs"
      :loading="treeLoading"
      :error="treeError"
      :selected-id="selectedDirId"
      @select="selectedDirId = $event"
      @create="openDirCreate"
      @rename="openDirRename"
      @readonly="openDirReadonly"
      @remove="onDirRemove"
      @retry="loadTree"
    />

    <div class="docs-right pv-panel">
      <div class="docs-head">
        <div class="docs-head-left">
          <span class="docs-title">{{ selectedDir?.name ?? '全部文档' }}</span>
          <span class="docs-count">共 {{ total }} 份</span>
          <NTag v-if="selectedDir?.readonlyRole" size="small" :bordered="false">
            只读角色：{{ roles.find(r => r.code === selectedDir?.readonlyRole)?.name ?? selectedDir.readonlyRole }}
          </NTag>
        </div>
        <div class="docs-actions">
          <NButton size="small" quaternary :loading="listLoading" @click="loadDocs">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
          </NButton>
          <NButton size="small" type="primary" @click="uploadShow = true">
            <template #icon>
              <NIcon><CloudUploadOutline /></NIcon>
            </template>
            上传文档
          </NButton>
        </div>
      </div>

      <NAlert v-if="listError" type="error" :bordered="false" class="docs-alert">
        {{ listError }}
        <NButton size="tiny" text type="primary" @click="loadDocs">重试</NButton>
      </NAlert>
      <NSpin v-else :show="listLoading">
        <div v-if="!rows.length && !listLoading" class="docs-empty">
          <NEmpty :description="selectedDir ? '该目录还没有文档' : '项目还没有文档'">
            <template #extra>
              <NButton size="small" type="primary" @click="uploadShow = true">上传第一份文档</NButton>
            </template>
          </NEmpty>
        </div>
        <template v-else>
          <NTable size="small" class="docs-table">
            <thead>
              <tr>
                <th>名称</th>
                <th class="col-type">类型</th>
                <th class="col-ver">当前版本</th>
                <th class="col-size">大小</th>
                <th class="col-uploader">上传者</th>
                <th class="col-accept">验收状态</th>
                <th class="col-ops">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="doc in rows" :key="doc.id" class="doc-row">
                <td>
                  <button class="doc-name" type="button" :title="doc.name" @click="openDetail(doc)">
                    {{ doc.name }}
                  </button>
                </td>
                <td>
                  <NTag size="small" :type="doc.docType === 'deliverable' ? 'info' : 'default'" :bordered="false">
                    {{ DOC_TYPE_LABELS[doc.docType ?? 'general'] ?? doc.docType }}
                  </NTag>
                </td>
                <td>v{{ doc.currentVersion ?? 1 }}</td>
                <td>{{ formatSize(doc.fileSize) }}</td>
                <td>{{ doc.uploaderName || '—' }}</td>
                <td>
                  <NTag
                    v-if="doc.docType === 'deliverable'"
                    size="small"
                    :type="acceptTag(doc.acceptanceStatus).type"
                    :bordered="false"
                  >
                    {{ acceptTag(doc.acceptanceStatus).label }}
                  </NTag>
                  <span v-else class="muted">—</span>
                </td>
                <td>
                  <div class="row-ops">
                    <NButton
                      size="tiny"
                      quaternary
                      type="primary"
                      :disabled="!doc.ossId"
                      @click="downloadOss(doc.ossId)"
                    >
                      <template #icon>
                        <NIcon><DownloadOutline /></NIcon>
                      </template>
                    </NButton>
                    <NButton size="tiny" quaternary type="primary" @click="openVersion(doc)">新版本</NButton>
                    <NButton
                      v-if="doc.docType === 'deliverable'"
                      size="tiny"
                      quaternary
                      type="warning"
                      @click="openAccept(doc)"
                    >
                      验收
                    </NButton>
                    <NPopconfirm @positive-click="removeDoc(doc)">
                      <template #trigger>
                        <NButton size="tiny" quaternary type="error">删除</NButton>
                      </template>
                      删除文档「{{ doc.name }}」及其版本记录？
                    </NPopconfirm>
                  </div>
                </td>
              </tr>
            </tbody>
          </NTable>
          <div class="docs-pager">
            <NPagination :page="pageNum" :page-size="pageSize" :item-count="total" @update:page="onPageChange" />
          </div>
        </template>
      </NSpin>
    </div>

    <DocDirModal
      v-model:show="dirModal.show"
      :mode="dirModal.mode"
      :project-id="projectId"
      :parent="dirModal.parent"
      :dir="dirModal.dir"
      :roles="roles"
      @saved="loadTree"
    />
    <DocUploadModal
      v-model:show="uploadShow"
      :project-id="projectId"
      :dir-id="selectedDirId"
      :dir-name="selectedDir?.name ?? '全部文档（根目录）'"
      @saved="onDocSaved"
    />
    <DocVersionModal v-model:show="versionShow" :doc="versionDoc" @saved="onDocSaved" />
    <DocDetailDrawer v-model:show="drawerShow" :project-id="projectId" :doc-id="drawerDocId" />
    <DocAcceptModal v-model:show="acceptShow" :doc="acceptDoc" @saved="loadDocs" />
  </div>
</template>

<style scoped>
.docs-tab {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
@media (max-width: 900px) {
  .docs-tab {
    grid-template-columns: 1fr;
  }
}
/* 20261127-chenweihua：.pv-panel 全局样式挂在 .pv-app 下（partner 壳），PM 页不在其内，
   此处按同一规范在本页 scoped 内补齐面板外观，颜色全走全局语义变量 */
.pv-panel {
  padding: 16px 20px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: var(--app-radius, 6px);
}
.docs-right {
  min-width: 0;
}
.docs-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.docs-head-left {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}
.docs-title {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.docs-count {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
}
.docs-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
}
.docs-alert {
  margin-bottom: 12px;
}
.docs-empty {
  padding: 32px 0;
}
.docs-table th {
  white-space: nowrap;
}
.col-type {
  width: 96px;
}
.col-ver {
  width: 84px;
}
.col-size {
  width: 90px;
}
.col-uploader {
  width: 110px;
}
.col-accept {
  width: 96px;
}
.col-ops {
  width: 200px;
}
.doc-row {
  height: 46px;
}
.doc-row td {
  font-size: 13px;
  color: var(--text-2);
}
.doc-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 13px;
  color: rgb(var(--primary-color));
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
}
.doc-name:hover {
  text-decoration: underline;
}
.muted {
  color: var(--text-4);
}
.row-ops {
  display: flex;
  gap: 2px;
  align-items: center;
}
.docs-pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
