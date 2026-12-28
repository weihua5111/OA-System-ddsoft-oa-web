<script setup lang="ts">
// 20261225-chenweihua：FE-W08-09 审计成果与建议库。
// 成果列表（建议 / 调研报告 / 案例 / 模型，类型 / 年度 / 采纳状态 + 关键词 + 分页）；采纳与转化统计；详情抽屉；登记成果；采纳 / 推广操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { resKnowledgeApi } from '../api/res-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { AchStatus, AchType, Achievement } from '../demo/ext/res-knowledge';
import { ACH_STATUS_MAP, ACH_TYPE_MAP } from '../demo/ext/res-knowledge';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditKnowledgeAchievement' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<Achievement[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, adopted: 0, promoted: 0, inProgress: 0, adoptionRate: 0 });

const query = reactive({
  keyword: '',
  type: null as AchType | null,
  year: null as number | null,
  status: null as AchStatus | null,
  pageNum: 1,
  pageSize: 8
});

const typeOptions = (Object.keys(ACH_TYPE_MAP) as AchType[]).map(t => ({ label: ACH_TYPE_MAP[t], value: t }));
const statusOptions = (Object.keys(ACH_STATUS_MAP) as AchStatus[]).map(s => ({ label: ACH_STATUS_MAP[s], value: s }));
const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y, y - 1, y - 2].map(v => ({ label: `${v} 年度`, value: v }));
});

const statusTagType: Record<AchStatus, 'default' | 'success' | 'primary' | 'warning'> = {
  IN_PROGRESS: 'warning',
  ADOPTED: 'success',
  PROMOTED: 'primary',
  REJECTED: 'default'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, stat] = await Promise.all([resKnowledgeApi.achPage(query), resKnowledgeApi.achStats()]);
    rows.value = page.rows;
    total.value = page.total;
    Object.assign(stats, stat);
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

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Achievement | null });

async function openDetail(a: Achievement): Promise<void> {
  try {
    detail.item = await resKnowledgeApi.achGet(a.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 采纳 ----------------

const adoptModal = reactive({
  show: false,
  item: null as Achievement | null,
  adoptionRate: 60 as number | null,
  saving: false
});

function openAdopt(a: Achievement): void {
  adoptModal.item = a;
  adoptModal.adoptionRate = 60;
  adoptModal.show = true;
}

async function submitAdopt(): Promise<void> {
  if (!adoptModal.item) return;
  const rate = Number(adoptModal.adoptionRate);
  if (
    adoptModal.adoptionRate === null ||
    adoptModal.adoptionRate === undefined ||
    Number.isNaN(rate) ||
    rate < 0 ||
    rate > 100
  ) {
    toastError('采纳率必须为 0-100 的数字');
    return;
  }
  adoptModal.saving = true;
  try {
    await resKnowledgeApi.achAdopt(adoptModal.item.id, Number(adoptModal.adoptionRate));
    addTrace('采纳成果', `${adoptModal.item.code} · 采纳率 ${adoptModal.adoptionRate}%`);
    toastOk('成果已采纳');
    adoptModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    adoptModal.saving = false;
  }
}

async function promote(a: Achievement): Promise<void> {
  try {
    await resKnowledgeApi.achPromote(a.id);
    addTrace('推广成果', `${a.code} · ${a.title}`);
    toastOk('已在全系统推广');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function reject(a: Achievement): Promise<void> {
  try {
    await resKnowledgeApi.achReject(a.id);
    addTrace('标记未采纳', `${a.code} · ${a.title}`);
    toastOk('已标记为未采纳');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记成果 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: {
    type: 'SUGGESTION' as AchType,
    title: '',
    year: new Date().getFullYear(),
    owner: '',
    dept: '',
    valueText: '',
    summary: ''
  }
});

function openCreate(): void {
  createModal.id = '';
  createModal.form = {
    type: 'SUGGESTION',
    title: '',
    year: new Date().getFullYear(),
    owner: '当前用户',
    dept: '审计一部',
    valueText: '',
    summary: ''
  };
  createModal.show = true;
}

function openEdit(a: Achievement): void {
  createModal.id = a.id;
  createModal.form = {
    type: a.type,
    title: a.title,
    year: a.year,
    owner: a.owner,
    dept: a.dept,
    valueText: a.valueText === '-' ? '' : a.valueText,
    summary: a.summary
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = createModal.form;
  if (!f.title.trim()) {
    toastError('请填写成果标题');
    return;
  }
  if (!f.owner.trim()) {
    toastError('请填写负责人');
    return;
  }
  if (!f.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  createModal.saving = true;
  try {
    if (createModal.id) {
      await resKnowledgeApi.achUpdate(createModal.id, f);
      addTrace('编辑成果', f.title.trim());
      toastOk('成果信息已更新');
    } else {
      await resKnowledgeApi.achCreate(f);
      addTrace('登记成果', f.title.trim());
      toastOk('成果已登记（前端演示内存态，刷新复位）');
    }
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeAchievement(a: Achievement): Promise<void> {
  try {
    await resKnowledgeApi.achRemove(a.id);
    addTrace('删除成果', `${a.code} · ${a.title}`);
    toastOk('成果已删除');
    if (detail.item?.id === a.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportAchievements(): Promise<void> {
  try {
    const page = await resKnowledgeApi.achPage({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出成果');
      return;
    }
    downloadCsv(
      `审计成果库-${fileStamp()}.csv`,
      ['编号', '标题', '类型', '年度', '状态', '负责人', '部门', '采纳率', '转化价值', '摘要', '登记时间'],
      page.rows.map(a => [
        a.code,
        a.title,
        ACH_TYPE_MAP[a.type],
        a.year,
        ACH_STATUS_MAP[a.status],
        a.owner,
        a.dept,
        `${a.adoptionRate}%`,
        a.valueText,
        a.summary,
        a.createdAt
      ])
    );
    addTrace('导出成果 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 条成果（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: Achievement) => h('span', { class: 'mono' }, r.code) },
  {
    title: '成果标题',
    key: 'title',
    minWidth: 200,
    render: (r: Achievement) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (r: Achievement) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => ACH_TYPE_MAP[r.type])
  },
  { title: '年度', key: 'year', width: 90, render: (r: Achievement) => h('span', { class: 'sub-text' }, r.year) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: Achievement) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType[r.status] }, () => ACH_STATUS_MAP[r.status])
  },
  { title: '负责人', key: 'owner', width: 90, render: (r: Achievement) => h('span', { class: 'sub-text' }, r.owner) },
  {
    title: '采纳率',
    key: 'adoptionRate',
    width: 110,
    render: (r: Achievement) =>
      h('div', { class: 'rate' }, [
        h('div', { class: 'rate-track' }, [h('div', { class: 'rate-fill', style: { width: `${r.adoptionRate}%` } })]),
        h('span', { class: 'rate-num' }, `${r.adoptionRate}%`)
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 280,
    render: (r: Achievement) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'IN_PROGRESS') {
        btns.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openAdopt(r) }, () => '采纳'),
          h(
            NPopconfirm,
            { onPositiveClick: () => reject(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '未采纳'),
              default: () => `确认将成果「${r.title}」标记为未采纳？`
            }
          ),
          h(
            NPopconfirm,
            { onPositiveClick: () => removeAchievement(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除跟进中的成果「${r.title}」？删除后不可恢复。`
            }
          )
        );
      }
      if (r.status === 'REJECTED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeAchievement(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除未采纳成果「${r.title}」？删除后不可恢复。`
            }
          )
        );
      }
      if (r.status === 'ADOPTED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => promote(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '推广'),
              default: () => `确认将已采纳成果「${r.title}」在全系统推广？推广动作将记录留痕。`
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
    title="审计成果与建议库"
    desc="审计建议、调研报告、优秀案例与审计模型的采纳、推广与转化跟踪（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/achievement')" page-key="knowledge/achievement" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="成果类型"
          clearable
          :options="typeOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="采纳状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 编号 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportAchievements">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记成果</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">成果总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.adopted }}</span>
        <span class="stat-label">已采纳</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.promoted }}</span>
        <span class="stat-label">已推广</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.inProgress }}</span>
        <span class="stat-label">跟进中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.adoptionRate }}%</span>
        <span class="stat-label">采纳转化率</span>
      </div>
    </div>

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
          :row-key="(r: Achievement) => r.id"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无成果记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">登记成果</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <PanelCard title="本次会话操作轨迹" class="trace-card">
      <div v-if="!traces.length" class="trace-empty">
        暂无写操作记录；成果登记 / 编辑 / 删除、采纳、推广、未采纳与导出后在此留痕（仅本次会话）。
      </div>
      <ul v-else class="trace-list">
        <li v-for="(t, i) in traces" :key="i">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ ACH_TYPE_MAP[detail.item.type] }}</NTag>
            <NTag size="small" :bordered="false" :type="statusTagType[detail.item.status]">
              {{ ACH_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>负责人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>所属部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>年度</label>
            {{ detail.item.year }}
          </div>
        </div>

        <div class="d-block">
          <label>成果摘要</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>
        <div class="d-block">
          <label>转化价值</label>
          <p>{{ detail.item.valueText || '-' }}</p>
        </div>
        <div class="d-block">
          <label>采纳率</label>
          <p>{{ detail.item.adoptionRate }}% · 登记于 {{ detail.item.createdAt }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status === 'IN_PROGRESS'" size="small" @click="openEdit(detail.item)">
              编辑
            </NButton>
            <NButton
              v-if="detail.item.status === 'IN_PROGRESS'"
              size="small"
              type="success"
              @click="openAdopt(detail.item)"
            >
              采纳
            </NButton>
            <NButton v-if="detail.item.status === 'ADOPTED'" size="small" type="primary" @click="promote(detail.item)">
              推广
            </NButton>
            <NPopconfirm
              v-if="detail.item.status === 'IN_PROGRESS' || detail.item.status === 'REJECTED'"
              @positive-click="removeAchievement(detail.item)"
            >
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除成果「{{ detail.item.title }}」？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 采纳弹窗 -->
    <NDrawer v-model:show="adoptModal.show" :width="480" placement="right">
      <NDrawerContent title="采纳成果" closable>
        <div class="d-block">
          <label>成果</label>
          <p>{{ adoptModal.item?.title }}</p>
        </div>
        <div class="d-block">
          <label>采纳 / 推广程度（0-100）</label>
          <NInputNumber
            v-model:value="adoptModal.adoptionRate"
            size="small"
            :min="0"
            :max="100"
            :step="5"
            style="width: 180px"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="adoptModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="adoptModal.saving" @click="submitAdopt">确认采纳</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑成果 -->
    <NDrawer v-model:show="createModal.show" :width="560" placement="right">
      <NDrawerContent :title="createModal.id ? '编辑审计成果' : '登记审计成果'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>类型</label>
            <NSelect v-model:value="createModal.form.type" size="small" :options="typeOptions" />
          </div>
          <div class="f-row">
            <label>年度</label>
            <NSelect v-model:value="createModal.form.year" size="small" :options="yearOptions" />
          </div>
          <div class="f-row span2">
            <label>
              成果标题
              <i>*</i>
            </label>
            <NInput v-model:value="createModal.form.title" size="small" maxlength="120" />
          </div>
          <div class="f-row">
            <label>负责人</label>
            <NInput v-model:value="createModal.form.owner" size="small" />
          </div>
          <div class="f-row">
            <label>所属部门</label>
            <NInput v-model:value="createModal.form.dept" size="small" />
          </div>
          <div class="f-row span2">
            <label>转化价值说明</label>
            <NInput v-model:value="createModal.form.valueText" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>成果摘要</label>
            <NInput v-model:value="createModal.form.summary" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
  font-size: 28px;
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
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.rate) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.rate-track) {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.rate-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.rate-num) {
  font-size: 12px;
  color: var(--pv-text-2);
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.rate {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.rate-track {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rate-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.rate-num {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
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
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
.err {
  display: flex;
  align-items: center;
  gap: 12px;
}
@media (max-width: 1280px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
