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
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayNewId,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import type {
  CultureActivity,
  CultureAssess,
  CultureForm,
  CultureMaterial,
  CultureStatus
} from '../demo/ext/grc-core-ops';

type AssessRow = CultureAssess & { id: string };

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
const assesses = ref<AssessRow[]>([]);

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
    const mergedPage = overlayPage('c01-culture', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    materials.value = overlayList('c01-culture-mat', mats || []);
    assesses.value = overlayList(
      'c01-culture-assess',
      (assess || []).map(a => ({ ...a, id: a.dept }))
    );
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

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', form: 'LECTURE' as CultureForm, time: '', remark: '' }
});

async function openDetail(item: CultureActivity): Promise<void> {
  try {
    const fetched = await grcOpsApi.culture.activityDetail(item.id);
    const [merged] = overlayList('c01-culture', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 / 状态推进 ----------------

function openEdit(item: CultureActivity): void {
  modal.editId = item.id;
  modal.form = { name: item.name, form: item.form, time: item.time, remark: item.remark };
  modal.show = true;
}

async function removeActivity(item: CultureActivity): Promise<void> {
  overlayRemove('c01-culture', item.id);
  addTrace(traceScope('grc-culture', item.id), '删除文化活动', item.name);
  toastOk('活动已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

const NEXT_STATUS: Partial<Record<CultureStatus, CultureStatus>> = { PLANNED: 'HELD', HELD: 'ENDED' };
const NEXT_LABEL: Partial<Record<CultureStatus, string>> = { PLANNED: '标记已举办', HELD: '结束活动' };

function advanceStatus(item: CultureActivity): void {
  const next = NEXT_STATUS[item.status];
  if (!next) {
    toastError('当前状态为终态，不可继续流转');
    return;
  }
  const updated: CultureActivity = { ...item, status: next };
  overlayUpsert('c01-culture', updated, true);
  addTrace(traceScope('grc-culture', item.id), '活动状态流转', `${STATUS_MAP[item.status]} → ${STATUS_MAP[next]}`);
  toastOk(`状态已更新为「${STATUS_MAP[next]}」并留痕`);
  if (detail.item?.id === item.id) detail.item = updated;
  load();
}

const exportColumns: C01Column<CultureActivity>[] = [
  { title: '编号', key: 'code' },
  { title: '活动名称', key: 'name' },
  { title: '形式', key: 'form', format: a => FORM_MAP[a.form] },
  { title: '时间', key: 'time' },
  { title: '参与人数', key: 'participants' },
  { title: '状态', key: 'status', format: a => STATUS_MAP[a.status] },
  { title: '说明', key: 'remark' }
];

async function exportActivities(): Promise<void> {
  try {
    const page = await grcOpsApi.culture.activityPage({
      form: query.form || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-culture', page.rows || []);
    const count = exportCsv(`内控文化活动台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条活动（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function updateParticipants(value: number | null): void {
  const item = detail.item;
  if (!item) return;
  if (value === null || !Number.isFinite(value) || value < 0) {
    toastError('参与人数须为不小于 0 的整数');
    return;
  }
  item.participants = Math.floor(value);
  overlayUpsert('c01-culture', item, true);
  addTrace(traceScope('grc-culture', item.id), '更新参与人数', String(item.participants));
  toastOk('参与人数已更新并留痕');
}

// ---------------- 宣传材料 CRUD ----------------

const matModal = reactive({
  show: false,
  editId: '',
  form: { name: '', type: '宣传册', dept: '内控合规部', views: 0 }
});

function openMatCreate(): void {
  matModal.editId = '';
  matModal.form = { name: '', type: '宣传册', dept: '内控合规部', views: 0 };
  matModal.show = true;
}

function openMatEdit(m: CultureMaterial): void {
  matModal.editId = m.id;
  matModal.form = { name: m.name, type: m.type, dept: m.dept, views: m.views };
  matModal.show = true;
}

function submitMat(): void {
  const f = matModal.form;
  if (!f.name.trim()) {
    toastError('请填写材料名称');
    return;
  }
  if (!f.type.trim()) {
    toastError('请填写材料类型');
    return;
  }
  if (!f.dept.trim()) {
    toastError('请填写发布部门');
    return;
  }
  if (matModal.editId) {
    const origin = materials.value.find(m => m.id === matModal.editId);
    if (!origin) {
      toastError('材料不存在或已被删除');
      return;
    }
    const updated: CultureMaterial = {
      ...origin,
      name: f.name.trim(),
      type: f.type.trim(),
      dept: f.dept.trim(),
      views: Number(f.views) || 0
    };
    overlayUpsert('c01-culture-mat', updated, true);
    addTrace(traceScope('grc-culture-material', updated.id), '编辑宣传材料', updated.name);
    toastOk('材料已更新');
  } else {
    const created: CultureMaterial = {
      id: overlayNewId('c01-mat'),
      name: f.name.trim(),
      type: f.type.trim(),
      dept: f.dept.trim(),
      views: Number(f.views) || 0
    };
    overlayUpsert('c01-culture-mat', created, false);
    addTrace(traceScope('grc-culture-material', created.id), '新增宣传材料', created.name);
    toastOk('材料已新增（演示内存态，刷新复位）');
  }
  matModal.show = false;
  load();
}

function removeMat(m: CultureMaterial): void {
  overlayRemove('c01-culture-mat', m.id);
  addTrace(traceScope('grc-culture-material', m.id), '删除宣传材料', m.name);
  toastOk('材料已删除');
  load();
}

// ---------------- 测评得分维护 ----------------

function updateAssess(a: AssessRow, value: number | null): void {
  if (value === null || !Number.isFinite(value) || value < 0 || value > 100) {
    toastError('测评得分须为 0-100 的数字');
    return;
  }
  const updated: AssessRow = { ...a, score: Math.round(value) };
  overlayUpsert('c01-culture-assess', updated, true);
  addTrace(traceScope('grc-culture-assess', a.id), '更新文化测评得分', `${a.dept} ${updated.score}分`);
  toastOk('测评得分已更新并留痕');
  load();
}

// ---------------- 登记 / 编辑活动 ----------------

function openCreate(): void {
  modal.editId = '';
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
    if (modal.editId) {
      const origin = rows.value.find(a => a.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('活动不存在或已被删除');
      const updated: CultureActivity = {
        ...origin,
        name: f.name.trim(),
        form: f.form,
        time: f.time,
        remark: f.remark.trim()
      };
      overlayUpsert('c01-culture', updated, true);
      addTrace(traceScope('grc-culture', updated.id), '编辑文化活动', updated.name);
      toastOk('活动已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcOpsApi.culture.createActivity(f);
      addTrace(traceScope('grc-culture', '*'), '登记文化活动', f.name.trim());
      toastOk('活动已登记');
    }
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
    width: 218,
    fixed: 'right' as const,
    render: (a: CultureActivity) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(a) }, () => '编辑'),
        a.status !== 'ENDED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => advanceStatus(a) },
              {
                trigger: () =>
                  h(NButton, { text: true, type: 'success', size: 'tiny' }, () => NEXT_LABEL[a.status] ?? '流转'),
                default: () => `确认将「${a.name}」状态流转为下一环节？`
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeActivity(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除活动「${a.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];

const materialColumns = [
  {
    title: '材料名称',
    key: 'name',
    minWidth: 140,
    render: (m: CultureMaterial) => h('span', { class: 'ellipsis', title: m.name }, m.name)
  },
  { title: '类型', key: 'type', width: 70 },
  { title: '部门', key: 'dept', width: 110 },
  {
    title: '浏览',
    key: 'views',
    width: 60,
    render: (m: CultureMaterial) => h('span', { class: 'num' }, String(m.views))
  },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (m: CultureMaterial) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openMatEdit(m) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeMat(m) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该宣传材料？'
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="内控文化" desc="内控合规文化建设：主题活动、宣传材料与部门文化测评得分">
    <PageAiAdvice page-key="grc/culture" />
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
      <NButton size="small" @click="exportActivities">导出 CSV</NButton>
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
              <NEmpty description="暂无符合条件的文化活动" size="small">
                <NButton size="tiny" type="primary" @click="openCreate">登记活动</NButton>
              </NEmpty>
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
          <PanelCard title="内控宣传材料">
            <template #extra>
              <span class="extra-tip">共 {{ materials.length }} 项</span>
              <NButton size="tiny" type="primary" ghost @click="openMatCreate">新增材料</NButton>
            </template>
            <NDataTable
              class="dt inner-dt"
              :columns="materialColumns"
              :data="materials"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="480"
              :row-key="(r: CultureMaterial) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无宣传材料，可点击右上角新增" size="small">
                  <NButton size="tiny" type="primary" @click="openMatCreate">新增材料</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="部门文化测评得分">
            <template #extra>
              <span class="extra-tip">满分 100，可直接改分</span>
            </template>
            <div class="assess-list">
              <div v-for="a in assesses" :key="a.id" class="assess-row">
                <div class="assess-head">
                  <span class="assess-dept">{{ a.dept }}</span>
                  <NInputNumber
                    :value="a.score"
                    size="tiny"
                    :min="0"
                    :max="100"
                    :show-button="false"
                    class="assess-input"
                    @update:value="(v: number | null) => updateAssess(a, v)"
                  />
                </div>
                <div class="bar-track">
                  <div class="bar-fill" :style="{ width: `${(a.score / maxScore) * 100}%` }" />
                </div>
              </div>
              <NEmpty v-if="!assesses.length" description="暂无测评结果" size="small" />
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
            <label>参与人数（可编辑）</label>
            <NInputNumber
              :value="detail.item.participants"
              size="small"
              :min="0"
              :show-button="false"
              style="width: 120px"
              @update:value="updateParticipants"
            />
          </div>
        </div>
        <div class="d-block">
          <label>活动说明</label>
          <p>{{ detail.item.remark || '—' }}</p>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-culture" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportActivities">导出 CSV</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm v-if="detail.item.status !== 'ENDED'" @positive-click="advanceStatus(detail.item)">
              <template #trigger>
                <NButton size="small" type="success">{{ NEXT_LABEL[detail.item.status] ?? '状态流转' }}</NButton>
              </template>
              确认流转到下一状态？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑活动 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑文化活动' : '登记文化活动'"
      style="width: 640px"
    >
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
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">
            {{ modal.editId ? '保存' : '登记' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 宣传材料新增 / 编辑 -->
    <NModal
      v-model:show="matModal.show"
      preset="card"
      :title="matModal.editId ? '编辑宣传材料' : '新增宣传材料'"
      style="width: 480px"
    >
      <div class="modal-form">
        <label>
          材料名称
          <i>*</i>
        </label>
        <NInput v-model:value="matModal.form.name" size="small" maxlength="120" />
        <label>
          材料类型
          <i>*</i>
        </label>
        <NInput v-model:value="matModal.form.type" size="small" placeholder="如：宣传册 / 视频 / 海报" />
        <label>
          发布部门
          <i>*</i>
        </label>
        <NInput v-model:value="matModal.form.dept" size="small" />
        <label>浏览次数</label>
        <NInputNumber
          v-model:value="matModal.form.views"
          size="small"
          :min="0"
          :show-button="false"
          style="width: 100%"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="matModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitMat">保存</NButton>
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
.extra-tip {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  margin-right: 8px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
.assess-input {
  width: 72px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.modal-form label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.modal-form label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
</style>
