<script setup lang="ts">
// 20261225-chenweihua：FE-G1-09 项目里程碑。
// 立项批复 / 审前调查完成 / 方案批复 / 现场进场 / 现场结束 / 报告初稿 / 报告签发 / 归档；
// 计划与实际日期、责任人、状态、临近 / 超期预警；更新实际日期与状态；CSS 时间线展示。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { MILESTONE_ALERT_MAP, MILESTONE_STATUS_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, Milestone, MilestoneAlert, MilestoneStatus } from '../demo/ext/project-ext';

defineOptions({ name: 'AuditProjectMilestones' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

const STATUS_OPTIONS = (Object.keys(MILESTONE_STATUS_MAP) as MilestoneStatus[]).map(k => ({
  label: MILESTONE_STATUS_MAP[k],
  value: k
}));
const ALERT_OPTIONS = (Object.keys(MILESTONE_ALERT_MAP) as MilestoneAlert[]).map(k => ({
  label: MILESTONE_ALERT_MAP[k],
  value: k
}));

function statusTagType(s: MilestoneStatus): 'default' | 'warning' | 'success' | 'error' {
  if (s === 'ACHIEVED') return 'success';
  if (s === 'DELAYED') return 'error';
  if (s === 'DOING') return 'warning';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<Milestone[]>([]);

const stats = computed(() => ({
  achieved: rows.value.filter(m => m.status === 'ACHIEVED').length,
  doing: rows.value.filter(m => m.status === 'DOING').length,
  upcoming: rows.value.filter(m => m.status === 'UPCOMING').length,
  delayed: rows.value.filter(m => m.status === 'DELAYED').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.milestone.list(pid);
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

// ---------------- 新增 / 更新 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', planDate: '', owner: '' }
});

function openCreate(): void {
  createModal.form = { name: '', planDate: '', owner: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写里程碑名称');
    return;
  }
  if (!createModal.form.planDate) {
    toastError('请选择计划日期');
    return;
  }
  if (!createModal.form.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.milestone.create({ projectId: pid, ...createModal.form });
    toastOk('里程碑已新增');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

const editModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { actualDate: '', status: 'UPCOMING' as MilestoneStatus, alert: 'NONE' as MilestoneAlert }
});

function openEdit(m: Milestone): void {
  editModal.id = m.id;
  editModal.form = {
    actualDate: m.actualDate || (m.status === 'ACHIEVED' ? dayjs().format('YYYY-MM-DD') : ''),
    status: m.status,
    alert: m.alert
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (editModal.form.status === 'ACHIEVED' && !editModal.form.actualDate) {
    toastError('状态为已达成时必须填写实际日期');
    return;
  }
  if (editModal.form.actualDate && !/^\d{4}-\d{2}-\d{2}$/.test(editModal.form.actualDate)) {
    toastError('实际日期格式应为 YYYY-MM-DD');
    return;
  }
  editModal.saving = true;
  try {
    await projectApi.milestone.advance(editModal.id, editModal.form);
    toastOk('里程碑已更新');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

async function removeMilestone(m: Milestone): Promise<void> {
  try {
    await projectApi.milestone.remove(m.id);
    toastOk('未达成里程碑已删除');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无里程碑可导出');
    return;
  }
  downloadCsv(
    `项目里程碑_${project.value?.code || pid}.csv`,
    ['里程碑', '计划日期', '实际日期', '责任人', '状态', '预警级别'],
    rows.value.map(m => [
      m.name,
      m.planDate,
      m.actualDate || '',
      m.owner,
      MILESTONE_STATUS_MAP[m.status],
      MILESTONE_ALERT_MAP[m.alert]
    ])
  );
  toastOk(`已导出 ${rows.value.length} 个里程碑（CSV）`);
}
</script>

<template>
  <AuditPage
    title="项目里程碑"
    desc="项目关键节点计划与达成跟踪：立项、调查、方案、进场、结束、报告、签发、归档及临近 / 超期预警"
  >
    <AiAdvice :advice="c04Advice('project/milestones')" page-key="project/milestones" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增里程碑</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" type="primary" @click="load">重试</NButton>
      </div>
      <NEmpty v-else-if="!project && !loading" description="未找到对应项目">
        <NButton size="small" type="primary" @click="go('/audit/project/list')">返回项目列表</NButton>
      </NEmpty>

      <template v-else-if="project">
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.achieved }}</span>
            <span class="stat-label">已达成</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.doing }}</span>
            <span class="stat-label">进行中</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.upcoming }}</span>
            <span class="stat-label">未到期</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.delayed }}</span>
            <span class="stat-label">已延期</span>
          </div>
        </div>

        <div class="panel">
          <div class="timeline">
            <div v-for="(m, i) in rows" :key="m.id" class="tl-row">
              <div class="tl-side">
                <span class="tl-dot" :class="`st-${m.status}`" />
                <span v-if="i < rows.length - 1" class="tl-line" />
              </div>
              <div class="tl-body">
                <div class="tl-head">
                  <span class="tl-name">{{ m.name }}</span>
                  <NTag size="small" :bordered="false" :type="statusTagType(m.status)">
                    {{ MILESTONE_STATUS_MAP[m.status] }}
                  </NTag>
                  <NTag v-if="m.alert === 'OVER'" size="tiny" type="error" :bordered="false">超期</NTag>
                  <NTag v-else-if="m.alert === 'NEAR'" size="tiny" type="warning" :bordered="false">临近</NTag>
                </div>
                <div class="tl-meta">
                  <span>计划 {{ m.planDate }}</span>
                  <span>实际 {{ m.actualDate || '—' }}</span>
                  <span>责任人 {{ m.owner }}</span>
                </div>
                <div class="tl-ops">
                  <NButton text type="primary" size="tiny" @click="openEdit(m)">编辑</NButton>
                  <NPopconfirm
                    v-if="m.status === 'UPCOMING'"
                    @positive-click="removeMilestone(m)"
                  >
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除未达成里程碑「{{ m.name }}」？已达成节点保留管控轨迹。
                  </NPopconfirm>
                </div>
              </div>
            </div>
            <div v-if="!rows.length"><NEmpty description="暂无里程碑记录" size="small" /></div>
          </div>
        </div>
      </template>
    </NSpin>

    <!-- 新增里程碑 -->
    <NModal v-model:show="createModal.show" preset="card" title="新增里程碑" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>
            里程碑名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>
            计划日期
            <i>*</i>
          </label>
          <input v-model="createModal.form.planDate" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.owner" size="small" placeholder="请输入责任人姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 更新里程碑 -->
    <NModal v-model:show="editModal.show" preset="card" title="更新里程碑" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>实际日期</label>
          <input v-model="editModal.form.actualDate" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="editModal.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>预警</label>
          <NSelect v-model:value="editModal.form.alert" size="small" :options="ALERT_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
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
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.timeline {
  display: flex;
  flex-direction: column;
}
.tl-row {
  display: flex;
  gap: 12px;
  min-width: 0;
}
.tl-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 20px;
  flex: none;
}
.tl-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  border: 2px solid var(--pv-muted);
}
.tl-dot.st-ACHIEVED {
  background: var(--pv-success);
  border-color: var(--pv-success);
}
.tl-dot.st-DOING {
  background: var(--pv-primary);
  border-color: var(--pv-primary);
}
.tl-dot.st-DELAYED {
  background: var(--pv-error);
  border-color: var(--pv-error);
}
.tl-line {
  flex: 1;
  width: 1px;
  background: var(--pv-border-soft);
}
.tl-body {
  flex: 1;
  padding-bottom: 16px;
  min-width: 0;
}
.tl-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.tl-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.tl-ops {
  margin-top: 6px;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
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
  margin-left: 2px;
}
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
