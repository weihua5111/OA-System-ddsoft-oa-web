<script setup lang="ts">
// 20261226：需求追溯 FE-W33-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W33-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：文档智能中心（W33-07/08，R1 p27–33）：分类识别 → 要素抽取 → 规则审核 → 字段人工确认 → MUST 未处置阻断通过。
// 依赖：api-grc.ts（/docai/doc、field/confirm、review/dispose、confirm）；被依赖：导航「债务与文档」。
// 约束：AI 只出候选值/建议，字段确认与通过由人工触发；MUST 级审核项未处置时禁止确认通过（硬阻断，非提示）。
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NSwitch } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { DocScene } from './demo/grc-store';
import type { AiAdviceData, DocField, DocItem } from './types-grc';

const loading = ref(false);
const err = ref('');
const docs = ref<DocItem[]>([]);
const scenes = ref<DocScene[]>([]);
const activeId = ref('');
const busy = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [list, sceneList] = await Promise.all([grcApi.docai.docs(), grcApi.docai.scenes()]);
    docs.value = list;
    scenes.value = sceneList;
    if (!activeId.value && docs.value.length) activeId.value = docs.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const cur = computed(() => docs.value.find(d => d.id === activeId.value) || docs.value[0]);

const mustHitUndisposed = computed(() =>
  cur.value ? cur.value.reviews.filter(r => r.level === 'MUST' && r.hit && !r.disposed) : []
);
const fieldsUnconfirmed = computed(() => (cur.value ? cur.value.fields.filter(f => !f.confirmed) : []));
const canConfirm = computed(
  () =>
    Boolean(cur.value) &&
    cur.value.status === 'PARSED' &&
    mustHitUndisposed.value.length === 0 &&
    fieldsUnconfirmed.value.length === 0
);

const DOC_STATUS: Record<DocItem['status'], { tone: 'green' | 'neutral' | 'red'; text: string }> = {
  PARSED: { tone: 'neutral', text: 'AI 已解析 · 待人工确认' },
  CONFIRMED: { tone: 'green', text: '已确认' },
  REJECTED: { tone: 'red', text: '已驳回' }
};
const statusTone = computed<'green' | 'neutral' | 'red'>(() => {
  const s = cur.value?.status;
  return s ? DOC_STATUS[s].tone : 'neutral';
});
const statusText = computed(() => {
  const s = cur.value?.status;
  return s ? DOC_STATUS[s].text : '';
});

async function confirmField(key: string): Promise<void> {
  if (!cur.value) return;
  busy.value = `f-${key}`;
  try {
    await grcApi.docai.confirmField(cur.value.id, key);
    toastOk('字段已确认');
  } catch (e) {
    err.value = errText(e, '字段确认失败');
  } finally {
    busy.value = '';
  }
}

async function dispose(code: string): Promise<void> {
  if (!cur.value) return;
  busy.value = `r-${code}`;
  try {
    await grcApi.docai.disposeReview(cur.value.id, code);
    toastOk('审核项已处置（留痕）');
  } catch (e) {
    err.value = errText(e, '审核项处置失败');
  } finally {
    busy.value = '';
  }
}

async function confirmDoc(): Promise<void> {
  if (!cur.value || !canConfirm.value) return;
  busy.value = 'doc';
  try {
    await grcApi.docai.confirmDoc(cur.value.id);
    toastOk('文档已确认通过，已写入下游台账');
  } catch (e) {
    err.value = errText(e, '确认通过失败');
  } finally {
    busy.value = '';
  }
}

const SCENE_DESC: Record<string, string> = {
  CONTRACT: '付款/违约/担保条款抽取 + 合规条款比对',
  INVOICE: '发票要素抽取、重复报销与虚假票据识别',
  LETTER: '函证回函要素抽取与差异比对',
  REPORT: '数据一致性、口径引用校验',
  VOUCHER: '凭证—账簿—报表三向比对与异常取证'
};

// ---------------- C06：抽取任务新增 / 删除、字段编辑、场景启停、导出 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { name: '', docType: '合同', scene: '合同审查' }
});
const DOC_TYPE_OPTIONS = ['合同', '公文', '审计报告', '票据', '表单', '凭证', '制度文件', '尽调材料'].map(v => ({
  label: v,
  value: v
}));
const SCENE_OPTIONS = computed(() => scenes.value.map(s => ({ label: s.name, value: s.name })));

function openCreate(): void {
  createModal.form = { name: '', docType: '合同', scene: scenes.value[0]?.name ?? '合同审查' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写文档名称');
    return;
  }
  createModal.saving = true;
  try {
    const doc = await grcApi.docai.create({ ...createModal.form, name: createModal.form.name.trim() });
    toastOk('抽取任务已创建（演示内存态，AI 解析结果为演示种子）');
    createModal.show = false;
    await load();
    activeId.value = doc.id;
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

async function removeDoc(id: string): Promise<void> {
  try {
    await grcApi.docai.remove(id);
    toastOk('文档任务已删除（演示内存态）');
    if (activeId.value === id) activeId.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

const editingField = ref('');
const fieldDraft = ref('');

function startEditField(f: DocField): void {
  editingField.value = f.key;
  fieldDraft.value = f.value;
}

async function saveField(f: DocField): Promise<void> {
  if (!cur.value) return;
  if (!fieldDraft.value.trim()) {
    toastError('字段值不能为空');
    return;
  }
  try {
    await grcApi.docai.updateField(cur.value.id, f.key, fieldDraft.value.trim());
    toastOk('字段值已修改，确认状态已重置，需重新人工确认');
    editingField.value = '';
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function toggleScene(s: DocScene, enabled: boolean): Promise<void> {
  try {
    await grcApi.docai.toggleScene(s.key, enabled);
    s.enabled = enabled;
    toastOk(`场景包「${s.name}」已${enabled ? '启用' : '停用'}（演示内存态）`);
  } catch (e) {
    toastError(e);
  }
}

function exportDocsCsv(): void {
  if (!docs.value.length) {
    toastError('暂无文档可导出');
    return;
  }
  downloadCsv(
    `文档AI抽取台账-${fileStamp()}.csv`,
    ['文档编号', '文档名称', '类型', '场景', 'AI分类', '分类置信度', '状态', '字段数', '待确认字段', 'MUST未处置'],
    docs.value.map(d => [
      d.id,
      d.name,
      d.docType,
      d.scene,
      d.classifiedType,
      `${Math.round(d.classifyConfidence * 100)}%`,
      DOC_STATUS[d.status].text,
      d.fields.length,
      d.fields.filter(f => !f.confirmed).length,
      d.reviews.filter(r => r.level === 'MUST' && r.hit && !r.disposed).length
    ])
  );
  toastOk(`已导出 ${docs.value.length} 份文档台账（CSV）`);
}

const advice = computed<AiAdviceData | null>(() => {
  const d = cur.value;
  if (!d) return null;
  const hitMust = d.reviews.filter(r => r.level === 'MUST' && r.hit).length;
  const hitWarn = d.reviews.filter(r => r.level === 'WARN' && r.hit).length;
  return {
    title: `${d.name} 审核建议`,
    text:
      `分类为「${d.classifiedType}」（置信 ${Math.round(d.classifyConfidence * 100)}%）；要素抽取 ${d.fields.length} 项，` +
      `待人工确认 ${d.fields.filter(f => !f.confirmed).length} 项；规则审核命中：MUST ${hitMust} 项、WARN ${hitWarn} 项。${
        mustHitUndisposed.value.length
          ? `存在 ${mustHitUndisposed.value.length} 项 MUST 未处置，系统已阻断通过，请先逐项核实并处置。`
          : '所有 MUST 已处置，建议人工抽检低置信字段后再确认通过（建议，需人工确认）。'
      }`,
    basis: [
      '分类与要素抽取：LLM 建议态输出，置信 <85% 必须人工确认',
      `规则审核：MUST 阻断 / WARN 提示（命中 ${d.reviews.filter(r => r.hit).length} 项）`,
      '通过阻断条件在服务端同样校验（不依赖前端按钮禁用）'
    ],
    confidence: d.classifyConfidence,
    mode: 'LLM 抽取 + 规则审核 · 演示口径'
  };
});

function fieldConfTone(c: number): 'red' | 'yellow' | 'green' {
  if (c >= 0.85) return 'green';
  if (c >= 0.7) return 'yellow';
  return 'red';
}
function docTone(s: DocItem['status']): 'green' | 'neutral' | 'red' {
  return DOC_STATUS[s].tone;
}
function docShortText(s: DocItem['status']): string {
  if (s === 'CONFIRMED') return '已确认';
  if (s === 'REJECTED') return '已驳回';
  return '待确认';
}
function reviewTone(hit: boolean, disposed: boolean): 'green' | 'info' | 'red' {
  if (!hit) return 'green';
  return disposed ? 'info' : 'red';
}
function reviewText(hit: boolean, disposed: boolean): string {
  if (!hit) return '未命中';
  return disposed ? '已处置' : '命中待处置';
}
</script>

<template>
  <AuditPage
    title="文档智能中心"
    desc="分类识别 · 要素抽取 · 规则审核（MUST 阻断 / WARN 提示）· 人工确认后接入下游台账"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <NButton size="small" @click="exportDocsCsv">导出台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增抽取任务</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !docs.length">
      <div class="layout">
        <PanelCard title="待处理文档" :extra="`${docs.length} 份`">
          <div class="doc-list">
            <NEmpty v-if="!docs.length" description="暂无待处理文档，点击页头「新增抽取任务」" size="small" />
            <div
              v-for="d in docs"
              :key="d.id"
              class="doc-item"
              :class="{ on: cur && d.id === cur.id }"
              role="button"
              tabindex="0"
              @click="activeId = d.id"
              @keyup.enter="activeId = d.id"
            >
              <span class="doc-name">{{ d.name }}</span>
              <span class="doc-meta">{{ d.docType }} · {{ d.scene }}</span>
              <span class="doc-item-foot">
                <LightTag :tone="docTone(d.status)" :text="docShortText(d.status)" />
                <NPopconfirm @positive-click="removeDoc(d.id)">
                  <template #trigger>
                    <NButton size="tiny" text type="error" @click.stop>删除</NButton>
                  </template>
                  确认删除文档任务「{{ d.name }}」？（演示内存态）
                </NPopconfirm>
              </span>
            </div>
          </div>
        </PanelCard>

        <div v-if="cur" class="main">
          <PanelCard :title="cur.name" :extra="`类型 ${cur.docType} · 场景 ${cur.scene}`">
            <template #extra>
              <LightTag :tone="statusTone" :text="statusText" />
            </template>

            <div class="cls-row">
              <span class="cls-k">AI 分类结果</span>
              <b class="cls-v">{{ cur.classifiedType }}</b>
              <LightTag
                :tone="cur.classifyConfidence >= 0.85 ? 'green' : 'yellow'"
                :text="`置信 ${Math.round(cur.classifyConfidence * 100)}%`"
              />
              <span class="cls-note">
                {{ cur.classifyConfidence >= 0.85 ? '≥85% 自动采纳' : '＜85% 需人工确认类型后方可进入抽取' }}
              </span>
            </div>

            <div class="sec-h">
              要素抽取
              <span class="sec-sub">待确认 {{ fieldsUnconfirmed.length }} / {{ cur.fields.length }}</span>
            </div>
            <div class="fields">
              <div v-for="f in cur.fields" :key="f.key" class="fld" :class="{ confirmed: f.confirmed }">
                <div class="fld-head">
                  <span class="fld-label">{{ f.label }}</span>
                  <span class="fld-value" :class="{ low: f.confidence < 0.85 }">{{ f.value }}</span>
                  <LightTag :tone="fieldConfTone(f.confidence)" :text="`置信 ${Math.round(f.confidence * 100)}%`" />
                  <LightTag v-if="f.confirmed" tone="green" text="已确认" />
                </div>
                <div class="fld-src">原文片段：{{ f.snippet }}</div>
                <div v-if="editingField === f.key" class="fld-edit">
                  <NInput v-model:value="fieldDraft" size="tiny" type="textarea" :rows="2" />
                  <span class="fld-edit-ops">
                    <NButton size="tiny" type="primary" :loading="busy === `f-${f.key}`" @click="saveField(f)">
                      保存修改
                    </NButton>
                    <NButton size="tiny" @click="editingField = ''">取消</NButton>
                  </span>
                </div>
                <div class="fld-foot">
                  <NButton size="tiny" secondary :disabled="cur.status !== 'PARSED'" @click="startEditField(f)">
                    编辑字段值
                  </NButton>
                  <NButton
                    v-if="!f.confirmed"
                    size="tiny"
                    type="primary"
                    secondary
                    :loading="busy === `f-${f.key}`"
                    :disabled="cur.status !== 'PARSED'"
                    @click="confirmField(f.key)"
                  >
                    确认字段值
                  </NButton>
                </div>
              </div>
            </div>

            <div class="sec-h">
              规则审核
              <span class="sec-sub">MUST 命中未处置 {{ mustHitUndisposed.length }} 项</span>
            </div>
            <div class="reviews">
              <div
                v-for="r in cur.reviews"
                :key="r.code"
                class="rev"
                :class="{ off: !r.hit, must: r.level === 'MUST' && r.hit && !r.disposed }"
              >
                <div class="rev-head">
                  <LightTag
                    :tone="r.level === 'MUST' ? 'red' : 'yellow'"
                    :text="r.level === 'MUST' ? 'MUST 阻断' : 'WARN 提示'"
                  />
                  <span class="rev-code">{{ r.code }}</span>
                  <span class="rev-rule">{{ r.rule }}</span>
                  <LightTag :tone="reviewTone(r.hit, r.disposed)" :text="reviewText(r.hit, r.disposed)" />
                </div>
                <template v-if="r.hit">
                  <div class="rev-snippet">命中片段：{{ r.snippet }}</div>
                  <div class="rev-sug">处理建议：{{ r.suggestion }}</div>
                </template>
                <div class="rev-foot">
                  <NButton
                    v-if="r.hit && !r.disposed"
                    size="tiny"
                    secondary
                    :loading="busy === `r-${r.code}`"
                    :disabled="cur.status !== 'PARSED'"
                    @click="dispose(r.code)"
                  >
                    标记已处置
                  </NButton>
                </div>
              </div>
              <div v-if="!cur.reviews.length" class="empty">该文档未配置审核规则</div>
            </div>

            <div class="footer">
              <span class="footer-tip">
                <template v-if="cur.status !== 'PARSED'">
                  该文档已{{ cur.status === 'CONFIRMED' ? '确认' : '驳回' }}，如需修改请走变更流程。
                </template>
                <template v-else-if="mustHitUndisposed.length">
                  存在 {{ mustHitUndisposed.length }} 项 MUST 未处置，已阻断确认通过。
                </template>
                <template v-else-if="fieldsUnconfirmed.length">
                  尚有 {{ fieldsUnconfirmed.length }} 项字段未人工确认。
                </template>
                <template v-else>全部字段已确认、MUST 已处置，可确认通过。</template>
              </span>
              <NButton
                size="small"
                type="primary"
                :disabled="!canConfirm"
                :loading="busy === 'doc'"
                @click="confirmDoc"
              >
                确认通过
              </NButton>
            </div>
          </PanelCard>
        </div>
        <div v-else class="main">
          <PanelCard title="文档详情"><div class="empty">请选择左侧文档</div></PanelCard>
        </div>
      </div>

      <PanelCard
        title="文档智能场景包"
        :extra="`${scenes.filter(s => s.enabled).length}/${scenes.length} 已启用 · 场景包 = 类型字典 + 抽取字段模板 + 审核规则包`"
      >
        <div class="scenes">
          <div v-for="s in scenes" :key="s.key" class="scene" :class="{ off: !s.enabled }">
            <div class="scene-head">
              <b class="scene-name">{{ s.name }}</b>
              <NSwitch :value="s.enabled" size="small" @update:value="(v: boolean) => toggleScene(s, v)" />
            </div>
            <span class="scene-desc">{{ SCENE_DESC[s.key] || '场景化抽取字段模板与审核规则包' }}</span>
            <span class="scene-state">{{ s.enabled ? '已启用' : '已停用' }}（演示内存态）</span>
          </div>
        </div>
        <NEmpty v-if="!scenes.length" description="暂无场景包" size="small" />
      </PanelCard>
    </NSpin>

    <NModal v-model:show="createModal.show" preset="card" title="新增文档抽取任务" style="width: 480px">
      <div class="c06-form">
        <div class="f-row">
          <label>
            文档名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.name" size="small" placeholder="如：2026 年度审计报告-XX 公司" />
        </div>
        <div class="f-row">
          <label>文档类型</label>
          <NSelect v-model:value="createModal.form.docType" size="small" :options="DOC_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>审核场景</label>
          <NSelect v-model:value="createModal.form.scene" size="small" :options="SCENE_OPTIONS" />
        </div>
        <div class="c06-tip">
          新建任务为演示内存态空壳（字段与审核规则需上传解析后生成），刷新复位；既有种子文档不受影响。
        </div>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建任务</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261227-chenweihua：列内卡片撑满整列，避免底部留空 */
.main > .pc {
  flex: 1 1 0;
}
.doc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.doc-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.doc-item:hover {
  background: var(--pv-fill);
}
.doc-item.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.doc-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  word-break: break-all;
}
.doc-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.cls-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 12px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.cls-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.cls-v {
  font-size: 14px;
  color: var(--pv-text);
}
.cls-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.sec-h {
  display: flex;
  align-items: baseline;
  gap: 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.sec-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
.fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fld {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.fld.confirmed {
  background: var(--pv-fill);
}
.fld-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.fld-label {
  flex: 0 0 110px;
  font-size: 12px;
  color: var(--pv-muted);
}
.fld-value {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
  word-break: break-all;
}
.fld-value.low {
  text-decoration: underline dotted rgb(var(--warning-color));
  text-underline-offset: 3px;
}
.fld-src {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.fld-foot {
  display: flex;
  justify-content: flex-end;
}
.fld-foot:empty {
  display: none;
}
.reviews {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rev {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rev.off {
  opacity: 0.7;
}
.rev-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.rev-code {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rev-rule {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text);
}
.rev-snippet,
.rev-sug {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.rev-foot {
  display: flex;
  justify-content: flex-end;
}
.rev-foot:empty {
  display: none;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.footer-tip {
  min-width: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.scenes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 12px 16px;
}
.scene {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.scene-name {
  font-size: 13px;
  color: var(--pv-text);
}
.scene-desc {
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
.empty {
  padding: 24px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.doc-item {
  cursor: pointer;
}
.doc-item-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.fld-edit {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.fld-edit-ops {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.scene-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.scene.off {
  opacity: 0.6;
}
.scene-state {
  font-size: 11px;
  color: var(--pv-muted);
}
.c06-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.c06-form .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-tip {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 1100px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
