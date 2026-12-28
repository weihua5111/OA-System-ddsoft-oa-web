<script setup lang="ts">
// 20261226：需求追溯 FE-W03-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-G1-03 项目团队。
// 成员角色 / 分工板块 / 投入工时 / 状态筛选；添加成员、编辑角色、移出成员；人员与工时统计。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { MEMBER_ROLE_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, MemberRole, ProjectMember } from '../demo/ext/project-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditProjectTeam' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const ROLE_OPTIONS = (Object.keys(MEMBER_ROLE_MAP) as MemberRole[]).map(k => ({
  label: MEMBER_ROLE_MAP[k],
  value: k
}));

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<ProjectMember[]>([]);
const query = reactive({ keyword: '', role: null as string | null, status: null as string | null });

const filtered = computed(() =>
  rows.value.filter(m => {
    if (query.role && m.role !== query.role) return false;
    if (query.status && m.status !== query.status) return false;
    if (query.keyword) {
      const hit = [m.name, m.empNo, m.dept, m.section].some(v =>
        (v || '').toLowerCase().includes(query.keyword.toLowerCase())
      );
      if (!hit) return false;
    }
    return true;
  })
);

const activeRows = computed(() => rows.value.filter(m => m.status === 'ACTIVE'));
const stats = computed(() => ({
  active: activeRows.value.length,
  hours: activeRows.value.reduce((a, m) => a + m.hours, 0),
  experts: activeRows.value.filter(m => m.role === 'EXPERT' || m.role === 'IT_SUPPORT').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.member.list(pid);
  } catch (e) {
    err.value = errText(e);
    project.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string): void {
  router.push(path);
}

// ---------------- 添加 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: { name: '', empNo: '', dept: '', role: 'AUDITOR' as MemberRole, section: '', hours: 24 }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', empNo: '', dept: '', role: 'AUDITOR', section: '', hours: 24 };
  modal.show = true;
}

function openEdit(m: ProjectMember): void {
  modal.mode = 'edit';
  modal.id = m.id;
  modal.form = { name: m.name, empNo: m.empNo, dept: m.dept, role: m.role, section: m.section, hours: m.hours };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写成员姓名');
    return;
  }
  if (modal.mode === 'create') {
    if (!modal.form.empNo.trim()) {
      toastError('请填写工号');
      return;
    }
    if (!modal.form.dept.trim()) {
      toastError('请填写所属部门');
      return;
    }
  }
  if (!Number.isFinite(Number(modal.form.hours)) || Number(modal.form.hours) < 0) {
    toastError('投入工时须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await projectApi.member.add(pid, modal.form);
      toastOk('成员已加入项目组');
    } else {
      // 契约仅允许更新角色 / 分工 / 工时，身份字段（姓名 / 工号 / 部门）在编辑态只读
      await projectApi.member.update(modal.id, {
        role: modal.form.role,
        section: modal.form.section,
        hours: Number(modal.form.hours)
      });
      toastOk('成员分工与工时已更新并留痕');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function remove(m: ProjectMember): Promise<void> {
  try {
    await projectApi.member.remove(m.id);
    toastOk('成员已移出项目组');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选条件下没有可导出的成员');
    return;
  }
  downloadCsv(
    `项目成员_${project.value?.code || pid}.csv`,
    ['姓名', '工号', '部门', '项目角色', '分工板块', '投入工时', '加入日期', '状态'],
    filtered.value.map(m => [
      m.name,
      m.empNo,
      m.dept,
      MEMBER_ROLE_MAP[m.role],
      m.section,
      m.hours,
      m.joinDate,
      m.status === 'ACTIVE' ? '在岗' : '已退出'
    ])
  );
  toastOk(`已导出 ${filtered.value.length} 名成员（CSV）`);
}

const memberColumns = [
  { title: '姓名', key: 'name', width: 100 },
  { title: '工号', key: 'empNo', width: 100, render: (m: ProjectMember) => h('span', { class: 'mono' }, m.empNo) },
  { title: '部门', key: 'dept', minWidth: 140 },
  { title: '项目角色', key: 'role', width: 120, render: (m: ProjectMember) => MEMBER_ROLE_MAP[m.role] },
  { title: '分工板块', key: 'section', minWidth: 140 },
  {
    title: '投入工时',
    key: 'hours',
    width: 100,
    align: 'right' as const,
    render: (m: ProjectMember) => h('span', { class: 'num' }, String(m.hours))
  },
  {
    title: '加入日期',
    key: 'joinDate',
    width: 110,
    render: (m: ProjectMember) => h('span', { class: 'cell-mono' }, m.joinDate)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (m: ProjectMember) =>
      h(NTag, { size: 'small', bordered: false, type: m.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        m.status === 'ACTIVE' ? '在岗' : '已退出'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (m: ProjectMember) => {
      const btns = [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: m.status === 'EXITED', onClick: () => openEdit(m) },
          () => '编辑'
        )
      ];
      if (m.status === 'ACTIVE') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => remove(m) },
            {
              trigger: () =>
                h(NButton, { text: true, type: 'error', size: 'tiny', disabled: m.role === 'LEAD' }, () => '删除'),
              default: () => `确认删除并将「${m.name}」移出项目组？删除后其成员关系终止（演示态刷新复位），负责人不可移出。`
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
  <AuditPage
    title="项目团队"
    desc="项目组成员、角色分工、投入工时与在岗状态；负责人 / 主审 / 审计员 / 助理 / 专家 / IT 支持"
  >
    <AiAdvice :advice="c04Advice('project/team')" page-key="project/team" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 工号 / 部门 / 分工"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.role"
          size="small"
          placeholder="项目角色"
          clearable
          :options="ROLE_OPTIONS"
          style="width: 150px"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="[
            { label: '在岗', value: 'ACTIVE' },
            { label: '已退出', value: 'EXITED' }
          ]"
          style="width: 120px"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">添加成员</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目" size="small">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.active }}</span>
            <span class="stat-label">在岗成员</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.hours }}</span>
            <span class="stat-label">累计投入工时</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.experts }}</span>
            <span class="stat-label">专家 / IT 支持</span>
          </div>
        </div>

        <div class="card">
          <NDataTable
            class="dt"
            :columns="memberColumns"
            :data="filtered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ProjectMember) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的成员" size="small" />
            </template>
          </NDataTable>
        </div>
      </template>
    </NSpin>

    <!-- 添加 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '添加项目成员' : '编辑成员'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            姓名
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" :disabled="modal.mode === 'edit'" />
        </div>
        <div class="f-row">
          <label>
            工号
            <i v-if="modal.mode === 'create'">*</i>
          </label>
          <NInput v-model:value="modal.form.empNo" size="small" :disabled="modal.mode === 'edit'" />
        </div>
        <div class="f-row">
          <label>
            部门
            <i v-if="modal.mode === 'create'">*</i>
          </label>
          <NInput v-model:value="modal.form.dept" size="small" :disabled="modal.mode === 'edit'" />
        </div>
        <div class="f-row">
          <label>项目角色</label>
          <NSelect v-model:value="modal.form.role" size="small" :options="ROLE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>分工板块</label>
          <NInput v-model:value="modal.form.section" size="small" placeholder="如：资金循环小组" />
        </div>
        <div class="f-row">
          <label>投入工时</label>
          <NInputNumber
            v-model:value="modal.form.hours"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 180px"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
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
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
</style>
