<script setup lang="ts">
// 20261225-chenweihua：FE-W22-04 外部专家库。
// 专家列表（领域 / 可用状态 + 关键词筛选分页）；详情抽屉含履历、擅长方向与评价；邀请专家弹窗；可用 / 暂停切换。
// 数据出口：talentCoreApi.expert。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { EXPERT_STATUS_MAP } from '../demo/ext/talent-core';
import type { Expert, ExpertStatus } from '../demo/ext/talent-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'TalentExpert' });

const loading = ref(false);
const err = ref('');
const rows = ref<Expert[]>([]);
const total = ref(0);
const fields = ref<string[]>([]);

const query = reactive({
  field: null as string | null,
  available: null as ExpertStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const fieldOptions = computed(() => fields.value.map(f => ({ label: f, value: f })));
const statusOptions = [
  { label: '可邀约', value: 'AVAILABLE' },
  { label: '已暂停', value: 'PAUSED' }
];

function statusTagType(status: ExpertStatus): 'success' | 'default' {
  return status === 'AVAILABLE' ? 'success' : 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentCoreApi.expert.page({
      field: query.field,
      available: query.available,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadFields(): Promise<void> {
  try {
    fields.value = await talentCoreApi.expert.fields();
  } catch {
    fields.value = [];
  }
}

onMounted(async () => {
  await loadFields();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.field = null;
  query.available = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Expert | null });

async function openDetail(item: Expert): Promise<void> {
  try {
    detail.item = await talentCoreApi.expert.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function toggle(item: Expert): Promise<void> {
  try {
    await talentCoreApi.expert.toggle(item.id);
    toastOk(item.available === 'AVAILABLE' ? '已暂停邀约' : '已恢复可邀约');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 邀请 / 新增专家 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', field: '', org: '', title: '' }
});

function openInvite(): void {
  modal.form = { name: '', field: '', org: '', title: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写专家姓名');
    return;
  }
  if (!modal.form.field.trim()) {
    toastError('请填写专业领域');
    return;
  }
  modal.saving = true;
  try {
    await talentCoreApi.expert.invite(modal.form);
    toastOk('专家已登记入库');
    modal.show = false;
    await Promise.all([loadFields(), load()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (e: Expert) => h('span', { class: 'mono' }, e.code) },
  {
    title: '姓名',
    key: 'name',
    width: 110,
    render: (e: Expert) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(e) }, () => e.name)
  },
  { title: '专业领域', key: 'field', minWidth: 140 },
  { title: '单位 / 机构', key: 'org', minWidth: 160 },
  { title: '职称 / 职务', key: 'title', minWidth: 140 },
  {
    title: '状态',
    key: 'available',
    width: 100,
    render: (e: Expert) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(e.available) }, () => EXPERT_STATUS_MAP[e.available])
  },
  {
    title: '参与项目',
    key: 'projects',
    width: 100,
    render: (e: Expert) => h('span', { class: 'num' }, String(e.projects))
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (e: Expert) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(e) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggle(e) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                e.available === 'AVAILABLE' ? '暂停' : '恢复'
              ),
            default: () =>
              e.available === 'AVAILABLE'
                ? `确认暂停专家「${e.name}」的邀约？暂停后不出现在可邀约名单。`
                : `确认恢复专家「${e.name}」的可邀约状态？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="外部专家库" desc="审计条线可邀约的外部行业专家、专业领域、任职机构、参与项目记录与历史评价">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.field"
          size="small"
          placeholder="专业领域"
          clearable
          :options="fieldOptions"
          style="width: 190px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.available"
          size="small"
          placeholder="可用状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 机构 / 职称 / 擅长"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openInvite">邀请专家</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(e: Expert) => e.id"
        >
          <template #empty>
            <NEmpty description="暂无外部专家" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.code }}</span>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.available)">
              {{ EXPERT_STATUS_MAP[detail.item.available] }}
            </NTag>
            <span>{{ detail.item.field }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>单位 / 机构</label>
            {{ detail.item.org }}
          </div>
          <div>
            <label>职称 / 职务</label>
            {{ detail.item.title }}
          </div>
          <div>
            <label>参与项目</label>
            {{ detail.item.projects }} 项
          </div>
        </div>

        <div class="d-block">
          <label>履历简介</label>
          <p class="text">{{ detail.item.resume }}</p>
        </div>

        <div class="d-block">
          <label>擅长方向</label>
          <div v-if="detail.item.skills.length" class="skill-list">
            <NTag v-for="s in detail.item.skills" :key="s" size="small" :bordered="false" type="info">{{ s }}</NTag>
          </div>
          <div v-else><NEmpty description="暂无登记擅长方向" size="small" /></div>
        </div>

        <div class="d-block">
          <label>历史评价</label>
          <div v-if="detail.item.reviews.length" class="review-list">
            <div v-for="(r, i) in detail.item.reviews" :key="i" class="review-row">
              <div class="review-head">
                <span>{{ r.person }}</span>
                <span class="score">评分 {{ r.score }} / 5</span>
              </div>
              <div class="review-text">{{ r.text }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无历史评价" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 邀请专家弹窗 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent title="邀请 / 登记专家" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="专家姓名" />
          </div>
          <div class="f-row">
            <label>
              专业领域
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.field" size="small" placeholder="如：财务审计与舞弊调查" />
          </div>
          <div class="f-row">
            <label>单位 / 机构</label>
            <NInput v-model:value="modal.form.org" size="small" placeholder="如：外部会计师事务所" />
          </div>
          <div class="f-row">
            <label>职称 / 职务</label>
            <NInput v-model:value="modal.form.title" size="small" placeholder="如：合伙人 / 注册会计师" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  text-align: right;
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
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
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
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.text {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.skill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.review-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.review-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text);
}
.score {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.review-text {
  margin-top: 4px;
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
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
