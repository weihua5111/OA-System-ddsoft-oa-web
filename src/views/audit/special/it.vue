<script setup lang="ts">
// 20261225-chenweihua：FE-W13-05 IT 审计。
// 系统清单筛选 + ITGC/ITAC 测试（可切换通过 / 不通过 / 不适用结论）+ 账号快照前后差异明细抽屉。
// 数据出口：specialItInvApi.it。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type AccountSnapshot,
  CONTROL_TYPE_MAP,
  CONTROL_TYPE_OPTIONS,
  type ControlType,
  IT_CONCLUSION_OPTIONS,
  type ItConclusion,
  type ItSysStatus,
  type ItSystem,
  type ItTest
} from '../demo/ext/special-it-inv';

defineOptions({ name: 'AuditSpecialIt' });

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
    width: 90,
    render: (s: AccountSnapshot) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSnapshot(s) }, () => '明细')
      ])
  }
];
</script>

<template>
  <AuditPage title="IT 审计" desc="信息系统清单、ITGC/ITAC 控制测试与账号权限快照比对">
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
    </template>

    <div class="cols">
      <div class="card">
        <div class="card-head">
          <span class="card-title">系统清单</span>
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
              <NEmpty :description="systems.length ? '没有符合筛选条件的系统' : '暂无系统清单'" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">ITGC / ITAC 控制测试</span>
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
              <NEmpty description="暂无测试项" size="small" />
            </template>
          </NDataTable>
        </NSpin>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="card-title">账号快照比对结果</span>
        <span class="card-extra">共 {{ snapshots.length }} 组快照</span>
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
          <label>差异明细</label>
          <div v-for="d in snapDetail.item.details" :key="d.account" class="diff-row">
            <NTag
              size="small"
              :bordered="false"
              :type="d.type === 'ADDED' ? 'success' : d.type === 'REMOVED' ? 'error' : 'warning'"
            >
              {{ d.type === 'ADDED' ? '新增' : d.type === 'REMOVED' ? '删除' : '变更' }}
            </NTag>
            <div>
              <div class="diff-account">{{ d.account }}</div>
              <div class="diff-detail">{{ d.detail }}</div>
            </div>
          </div>
          <NEmpty v-if="!snapDetail.item.details.length" description="暂无差异明细" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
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
</style>
