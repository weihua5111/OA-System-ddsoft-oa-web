<script setup lang="ts">
// 20261225-chenweihua：FE-W06-05 审计模型设计器。左侧模型列表，右侧设计器分区（字段选择、过滤条件、关联表、
// 分组聚合、阈值、SQL 预览只读、参数清单、样例回测、保存草稿、发布）；发布前必须完成回测；互链模型运行页。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete } from '../demo/ext/depth-C08';
import { MODEL_STATUS_MAP, MODEL_TYPE_MAP, MODEL_TYPE_OPTIONS } from '../demo/ext/analytics-core';
import type { AuditModel, ModelStatus, ModelType } from '../demo/ext/analytics-core';

defineOptions({ name: 'AuditAnalyticsModel' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const list = ref<AuditModel[]>([]);
const currentId = ref('');

const current = computed(() => list.value.find(m => m.id === currentId.value) || null);

function statusTagType(status: ModelStatus): 'success' | 'warning' | 'info' | 'default' {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'TESTING':
      return 'info';
    case 'OFFLINE':
      return 'warning';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const data = await analyticsCoreApi.model.list();
    list.value = c08FilterDeleted('analytics.model', data || []);
    if (!currentId.value && list.value.length) currentId.value = list.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const { removingId, removeOne: removeModelOverlay } = useC08Delete('analytics.model', load, { entityLabel: '模型' });
async function removeModel(r: AuditModel): Promise<void> {
  await removeModelOverlay(r.id, r.name);
  if (currentId.value === r.id) currentId.value = list.value[0]?.id || '';
}

// ---------------- 新增模型 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', type: 'RULE' as ModelType }
});

function openCreate(): void {
  modal.form = { name: '', type: 'RULE' };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写模型名称');
    return;
  }
  modal.saving = true;
  try {
    const id = await analyticsCoreApi.model.create(f);
    toastOk('模型草稿已创建');
    modal.show = false;
    await load();
    currentId.value = id;
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 设计器操作 ----------------

/** 当前执行中的设计器动作，防止重复提交 */
const busyAction = ref('');

async function backtest(): Promise<void> {
  if (!current.value) return;
  busyAction.value = 'backtest';
  try {
    const res = await analyticsCoreApi.model.backtest(current.value.id);
    toastOk(`样例回测完成：命中 ${res.hitCount} 条，准确率 ${res.accuracy}%，结果已写入模型`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyAction.value = '';
  }
}

async function saveDraft(): Promise<void> {
  if (!current.value) return;
  busyAction.value = 'draft';
  try {
    await analyticsCoreApi.model.saveDraft(current.value.id);
    toastOk('模型草稿已保存');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyAction.value = '';
  }
}

async function publish(): Promise<void> {
  if (!current.value) return;
  busyAction.value = 'publish';
  try {
    await analyticsCoreApi.model.publish(current.value.id);
    toastOk(`模型「${current.value.name}」已发布，可在模型运行中调用`);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyAction.value = '';
  }
}

/** 真实复制只读 SQL 预览到剪贴板 */
async function copySql(): Promise<void> {
  const sql = current.value?.sqlPreview || '';
  if (!sql) {
    toastError('当前模型暂无可复制的 SQL');
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(sql);
    } else {
      const ta = document.createElement('textarea');
      ta.value = sql;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    toastOk('SQL 预览已复制到剪贴板');
  } catch (e) {
    toastError(e, '复制失败，请手动选择文本复制');
  }
}

const backtestResult = computed(() =>
  current.value?.backtested
    ? { hitCount: current.value.backtestHitCount, accuracy: current.value.backtestAccuracy }
    : null
);
</script>

<template>
  <AuditPage
    title="审计模型设计器"
    desc="配置模型字段、过滤条件、关联表、分组聚合与阈值，生成只读 SQL 预览；回测通过后方可发布"
  >
    <PageAiAdvice page-key="analytics/model" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增模型</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="layout">
        <PanelCard title="模型列表" extra="规则 / 统计 / 机器学习 / 图分析">
          <div class="model-list">
            <div
              v-for="item in list"
              :key="item.id"
              class="model-item"
              :class="{ active: item.id === currentId }"
              @click="currentId = item.id"
            >
              <div class="mi-head">
                <span class="mi-code">{{ item.code }}</span>
                <span class="mi-head-right">
                  <NTag size="tiny" :bordered="false" :type="statusTagType(item.status)">
                    {{ MODEL_STATUS_MAP[item.status] }}
                  </NTag>
                  <NPopconfirm @positive-click="removeModel(item)">
                    <template #trigger>
                      <NButton text type="error" size="tiny" :loading="removingId === item.id" @click.stop>
                        删除
                      </NButton>
                    </template>
                    确认删除模型「{{ item.name }}」？演示内存态，刷新复位。
                  </NPopconfirm>
                </span>
              </div>
              <div class="mi-name">{{ item.name }}</div>
              <div class="mi-meta">
                <span>{{ MODEL_TYPE_MAP[item.type] }}</span>
                <span>{{ item.version }}</span>
              </div>
            </div>
            <NEmpty v-if="!list.length" description="暂无模型，可新建审计分析模型" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增模型</NButton>
            </NEmpty>
          </div>
        </PanelCard>

        <PanelCard v-if="current" :title="current.name" :extra="`版本 ${current.version}`">
          <div class="designer-ops">
            <NButton size="small" type="info" :loading="busyAction === 'backtest'" @click="backtest">样例回测</NButton>
            <NButton
              size="small"
              :loading="busyAction === 'draft'"
              :disabled="current.status === 'OFFLINE'"
              @click="saveDraft"
            >
              保存草稿
            </NButton>
            <NPopconfirm
              :disabled="!current.backtested || current.status === 'OFFLINE' || busyAction === 'publish'"
              positive-text="确认发布"
              negative-text="取消"
              @positive-click="publish"
            >
              <template #trigger>
                <NButton
                  size="small"
                  type="primary"
                  :loading="busyAction === 'publish'"
                  :disabled="!current.backtested || current.status === 'OFFLINE'"
                >
                  发布模型
                </NButton>
              </template>
              确认发布模型「{{ current.name }}」？发布后将可在模型运行与预警规则中引用。
            </NPopconfirm>
            <NButton size="small" @click="router.push('/audit/analytics/run')">进入模型运行</NButton>
            <NPopconfirm v-if="current" @positive-click="removeModel(current)">
              <template #trigger>
                <NButton size="small" type="error" ghost :loading="removingId === current.id">删除当前模型</NButton>
              </template>
              确认删除当前模型「{{ current.name }}」？演示内存态，刷新复位。
            </NPopconfirm>
          </div>
          <p v-if="!current.backtested" class="ops-hint">模型尚未完成样例回测，发布按钮暂不可用。</p>
          <div v-if="backtestResult" class="backtest-row">
            <div class="bt-item">
              <span class="bt-label">回测命中数</span>
              <span class="bt-value">{{ backtestResult.hitCount }}</span>
            </div>
            <div class="bt-item">
              <span class="bt-label">回测准确率</span>
              <span class="bt-value">{{ backtestResult.accuracy }}%</span>
            </div>
          </div>

          <div class="d-grid">
            <div class="d-block">
              <label>选择字段</label>
              <div class="chips">
                <NTag v-for="f in current.fields" :key="f" size="small" :bordered="false" type="info">{{ f }}</NTag>
                <span v-if="!current.fields.length" class="empty-inline">未选择字段</span>
              </div>
            </div>
            <div class="d-block">
              <label>关联表</label>
              <div class="chips">
                <NTag v-for="t in current.joinTables" :key="t" size="small" :bordered="false" type="info">{{ t }}</NTag>
                <span v-if="!current.joinTables.length" class="empty-inline">无关联表</span>
              </div>
            </div>
            <div class="d-block">
              <label>过滤条件</label>
              <p>{{ current.filters || '-' }}</p>
            </div>
            <div class="d-block">
              <label>分组聚合</label>
              <p>{{ current.groupBy || '-' }}</p>
            </div>
            <div class="d-block">
              <label>阈值配置</label>
              <p>{{ current.threshold || '-' }}</p>
            </div>
            <div class="d-block">
              <label>参数清单</label>
              <div class="chips">
                <NTag v-for="p in current.params" :key="p" size="small" :bordered="false">{{ p }}</NTag>
                <span v-if="!current.params.length" class="empty-inline">无参数</span>
              </div>
            </div>
          </div>

          <div class="d-block">
            <div class="sql-head">
              <label>SQL 预览（只读校验：仅允许 SELECT 语句，禁止写入与 DDL 操作）</label>
              <NButton size="tiny" quaternary type="primary" @click="copySql">复制 SQL</NButton>
            </div>
            <pre class="sql-box">{{ current.sqlPreview }}</pre>
          </div>
        </PanelCard>

        <PanelCard v-else title="设计器">
          <div class="empty">请选择左侧模型进行配置</div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 新增模型 -->
    <NDrawer v-model:show="modal.show" :width="480" placement="right">
      <NDrawerContent title="新增模型" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              模型名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
          </div>
          <div class="f-row span2">
            <label>模型类型</label>
            <NSelect v-model:value="modal.form.type" size="small" :options="MODEL_TYPE_OPTIONS" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">创建草稿</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.model-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.model-item {
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  min-width: 0;
}
.model-item:hover {
  border-color: var(--pv-primary);
}
.model-item.active {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.mi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.mi-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.mi-name {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.mi-meta {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.designer-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.ops-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.backtest-row {
  display: flex;
  gap: 16px;
  margin-bottom: 12px;
}
.bt-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bt-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bt-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.d-block {
  font-size: 12px;
  min-width: 0;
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
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.empty-inline {
  font-size: 12px;
  color: var(--pv-muted);
}
.sql-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.sql-head label {
  margin-bottom: 0;
}
.sql-box {
  margin: 0;
  padding: 12px 12px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  white-space: pre-wrap;
  overflow-x: auto;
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
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
