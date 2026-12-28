<script setup lang="ts">
// 20261225-chenweihua：FE-W13-05 IT 审计。
// 系统清单筛选 + ITGC/ITAC 测试（可切换通过 / 不通过 / 不适用结论）+ 账号快照前后差异明细抽屉。
// 数据出口：specialItInvApi.it。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialItInvApi, specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  type AccountDiff,
  type AccountSnapshot,
  CONTROL_TYPE_MAP,
  CONTROL_TYPE_OPTIONS,
  type ControlType,
  IT_CONCLUSION_MAP,
  IT_CONCLUSION_OPTIONS,
  type ItConclusion,
  type ItSysStatus,
  type ItSystem,
  type ItTest
} from '../demo/ext/special-it-inv';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import ItBench from './bench/it/ItBench.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialIt' });

const trails = createTraceMap();

const loading = ref(false);
const err = ref('');
const systems = ref<ItSystem[]>([]);
const tests = ref<ItTest[]>([]);
const snapshots = ref<AccountSnapshot[]>([]);

const sysQuery = reactive({ status: null as ItSysStatus | null, keyword: '' });
const testQuery = reactive({
  controlType: null as ControlType | null,
  conclusion: null as ItConclusion | null,
  keyword: ''
});

const systemName = (id: string): string => systems.value.find(s => s.id === id)?.name || id;

const filteredSystems = computed(() => {
  const text = sysQuery.keyword.trim().toLowerCase();
  return systems.value.filter(s => {
    if (sysQuery.status && s.status !== sysQuery.status) return false;
    if (text && ![s.name, s.owner, s.dept].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const filteredTests = computed(() => {
  const text = testQuery.keyword.trim().toLowerCase();
  return tests.value.filter(t => {
    if (testQuery.controlType && t.controlType !== testQuery.controlType) return false;
    if (testQuery.conclusion && t.conclusion !== testQuery.conclusion) return false;
    if (text && ![t.item, t.owner, t.note].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [sysPage, testList, snapList] = await Promise.all([
      specialItInvApi.it.systemPage({ pageNum: 1, pageSize: 500 }),
      specialItInvApi.it.testList({}),
      specialItInvApi.it.snapshots()
    ]);
    systems.value = sysPage.rows || [];
    tests.value = testList || [];
    snapshots.value = snapList || [];
  } catch (e) {
    err.value = errText(e);
    systems.value = [];
    tests.value = [];
    snapshots.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function changeConclusion(item: ItTest, conclusion: ItConclusion): Promise<void> {
  try {
    await specialItInvApi.it.testConclusion(item.id, conclusion);
    toastOk('测试结论已更新');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const snapDetail = reactive({ show: false, item: null as AccountSnapshot | null });

async function openSnapshot(item: AccountSnapshot): Promise<void> {
  try {
    snapDetail.item = await specialItInvApi.it.snapshotDetail(item.id);
    snapDetail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 系统台账维护 ----------------

const sysModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    code: '',
    name: '',
    level: '等保三级',
    dept: '',
    onlineYear: new Date().getFullYear(),
    status: 'RUNNING' as ItSysStatus,
    owner: '',
    note: ''
  }
});

function openSysCreate(): void {
  sysModal.editingId = '';
  sysModal.form = {
    code: '',
    name: '',
    level: '等保三级',
    dept: '',
    onlineYear: new Date().getFullYear(),
    status: 'RUNNING',
    owner: '',
    note: ''
  };
  sysModal.show = true;
}

function openSysEdit(s: ItSystem): void {
  sysModal.editingId = s.id;
  sysModal.form = {
    code: s.code,
    name: s.name,
    level: s.level,
    dept: s.dept,
    onlineYear: s.onlineYear,
    status: s.status,
    owner: s.owner,
    note: s.note
  };
  sysModal.show = true;
}

async function submitSys(): Promise<void> {
  const f = sysModal.form;
  if (!f.name.trim()) {
    toastError('请填写系统名称');
    return;
  }
  sysModal.saving = true;
  try {
    if (sysModal.editingId) {
      await c10SpecialItInvApi.it.systemUpdate(sysModal.editingId, { ...f });
      toastOk('系统台账已更新');
    } else {
      await c10SpecialItInvApi.it.systemCreate({ ...f });
      toastOk('系统已新增（演示内存态，刷新复位）');
    }
    sysModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    sysModal.saving = false;
  }
}

async function removeSys(s: ItSystem): Promise<void> {
  try {
    await c10SpecialItInvApi.it.systemRemove(s.id);
    toastOk(`系统 ${s.name} 已删除`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportSystems(): void {
  if (!filteredSystems.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `IT系统清单-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '系统名称', key: 'name' },
      { title: '等级', key: 'level' },
      { title: '负责部门', key: 'dept' },
      { title: '上线年份', key: 'onlineYear' },
      { title: '状态', render: (s: ItSystem) => (s.status === 'RUNNING' ? '在用' : '已下线') },
      { title: '负责人', key: 'owner' },
      { title: '备注', key: 'note' }
    ],
    filteredSystems.value
  );
  toastOk(`已导出 ${filteredSystems.value.length} 个系统（CSV）`);
}

// ---------------- 测试项维护 ----------------

const testModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    item: '',
    controlType: 'ITGC' as ControlType,
    conclusion: 'NA' as ItConclusion,
    systemId: '',
    owner: '',
    note: ''
  }
});

function openTestCreate(): void {
  testModal.editingId = '';
  testModal.form = {
    item: '',
    controlType: 'ITGC',
    conclusion: 'NA',
    systemId: systems.value[0]?.id || '',
    owner: '',
    note: ''
  };
  testModal.show = true;
}

function openTestEdit(t: ItTest): void {
  testModal.editingId = t.id;
  testModal.form = {
    item: t.item,
    controlType: t.controlType,
    conclusion: t.conclusion,
    systemId: t.systemId,
    owner: t.owner,
    note: t.note
  };
  testModal.show = true;
}

async function submitTest(): Promise<void> {
  const f = testModal.form;
  const msg = requireFields([
    { label: '测试项', value: f.item },
    { label: '关联系统', value: f.systemId }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  testModal.saving = true;
  try {
    if (testModal.editingId) {
      await c10SpecialItInvApi.it.testUpdate(testModal.editingId, { ...f });
      toastOk('测试项已更新');
    } else {
      await c10SpecialItInvApi.it.testCreate({ ...f });
      toastOk('测试项已新增（演示内存态）');
    }
    testModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    testModal.saving = false;
  }
}

async function removeTest(t: ItTest): Promise<void> {
  try {
    await c10SpecialItInvApi.it.testRemove(t.id);
    toastOk('测试项已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportTests(): void {
  if (!filteredTests.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `IT控制测试-${fileStamp()}.csv`,
    [
      { title: '测试项', key: 'item' },
      { title: '类型', render: (t: ItTest) => CONTROL_TYPE_MAP[t.controlType] },
      { title: '关联系统', render: (t: ItTest) => systemName(t.systemId) },
      { title: '结论', render: (t: ItTest) => IT_CONCLUSION_MAP[t.conclusion] },
      { title: '负责人', key: 'owner' },
      { title: '测试时间', key: 'testedAt' },
      { title: '说明', key: 'note' }
    ],
    filteredTests.value
  );
  toastOk(`已导出 ${filteredTests.value.length} 条测试记录（CSV）`);
}

// ---------------- 快照子表 ----------------

const diffModal = reactive({
  show: false,
  saving: false,
  snapshotId: '',
  form: { type: 'ADDED' as AccountDiff['type'], account: '', detail: '' }
});

function openDiffCreate(s: AccountSnapshot): void {
  diffModal.snapshotId = s.id;
  diffModal.form = { type: 'ADDED', account: '', detail: '' };
  diffModal.show = true;
}

async function submitDiff(): Promise<void> {
  const f = diffModal.form;
  if (!f.account.trim() || !f.detail.trim()) {
    toastError('账号与差异说明不能为空');
    return;
  }
  diffModal.saving = true;
  try {
    await c10SpecialItInvApi.it.diffAdd(diffModal.snapshotId, { ...f });
    trails.push(diffModal.snapshotId, '新增账号差异', { note: f.account });
    toastOk('差异明细已追加');
    diffModal.show = false;
    await load();
    if (snapDetail.item?.id === diffModal.snapshotId) {
      snapDetail.item = await specialItInvApi.it.snapshotDetail(diffModal.snapshotId);
    }
  } catch (e) {
    toastError(e);
  } finally {
    diffModal.saving = false;
  }
}

async function removeDiff(s: AccountSnapshot, index: number): Promise<void> {
  try {
    await c10SpecialItInvApi.it.diffRemove(s.id, index);
    trails.push(s.id, '删除账号差异');
    toastOk('差异已删除');
    await load();
    snapDetail.item = await specialItInvApi.it.snapshotDetail(s.id);
  } catch (e) {
    toastError(e);
  }
}

async function removeSnapshot(s: AccountSnapshot): Promise<void> {
  try {
    await c10SpecialItInvApi.it.snapshotRemove(s.id);
    toastOk('快照已删除');
    snapDetail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportSnapshots(): void {
  if (!snapshots.value.length) {
    toastError('暂无快照可导出');
    return;
  }
  exportTableCsv(
    `账号快照比对-${fileStamp()}.csv`,
    [
      { title: '系统', render: (s: AccountSnapshot) => systemName(s.systemId) },
      { title: '区间开始', key: 'beforeAt' },
      { title: '区间结束', key: 'afterAt' },
      { title: '新增', key: 'added' },
      { title: '删除', key: 'removed' },
      { title: '变更', key: 'changed' }
    ],
    snapshots.value
  );
  toastOk(`已导出 ${snapshots.value.length} 组快照（CSV）`);
}

const sysColumns = [
  {
    title: '系统',
    key: 'name',
    minWidth: 180,
    render: (s: ItSystem) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'sys-name' }, s.name),
        h('div', { class: 'sub-text' }, s.owner)
      ])
  },
  { title: '等级', key: 'level', width: 80 },
  { title: '负责部门', key: 'dept', minWidth: 140 },
  {
    title: '上线',
    key: 'onlineYear',
    width: 90,
    render: (s: ItSystem) => h('span', { class: 'nowrap num' }, String(s.onlineYear))
  },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    fixed: 'right' as const,
    render: (s: ItSystem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSysEdit(s) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSys(s) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除系统 ${s.name}？仅作用于演示内存态。`
          }
        )
      ])
  }
];

const testColumns = [
  {
    title: '测试项',
    key: 'item',
    minWidth: 200,
    render: (t: ItTest) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'sys-name' }, t.item),
        h('div', { class: 'sub-text' }, t.note)
      ])
  },
  { title: '类型', key: 'controlType', width: 110, render: (t: ItTest) => CONTROL_TYPE_MAP[t.controlType] },
  {
    title: '关联系统',
    key: 'systemId',
    minWidth: 140,
    render: (t: ItTest) => h('span', { class: 'sub-text' }, systemName(t.systemId))
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 120,
    render: (t: ItTest) =>
      h(NSelect, {
        value: t.conclusion,
        size: 'tiny',
        options: IT_CONCLUSION_OPTIONS,
        style: 'width: 104px',
        'onUpdate:value': (v: ItConclusion) => changeConclusion(t, v)
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    fixed: 'right' as const,
    render: (t: ItTest) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTestEdit(t) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTest(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该测试项？'
          }
        )
      ])
  }
];

const snapColumns = [
  { title: '系统', key: 'systemId', width: 140, render: (s: AccountSnapshot) => systemName(s.systemId) },
  {
    title: '快照区间',
    key: 'range',
    width: 180,
    render: (s: AccountSnapshot) => h('span', { class: 'nowrap' }, `${s.beforeAt} ~ ${s.afterAt}`)
  },
  {
    title: '新增',
    key: 'added',
    width: 80,
    render: (s: AccountSnapshot) => h('span', { class: 'nowrap num' }, String(s.added))
  },
  {
    title: '删除',
    key: 'removed',
    width: 80,
    render: (s: AccountSnapshot) => h('span', { class: 'nowrap num' }, String(s.removed))
  },
  {
    title: '权限变更',
    key: 'changed',
    width: 90,
    render: (s: AccountSnapshot) => h('span', { class: 'nowrap num' }, String(s.changed))
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    fixed: 'right' as const,
    render: (s: AccountSnapshot) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSnapshot(s) }, () => '明细'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSnapshot(s) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该组账号快照？'
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="IT 审计" desc="信息系统清单、ITGC/ITAC 控制测试与账号权限快照比对">
    <PageAiAdvice page-key="special/it" />
    <ItBench />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="sysQuery.status"
          size="small"
          placeholder="状态"
          clearable
          :options="[
            { label: '在用', value: 'RUNNING' },
            { label: '已下线', value: 'DEPRECATED' }
          ]"
          style="width: 110px"
        />
        <NInput
          v-model:value="sysQuery.keyword"
          size="small"
          placeholder="系统名 / 部门"
          clearable
          style="width: 170px"
        />
      </AuditFilterBar>
      <AuditFilterBar>
        <NSelect
          v-model:value="testQuery.controlType"
          size="small"
          placeholder="控制类型"
          clearable
          :options="CONTROL_TYPE_OPTIONS"
          style="width: 130px"
        />
        <NSelect
          v-model:value="testQuery.conclusion"
          size="small"
          placeholder="测试结论"
          clearable
          :options="IT_CONCLUSION_OPTIONS"
          style="width: 110px"
        />
        <NInput
          v-model:value="testQuery.keyword"
          size="small"
          placeholder="测试项 / 负责人"
          clearable
          style="width: 170px"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportSystems">系统 CSV</NButton>
      <NButton size="small" @click="exportTests">测试 CSV</NButton>
      <NButton size="small" type="primary" @click="openSysCreate">新增系统</NButton>
      <NButton size="small" type="primary" ghost @click="openTestCreate">新增测试</NButton>
    </template>

    <div class="cols">
      <div class="card">
        <div class="card-head">
          <span class="card-title">系统清单</span>
          <NButton size="tiny" quaternary type="primary" @click="openSysCreate">新增系统</NButton>
        </div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="sysColumns"
            :data="filteredSystems"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ItSystem) => r.id"
          >
            <template #empty>
              <NEmpty :description="systems.length ? '没有符合筛选条件的系统' : '暂无系统清单，可新增'" size="small">
                <NButton size="small" type="primary" @click="openSysCreate">新增系统</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">ITGC / ITAC 控制测试</span>
          <NButton size="tiny" quaternary type="primary" @click="openTestCreate">新增测试</NButton>
        </div>
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="testColumns"
            :data="filteredTests"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ItTest) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无测试项，可新增 ITGC/ITAC 测试" size="small">
                <NButton size="small" type="primary" @click="openTestCreate">新增测试</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="card-title">账号快照比对结果</span>
        <span class="card-extra">
          共 {{ snapshots.length }} 组快照
          <NButton size="tiny" quaternary type="primary" @click="exportSnapshots">导出 CSV</NButton>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="snapColumns"
        :data="snapshots"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="(r: AccountSnapshot) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无账号快照" size="small" />
        </template>
      </NDataTable>
    </div>

    <NDrawer v-model:show="snapDetail.show" :width="600" placement="right">
      <NDrawerContent v-if="snapDetail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ systemName(snapDetail.item.systemId) }}</div>
          <div class="d-meta">
            <span>区间 {{ snapDetail.item.beforeAt }} ~ {{ snapDetail.item.afterAt }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>新增账号</label>
            {{ snapDetail.item.added }}
          </div>
          <div>
            <label>删除账号</label>
            {{ snapDetail.item.removed }}
          </div>
          <div>
            <label>权限变更</label>
            {{ snapDetail.item.changed }}
          </div>
        </div>
        <div class="d-block">
          <label>
            差异明细（{{ snapDetail.item.details.length }}）
            <NButton size="tiny" quaternary type="primary" @click="openDiffCreate(snapDetail.item)">追加差异</NButton>
          </label>
          <div v-for="(d, idx) in snapDetail.item.details" :key="`${d.account}-${idx}`" class="diff-row">
            <NTag
              size="small"
              :bordered="false"
              :type="d.type === 'ADDED' ? 'success' : d.type === 'REMOVED' ? 'error' : 'warning'"
            >
              {{ d.type === 'ADDED' ? '新增' : d.type === 'REMOVED' ? '删除' : '变更' }}
            </NTag>
            <div class="diff-body">
              <div class="diff-account">{{ d.account }}</div>
              <div class="diff-detail">{{ d.detail }}</div>
            </div>
            <NPopconfirm @positive-click="removeDiff(snapDetail.item!, idx)">
              <template #trigger>
                <NButton size="tiny" text type="error">删除</NButton>
              </template>
              确认删除该条差异？
            </NPopconfirm>
          </div>
          <NEmpty v-if="!snapDetail.item.details.length" description="暂无差异明细，可手动追加" size="small">
            <NButton size="tiny" type="primary" @click="openDiffCreate(snapDetail.item)">追加差异</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[snapDetail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[snapDetail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="snapDetail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openDiffCreate(snapDetail.item!)">追加差异</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeSnapshot(snapDetail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除快照</NButton>
              </template>
              确认删除该组快照？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="sysModal.show"
      preset="card"
      :title="sysModal.editingId ? '编辑信息系统' : '新增信息系统'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>系统编号</label>
          <NInput v-model:value="sysModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>系统状态</label>
          <NSelect
            v-model:value="sysModal.form.status"
            size="small"
            :options="[
              { label: '在用', value: 'RUNNING' },
              { label: '已下线', value: 'DEPRECATED' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>
            系统名称
            <i>*</i>
          </label>
          <NInput v-model:value="sysModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>等保等级</label>
          <NInput v-model:value="sysModal.form.level" size="small" />
        </div>
        <div class="f-row">
          <label>上线年份</label>
          <NInputNumber
            v-model:value="sysModal.form.onlineYear"
            size="small"
            :min="2000"
            :max="2100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>负责部门</label>
          <NInput v-model:value="sysModal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="sysModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="sysModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="sysModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="sysModal.saving" @click="submitSys">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="testModal.show"
      preset="card"
      :title="testModal.editingId ? '编辑控制测试' : '新增控制测试'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            测试项
            <i>*</i>
          </label>
          <NInput v-model:value="testModal.form.item" size="small" />
        </div>
        <div class="f-row">
          <label>控制类型</label>
          <NSelect v-model:value="testModal.form.controlType" size="small" :options="CONTROL_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>测试结论</label>
          <NSelect v-model:value="testModal.form.conclusion" size="small" :options="IT_CONCLUSION_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            关联系统
            <i>*</i>
          </label>
          <NSelect
            v-model:value="testModal.form.systemId"
            size="small"
            :options="systems.map(s => ({ label: s.name, value: s.id }))"
          />
        </div>
        <div class="f-row">
          <label>负责人</label>
          <NInput v-model:value="testModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>测试说明</label>
          <NInput v-model:value="testModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="testModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="testModal.saving" @click="submitTest">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="diffModal.show" preset="card" title="追加账号差异" style="width: 480px">
      <div class="form-grid">
        <div class="f-row">
          <label>差异类型</label>
          <NSelect
            v-model:value="diffModal.form.type"
            size="small"
            :options="[
              { label: '新增账号', value: 'ADDED' },
              { label: '删除账号', value: 'REMOVED' },
              { label: '权限变更', value: 'CHANGED' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>
            账号
            <i>*</i>
          </label>
          <NInput v-model:value="diffModal.form.account" size="small" />
        </div>
        <div class="f-row span2">
          <label>
            差异说明
            <i>*</i>
          </label>
          <NInput v-model:value="diffModal.form.detail" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="diffModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="diffModal.saving" @click="submitDiff">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/it" />
  </AuditPage>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sys-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.diff-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.diff-account {
  font-size: 12px;
  color: var(--pv-text);
}
.diff-detail {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.diff-body {
  flex: 1;
  min-width: 0;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>
