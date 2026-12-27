<script setup lang="ts">
// 20261226：需求追溯 FE-W11-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W11 角色与权限。左侧角色列表（人数徽标），右侧模块→操作权限树与字段级权限，
// 下方用户授权列表（角色 / 部门 / 状态 + 关键词 + 分页），互斥提示条；保存权限、新增 / 编辑角色弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NCheckbox, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgAccessApi } from '../api/cfg-access-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { FieldPermission, PermissionModule, Role, RoleUser } from '../demo/ext/cfg-access';

defineOptions({ name: 'AuditConfigRole' });

const loading = ref(false);
const err = ref('');
const roles = ref<Role[]>([]);
const selectedId = ref('');

const draftModules = ref<PermissionModule[]>([]);
const draftFields = ref<FieldPermission[]>([]);
const detail = ref<Role | null>(null);

const users = ref<RoleUser[]>([]);
const userTotal = ref(0);
const depts = ref<string[]>([]);
const userQuery = reactive({
  dept: null as string | null,
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: { name: '', code: '', description: '', deptScope: '' }
});

const pageCount = computed(() => Math.max(1, Math.ceil(userTotal.value / userQuery.pageSize)));
const rangeText = computed(() => {
  if (!userTotal.value) return '共 0 条';
  const start = (userQuery.pageNum - 1) * userQuery.pageSize + 1;
  const end = Math.min(userTotal.value, userQuery.pageNum * userQuery.pageSize);
  return `第 ${start}-${end} 条 / 共 ${userTotal.value} 条`;
});

const mutexNames = computed(() =>
  (detail.value?.mutexWith || []).map(id => roles.value.find(r => r.id === id)?.name || id)
);

async function loadRoles(): Promise<void> {
  roles.value = await cfgAccessApi.role.list();
  if (!selectedId.value && roles.value.length) selectedId.value = roles.value[0].id;
}

async function loadDetail(): Promise<void> {
  if (!selectedId.value) return;
  detail.value = await cfgAccessApi.role.detail(selectedId.value);
  draftModules.value = JSON.parse(JSON.stringify(detail.value.modules)) as PermissionModule[];
  draftFields.value = JSON.parse(JSON.stringify(detail.value.fields)) as FieldPermission[];
}

async function loadUsers(): Promise<void> {
  const p = await cfgAccessApi.user.page({
    roleId: selectedId.value || undefined,
    dept: userQuery.dept || undefined,
    keyword: userQuery.keyword.trim() || undefined,
    status: userQuery.status || undefined,
    pageNum: userQuery.pageNum,
    pageSize: userQuery.pageSize
  });
  users.value = p.rows;
  userTotal.value = p.total;
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await loadRoles();
    await Promise.all([loadDetail(), loadUsers()]);
    depts.value = await cfgAccessApi.user.depts();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

async function selectRole(id: string): Promise<void> {
  selectedId.value = id;
  userQuery.pageNum = 1;
  try {
    await Promise.all([loadDetail(), loadUsers()]);
  } catch (e) {
    toastError(e);
  }
}

function searchUsers(): void {
  userQuery.pageNum = 1;
  loadUsers();
}

function toggleModuleAll(module: PermissionModule, checked: boolean): void {
  module.actions.forEach(a => (a.checked = checked));
}

async function savePermission(): Promise<void> {
  if (!selectedId.value) return;
  try {
    await cfgAccessApi.role.savePermission(selectedId.value, draftModules.value, draftFields.value);
    toastOk('权限配置已保存');
    await loadDetail();
  } catch (e) {
    toastError(e);
  }
}

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = { name: '', code: '', description: '', deptScope: '本部门' };
  modal.show = true;
}

function openEdit(): void {
  if (!detail.value) return;
  modal.mode = 'edit';
  modal.id = detail.value.id;
  modal.form = {
    name: detail.value.name,
    code: detail.value.code,
    description: detail.value.description,
    deptScope: detail.value.deptScope
  };
  modal.show = true;
}

async function submitRole(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写角色名称');
    return;
  }
  modal.saving = true;
  try {
    if (modal.mode === 'create') {
      await cfgAccessApi.role.create(modal.form);
      toastOk('角色已创建');
    } else {
      await cfgAccessApi.role.update(modal.id, {
        name: modal.form.name,
        description: modal.form.description,
        deptScope: modal.form.deptScope
      });
      toastOk('角色已保存');
    }
    modal.show = false;
    await loadAll();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function toggleRole(): Promise<void> {
  if (!detail.value) return;
  try {
    await cfgAccessApi.role.toggleStatus(detail.value.id);
    toastOk(detail.value.status === 'ENABLE' ? '已停用角色' : '已启用角色');
    await loadAll();
  } catch (e) {
    toastError(e);
  }
}

async function removeRole(): Promise<void> {
  if (!detail.value) return;
  try {
    await cfgAccessApi.role.remove(detail.value.id);
    toastOk('角色已删除');
    selectedId.value = '';
    await loadAll();
  } catch (e) {
    toastError(e);
  }
}

async function revokeUser(u: RoleUser): Promise<void> {
  try {
    await cfgAccessApi.user.revoke(u.id);
    toastOk('已撤销授权');
    await loadUsers();
  } catch (e) {
    toastError(e);
  }
}

const deptOptions = computed(() => depts.value.map(d => ({ label: d, value: d })));

const fieldColumns = [
  { title: '字段', key: 'label', minWidth: 140 },
  {
    title: '可读',
    key: 'readable',
    width: 120,
    render: (f: FieldPermission) =>
      h(NCheckbox, {
        checked: f.readable,
        'onUpdate:checked': (v: boolean) => {
          f.readable = v;
        }
      })
  },
  {
    title: '可编辑',
    key: 'editable',
    width: 120,
    render: (f: FieldPermission) =>
      h(NCheckbox, {
        checked: f.editable,
        'onUpdate:checked': (v: boolean) => {
          f.editable = v;
        }
      })
  }
];

const userColumns = [
  { title: '姓名', key: 'userName', width: 120 },
  { title: '账号', key: 'account', width: 140, render: (u: RoleUser) => h('span', { class: 'mono' }, u.account) },
  { title: '部门', key: 'dept', minWidth: 120 },
  {
    title: '授权状态',
    key: 'status',
    width: 110,
    render: (u: RoleUser) =>
      h(NTag, { size: 'tiny', bordered: false, type: u.status === 'ACTIVE' ? 'success' : 'default' }, () =>
        u.status === 'ACTIVE' ? '授权中' : '已撤销'
      )
  },
  { title: '授权时间', key: 'joinedAt', width: 150 },
  {
    title: '操作',
    key: 'ops',
    width: 100,
    render: (u: RoleUser) =>
      u.status === 'ACTIVE'
        ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => revokeUser(u) }, () => '撤销')
        : null
  }
];
</script>

<template>
  <AuditPage
    title="角色与权限"
    desc="角色维护、模块操作权限勾选、字段级权限与用户授权；内置角色与存在授权用户的角色不可删除"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="userQuery.dept"
          size="small"
          clearable
          placeholder="部门"
          :options="deptOptions"
          style="width: 160px"
          @update:value="searchUsers"
        />
        <NSelect
          v-model:value="userQuery.status"
          size="small"
          clearable
          placeholder="授权状态"
          style="width: 130px"
          :options="[
            { label: '授权中', value: 'ACTIVE' },
            { label: '已撤销', value: 'REVOKED' }
          ]"
          @update:value="searchUsers"
        />
        <NInput
          v-model:value="userQuery.keyword"
          size="small"
          clearable
          placeholder="姓名 / 账号"
          style="width: 200px"
          @keyup.enter="searchUsers"
        />
        <NButton size="small" type="primary" @click="searchUsers">查询</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增角色</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="角色列表" extra="共 {{ roles.length }} 个角色">
          <div class="role-list">
            <button
              v-for="r in roles"
              :key="r.id"
              class="role-row"
              :class="{ active: r.id === selectedId, off: r.status === 'DISABLE' }"
              @click="selectRole(r.id)"
            >
              <span class="role-name">{{ r.name }}</span>
              <span class="role-code">{{ r.code }}</span>
              <span class="role-count">{{ r.memberCount }}</span>
            </button>
            <div v-if="!roles.length"><NEmpty description="暂无角色" size="small" /></div>
          </div>
        </PanelCard>

        <section class="right-col">
          <PanelCard v-if="detail" :title="detail.name" :extra="detail.deptScope">
            <div v-if="mutexNames.length" class="mutex">
              <span class="mutex-dot" />
              互斥角色：{{ mutexNames.join('、') }}。同时持有互斥角色会在授权与流程节点中被阻断，请避免叠加授权。
            </div>

            <div class="perm-head">
              <div class="panel-sub">模块操作权限</div>
              <NButton size="tiny" @click="savePermission">保存权限</NButton>
            </div>

            <div class="modules">
              <div v-for="m in draftModules" :key="m.moduleKey" class="module">
                <div class="module-head">
                  <NCheckbox :checked="m.actions.every(a => a.checked)" @update:checked="toggleModuleAll(m, $event)">
                    <span class="module-name">{{ m.moduleName }}</span>
                  </NCheckbox>
                </div>
                <div class="actions">
                  <NCheckbox v-for="a in m.actions" :key="a.key" v-model:checked="a.checked">
                    {{ a.label }}
                  </NCheckbox>
                </div>
              </div>
            </div>

            <div class="panel-sub mt">字段级权限</div>
            <NDataTable
              class="dt"
              :columns="fieldColumns"
              :data="draftFields"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: FieldPermission) => r.field"
            >
              <template #empty>
                <NEmpty description="暂无字段权限" size="small" />
              </template>
            </NDataTable>

            <div class="row-actions">
              <NButton size="small" @click="openEdit">编辑角色</NButton>
              <NButton size="small" :type="detail.status === 'ENABLE' ? 'warning' : 'success'" @click="toggleRole">
                {{ detail.status === 'ENABLE' ? '停用' : '启用' }}
              </NButton>
              <NPopconfirm @positive-click="removeRole">
                <template #trigger>
                  <NButton size="small" type="error" :disabled="detail.builtin">删除</NButton>
                </template>
                确认删除角色「{{ detail.name }}」？内置角色与存在授权用户的角色不可删除。
              </NPopconfirm>
            </div>
          </PanelCard>

          <PanelCard title="用户授权" extra="按当前角色筛选">
            <NDataTable
              class="dt"
              :columns="userColumns"
              :data="users"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: RoleUser) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无授权用户" size="small" />
              </template>
            </NDataTable>

            <div class="pager">
              <span class="pager-text">{{ rangeText }}</span>
              <NButton size="tiny" :disabled="userQuery.pageNum <= 1" @click="((userQuery.pageNum -= 1), loadUsers())">
                上一页
              </NButton>
              <span class="pager-cur">{{ userQuery.pageNum }} / {{ pageCount }}</span>
              <NButton
                size="tiny"
                :disabled="userQuery.pageNum >= pageCount"
                @click="((userQuery.pageNum += 1), loadUsers())"
              >
                下一页
              </NButton>
            </div>
          </PanelCard>
        </section>
      </div>
    </NSpin>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.mode === 'create' ? '新增角色' : '编辑角色'"
      style="width: 520px"
    >
      <div class="form">
        <div class="f-row">
          <label>
            角色名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="64" />
        </div>
        <div class="f-row">
          <label>
            角色编码
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.code"
            size="small"
            :disabled="modal.mode === 'edit'"
            placeholder="留空自动生成"
          />
        </div>
        <div class="f-row">
          <label>数据范围</label>
          <NInput v-model:value="modal.form.deptScope" size="small" placeholder="如：审计部 / 全集团" />
        </div>
        <div class="f-row span2">
          <label>角色说明</label>
          <NInput v-model:value="modal.form.description" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitRole">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.right-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.right-col > .pc {
  flex: 1 1 0;
}
.role-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.role-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}
.role-row:hover {
  background: var(--pv-fill);
}
.role-row.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.role-row.off .role-name {
  text-decoration: line-through;
  opacity: 0.6;
}
.role-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.role-code {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
}
.role-count {
  flex: 0 0 auto;
  min-width: 22px;
  padding: 0 6px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  text-align: center;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.mutex {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary-softer);
  color: var(--pv-text-2);
  font-size: 12px;
  margin-bottom: 12px;
}
.mutex-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-warning);
}
.perm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.panel-sub {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.mt {
  margin-top: 12px;
}
.modules {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
.module {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 12px;
}
.module-head {
  margin-bottom: 8px;
}
.module-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding-left: 4px;
}
.row-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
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
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
  gap: 8px;
}
</style>
