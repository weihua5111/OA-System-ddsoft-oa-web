<script setup lang="ts">
/**
 * 条件构造器 UI（文档 34 §7.1 / 审计 C3）。
 * 意图：多分支 if / else-if / else + 子句 AND/OR + 分支内嵌套动作（禁再套 conditional）。
 * 20260923-chenweihua
 *
 * @author chenweihua
 */

import { computed } from 'vue';
import {
  addClause,
  addElse,
  addElseIf,
  addNestedAction,
  branchLabel,
  canAddElse,
  canAddElseIf,
  isElseBranch,
  nestedActionTypes,
  patchNestedAction,
  removeBranch,
  removeClause,
  removeNestedAction,
  setBranchOp,
  setClauseExpression,
  setNestedActionType
} from '../../core/event/conditionBranches';
import { actionLabel } from '../../core/event/actionCatalog';
import type { EventAction, EventActionType, EventConditionBranch } from '../../types/event';

const props = defineProps<{
  branches: EventConditionBranch[];
  /** 动作分组（已按低代码开关过滤）；嵌套动作会再剔掉 conditional */
  actionGroups: { id: string; label: string; types: EventActionType[] }[];
  pages: { id: string; name: string }[];
}>();

const emit = defineEmits<{
  change: [branches: EventConditionBranch[], label: string];
}>();

defineOptions({ name: 'StudioConditionBuilder' });

/** 嵌套动作分组：剔掉 conditional，随 actionGroups 变。20260923-chenweihua */
const nestedGroups = computed(() =>
  props.actionGroups
    .map(g => ({
      ...g,
      types: nestedActionTypes(g.types)
    }))
    .filter(g => g.types.length > 0)
);

function apply(next: EventConditionBranch[], label: string) {
  emit('change', next, label);
}

function onOp(bi: number, event: Event) {
  const op = (event.target as HTMLSelectElement).value as 'and' | 'or';
  apply(setBranchOp(props.branches, bi, op), '条件组合');
}

function onExpr(bi: number, ci: number, event: Event) {
  apply(setClauseExpression(props.branches, bi, ci, (event.target as HTMLInputElement).value), '条件表达式');
}

function onNestedType(bi: number, ai: number, event: Event) {
  apply(
    setNestedActionType(props.branches, bi, ai, (event.target as HTMLSelectElement).value as EventActionType),
    '分支动作'
  );
}

function onNestedTarget(bi: number, ai: number, event: Event) {
  apply(
    patchNestedAction(props.branches, bi, ai, {
      targetId: (event.target as HTMLSelectElement | HTMLInputElement).value
    }),
    '分支目标'
  );
}

function onNestedDelay(bi: number, ai: number, event: Event) {
  const n = Number((event.target as HTMLInputElement).value);
  apply(patchNestedAction(props.branches, bi, ai, { delayMs: Number.isFinite(n) ? n : 0 }), '分支等待');
}

function onNestedMode(bi: number, ai: number, event: Event) {
  apply(
    patchNestedAction(props.branches, bi, ai, {
      mode: (event.target as HTMLSelectElement).value as EventAction['mode']
    }),
    '分支模式'
  );
}

function onNestedVarName(bi: number, ai: number, event: Event) {
  const name = (event.target as HTMLInputElement).value.trim();
  const prev = props.branches[bi]?.actions[ai]?.variable?.value ?? '';
  apply(patchNestedAction(props.branches, bi, ai, { variable: { id: name, value: prev } }), '分支变量');
}

function onNestedVarValue(bi: number, ai: number, event: Event) {
  const raw = (event.target as HTMLInputElement).value;
  const id = props.branches[bi]?.actions[ai]?.variable?.id ?? '';
  let value: string | number | boolean = raw;
  if (raw === 'true') value = true;
  else if (raw === 'false') value = false;
  else if (raw !== '' && Number.isFinite(Number(raw)) && /^-?\d+(\.\d+)?$/.test(raw)) value = Number(raw);
  apply(patchNestedAction(props.branches, bi, ai, { variable: { id, value } }), '分支变量值');
}

function onNestedToast(bi: number, ai: number, event: Event) {
  const message = (event.target as HTMLInputElement).value;
  const act = props.branches[bi]?.actions[ai];
  apply(
    patchNestedAction(props.branches, bi, ai, {
      params: { ...(act?.params ?? {}), message }
    }),
    '分支提示'
  );
}

function onNestedEventName(bi: number, ai: number, event: Event) {
  apply(
    patchNestedAction(props.branches, bi, ai, {
      eventName: (event.target as HTMLInputElement).value
    }),
    '分支事件名'
  );
}
</script>

<template>
  <div class="studio-cond">
    <div v-for="(branch, bi) in branches" :key="bi" class="studio-cond__branch">
      <div class="studio-cond__branch-head">
        <span class="studio-cond__label">{{ branchLabel(bi, branches) }}</span>
        <select
          v-if="!isElseBranch(branch)"
          class="studio-select studio-cond__op"
          :value="branch.op === 'or' ? 'or' : 'and'"
          title="子句组合"
          @change="onOp(bi, $event)"
        >
          <option value="and">并且 (AND)</option>
          <option value="or">或者 (OR)</option>
        </select>
        <button
          type="button"
          class="studio-icon-btn"
          title="删除分支"
          @click="apply(removeBranch(branches, bi), '删除条件分支')"
        >
          <span class="i-lucide-trash-2" />
        </button>
      </div>

      <template v-if="!isElseBranch(branch)">
        <div v-for="(clause, ci) in branch.clauses" :key="ci" class="studio-cond__clause">
          <input
            class="studio-input"
            type="text"
            placeholder="条件表达式，如 score > 60"
            :value="clause.expression"
            @change="onExpr(bi, ci, $event)"
          />
          <button
            type="button"
            class="studio-icon-btn"
            title="删除条件"
            :disabled="branch.clauses.length <= 1"
            @click="apply(removeClause(branches, bi, ci), '删除条件')"
          >
            <span class="i-lucide-x" />
          </button>
        </div>
        <button type="button" class="studio-cond__link" @click="apply(addClause(branches, bi), '添加条件')">
          ＋ 添加条件
        </button>
      </template>
      <p v-else class="studio-cond__else-hint">无条件，作为兜底分支</p>

      <div class="studio-cond__actions">
        <div v-for="(act, ai) in branch.actions" :key="act.id ?? ai" class="studio-cond__action">
          <div class="studio-cond__action-head">
            <select class="studio-select" :value="act.type" @change="onNestedType(bi, ai, $event)">
              <optgroup v-for="g in nestedGroups" :key="g.id" :label="g.label">
                <option v-for="t in g.types" :key="t" :value="t">{{ actionLabel(t) }}</option>
              </optgroup>
            </select>
            <button
              type="button"
              class="studio-icon-btn"
              title="删除动作"
              @click="apply(removeNestedAction(branches, bi, ai), '删除分支动作')"
            >
              <span class="i-lucide-trash-2" />
            </button>
          </div>
          <div v-if="act.type === 'navigate'" class="studio-cond__params">
            <select class="studio-select" :value="act.targetId ?? ''" @change="onNestedTarget(bi, ai, $event)">
              <option value="">选择页面</option>
              <option v-for="p in pages" :key="p.id" :value="p.id">{{ p.name || p.id }}</option>
            </select>
          </div>
          <div v-else-if="act.type === 'wait'" class="studio-cond__params">
            <input
              class="studio-input"
              type="number"
              min="0"
              :value="act.delayMs ?? 0"
              @change="onNestedDelay(bi, ai, $event)"
            />
            <span class="studio-cond__unit">ms</span>
          </div>
          <div v-else-if="act.type === 'showHide' || act.type === 'focus'" class="studio-cond__params">
            <input
              class="studio-input"
              type="text"
              placeholder="目标节点 id"
              :value="act.targetId ?? ''"
              @change="onNestedTarget(bi, ai, $event)"
            />
            <select
              v-if="act.type === 'showHide'"
              class="studio-select"
              :value="act.mode ?? 'toggle'"
              @change="onNestedMode(bi, ai, $event)"
            >
              <option value="show">显示</option>
              <option value="hide">隐藏</option>
              <option value="toggle">切换</option>
            </select>
            <select v-else class="studio-select" :value="act.mode ?? 'focus'" @change="onNestedMode(bi, ai, $event)">
              <option value="focus">聚焦</option>
              <option value="blur">失焦</option>
            </select>
          </div>
          <div v-else-if="act.type === 'setVariable'" class="studio-cond__params">
            <input
              class="studio-input"
              type="text"
              placeholder="变量名"
              :value="act.variable?.id ?? ''"
              @change="onNestedVarName(bi, ai, $event)"
            />
            <input
              class="studio-input"
              type="text"
              placeholder="值"
              :value="act.variable?.value ?? ''"
              @change="onNestedVarValue(bi, ai, $event)"
            />
          </div>
          <div v-else-if="act.type === 'raiseEvent'" class="studio-cond__params">
            <input
              class="studio-input"
              type="text"
              placeholder="事件名"
              :value="act.eventName ?? ''"
              @change="onNestedEventName(bi, ai, $event)"
            />
          </div>
          <div v-else-if="act.type === 'toast'" class="studio-cond__params">
            <input
              class="studio-input"
              type="text"
              placeholder="提示文案"
              :value="typeof act.params?.message === 'string' ? act.params.message : ''"
              @change="onNestedToast(bi, ai, $event)"
            />
          </div>
          <div
            v-else-if="
              act.type === 'openUrl' ||
              act.type === 'openOverlay' ||
              act.type === 'closeOverlay' ||
              act.type === 'swapOverlay' ||
              act.type === 'scrollTo' ||
              act.type === 'setText' ||
              act.type === 'setImage' ||
              act.type === 'changeVariant' ||
              act.type === 'enableDisable' ||
              act.type === 'setSelected' ||
              act.type === 'setOpacity' ||
              act.type === 'resize' ||
              act.type === 'move' ||
              act.type === 'rotate' ||
              act.type === 'zOrder' ||
              act.type === 'mediaPlay' ||
              act.type === 'openDrawer' ||
              act.type === 'refreshComponent' ||
              act.type === 'submitForm' ||
              act.type === 'validateForm' ||
              act.type === 'fetchData' ||
              act.type === 'back'
            "
            class="studio-cond__params"
          >
            <input
              v-if="act.type === 'openUrl'"
              class="studio-input"
              type="text"
              placeholder="URL"
              :value="act.url ?? ''"
              @change="
                apply(
                  patchNestedAction(branches, bi, ai, { url: ($event.target as HTMLInputElement).value }),
                  '分支 URL'
                )
              "
            />
            <input
              v-else-if="act.type !== 'back' && act.type !== 'closeOverlay'"
              class="studio-input"
              type="text"
              placeholder="目标 id"
              :value="act.targetId ?? ''"
              @change="onNestedTarget(bi, ai, $event)"
            />
          </div>
        </div>
        <button type="button" class="studio-cond__link" @click="apply(addNestedAction(branches, bi), '添加分支动作')">
          ＋ 添加动作
        </button>
      </div>
    </div>

    <div class="studio-cond__footer">
      <button
        v-if="canAddElseIf(branches)"
        type="button"
        class="studio-cond__link"
        @click="apply(addElseIf(branches), '添加否则如果')"
      >
        ＋ 否则如果
      </button>
      <button
        v-if="canAddElse(branches)"
        type="button"
        class="studio-cond__link"
        @click="apply(addElse(branches), '添加否则')"
      >
        ＋ 否则
      </button>
    </div>
  </div>
</template>

<style scoped>
.studio-cond {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.studio-cond__branch {
  padding: 6px 8px;
  border: 1px solid var(--studio-border, #e5e7eb);
  border-radius: 4px;
  background: var(--studio-surface, #fff);
}
.studio-cond__branch-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}
.studio-cond__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--studio-fg, #111);
  flex-shrink: 0;
}
.studio-cond__op {
  flex: 1;
  min-width: 0;
  font-size: 11px;
}
.studio-cond__clause {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 4px;
}
.studio-cond__clause .studio-input {
  flex: 1;
  min-width: 0;
}
.studio-cond__else-hint {
  margin: 0 0 6px;
  font-size: 11px;
  color: var(--studio-fg-muted, #6b7280);
}
.studio-cond__actions {
  margin-top: 4px;
  padding-left: 6px;
  border-left: 2px solid var(--studio-border, #e5e7eb);
}
.studio-cond__action {
  margin-bottom: 6px;
}
.studio-cond__action-head {
  display: flex;
  align-items: center;
  gap: 4px;
}
.studio-cond__action-head .studio-select {
  flex: 1;
  min-width: 0;
}
.studio-cond__params {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
  align-items: center;
}
.studio-cond__params .studio-input,
.studio-cond__params .studio-select {
  flex: 1;
  min-width: 72px;
}
.studio-cond__unit {
  font-size: 11px;
  color: var(--studio-fg-muted, #6b7280);
}
.studio-cond__link {
  display: inline-block;
  margin-top: 2px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--studio-fg-muted, #6b7280);
  font-size: 11px;
  cursor: pointer;
  text-align: left;
}
.studio-cond__link:hover {
  color: var(--studio-fg, #111);
}
.studio-cond__footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.studio-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--studio-fg-muted, #6b7280);
  cursor: pointer;
  flex-shrink: 0;
}
.studio-icon-btn:hover:not(:disabled) {
  color: #b91c1c;
}
.studio-icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.studio-icon-btn .i-lucide-trash-2,
.studio-icon-btn .i-lucide-x {
  width: 12px;
  height: 12px;
}
</style>
