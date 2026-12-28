<script setup lang="ts">
/**
 * 并排对比画布：左侧参考（本地图 / 网址），右侧生成页（同源代理 iframe，sandbox 无脚本；无预览时如实展示摘要），
 * 差异高亮（SSIM / 轮次 / worstTiles）、视口切换（1440/768/390）、区块级操作与应用/回滚入口。
 * 应用/回滚按钮只派发事件，由父级经 FE-06 Action 通道执行；无 draftId 时如实提示不可应用。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { computed } from 'vue';
import type { VisionAssetView, VisualBlockItem, VisualCloneKind, VisualRunResult } from '../../../core/ai/visionTypes';
import ViewportSwitch from './ViewportSwitch.vue';

const props = defineProps<{
  kind: VisualCloneKind;
  referenceUrl: string;
  asset: VisionAssetView | null;
  result: VisualRunResult | null;
  blocks: VisualBlockItem[];
  viewport: number;
  viewportOptions: number[];
  previewUrl: string;
  busy: boolean;
  draftId: string;
  applyUnavailableReason: string;
  canApply: boolean;
  canRollback: boolean;
  appliedDraftId: string;
  applyNotice: string;
  executing: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:viewport', value: number): void;
  (e: 'acceptBlock', block: VisualBlockItem): void;
  (e: 'regenerateBlock', block: VisualBlockItem): void;
  (e: 'adjustBlock', block: VisualBlockItem): void;
  (e: 'apply'): void;
  (e: 'rollback'): void;
}>();

const diff = computed(() => props.result?.diff ?? null);
const mapping = computed(() => props.result?.mapping ?? null);
const referenceLabel = computed(() => {
  if (props.kind === 'image') {
    if (props.asset?.assetName) return props.asset.assetName;
    return props.asset?.assetId ? `资产 ${props.asset.assetId}` : '参考图片';
  }
  return props.result?.requestedUrl || '参考网址';
});
const finalUrlText = computed(() => props.result?.finalUrl || props.result?.requestedUrl || '');
const frameWidth = computed(() => `${Math.min(props.viewport, 1440)}px`);
const blockBusy = computed(() => props.busy || props.executing);

function blockKindLabel(kind: VisualBlockItem['kind']): string {
  if (kind === 'mapped') return '已映射';
  if (kind === 'unmapped') return '未映射';
  return 'diff 修正';
}

function ssimText(value: number): string {
  return Number.isFinite(value) ? value.toFixed(3) : '0.000';
}

function percentText(value: number): string {
  return `${(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100).toFixed(1)}%`;
}
</script>

<template>
  <section class="sc" data-role="side-by-side-compare">
    <header class="sc__head">
      <strong>并排对比</strong>
      <ViewportSwitch
        :model-value="props.viewport"
        :options="props.viewportOptions"
        :disabled="props.busy"
        @update:model-value="emit('update:viewport', $event)"
      />
    </header>

    <div class="sc__grid">
      <div class="sc__pane" data-role="compare-left">
        <header class="sc__pane-head">
          <strong>参考{{ props.kind === 'image' ? '图片' : '网址' }}</strong>
          <span class="sc__meta">{{ referenceLabel }}</span>
        </header>
        <img
          v-if="props.kind === 'image' && props.referenceUrl"
          class="sc__ref-img"
          :src="props.referenceUrl"
          alt="参考图片"
          referrerpolicy="no-referrer"
        />
        <div v-else-if="props.kind === 'image'" class="sc__placeholder" data-role="compare-reference-empty">
          <span v-if="props.asset">
            参考图片已上传为受管资产 {{ props.asset.assetId }}（{{ props.asset.width }}×{{ props.asset.height }}）
          </span>
          <span v-else>尚未提供参考图片（本地仅展示所选图片，不热链外网）。</span>
        </div>
        <div v-else class="sc__placeholder" data-role="compare-url-reference">
          <span class="sc__url" :title="finalUrlText">{{ finalUrlText || '尚未提供网址' }}</span>
          <span v-if="props.result?.mode" class="sc__meta">
            模式 {{ props.result.mode }}{{ props.result.degraded ? ' · 已降级' : '' }}
          </span>
        </div>
      </div>

      <div class="sc__pane" data-role="compare-right">
        <header class="sc__pane-head">
          <strong>生成页面</strong>
          <span class="sc__meta">视口 {{ props.viewport }}px · 只读预览</span>
        </header>
        <iframe
          v-if="props.previewUrl"
          class="sc__iframe"
          data-role="compare-preview-iframe"
          :src="props.previewUrl"
          :title="`生成页面只读预览（${props.viewport}px 视口）`"
          sandbox=""
          referrerpolicy="no-referrer"
          :style="{ width: frameWidth }"
        />
        <div v-else class="sc__placeholder" data-role="compare-unavailable">
          <span>
            后端本次 run 未返回可渲染预览（无 previewToken / 草稿 HTML），无法在 iframe
            中渲染生成页；以下为结构化结果摘要。
          </span>
          <template v-if="props.result">
            <span class="sc__meta">
              状态 {{ props.result.status }}{{ props.result.mode ? ` · 模式 ${props.result.mode}` : '' }}
              {{ props.result.degraded ? ' · 已降级' : '' }}
              {{ props.result.nodeCount ? ` · 节点 ${props.result.nodeCount}` : '' }}
            </span>
            <span v-if="mapping" class="sc__meta">
              Catalog 映射 {{ mapping.mappedElements }}/{{ mapping.totalElements }}（覆盖率
              {{ percentText(mapping.mappingCoverage) }}）
            </span>
            <span v-if="diff" class="sc__meta">
              SSIM {{ ssimText(diff.initialSsim) }} → {{ ssimText(diff.finalSsim) }} · 轮次 {{ diff.rounds }}
            </span>
          </template>
          <span v-else class="sc__meta">等待生成结果。</span>
        </div>
      </div>
    </div>

    <section class="sc__diff" data-role="diff-highlight">
      <header class="sc__pane-head">
        <strong>差异高亮</strong>
        <span v-if="diff" class="sc__meta">
          SSIM {{ ssimText(diff.initialSsim) }} → {{ ssimText(diff.finalSsim) }} ·
          {{ diff.converged ? '已收敛' : diff.stabilized ? '已稳定' : '未收敛' }}
          <template v-if="diff.stopReason">· {{ diff.stopReason }}</template>
          <template v-if="diff.renderMethod">· 渲染 {{ diff.renderMethod }}</template>
          <template v-if="diff.renderOk === false">· 渲染未成功</template>
        </span>
      </header>
      <div v-if="diff && diff.roundRecords.length" class="sc__rounds">
        <div
          v-for="round in diff.roundRecords"
          :key="round.round"
          class="sc__round"
          :class="{ 'is-accepted': round.accepted }"
          :data-role="`diff-round-${round.round}`"
        >
          <span class="sc__round-head">
            第 {{ round.round }} 轮 · SSIM {{ ssimText(round.ssim) }}（Δ {{ round.delta >= 0 ? '+' : ''
            }}{{ round.delta }}） · 像素差 {{ percentText(round.pixelDiffRatio) }} ·
            {{ round.accepted ? '已采纳' : '未采纳' }}
          </span>
          <div v-if="round.worstTiles.length" class="sc__tiles">
            <span
              v-for="tile in round.worstTiles"
              :key="tile"
              class="sc__tile"
              data-role="diff-tile"
              :title="`差异最大瓦片：${tile}`"
            >
              {{ tile }}
            </span>
          </div>
          <span v-if="round.patchedNodeIds.length" class="sc__meta">
            定点修正节点：{{ round.patchedNodeIds.join('、') }}
          </span>
        </div>
      </div>
      <p v-else class="sc__meta" data-role="diff-empty">
        {{
          props.result
            ? '后端未返回视觉 diff 轮次（可能未开启预览渲染或渲染失败），不伪造差异高亮。'
            : '生成后展示视觉 diff 轮次与差异瓦片。'
        }}
      </p>
    </section>

    <section class="sc__blocks" data-role="block-list">
      <header class="sc__pane-head">
        <strong>区块级操作</strong>
        <span class="sc__meta">共 {{ props.blocks.length }} 项（来自映射类型 / 未映射元素 / diff 命中节点）</span>
      </header>
      <div v-if="props.blocks.length" class="sc__block-items">
        <article
          v-for="block in props.blocks"
          :key="block.id"
          class="sc__block"
          :class="`is-${block.kind}`"
          data-role="block-item"
        >
          <div class="sc__block-info">
            <span class="sc__block-label">
              {{ block.label }}
              <span class="sc__tag">{{ blockKindLabel(block.kind) }}</span>
            </span>
            <span class="sc__meta">{{ block.detail }}</span>
          </div>
          <div class="sc__block-actions">
            <button
              type="button"
              class="sc__btn"
              :disabled="blockBusy"
              data-role="block-accept"
              :aria-label="`接受区块 ${block.label}`"
              @click="emit('acceptBlock', block)"
            >
              接受
            </button>
            <button
              type="button"
              class="sc__btn"
              :disabled="blockBusy"
              data-role="block-regenerate"
              :aria-label="`重新生成区块 ${block.label}`"
              @click="emit('regenerateBlock', block)"
            >
              重生成
            </button>
            <button
              type="button"
              class="sc__btn"
              :disabled="blockBusy"
              data-role="block-adjust"
              :aria-label="`调整区块 ${block.label}`"
              @click="emit('adjustBlock', block)"
            >
              调整
            </button>
          </div>
        </article>
      </div>
      <p v-else class="sc__meta" data-role="block-empty">
        {{
          props.result ? '本次结果未返回可列出的映射类型 / 未映射元素 / diff 节点。' : '生成后列出可操作的区块清单。'
        }}
      </p>
    </section>

    <section class="sc__apply" data-role="apply-bar">
      <div class="sc__apply-info">
        <strong>应用与回滚（经 AI 动作通道）</strong>
        <span v-if="props.draftId" class="sc__meta" data-role="apply-draft-id">草稿 {{ props.draftId }}</span>
        <span v-if="props.appliedDraftId" class="sc__meta" data-role="apply-applied">
          已应用草稿 {{ props.appliedDraftId }}
        </span>
        <p v-if="props.applyUnavailableReason" class="sc__notice" data-role="apply-unavailable">
          {{ props.applyUnavailableReason }}
        </p>
        <p v-if="props.applyNotice" class="sc__notice" data-role="apply-notice" role="status" aria-live="polite">
          {{ props.applyNotice }}
        </p>
      </div>
      <div class="sc__apply-actions">
        <button
          type="button"
          class="sc__btn is-primary"
          :disabled="!props.canApply"
          data-role="visual-apply"
          aria-label="经 studio.ai.draft.apply 应用视觉复刻草稿"
          :title="props.draftId ? '走 Action Mesh：studio.ai.draft.apply' : '无 draftId，无法应用'"
          @click="emit('apply')"
        >
          应用草稿
        </button>
        <button
          type="button"
          class="sc__btn"
          :disabled="!props.canRollback"
          data-role="visual-rollback"
          aria-label="经 studio.ai.draft.rollback 回滚已应用草稿"
          :title="props.appliedDraftId ? '走 Action Mesh：studio.ai.draft.rollback' : '尚无已应用草稿'"
          @click="emit('rollback')"
        >
          回滚
        </button>
      </div>
    </section>
  </section>
</template>

<style scoped>
.sc {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.sc__head,
.sc__pane-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sc__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.sc__pane,
.sc__diff,
.sc__blocks,
.sc__apply {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  background: var(--studio-muted, #f8fafc);
}
.sc__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.sc__ref-img {
  max-width: 100%;
  max-height: 260px;
  object-fit: contain;
  border-radius: 4px;
  background: var(--studio-surface, #fff);
}
.sc__iframe {
  max-width: 100%;
  height: 320px;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 4px;
  background: #fff;
}
.sc__placeholder {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 96px;
  padding: 8px;
  border: 1px dashed var(--studio-border, #cbd5e1);
  border-radius: 6px;
  color: var(--studio-fg-muted, #475569);
  word-break: break-word;
  background: var(--studio-surface, #fff);
}
.sc__url {
  font-family: Consolas, 'SFMono-Regular', Menlo, monospace;
  font-size: 11px;
  word-break: break-all;
}
.sc__rounds {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sc__round {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  background: var(--studio-surface, #fff);
}
.sc__round.is-accepted {
  border-color: var(--studio-success, #16a34a);
}
.sc__round-head {
  font-weight: 600;
  font-size: 11px;
}
.sc__tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.sc__tile {
  border-radius: 4px;
  padding: 0 5px;
  font-size: 10px;
  font-family: Consolas, 'SFMono-Regular', Menlo, monospace;
  border: 1px solid var(--studio-danger, #fca5a5);
  background: var(--studio-muted, #fef2f2);
  color: var(--studio-danger, #991b1b);
}
.sc__block-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow: auto;
}
.sc__block {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 5px 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  background: var(--studio-surface, #fff);
}
.sc__block.is-unmapped {
  border-color: var(--studio-warning, #f59e0b);
}
.sc__block-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 160px;
}
.sc__block-label {
  font-weight: 600;
  word-break: break-word;
}
.sc__tag {
  margin-left: 4px;
  border-radius: 4px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 400;
  border: 1px solid var(--studio-border, #e2e8f0);
  color: var(--studio-fg-muted, #64748b);
}
.sc__block-actions,
.sc__apply-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.sc__apply {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sc__apply-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 200px;
}
.sc__notice {
  margin: 0;
  padding: 4px 6px;
  border-radius: 4px;
  border: 1px solid var(--studio-warning, #f59e0b);
  background: var(--studio-muted, #fffbeb);
  color: var(--studio-warning, #92400e);
  font-size: 11px;
  word-break: break-word;
}
.sc__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 11px;
  cursor: pointer;
}
.sc__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: var(--studio-on-primary, #fff);
}
.sc__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
