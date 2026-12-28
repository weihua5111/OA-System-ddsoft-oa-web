<script setup lang="ts">
// 20261225-chenweihua：FE-W22-04 外部专家库。
// 专家列表（领域 / 可用状态 + 关键词筛选分页）；详情抽屉含履历、擅长方向与评价；邀请专家弹窗；可用 / 暂停切换。
// 数据出口：talentCoreApi.expert。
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
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { EXPERT_STATUS_MAP } from '../demo/ext/talent-core';
import type { Expert, ExpertReview, ExpertStatus } from '../demo/ext/talent-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'TalentExpert' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<Expert[]>([]);
const total = ref(0);
const fields = ref<string[]>([]);

const query = reactive({
  field: null as string | null,
  available: null as ExpertStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const fieldOptions = computed(() => fields.value.map(f => ({ label: f, value: f })));
const statusOptions = [
  { label: '可邀约', value: 'AVAILABLE' },
  { label: '已暂停', value: 'PAUSED' }
];

function statusTagType(status: ExpertStatus): 'success' | 'default' {
  return status === 'AVAILABLE' ? 'success' : 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await talentCoreApi.expert.page({
      field: query.field,
      available: query.available,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadFields(): Promise<void> {
  try {
    fields.value = await talentCoreApi.expert.fields();
  } catch {
    fields.value = [];
  }
}

onMounted(async () => {
  await loadFields();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.field = null;
  query.available = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Expert | null });

async function openDetail(item: Expert): Promise<void> {
  try {
    detail.item = await talentCoreApi.expert.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  try {
    detail.item = await talentCoreApi.expert.get(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

async function toggle(item: Expert): Promise<void> {
  try {
    await talentCoreApi.expert.toggle(item.id);
    addTrace(item.available === 'AVAILABLE' ? '暂停专家邀约' : '恢复专家邀约', item.name);
    toastOk(item.available === 'AVAILABLE' ? '已暂停邀约' : '已恢复可邀约');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function removeExpert(item: Expert): Promise<void> {
  try {
    await talentCoreApi.expert.remove(item.id);
    addTrace('删除专家', `${item.code} · ${item.name}`);
    toastOk('专家已删除');
    if (detail.item?.id === item.id) detail.show = false;
    await Promise.all([loadFields(), load()]);
  } catch (e) {
    toastError(e);
  }
}

async function addProject(item: Expert): Promise<void> {
  try {
    await talentCoreApi.expert.projectAdd(item.id);
    addTrace('登记参与项目', item.name);
    toastOk('参与项目数已 +1');
    await load();
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function exportExperts(): Promise<void> {
  try {
    const page = await talentCoreApi.expert.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出专家');
      return;
    }
    downloadCsv(
      `外部专家库-${fileStamp()}.csv`,
      ['编号', '姓名', '专业领域', '单位机构', '职称职务', '状态', '参与项目数', '擅长方向', '评价数'],
      page.rows.map(e => [
        e.code,
        e.name,
        e.field,
        e.org,
        e.title,
        EXPERT_STATUS_MAP[e.available],
        e.projects,
        e.skills.join(' / '),
        e.reviews.length
      ])
    );
    addTrace('导出专家库 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 位专家（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 邀请 / 编辑专家 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { name: '', field: '', org: '', title: '', resume: '' }
});

function openInvite(): void {
  modal.id = '';
  modal.form = { name: '', field: '', org: '', title: '', resume: '' };
  modal.show = true;
}

function openEdit(item: Expert): void {
  modal.id = item.id;
  modal.form = { name: item.name, field: item.field, org: item.org, title: item.title, resume: item.resume };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写专家姓名');
    return;
  }
  if (!modal.form.field.trim()) {
    toastError('请填写专业领域');
    return;
  }
  modal.saving = true;
  try {
    if (modal.id) {
      await talentCoreApi.expert.update(modal.id, modal.form);
      addTrace('编辑专家档案', modal.form.name);
      toastOk('专家档案已更新');
    } else {
      await talentCoreApi.expert.invite(modal.form);
      addTrace('登记外部专家', modal.form.name);
      toastOk('专家已登记入库（演示内存态，刷新复位）');
    }
    modal.show = false;
    await Promise.all([loadFields(), load()]);
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 擅长方向子表 ----------------

const skillModal = reactive({ show: false, saving: false, index: -1, value: '' });

function openSkillCreate(): void {
  skillModal.index = -1;
  skillModal.value = '';
  skillModal.show = true;
}

function openSkillEdit(index: number, value: string): void {
  skillModal.index = index;
  skillModal.value = value;
  skillModal.show = true;
}

async function submitSkill(): Promise<void> {
  if (!skillModal.value.trim()) {
    toastError('请填写擅长方向');
    return;
  }
  if (!detail.item) return;
  skillModal.saving = true;
  try {
    await talentCoreApi.expert.skillSave(
      detail.item.id,
      skillModal.value,
      skillModal.index >= 0 ? skillModal.index : undefined
    );
    addTrace(skillModal.index >= 0 ? '编辑擅长方向' : '新增擅长方向', detail.item.name);
    toastOk('擅长方向已保存');
    skillModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    skillModal.saving = false;
  }
}

async function removeSkill(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.expert.skillRemove(detail.item.id, index);
    addTrace('删除擅长方向', detail.item.name);
    toastOk('擅长方向已删除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 评价子表 ----------------

const reviewModal = reactive({
  show: false,
  saving: false,
  index: -1,
  form: { person: '', score: 5, text: '' }
});

function openReviewCreate(): void {
  reviewModal.index = -1;
  reviewModal.form = { person: '', score: 5, text: '' };
  reviewModal.show = true;
}

function openReviewEdit(index: number, r: ExpertReview): void {
  reviewModal.index = index;
  reviewModal.form = { person: r.person, score: r.score, text: r.text };
  reviewModal.show = true;
}

async function submitReview(): Promise<void> {
  if (!reviewModal.form.person.trim() || !reviewModal.form.text.trim()) {
    toastError('请填写评价人与评价内容');
    return;
  }
  if (!Number.isInteger(reviewModal.form.score) || reviewModal.form.score < 1 || reviewModal.form.score > 5) {
    toastError('评分须为 1-5 的整数');
    return;
  }
  if (!detail.item) return;
  reviewModal.saving = true;
  try {
    await talentCoreApi.expert.reviewSave(
      detail.item.id,
      { ...reviewModal.form },
      reviewModal.index >= 0 ? reviewModal.index : undefined
    );
    addTrace(
      reviewModal.index >= 0 ? '编辑专家评价' : '新增专家评价',
      `${detail.item.name} · ${reviewModal.form.score} 星`
    );
    toastOk('评价已保存');
    reviewModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

async function removeReview(index: number): Promise<void> {
  if (!detail.item) return;
  try {
    await talentCoreApi.expert.reviewRemove(detail.item.id, index);
    addTrace('删除专家评价', detail.item.name);
    toastOk('评价已删除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (e: Expert) => h('span', { class: 'mono' }, e.code) },
  {
    title: '姓名',
    key: 'name',
    width: 110,
    render: (e: Expert) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(e) }, () => e.name)
  },
  { title: '专业领域', key: 'field', minWidth: 140 },
  { title: '单位 / 机构', key: 'org', minWidth: 160 },
  { title: '职称 / 职务', key: 'title', minWidth: 140 },
  {
    title: '状态',
    key: 'available',
    width: 100,
    render: (e: Expert) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(e.available) }, () => EXPERT_STATUS_MAP[e.available])
  },
  {
    title: '参与项目',
    key: 'projects',
    width: 100,
    render: (e: Expert) => h('span', { class: 'num' }, String(e.projects))
  },
  {
    title: '操作',
    key: 'ops',
    width: 250,
    render: (e: Expert) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(e) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(e) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggle(e) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                e.available === 'AVAILABLE' ? '暂停' : '恢复'
              ),
            default: () =>
              e.available === 'AVAILABLE'
                ? `确认暂停专家「${e.name}」的邀约？暂停后不出现在可邀约名单。`
                : `确认恢复专家「${e.name}」的可邀约状态？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeExpert(e) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除专家「${e.name}」？其擅长方向与评价将一并删除。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="外部专家库"
    desc="审计条线可邀约的外部行业专家、专业领域、任职机构、参与项目记录与历史评价（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('talent/expert')" page-key="talent/expert" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.field"
          size="small"
          placeholder="专业领域"
          clearable
          :options="fieldOptions"
          style="width: 190px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.available"
          size="small"
          placeholder="可用状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 机构 / 职称 / 擅长"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportExperts">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openInvite">邀请专家</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(e: Expert) => e.id"
        >
          <template #empty>
            <NEmpty description="暂无外部专家" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openInvite">邀请专家</NButton>
              </template>
            </NEmpty>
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

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detail.show = false">关闭</NButton>
            <NButton type="primary" @click="openEdit(detail.item)">编辑档案</NButton>
            <NButton @click="addProject(detail.item)">登记参与项目</NButton>
            <NPopconfirm @positive-click="toggle(detail.item)">
              <template #trigger>
                <NButton type="warning">{{ detail.item.available === 'AVAILABLE' ? '暂停邀约' : '恢复邀约' }}</NButton>
              </template>
              确认变更该专家的邀约状态？
            </NPopconfirm>
            <NPopconfirm @positive-click="removeExpert(detail.item)">
              <template #trigger>
                <NButton type="error">删除</NButton>
              </template>
              确认删除该专家及其擅长方向、评价？
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.code }}</span>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.available)">
              {{ EXPERT_STATUS_MAP[detail.item.available] }}
            </NTag>
            <span>{{ detail.item.field }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>单位 / 机构</label>
            {{ detail.item.org }}
          </div>
          <div>
            <label>职称 / 职务</label>
            {{ detail.item.title }}
          </div>
          <div>
            <label>参与项目</label>
            {{ detail.item.projects }} 项
          </div>
        </div>

        <div class="d-block">
          <label>履历简介</label>
          <p class="text">{{ detail.item.resume }}</p>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>擅长方向（{{ detail.item.skills.length }}）</label>
            <NButton size="tiny" type="primary" @click="openSkillCreate">新增方向</NButton>
          </div>
          <div v-if="detail.item.skills.length" class="skill-list">
            <NTag
              v-for="(s, i) in detail.item.skills"
              :key="`${s}-${i}`"
              size="small"
              :bordered="false"
              type="info"
              closable
              @close="removeSkill(i)"
            >
              <span class="skill-tag" @click="openSkillEdit(i, s)">{{ s }}</span>
            </NTag>
          </div>
          <NEmpty v-else description="暂无登记擅长方向" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openSkillCreate">新增方向</NButton>
            </template>
          </NEmpty>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>历史评价（{{ detail.item.reviews.length }}）</label>
            <NButton size="tiny" type="primary" @click="openReviewCreate">新增评价</NButton>
          </div>
          <div v-if="detail.item.reviews.length" class="review-list">
            <div v-for="(r, i) in detail.item.reviews" :key="i" class="review-row">
              <div class="review-head">
                <span>{{ r.person }} · 评分 {{ r.score }} / 5</span>
                <span class="review-ops">
                  <NButton text type="primary" size="tiny" @click="openReviewEdit(i, r)">编辑</NButton>
                  <NPopconfirm @positive-click="removeReview(i)">
                    <template #trigger>
                      <NButton text type="error" size="tiny">删除</NButton>
                    </template>
                    确认删除该条评价？
                  </NPopconfirm>
                </span>
              </div>
              <div class="review-text">{{ r.text }}</div>
            </div>
          </div>
          <NEmpty v-else description="暂无历史评价" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openReviewCreate">新增评价</NButton>
            </template>
          </NEmpty>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 邀请 / 编辑专家弹窗 -->
    <NDrawer v-model:show="modal.show" :width="520" placement="right">
      <NDrawerContent :title="modal.id ? '编辑专家档案' : '邀请 / 登记专家'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="30" placeholder="专家姓名" />
          </div>
          <div class="f-row">
            <label>
              专业领域
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.field" size="small" maxlength="50" placeholder="如：财务审计与舞弊调查" />
          </div>
          <div class="f-row">
            <label>单位 / 机构</label>
            <NInput v-model:value="modal.form.org" size="small" maxlength="80" placeholder="如：外部会计师事务所" />
          </div>
          <div class="f-row">
            <label>职称 / 职务</label>
            <NInput
              v-model:value="modal.form.title"
              size="small"
              maxlength="50"
              placeholder="如：合伙人 / 注册会计师"
            />
          </div>
          <div class="f-row span2">
            <label>履历简介</label>
            <NInput
              v-model:value="modal.form.resume"
              type="textarea"
              size="small"
              :rows="4"
              maxlength="500"
              show-count
              placeholder="从业经历、专业资格与代表项目"
            />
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

    <!-- 擅长方向弹窗 -->
    <NModal
      v-model:show="skillModal.show"
      preset="card"
      :title="skillModal.index >= 0 ? '编辑擅长方向' : '新增擅长方向'"
      style="width: 440px"
    >
      <NInput
        v-model:value="skillModal.value"
        size="small"
        maxlength="40"
        placeholder="如：信息系统审计 / 舞弊调查"
        @keyup.enter="submitSkill"
      />
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="skillModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="skillModal.saving" @click="submitSkill">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 评价弹窗 -->
    <NModal
      v-model:show="reviewModal.show"
      preset="card"
      :title="reviewModal.index >= 0 ? '编辑评价' : '新增专家评价'"
      style="width: 480px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>评价人</label>
          <NInput
            v-model:value="reviewModal.form.person"
            size="small"
            maxlength="30"
            placeholder="如：审计一部 王雅琴"
          />
        </div>
        <div class="f-row">
          <label>评分</label>
          <NInputNumber
            v-model:value="reviewModal.form.score"
            :min="1"
            :max="5"
            :show-button="false"
            style="width: 140px"
          />
          <span class="unit">分（1-5）</span>
        </div>
        <div class="f-row align-start">
          <label>评价内容</label>
          <NInput
            v-model:value="reviewModal.form.text"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            show-count
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="reviewModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReview">保存</NButton>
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  text-align: right;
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
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.text {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.skill-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.review-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.review-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text);
}
.score {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.review-text {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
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
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row.align-start {
  align-items: start;
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.sub-head label {
  margin-bottom: 0;
}
.skill-tag {
  cursor: pointer;
}
.review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.review-ops {
  display: inline-flex;
  gap: 4px;
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.trace-panel {
  margin-top: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.unit {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
