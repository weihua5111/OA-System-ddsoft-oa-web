<script setup lang="ts">
// 20261225-chenweihua：FE-W08-05 审计机构 / 章程 / 制度。
// 机构树（审计部 / 中心 / 派出机构）；章程制度文件列表（版本、生效日期、状态）；文档详情抽屉；新版本发布 / 废止 / 登记。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CharterDoc, OrgUnit } from '../demo/ext/res-core';
import { CHARTER_STATUS_MAP } from '../demo/ext/res-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditResourceOrg' });

const loading = ref(false);
const err = ref('');
const units = ref<OrgUnit[]>([]);
const docs = ref<CharterDoc[]>([]);
const categories = ref<string[]>([]);
const categoryOptions = ref<string[]>([]);

const query = reactive({ keyword: '', category: null as string | null, status: null as string | null });

const statusOptions = [
  { label: '现行有效', value: 'CURRENT' },
  { label: '修订中', value: 'REVISING' },
  { label: '已废止', value: 'DEPRECATED' }
];

const statusTagType: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
  CURRENT: 'success',
  REVISING: 'warning',
  DEPRECATED: 'default'
};

interface FlatUnit extends OrgUnit {
  level: number;
}

function flatten(list: OrgUnit[], level: number, out: FlatUnit[]): void {
  list.forEach(u => {
    out.push({ ...u, level });
    flatten(u.children, level + 1, out);
  });
}

const flatUnits = ref<FlatUnit[]>([]);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tree, list, cats] = await Promise.all([
      resCoreApi.org.units(),
      resCoreApi.org.charters(query),
      resCoreApi.org.categories()
    ]);
    units.value = tree;
    docs.value = list;
    categories.value = cats;
    categoryOptions.value = cats;
    const flat: FlatUnit[] = [];
    flatten(tree, 0, flat);
    flatUnits.value = flat;
  } catch (e) {
    err.value = errText(e);
    docs.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  resCoreApi.org
    .charters(query)
    .then(p => (docs.value = p))
    .catch(e => toastError(e));
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as CharterDoc | null });

async function openDetail(doc: CharterDoc): Promise<void> {
  try {
    detail.item = await resCoreApi.org.charterGet(doc.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发布新版本 ----------------

const publishModal = reactive({ show: false, item: null as CharterDoc | null, note: '', saving: false });

function openPublish(doc: CharterDoc): void {
  publishModal.item = doc;
  publishModal.note = '';
  publishModal.show = true;
}

async function submitPublish(): Promise<void> {
  if (!publishModal.item) return;
  if (!publishModal.note.trim()) {
    toastError('请填写本次修订说明，便于版本留痕');
    return;
  }
  publishModal.saving = true;
  try {
    await resCoreApi.org.charterPublish(publishModal.item.id, publishModal.note);
    toastOk('新版本已发布');
    publishModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    publishModal.saving = false;
  }
}

async function deprecate(doc: CharterDoc): Promise<void> {
  try {
    await resCoreApi.org.charterDeprecate(doc.id);
    toastOk('制度已废止');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增制度 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { title: '', category: '', owner: '', summary: '' }
});

function openCreate(): void {
  createModal.form = { title: '', category: categories.value[0] || '管理制度', owner: '审计部', summary: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.title.trim()) {
    toastError('请填写制度标题');
    return;
  }
  createModal.saving = true;
  try {
    await resCoreApi.org.charterCreate(f);
    toastOk('制度已登记');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const docColumns = [
  { title: '编号', key: 'code', width: 110, render: (d: CharterDoc) => h('span', { class: 'mono' }, d.code) },
  {
    title: '文件标题',
    key: 'title',
    minWidth: 180,
    render: (d: CharterDoc) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(d) }, () => d.title)
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    render: (d: CharterDoc) => h('span', { class: 'sub-text' }, d.category)
  },
  { title: '版本', key: 'version', width: 80, render: (d: CharterDoc) => h('span', { class: 'row-total' }, d.version) },
  {
    title: '生效日期',
    key: 'effectiveDate',
    width: 110,
    render: (d: CharterDoc) => h('span', { class: 'sub-text' }, d.effectiveDate)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (d: CharterDoc) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType[d.status] }, () => CHARTER_STATUS_MAP[d.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (d: CharterDoc) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(d) }, () => '详情')
      ];
      if (d.status !== 'DEPRECATED') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openPublish(d) }, () => '发布新版')
        );
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => deprecate(d) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '废止'),
              default: () => `确认废止制度「${d.title}」？废止后不可直接编辑。`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="审计机构与制度" desc="审计组织架构、章程与管理制度文件的版本、生效状态与修订留痕">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="文件分类"
          clearable
          :options="categoryOptions.map(c => ({ label: c, value: c }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 编号 / 摘要"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记制度文件</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="cols">
      <PanelCard title="审计机构设置">
        <template #default>
          <div v-for="u in flatUnits" :key="u.id" class="unit-row" :style="{ paddingLeft: `${u.level * 16 + 8}px` }">
            <div class="unit-head">
              <span class="staff-name">{{ u.name }}</span>
              <NTag v-if="u.level === 0" size="tiny" :bordered="false" type="primary">总部</NTag>
            </div>
            <div class="sub-text">负责人：{{ u.head }}（{{ u.headTitle }}） · 编制 {{ u.memberCount }} 人</div>
            <div class="unit-desc">{{ u.desc }}</div>
          </div>
          <NEmpty v-if="!flatUnits.length" description="暂无机构设置" size="small" />
        </template>
      </PanelCard>

      <PanelCard title="章程与制度文件" :extra="`共 ${docs.length} 份`">
        <template #default>
          <NDataTable
            class="dt"
            :columns="docColumns"
            :data="docs"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(d: CharterDoc) => d.id"
          >
            <template #empty>
              <NEmpty description="暂无制度文件" size="small" />
            </template>
          </NDataTable>
        </template>
      </PanelCard>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType[detail.item.status]">
              {{ CHARTER_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.category }} · {{ detail.item.version }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>归口部门</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>生效日期</label>
            {{ detail.item.effectiveDate }}
          </div>
          <div>
            <label>当前版本</label>
            {{ detail.item.version }}
          </div>
        </div>

        <div class="d-block">
          <label>制度摘要</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>版本历史</label>
          <div class="history">
            <div v-for="v in detail.item.versions" :key="v.version" class="history-row">
              <div class="history-head">
                <span class="row-total">{{ v.version }}</span>
                <span class="sub-text">{{ v.date }} · {{ v.operator }}</span>
              </div>
              <div class="history-note">{{ v.note }}</div>
            </div>
            <NEmpty v-if="!detail.item.versions.length" description="暂无版本历史" size="small" />
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发布新版本 -->
    <NDrawer v-model:show="publishModal.show" :width="480" placement="right">
      <NDrawerContent title="发布新版本" closable>
        <div class="d-block">
          <label>制度文件</label>
          <p>{{ publishModal.item?.title }}</p>
        </div>
        <div class="d-block">
          <label>本次修订说明</label>
          <NInput
            v-model:value="publishModal.note"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明本次版本调整的主要内容"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="publishModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="publishModal.saving" @click="submitPublish">
              确认发布
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增制度 -->
    <NDrawer v-model:show="createModal.show" :width="560" placement="right">
      <NDrawerContent title="登记制度文件" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              文件标题
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.title" size="small" />
          </div>
          <div class="f-row">
            <label>分类</label>
            <NSelect
              v-model:value="createModal.form.category"
              size="small"
              :options="categories.map(c => ({ label: c, value: c }))"
            />
          </div>
          <div class="f-row">
            <label>归口部门</label>
            <NInput v-model:value="createModal.form.owner" size="small" />
          </div>
          <div class="f-row span2">
            <label>摘要说明</label>
            <NInput v-model:value="createModal.form.summary" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.unit-row {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.unit-row:last-child {
  border-bottom: 0;
}
.unit-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.unit-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.5;
}
.staff-name {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.row-total,
.dt :deep(.row-total) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block label i {
  color: var(--pv-error);
  font-style: normal;
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.history {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.history-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.history-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.history-note {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
