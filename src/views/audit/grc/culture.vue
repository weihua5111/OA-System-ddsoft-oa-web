<script setup lang="ts">
// 20261225-chenweihua：FE-W30-11 内控文化。
// 文化活动列表（形式 / 时间 / 参与人数 / 状态；形式 + 关键词筛选 + 分页）+ 内控宣传材料列表 +
// 文化测评结果（部门得分条）+ 详情抽屉 + 登记活动弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import type {
  CultureActivity,
  CultureAssess,
  CultureForm,
  CultureMaterial,
  CultureStatus
} from '../demo/ext/grc-core-ops';

defineOptions({ name: 'AuditGrcCulture' });

const FORM_MAP: Record<CultureForm, string> = {
  LECTURE: '宣讲会',
  EXHIBITION: '展览',
  COMPETITION: '竞赛评选',
  WORKSHOP: '工作坊'
};
const FORM_OPTIONS = (Object.keys(FORM_MAP) as CultureForm[]).map(k => ({ label: FORM_MAP[k], value: k }));
const STATUS_MAP: Record<CultureStatus, string> = {
  PLANNED: '已计划',
  HELD: '已举办',
  ENDED: '已结束'
};
const STATUS_TAG: Record<CultureStatus, 'default' | 'success' | 'info'> = {
  PLANNED: 'default',
  HELD: 'success',
  ENDED: 'info'
};

const loading = ref(false);
const err = ref('');
const rows = ref<CultureActivity[]>([]);
const total = ref(0);
const materials = ref<CultureMaterial[]>([]);
const assesses = ref<CultureAssess[]>([]);

const query = reactive({ form: null as CultureForm | null, keyword: '', pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});
const maxScore = computed(() => Math.max(60, ...assesses.value.map(a => a.score)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, mats, assess] = await Promise.all([
      grcOpsApi.culture.activityPage({
        form: query.form || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcOpsApi.culture.materials(),
      grcOpsApi.culture.assess()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    materials.value = mats || [];
    assesses.value = assess || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.form = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as CultureActivity | null });

async function openDetail(item: CultureActivity): Promise<void> {
  try {
    detail.item = await grcOpsApi.culture.activityDetail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记活动 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', form: 'LECTURE' as CultureForm, time: '', remark: '' }
});

function openCreate(): void {
  modal.form = { name: '', form: 'LECTURE', time: dayjs().format('YYYY-MM-DD HH:mm'), remark: '' };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写活动名称');
    return;
  }
  if (!f.time || !dayjs(f.time).isValid()) {
    toastError('请选择有效的活动时间');
    return;
  }
  modal.saving = true;
  try {
    await grcOpsApi.culture.createActivity(f);
    toastOk('活动已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const activityColumns = [
  { title: '编号', key: 'code', width: 110, render: (a: CultureActivity) => h('span', { class: 'mono' }, a.code) },
  {
    title: '活动名称',
    key: 'name',
    minWidth: 180,
    render: (a: CultureActivity) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(a) }, () => a.name)
  },
  { title: '形式', key: 'form', width: 110, render: (a: CultureActivity) => FORM_MAP[a.form] },
  { title: '时间', key: 'time', width: 150, render: (a: CultureActivity) => h('span', { class: 'muted' }, a.time) },
  {
    title: '参与人数',
    key: 'participants',
    width: 90,
    render: (a: CultureActivity) => h('span', { class: 'num' }, String(a.participants))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (a: CultureActivity) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_TAG[a.status] }, () => STATUS_MAP[a.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (a: CultureActivity) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情')
  }
];

const materialColumns = [
  {
    title: '材料名称',
    key: 'name',
    minWidth: 160,
    render: (m: CultureMaterial) => h('span', { class: 'ellipsis', title: m.name }, m.name)
  },
  { title: '类型', key: 'type', width: 70 },
  {
    title: '浏览',
    key: 'views',
    width: 80,
    render: (m: CultureMaterial) => h('span', { class: 'num' }, String(m.views))
  }
];
</script>

<template>
  <AuditPage title="内控文化" desc="内控合规文化建设：主题活动、宣传材料与部门文化测评得分">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.form"
          size="small"
          placeholder="活动形式"
          clearable
          :options="FORM_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 活动名称"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记活动</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="two-col">
        <PanelCard title="文化活动" :extra="rangeText">
          <NDataTable
            class="dt"
            :columns="activityColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: CultureActivity) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无文化活动" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">{{ rangeText }}</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </PanelCard>

        <div class="side">
          <PanelCard title="内控宣传材料" :extra="`共 ${materials.length} 项`">
            <NDataTable
              class="dt inner-dt"
              :columns="materialColumns"
              :data="materials"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="320"
              :row-key="(r: CultureMaterial) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无宣传材料" size="small" />
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="部门文化测评得分" extra="满分 100">
            <div class="assess-list">
              <div v-for="a in assesses" :key="a.dept" class="assess-row">
                <div class="assess-head">
                  <span class="assess-dept">{{ a.dept }}</span>
                  <span class="assess-score">{{ a.score }}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" :style="{ width: `${(a.score / maxScore) * 100}%` }" />
                </div>
              </div>
              <div v-if="!assesses.length"><NEmpty description="暂无测评结果" size="small" /></div>
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="520" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ FORM_MAP[detail.item.form] }}</NTag>
            <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.time }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>编号</label>
            {{ detail.item.code }}
          </div>
          <div>
            <label>参与人数</label>
            {{ detail.item.participants }}
          </div>
        </div>
        <div class="d-block">
          <label>活动说明</label>
          <p>{{ detail.item.remark }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记活动 -->
    <NModal v-model:show="modal.show" preset="card" title="登记文化活动" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            活动名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>活动形式</label>
          <NSelect v-model:value="modal.form.form" size="small" :options="FORM_OPTIONS" />
        </div>
        <div class="f-row">
          <label>活动时间</label>
          <NDatePicker
            v-model:formatted-value="modal.form.time"
            type="datetime"
            value-format="yyyy-MM-dd HH:mm"
            size="small"
            clearable
            placeholder="请选择活动时间"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>活动说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.two-col {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(320px, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side > .pc {
  flex: 1 1 0;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.inner-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.inner-tbl th {
  padding: 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  white-space: nowrap;
}
.inner-tbl td {
  padding: 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
}
.ellipsis {
  max-width: 180px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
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
.assess-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.assess-row {
  min-width: 0;
}
.assess-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
  font-size: 12px;
}
.assess-dept {
  color: var(--pv-text);
}
.assess-score {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
