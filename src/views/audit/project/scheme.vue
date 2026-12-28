<script setup lang="ts">
// 20261226：需求追溯 FE-W03-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-G1-06 审计方案。
// 方案版本、目标、范围、重点内容、时间安排、人员分工、审批状态；编辑保存、提交审批、模拟批准 / 退回、版本记录。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { projectApi } from '../api/project-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { SCHEME_STATUS_MAP } from '../demo/ext/project-ext';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditProject, SchemeStatus, SchemeVersion } from '../demo/ext/project-ext';

defineOptions({ name: 'AuditProjectScheme' });

const route = useRoute();
const router = useRouter();
const pid = String(route.params.id || '');

function statusTagType(s: SchemeStatus): 'default' | 'warning' | 'success' | 'error' {
  if (s === 'APPROVED') return 'success';
  if (s === 'REVIEWING') return 'warning';
  if (s === 'RETURNED') return 'error';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const project = ref<AuditProject | null>(null);
const rows = ref<SchemeVersion[]>([]);

const stats = computed(() => ({
  total: rows.value.length,
  approved: rows.value.filter(s => s.approveStatus === 'APPROVED').length,
  reviewing: rows.value.filter(s => s.approveStatus === 'REVIEWING').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    project.value = await projectApi.project.get(pid);
    rows.value = await projectApi.scheme.versions(pid);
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

// ---------------- 编辑 / 保存 ----------------

const editModal = reactive({
  show: false,
  id: '',
  saving: false,
  form: { version: '', objective: '', scope: '', focus: '', schedule: '', staffing: '', note: '' }
});

function openEdit(s: SchemeVersion): void {
  editModal.id = s.id;
  editModal.form = {
    version: s.version,
    objective: s.objective,
    scope: s.scope,
    focus: s.focus,
    schedule: s.schedule,
    staffing: s.staffing,
    note: s.note
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.objective.trim()) {
    toastError('请填写审计目标');
    return;
  }
  editModal.saving = true;
  try {
    await projectApi.scheme.update(editModal.id, editModal.form);
    toastOk('方案已保存');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 新建版本 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { version: '', objective: '', scope: '', focus: '', schedule: '', staffing: '', note: '' }
});

function openCreate(): void {
  const maxMinor = rows.value.reduce((m, s) => {
    const mm = /^V?\d+\.(\d+)$/.exec(s.version);
    return mm ? Math.max(m, Number(mm[1])) : m;
  }, 0);
  createModal.form = {
    version: `V1.${maxMinor + 1}`,
    objective: '',
    scope: '',
    focus: '',
    schedule: '',
    staffing: '',
    note: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.version.trim()) {
    toastError('请填写版本号');
    return;
  }
  if (!createModal.form.objective.trim()) {
    toastError('请填写审计目标');
    return;
  }
  createModal.saving = true;
  try {
    await projectApi.scheme.save({ projectId: pid, ...createModal.form });
    toastOk('方案版本已创建（草稿），可继续编辑后提交审批');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 提交 / 审批 ----------------

const reviewModal = reactive({
  show: false,
  saving: false,
  id: '',
  action: 'APPROVED' as 'APPROVED' | 'RETURNED',
  opinion: ''
});

function openReview(s: SchemeVersion, action: 'APPROVED' | 'RETURNED'): void {
  reviewModal.id = s.id;
  reviewModal.action = action;
  reviewModal.opinion = '';
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!reviewModal.opinion.trim()) {
    toastError('请填写审批意见');
    return;
  }
  reviewModal.saving = true;
  try {
    if (reviewModal.action === 'APPROVED') {
      await projectApi.scheme.approve(reviewModal.id, reviewModal.opinion.trim());
      toastOk('方案已批准，审批意见与审批人已留痕');
    } else {
      await projectApi.scheme.reject(reviewModal.id, reviewModal.opinion.trim());
      toastOk('方案已退回，退回意见已留痕');
    }
    reviewModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

async function submit(s: SchemeVersion): Promise<void> {
  try {
    await projectApi.scheme.submit(s.id);
    toastOk('方案已提交审批，等待分管领导复核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!rows.value.length) {
    toastError('暂无方案版本可导出');
    return;
  }
  downloadCsv(
    `审计方案版本_${project.value?.code || pid}.csv`,
    ['版本', '状态', '审计目标', '审计范围', '重点内容', '时间安排', '人员分工', '编制人', '审批人', '创建时间', '审批意见'],
    rows.value.map(s => [
      s.version,
      SCHEME_STATUS_MAP[s.approveStatus],
      s.objective,
      s.scope,
      s.focus,
      s.schedule,
      s.staffing,
      s.author,
      s.approver || '',
      s.createdAt,
      s.note || ''
    ])
  );
  toastOk(`已导出 ${rows.value.length} 个方案版本（CSV）`);
}
</script>

<template>
  <AuditPage
    title="审计方案"
    desc="审计目标、范围、重点内容、时间安排与人员分工的版本管理；方案经审批后作为现场实施依据"
  >
    <AiAdvice :advice="c04Advice('project/scheme')" page-key="project/scheme" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!rows.length" @click="exportCsv">导出版本 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建方案版本</NButton>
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
            <span class="stat-num">{{ stats.total }}</span>
            <span class="stat-label">版本总数</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.approved }}</span>
            <span class="stat-label">已批准</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.reviewing }}</span>
            <span class="stat-label">审核中</span>
          </div>
        </div>

        <div v-if="!rows.length"><NEmpty description="暂无方案版本记录" size="small" /></div>

        <div v-for="s in rows" :key="s.id" class="scheme-card">
          <div class="sc-head">
            <div class="sc-title">
              <span class="mono">{{ s.version }}</span>
              <NTag size="small" :bordered="false" :type="statusTagType(s.approveStatus)">
                {{ SCHEME_STATUS_MAP[s.approveStatus] }}
              </NTag>
            </div>
            <div class="sc-ops">
              <NButton
                text
                type="primary"
                size="tiny"
                :disabled="s.approveStatus === 'APPROVED' || s.approveStatus === 'REVIEWING'"
                @click="openEdit(s)"
              >
                编辑保存
              </NButton>
              <NPopconfirm
                v-if="s.approveStatus === 'DRAFT' || s.approveStatus === 'RETURNED'"
                positive-text="确认提交"
                negative-text="取消"
                @positive-click="submit(s)"
              >
                <template #trigger>
                  <NButton text type="warning" size="tiny">提交审批</NButton>
                </template>
                提交后方案进入审批，审批通过前不可编辑，确认提交？
              </NPopconfirm>
              <NButton
                v-if="s.approveStatus === 'REVIEWING'"
                text
                type="success"
                size="tiny"
                @click="openReview(s, 'APPROVED')"
              >
                批准
              </NButton>
              <NButton
                v-if="s.approveStatus === 'REVIEWING'"
                text
                type="error"
                size="tiny"
                @click="openReview(s, 'RETURNED')"
              >
                退回
              </NButton>
            </div>
          </div>
          <div class="sc-grid">
            <div>
              <label>审计目标</label>
              {{ s.objective }}
            </div>
            <div>
              <label>编制人 / 审批人</label>
              {{ s.author }}
              <span class="sep">/</span>
              {{ s.approver || '待审批' }}
            </div>
            <div>
              <label>时间安排</label>
              {{ s.schedule }}
            </div>
            <div>
              <label>人员分工</label>
              {{ s.staffing }}
            </div>
            <div class="span2">
              <label>审计范围</label>
              {{ s.scope || '-' }}
            </div>
            <div class="span2">
              <label>重点内容</label>
              {{ s.focus || '-' }}
            </div>
          </div>
          <div v-if="s.note" class="sc-note">
            <span class="sc-note-label">{{ s.approveStatus === 'DRAFT' ? '编制备注：' : '审批意见：' }}</span>
            {{ s.note }}
          </div>
        </div>
      </template>
    </NSpin>

    <!-- 编辑方案 -->
    <NModal v-model:show="editModal.show" preset="card" title="编辑审计方案" style="width: 640px">
      <div class="form">
        <div class="f-row">
          <label>版本</label>
          <NInput v-model:value="editModal.form.version" size="small" disabled />
        </div>
        <div class="f-row span2">
          <label>
            审计目标
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.objective" size="small" />
        </div>
        <div class="f-row span2">
          <label>审计范围</label>
          <NInput v-model:value="editModal.form.scope" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>重点内容</label>
          <NInput v-model:value="editModal.form.focus" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>时间安排</label>
          <NInput v-model:value="editModal.form.schedule" size="small" />
        </div>
        <div class="f-row">
          <label>人员分工</label>
          <NInput v-model:value="editModal.form.staffing" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注 / 审批意见</label>
          <NInput v-model:value="editModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 审批弹窗 -->
    <NModal v-model:show="reviewModal.show" preset="card" title="方案审批" style="width: 520px">
      <div class="form">
        <div class="f-row">
          <label>审批结论</label>
          <NSelect
            v-model:value="reviewModal.action"
            size="small"
            :options="[
              { label: '批准', value: 'APPROVED' },
              { label: '退回修改', value: 'RETURNED' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>
            审批意见
            <i>*</i>
          </label>
          <NInput v-model:value="reviewModal.opinion" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">确认</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新建方案版本 -->
    <NModal v-model:show="createModal.show" preset="card" title="新建审计方案版本" style="width: 640px">
      <div class="form">
        <div class="f-row">
          <label>
            版本号
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.version" size="small" placeholder="如 V1.1" />
        </div>
        <div class="f-row span2">
          <label>
            审计目标
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.objective" size="small" />
        </div>
        <div class="f-row span2">
          <label>审计范围</label>
          <NInput v-model:value="createModal.form.scope" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>重点内容</label>
          <NInput v-model:value="createModal.form.focus" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row">
          <label>时间安排</label>
          <NInput v-model:value="createModal.form.schedule" size="small" placeholder="如 2026-03-02 ~ 2026-05-15" />
        </div>
        <div class="f-row">
          <label>人员分工</label>
          <NInput v-model:value="createModal.form.staffing" size="small" />
        </div>
        <div class="f-row span2">
          <label>编制备注</label>
          <NInput v-model:value="createModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建草稿</NButton>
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
.scheme-card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.sc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.sc-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
}
.sc-ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
}
.sc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  font-size: 12px;
  color: var(--pv-text);
}
.sc-grid .span2 {
  grid-column: 1 / -1;
}
.sc-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.sep {
  margin: 0 4px;
  color: var(--pv-muted);
}
.sc-note {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.sc-note-label {
  color: var(--pv-text-2);
  font-weight: 600;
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
</style>
