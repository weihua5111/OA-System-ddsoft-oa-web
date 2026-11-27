<script setup lang="ts">
// 20261127-chenweihua：成员表——换角色/移除；owner 禁移除禁降级（后端同守卫，前端先行提示）
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { pmMemberApi } from '@/service/api/pm';
import type { PmMember } from '@/types/api/pm';
import MemberAddModal from '../components/MemberAddModal.vue';
import StakeholderPanel from '../components/StakeholderPanel.vue';

const props = defineProps<{ projectId: string }>();
const message = useMessage();

interface RoleOption {
  code: string;
  name: string;
}

const loading = ref(false);
const loadError = ref(false);
const members = ref<PmMember[]>([]);
const roles = ref<RoleOption[]>([]);
const addShow = ref(false);

async function load() {
  const pid = props.projectId;
  loading.value = true;
  loadError.value = false;
  try {
    const [ms, rs] = await Promise.all([pmMemberApi.list(pid), pmMemberApi.roles(pid)]);
    if (pid !== props.projectId) return;
    if (ms) {
      members.value = ms;
      roles.value = (rs || []).map(r => ({ code: String(r.code ?? ''), name: String(r.name ?? r.code ?? '') }));
    } else {
      loadError.value = true;
    }
  } catch {
    if (pid === props.projectId) loadError.value = true;
  } finally {
    if (pid === props.projectId) loading.value = false;
  }
}

watch(() => props.projectId, load, { immediate: true });

function roleName(code?: string): string {
  return roles.value.find(r => r.code === code)?.name || code || '—';
}

const roleOptions = computed(() =>
  roles.value.filter(r => r.code !== 'owner').map(r => ({ label: r.name, value: r.code }))
);

/* 换角色弹窗 */
const roleShow = ref(false);
const roleSaving = ref(false);
const editing = ref<PmMember | null>(null);
const editRole = ref<string | null>(null);
const editAllocation = ref<number>(100);

function openRole(m: PmMember) {
  editing.value = m;
  editRole.value = m.roleCode || null;
  editAllocation.value = Number(m.allocation ?? 100);
  roleShow.value = true;
}

async function saveRole() {
  if (!editing.value) return;
  if (!editRole.value) {
    message.warning('请选择角色');
    return;
  }
  roleSaving.value = true;
  try {
    const res = await pmMemberApi.updateRole({
      id: editing.value.id,
      roleCode: editRole.value,
      allocation: editAllocation.value
    });
    if (res !== null) {
      message.success('角色已更新');
      roleShow.value = false;
      load();
    }
  } finally {
    roleSaving.value = false;
  }
}

async function removeMember(m: PmMember) {
  const res = await pmMemberApi.remove(m.id);
  if (res !== null) {
    message.success(`已移除 ${m.userName || m.userId}`);
    load();
  }
}

function fmtJoined(m: PmMember): string {
  return m.joinedAt ? dayjs(m.joinedAt).format('YYYY-MM-DD HH:mm') : '—';
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <div class="members-tab">
    <div class="pv-panel block">
      <div class="block-head">
        <h3 class="block-title">项目成员（{{ members.length }}）</h3>
        <NButton size="small" type="primary" @click="addShow = true">添加成员</NButton>
      </div>
      <NSpin v-if="loading" class="tab-spin" />
      <NResult v-else-if="loadError" status="error" title="成员加载失败">
        <template #footer>
          <NButton @click="load">重试</NButton>
        </template>
      </NResult>
      <template v-else>
        <NEmpty v-if="!members.length" description="暂无成员，点击右上角添加" class="block-empty" />
        <table v-else class="pm-table">
          <thead>
            <tr>
              <th>姓名</th>
              <th>角色</th>
              <th>投入比例</th>
              <th>加入时间</th>
              <th class="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in members" :key="m.id">
              <td>{{ m.userName || m.userId }}</td>
              <td>
                <NTag size="small" :bordered="false" :type="m.roleCode === 'owner' ? 'warning' : 'default'">
                  {{ roleName(m.roleCode) }}
                </NTag>
              </td>
              <td>{{ Number(m.allocation ?? 100) }}%</td>
              <td>{{ fmtJoined(m) }}</td>
              <td>
                <NTooltip v-if="m.roleCode === 'owner'">
                  <template #trigger>
                    <span class="owner-hint">负责人不可变更/移除</span>
                  </template>
                  项目必须有且仅有一个负责人；如需变更请先移交负责人
                </NTooltip>
                <div v-else class="row-actions">
                  <NButton size="tiny" quaternary type="primary" @click="openRole(m)">换角色</NButton>
                  <NPopconfirm @positive-click="removeMember(m)">
                    <template #trigger>
                      <NButton size="tiny" quaternary type="error">移除</NButton>
                    </template>
                    确认将 {{ m.userName || m.userId }} 移出项目？
                  </NPopconfirm>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </div>

    <StakeholderPanel :project-id="projectId" />

    <MemberAddModal v-model:show="addShow" :project-id="projectId" :roles="roleOptions" @saved="load" />

    <NModal
      v-model:show="roleShow"
      preset="card"
      :style="modalStyle"
      title="变更成员角色"
      class="role-modal"
      :mask-closable="false"
    >
      <p class="role-target">成员：{{ editing?.userName || editing?.userId }}</p>
      <NForm label-placement="top">
        <NFormItem label="项目角色" required>
          <NSelect v-model:value="editRole" :options="roleOptions" placeholder="选择角色" />
        </NFormItem>
        <NFormItem label="投入比例（%）" required>
          <NInputNumber v-model:value="editAllocation" :min="0" :max="100" :step="10" class="full-w" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="modal-footer">
          <NButton @click="roleShow = false">取消</NButton>
          <NButton type="primary" :loading="roleSaving" @click="saveRole">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.members-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.block {
  padding: 14px 16px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.block-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.tab-spin {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}
.block-empty {
  padding: 24px 0;
}
.pm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.pm-table th {
  text-align: left;
  padding: 10px 12px;
  background: var(--fill-2);
  color: var(--text-2);
  font-weight: 500;
  border-bottom: 1px solid var(--line-color);
}
.pm-table td {
  height: 46px;
  padding: 6px 12px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pm-table tbody tr:hover {
  background: var(--hover-bg-color);
}
.col-actions {
  width: 180px;
}
.row-actions {
  display: flex;
  gap: 4px;
}
.owner-hint {
  font-size: 12px;
  color: var(--text-3);
  cursor: default;
}
.role-modal {
  width: 420px;
  max-width: calc(100vw - 32px);
}
.role-target {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--text-2);
}
.full-w {
  width: 100%;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
