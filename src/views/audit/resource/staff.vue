<script setup lang="ts">
// 20261225-chenweihua：FE-W08-01 审计人员库。
// 统计卡（总人数 / 持证人数 / 证书临期 / 已过期）；专业标签 / 职称 / 持证状态 + 关键词筛选 + 分页；
// 人员表（编号、姓名、部门、专业标签、证书与到期日、可投入率、状态）；详情抽屉；新增 / 编辑弹窗；证书 ≤90 天红色提示。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { Staff, StaffStatus } from '../demo/ext/res-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number/date 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number|date" 完全一致。
const numberInputType = 'number' as string as 'text';
const dateInputType = 'date' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'AuditResourceStaff' });

const loading = ref(false);
const err = ref('');
const rows = ref<Staff[]>([]);
const total = ref(0);
const tagOptions = ref<string[]>([]);
const titleOptions = ref<string[]>([]);
const stats = reactive({ total: 0, holder: 0, nearExpiry: 0, expired: 0 });

const query = reactive({
  keyword: '',
  tag: null as string | null,
  title: null as string | null,
  certStatus: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const certStatusOptions = [
  { label: '证书有效', value: 'HOLDER' },
  { label: '临期 ≤90 天', value: 'NEAR_EXPIRY' },
  { label: '已过期', value: 'EXPIRED' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const statusMap: Record<StaffStatus, { label: string; type: 'default' | 'info' | 'warning' }> = {
  ON_POST: { label: '在岗', type: 'info' },
  LEAVE: { label: '请假', type: 'warning' },
  OFF_POST: { label: '离岗', type: 'default' }
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, stat, tags, titles] = await Promise.all([
      resCoreApi.staff.page(query),
      resCoreApi.staff.stats(),
      resCoreApi.staff.tags(),
      resCoreApi.staff.titles()
    ]);
    rows.value = page.rows;
    total.value = page.total;
    Object.assign(stats, stat);
    tagOptions.value = tags;
    titleOptions.value = titles;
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
  query.keyword = '';
  query.tag = null;
  query.title = null;
  query.certStatus = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Staff | null });

async function openDetail(item: Staff): Promise<void> {
  try {
    detail.item = await resCoreApi.staff.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    dept: '',
    title: '',
    tags: '',
    certName: '',
    certNo: '',
    certExpiry: '',
    availableRate: 60,
    remark: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    dept: '审计一部',
    title: '助理审计师',
    tags: '',
    certName: '',
    certNo: '',
    certExpiry: dayjs().add(3, 'year').format('YYYY-MM-DD'),
    availableRate: 60,
    remark: ''
  };
  modal.show = true;
}

function openEdit(item: Staff): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    dept: item.dept,
    title: item.title,
    tags: item.tags.join('、'),
    certName: item.certName,
    certNo: item.certNo,
    certExpiry: item.certExpiry,
    availableRate: item.availableRate,
    remark: item.remark
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写姓名');
    return;
  }
  const rate = Number(f.availableRate);
  if (Number.isNaN(rate) || rate < 0 || rate > 100) {
    toastError('可投入率必须为 0-100 的数字');
    return;
  }
  if (f.certExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(f.certExpiry)) {
    toastError('证书到期日格式不正确，请通过日期选择器填写');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await resCoreApi.staff.create(f);
      toastOk('人员已登记');
    } else {
      await resCoreApi.staff.update(modal.id, f);
      toastOk('人员信息已保存');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (item: Staff) => h('span', { class: 'mono' }, item.code) },
  {
    title: '姓名',
    key: 'name',
    width: 90,
    render: (item: Staff) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  { title: '部门', key: 'dept', width: 130 },
  {
    title: '专业标签',
    key: 'tags',
    minWidth: 160,
    render: (item: Staff) =>
      h(
        'div',
        { class: 'tag-list' },
        item.tags.map(t => h(NTag, { key: t, size: 'tiny', bordered: false, type: 'info' }, () => t))
      )
  },
  {
    title: '证书与到期日',
    key: 'cert',
    minWidth: 200,
    render: (item: Staff) =>
      h('div', {}, [
        h('div', { class: 'cert-name' }, item.certName || '暂无证书'),
        h('div', { class: 'sub-text', title: item.certNo }, [
          item.certNo ? h('span', {}, `${item.certNo} ·`) : null,
          `到期 ${item.certExpiry}`
        ])
      ])
  },
  {
    title: '可投入率',
    key: 'availableRate',
    width: 150,
    render: (item: Staff) =>
      h('div', { class: 'rate' }, [
        h('div', { class: 'rate-track' }, [
          h('div', { class: 'rate-fill', style: { width: `${item.availableRate}%` } })
        ]),
        h('span', { class: 'rate-num' }, `${item.availableRate}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Staff) =>
      h(NTag, { size: 'small', bordered: false, type: statusMap[item.status].type }, () => statusMap[item.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (item: Staff) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑')
      ])
  }
];
</script>

<template>
  <AuditPage title="审计人员库" desc="审计人员名册、专业资质、证书有效期与可投入率，证书 90 天内到期红色预警">
    <PageAiAdvice page-key="resource/staff" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.tag"
          size="small"
          placeholder="专业标签"
          clearable
          :options="tagOptions.map(t => ({ label: t, value: t }))"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.title"
          size="small"
          placeholder="职称"
          clearable
          :options="titleOptions.map(t => ({ label: t, value: t }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.certStatus"
          size="small"
          placeholder="持证状态"
          clearable
          :options="certStatusOptions"
          style="width: 150px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 编号 / 部门 / 证书"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增人员</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">审计人员总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.holder }}</span>
        <span class="stat-label">持证有效</span>
      </div>
      <div class="stat-card">
        <span class="stat-num warn">{{ stats.nearExpiry }}</span>
        <span class="stat-label">证书临期 ≤90 天</span>
      </div>
      <div class="stat-card">
        <span class="stat-num err">{{ stats.expired }}</span>
        <span class="stat-label">证书已过期</span>
      </div>
    </div>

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
          :row-key="(item: Staff) => item.id"
        >
          <template #empty>
            <NEmpty description="暂无人员记录" size="small" />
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
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusMap[detail.item.status].type">
              {{ statusMap[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.dept }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>职称</label>
            {{ detail.item.title }}
          </div>
          <div>
            <label>入职日期</label>
            {{ detail.item.hireDate }}
          </div>
          <div>
            <label>可投入率</label>
            {{ detail.item.availableRate }}%
          </div>
        </div>

        <div class="d-block">
          <label>专业标签</label>
          <div class="tag-list">
            <NTag v-for="t in detail.item.tags" :key="t" size="small" :bordered="false" type="info">{{ t }}</NTag>
            <NEmpty v-if="!detail.item.tags.length" description="暂无标签" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>执业证书</label>
          <div class="cert-name">{{ detail.item.certName || '暂无证书' }}</div>
          <div class="sub-text">
            <span v-if="detail.item.certNo">证书编号 {{ detail.item.certNo }} ·</span>
            到期日 {{ detail.item.certExpiry }}
          </div>
        </div>

        <div class="d-block">
          <label>当前参与项目</label>
          <div class="tag-list">
            <NTag v-for="p in detail.item.currentProjects" :key="p" size="small" :bordered="false" type="warning">
              {{ p }}
            </NTag>
            <NEmpty v-if="!detail.item.currentProjects.length" description="暂无在跟项目" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent :title="modal.mode === 'create' ? '新增审计人员' : '编辑人员信息'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="20" />
          </div>
          <div class="f-row">
            <label>所属部门</label>
            <NInput v-model:value="modal.form.dept" size="small" placeholder="如：审计一部" />
          </div>
          <div class="f-row">
            <label>职称</label>
            <NInput v-model:value="modal.form.title" size="small" placeholder="如：审计师" />
          </div>
          <div class="f-row">
            <label>可投入率</label>
            <NInput
              :value="inputText(modal.form.availableRate)"
              size="small"
              :type="numberInputType"
              :min="0"
              :max="100"
              @update:value="(v: string) => setInputValue(modal.form, 'availableRate', v)"
            />
          </div>
          <div class="f-row span2">
            <label>专业标签</label>
            <NInput v-model:value="modal.form.tags" size="small" placeholder="多个标签用顿号分隔" />
          </div>
          <div class="f-row span2">
            <label>证书名称</label>
            <NInput v-model:value="modal.form.certName" size="small" placeholder="如：注册内部审计师（CIA）" />
          </div>
          <div class="f-row">
            <label>证书编号</label>
            <NInput v-model:value="modal.form.certNo" size="small" />
          </div>
          <div class="f-row">
            <label>到期日</label>
            <NInput v-model:value="modal.form.certExpiry" size="small" :type="dateInputType" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="modal.form.remark" type="textarea" size="small" :rows="3" />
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
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.warn {
  color: var(--pv-warning);
}
.stat-num.err {
  color: var(--pv-error);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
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
.tag-list,
.dt :deep(.tag-list) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.cert-name,
.dt :deep(.cert-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.sub-text,
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rate,
.dt :deep(.rate) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.rate-track,
.dt :deep(.rate-track) {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rate-fill,
.dt :deep(.rate-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.rate-num,
.dt :deep(.rate-num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
