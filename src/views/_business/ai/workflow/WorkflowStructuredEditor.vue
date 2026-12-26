<script setup lang="ts">
/**
 * 工作流节点结构化配置编辑器：消息列表、条件组、字段定义、列表处理、变量赋值、键值映射等。20261230-chenweihua
 */
import { computed } from 'vue';
import { NButton, NIcon, NInput, NInputNumber, NSelect, NSwitch } from 'naive-ui';
import { AddOutline, ArrowDownOutline, ArrowUpOutline, TrashOutline } from '@vicons/ionicons5';

type Row = Record<string, unknown>;
interface CondRow {
  left: string;
  op: string;
  right: string;
}
interface GroupRow {
  id: string;
  logic: string;
  conditions: CondRow[];
}

const props = defineProps<{
  fieldKey: string;
  value: unknown;
  disabled: boolean;
}>();
const emit = defineEmits<{ 'update:value': [value: unknown] }>();
defineOptions({ name: 'AiWorkflowStructuredEditor' });

const roleOptions = [
  { label: 'system', value: 'system' },
  { label: 'user', value: 'user' },
  { label: 'assistant', value: 'assistant' }
];
const typeOptions = ['string', 'number', 'integer', 'boolean', 'array', 'object', 'date', 'select', 'textarea'].map(v => ({
  label: v,
  value: v
}));
const opOptions = [
  ['等于', 'eq'],
  ['不等于', 'ne'],
  ['包含', 'contains'],
  ['不包含', 'not_contains'],
  ['开头是', 'starts_with'],
  ['结尾是', 'ends_with'],
  ['大于', 'gt'],
  ['大于等于', 'gte'],
  ['小于', 'lt'],
  ['小于等于', 'lte'],
  ['属于列表', 'in'],
  ['为空', 'empty'],
  ['不为空', 'not_empty'],
  ['正则', 'regex']
].map(([label, value]) => ({ label, value }));
const logicOptions = [
  { label: '全部满足 AND', value: 'AND' },
  { label: '任一满足 OR', value: 'OR' }
];
const assignOpOptions = ['set', 'append', 'extend', 'clear', 'increment', 'decrement', 'multiply', 'divide'].map(v => ({
  label: v,
  value: v
}));
const listOpOptions = [
  ['过滤', 'filter'],
  ['排序', 'sort'],
  ['去重', 'unique'],
  ['截取', 'limit'],
  ['跳过', 'offset'],
  ['选择字段', 'select'],
  ['反转', 'reverse'],
  ['拍平', 'flatten']
].map(([label, value]) => ({ label, value }));
const sortOrderOptions = [
  { label: '升序', value: 'asc' },
  { label: '降序', value: 'desc' }
];

function str(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function bool(value: unknown): boolean {
  return value === true || value === 'true';
}

function parseRows(value: unknown): Row[] {
  if (Array.isArray(value)) return value.filter(item => item && typeof item === 'object') as Row[];
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed.filter(item => item && typeof item === 'object') as Row[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseObject(value: unknown): Record<string, string> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, str(v)]));
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [k, str(v)]));
      }
    } catch {
      return {};
    }
  }
  return {};
}

const rows = computed<Row[]>(() => parseRows(props.value));
const kvRows = computed<Array<{ key: string; value: string }>>(() =>
  Object.entries(parseObject(props.value)).map(([key, value]) => ({ key, value }))
);
const groups = computed<GroupRow[]>(() =>
  rows.value.map((row, gi) => ({
    id: str(row.id || row.routeId || `route_${gi + 1}`),
    logic: str(row.logic || 'AND').toUpperCase(),
    conditions: Array.isArray(row.conditions)
      ? (row.conditions as Row[]).map(cond => ({
          left: str(cond.left),
          op: str(cond.op || cond.operator || 'eq'),
          right: str(cond.right)
        }))
      : []
  }))
);
const fieldKeyKind = computed(() => {
  if (props.fieldKey === 'extractFields') return 'extract';
  if (props.fieldKey === 'interactionFields') return 'interaction';
  if (props.fieldKey === 'outputSchema') return 'output';
  return 'field';
});
const isKeyValue = computed(() =>
  ['skillInputs', 'pageActionArgs', 'mcpArgs', 'modelParams', 'codeInputs'].includes(props.fieldKey)
);

function commit(next: Row[]): void {
  emit('update:value', next);
}

function patchRow(index: number, key: string, value: unknown): void {
  commit(rows.value.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
}

function addRow(defaults: Row): void {
  commit([...rows.value, { ...defaults }]);
}

function removeRow(index: number): void {
  commit(rows.value.filter((_, i) => i !== index));
}

function moveRow(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= rows.value.length) return;
  const copy = [...rows.value];
  const temp = copy[index];
  copy[index] = copy[target];
  copy[target] = temp;
  commit(copy);
}

function commitGroups(next: GroupRow[]): void {
  emit(
    'update:value',
    next.map(group => ({
      id: group.id,
      logic: group.logic,
      conditions: group.conditions.map(cond => ({ left: cond.left, op: cond.op, right: cond.right }))
    }))
  );
}

function patchGroup(index: number, patch: Partial<GroupRow>): void {
  commitGroups(groups.value.map((group, i) => (i === index ? { ...group, ...patch } : group)));
}

function addGroup(): void {
  commitGroups([
    ...groups.value,
    {
      id: `route_${groups.value.length + 1}`,
      logic: 'AND',
      conditions: [{ left: '{{last}}', op: 'eq', right: '' }]
    }
  ]);
}

function patchGroupCond(groupIndex: number, condIndex: number, patch: Partial<CondRow>): void {
  const group = groups.value[groupIndex];
  if (!group) return;
  patchGroup(groupIndex, {
    conditions: group.conditions.map((cond, i) => (i === condIndex ? { ...cond, ...patch } : cond))
  });
}

function addGroupCond(groupIndex: number): void {
  const group = groups.value[groupIndex];
  if (!group) return;
  patchGroup(groupIndex, {
    conditions: [...group.conditions, { left: '{{last}}', op: 'eq', right: '' }]
  });
}

function removeGroupCond(groupIndex: number, condIndex: number): void {
  const group = groups.value[groupIndex];
  if (!group) return;
  patchGroup(groupIndex, { conditions: group.conditions.filter((_, i) => i !== condIndex) });
}

function addFieldRow(): void {
  if (props.fieldKey === 'extractFields') {
    addRow({ name: '', source: '', required: false });
    return;
  }
  addRow({ name: '', type: 'string', required: false, description: '' });
}

function fieldType(row: Row, value: unknown): void {
  if (props.fieldKey === 'extractFields') return;
  patchRow(rows.value.indexOf(row), 'type', value);
}

function filterConditions(row: Row): CondRow[] {
  if (Array.isArray(row.conditions)) {
    return (row.conditions as Row[]).map(cond => ({
      left: str(cond.left || cond.field),
      op: str(cond.op || cond.operator || 'eq'),
      right: str(cond.right || cond.value)
    }));
  }
  return [{ left: str(row.field), op: str(row.op || row.operator || 'eq'), right: str(row.value) }];
}

function patchFilterCond(rowIndex: number, condIndex: number, patch: Partial<CondRow>): void {
  const row = rows.value[rowIndex];
  if (!row) return;
  const conds = filterConditions(row).map((cond, i) => (i === condIndex ? { ...cond, ...patch } : cond));
  patchRow(rowIndex, 'conditions', conds);
  if (condIndex === 0 && conds.length === 1) {
    const current = rows.value[rowIndex];
    commit(
      rows.value.map((item, i) =>
        i === rowIndex
          ? { ...current, field: conds[0].left, op: conds[0].op, value: conds[0].right, conditions: conds }
          : item
      )
    );
  }
}

function addFilterCond(rowIndex: number): void {
  const row = rows.value[rowIndex];
  if (!row) return;
  const conds = [...filterConditions(row), { left: '', op: 'eq', right: '' }];
  patchRow(rowIndex, 'conditions', conds);
}

function removeFilterCond(rowIndex: number, condIndex: number): void {
  const row = rows.value[rowIndex];
  if (!row) return;
  const conds = filterConditions(row).filter((_, i) => i !== condIndex);
  patchRow(rowIndex, 'conditions', conds.length ? conds : [{ left: '', op: 'eq', right: '' }]);
}

function addListOp(type: string): void {
  const base: Row = { type };
  if (type === 'sort') {
    base.field = '';
    base.order = 'asc';
  } else if (type === 'filter') {
    base.field = '';
    base.op = 'eq';
    base.value = '';
  } else if (type === 'limit' || type === 'offset') {
    base.count = 10;
  } else if (type === 'unique' || type === 'select') {
    base.field = '';
  }
  addRow(base);
}

function selectFields(row: Row): string {
  return Array.isArray(row.fields) ? (row.fields as unknown[]).map(str).join(',') : '';
}

function updateSelectFields(index: number, value: string): void {
  patchRow(
    index,
    'fields',
    value
      .split(',')
      .map(item => item.trim())
      .filter(Boolean)
  );
}

function patchKv(index: number, patch: { key?: string; value?: string }): void {
  const current = kvRows.value.map((item, i) => (i === index ? { ...item, ...patch } : item));
  commitKv(current);
}

function addKv(): void {
  commitKv([...kvRows.value, { key: '', value: '' }]);
}

function removeKv(index: number): void {
  commitKv(kvRows.value.filter((_, i) => i !== index));
}

function commitKv(next: Array<{ key: string; value: string }>): void {
  const out: Record<string, string> = {};
  for (const item of next) {
    if (item.key.trim()) out[item.key.trim()] = item.value;
  }
  emit('update:value', out);
}
</script>

<template>
  <div class="wf-struct">
    <!-- 键值映射 -->
    <template v-if="isKeyValue">
      <div v-if="!kvRows.length" class="wf-struct-empty">尚未配置键值映射</div>
      <div v-for="(item, index) in kvRows" :key="index" class="wf-struct-row is-kv">
        <NInput
          :value="item.key"
          size="small"
          placeholder="键"
          :disabled="disabled"
          @update:value="value => patchKv(index, { key: value })"
        />
        <NInput
          :value="item.value"
          size="small"
          placeholder="值，支持 {{变量}} 模板"
          :disabled="disabled"
          @update:value="value => patchKv(index, { value })"
        />
        <NButton quaternary circle size="small" :disabled="disabled" title="删除" @click="removeKv(index)">
          <template #icon><NIcon :size="14"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addKv">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加映射
      </NButton>
    </template>

    <!-- 条件组 -->
    <template v-else-if="fieldKey === 'conditionGroups'">
      <div v-if="!groups.length" class="wf-struct-empty">
        未配置条件组时按连线上的条件表达式路由；建议按分支路由 ID 配置条件组，并留一条默认分支（else）
      </div>
      <div v-for="(group, gi) in groups" :key="gi" class="wf-struct-card">
        <div class="wf-struct-card-head">
          <NInput
            :value="group.id"
            size="tiny"
            placeholder="分支路由 ID（与连线条件一致），如 vip / else"
            :disabled="disabled"
            @update:value="value => patchGroup(gi, { id: value })"
          />
          <NSelect
            :value="group.logic"
            size="tiny"
            class="wf-struct-logic"
            :options="logicOptions"
            :disabled="disabled"
            @update:value="value => patchGroup(gi, { logic: String(value || 'AND') })"
          />
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除条件组" @click="commitGroups(groups.filter((_, i) => i !== gi))">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <div v-for="(cond, ci) in group.conditions" :key="ci" class="wf-struct-cond">
          <NInput
            :value="cond.left"
            size="tiny"
            placeholder="左值，如 {{last}}"
            :disabled="disabled"
            @update:value="value => patchGroupCond(gi, ci, { left: value })"
          />
          <NSelect
            :value="cond.op"
            size="tiny"
            class="wf-struct-op"
            :options="opOptions"
            :disabled="disabled"
            @update:value="value => patchGroupCond(gi, ci, { op: String(value || 'eq') })"
          />
          <NInput
            :value="cond.right"
            size="tiny"
            placeholder="右值"
            :disabled="disabled"
            @update:value="value => patchGroupCond(gi, ci, { right: value })"
          />
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除条件" @click="removeGroupCond(gi, ci)">
            <template #icon><NIcon :size="12"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NButton size="tiny" quaternary :disabled="disabled" @click="addGroupCond(gi)">
          <template #icon><NIcon :size="12"><AddOutline /></NIcon></template>
          添加条件
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addGroup">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加条件组 / 分支
      </NButton>
    </template>

    <!-- 消息列表 -->
    <template v-else-if="fieldKey === 'messages'">
      <div v-if="!rows.length" class="wf-struct-empty">尚未配置消息，可添加 system / user / assistant 消息</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-card">
        <div class="wf-struct-card-head">
          <NSelect
            :value="str(row.role || 'user')"
            size="tiny"
            class="wf-struct-role"
            :options="roleOptions"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'role', value)"
          />
          <span class="wf-struct-grow" />
          <NButton quaternary circle size="tiny" :disabled="disabled || index === 0" title="上移" @click="moveRow(index, -1)">
            <template #icon><NIcon :size="13"><ArrowUpOutline /></NIcon></template>
          </NButton>
          <NButton
            quaternary
            circle
            size="tiny"
            :disabled="disabled || index === rows.length - 1"
            title="下移"
            @click="moveRow(index, 1)"
          >
            <template #icon><NIcon :size="13"><ArrowDownOutline /></NIcon></template>
          </NButton>
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除消息" @click="removeRow(index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NInput
          :value="str(row.content)"
          type="textarea"
          size="small"
          placeholder="消息内容，支持 {{input}} 等模板变量"
          :disabled="disabled"
          :autosize="{ minRows: 2, maxRows: 6 }"
          @update:value="value => patchRow(index, 'content', value)"
        />
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ role: 'user', content: '' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加消息
      </NButton>
    </template>

    <!-- 字段定义 -->
    <template v-else-if="fieldKey === 'fieldSchema' || fieldKey === 'extractFields' || fieldKey === 'interactionFields' || fieldKey === 'outputSchema'">
      <div v-if="!rows.length" class="wf-struct-empty">尚未定义字段</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-card">
        <div class="wf-struct-row is-field">
          <NInput
            :value="str(row.name)"
            size="tiny"
            placeholder="字段名"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'name', value)"
          />
          <NInput
            v-if="fieldKeyKind === 'extract'"
            :value="str(row.source || row.value || row.name)"
            size="tiny"
            placeholder="来源字段 / 正则 / JSON 路径"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'source', value)"
          />
          <NSelect
            v-else
            :value="str(row.type || 'string')"
            size="tiny"
            :options="typeOptions"
            :disabled="disabled"
            @update:value="value => fieldType(row, value)"
          />
          <div class="wf-struct-bool">
            <NSwitch
              :value="bool(row.required)"
              size="small"
              :disabled="disabled"
              @update:value="value => patchRow(index, 'required', value)"
            />
            <span>必填</span>
          </div>
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除字段" @click="removeRow(index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NInput
          v-if="fieldKeyKind !== 'extract'"
          :value="str(row.description)"
          size="tiny"
          placeholder="字段说明（可选）"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'description', value)"
        />
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addFieldRow">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加字段
      </NButton>
    </template>

    <!-- 意图类别 -->
    <template v-else-if="fieldKey === 'intentClasses'">
      <div v-if="!rows.length" class="wf-struct-empty">未配置类别时按连线分支标签作为意图路由</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-card">
        <div class="wf-struct-row is-intent">
          <NInput
            :value="str(row.id || row.label)"
            size="tiny"
            placeholder="路由 ID（与连线条件一致）"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'id', value)"
          />
          <NInput
            :value="str(row.label)"
            size="tiny"
            placeholder="显示名称"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'label', value)"
          />
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除类别" @click="removeRow(index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>
        <NInput
          :value="str(row.description)"
          size="tiny"
          placeholder="类别说明"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'description', value)"
        />
        <NInput
          :value="Array.isArray(row.keywords) ? row.keywords.join(',') : str(row.keywords)"
          size="tiny"
          placeholder="关键词，逗号分隔"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'keywords', value.split(/[,，]/).map(v => v.trim()).filter(Boolean))"
        />
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ id: '', label: '', description: '', keywords: [] })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加意图类别
      </NButton>
    </template>

    <!-- 列表处理步骤 -->
    <template v-else-if="fieldKey === 'listOperations'">
      <div v-if="!rows.length" class="wf-struct-empty">尚未配置处理步骤，将保持原始列表</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-card">
        <div class="wf-struct-card-head">
          <NSelect
            :value="str(row.type || 'filter')"
            size="tiny"
            class="wf-struct-op"
            :options="listOpOptions"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'type', value)"
          />
          <span class="wf-struct-grow" />
          <NButton quaternary circle size="tiny" :disabled="disabled || index === 0" title="上移" @click="moveRow(index, -1)">
            <template #icon><NIcon :size="13"><ArrowUpOutline /></NIcon></template>
          </NButton>
          <NButton
            quaternary
            circle
            size="tiny"
            :disabled="disabled || index === rows.length - 1"
            title="下移"
            @click="moveRow(index, 1)"
          >
            <template #icon><NIcon :size="13"><ArrowDownOutline /></NIcon></template>
          </NButton>
          <NButton quaternary circle size="tiny" :disabled="disabled" title="删除步骤" @click="removeRow(index)">
            <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
          </NButton>
        </div>

        <template v-if="str(row.type) === 'filter'">
          <div class="wf-struct-sub">
            <span>条件逻辑</span>
            <NSelect
              :value="str(row.logic || 'AND').toUpperCase()"
              size="tiny"
              class="wf-struct-logic"
              :options="logicOptions"
              :disabled="disabled"
              @update:value="value => patchRow(index, 'logic', String(value || 'AND'))"
            />
          </div>
          <div v-for="(cond, ci) in filterConditions(row)" :key="ci" class="wf-struct-cond">
            <NInput
              :value="cond.left"
              size="tiny"
              placeholder="字段，如 status"
              :disabled="disabled"
              @update:value="value => patchFilterCond(index, ci, { left: value })"
            />
            <NSelect
              :value="cond.op"
              size="tiny"
              class="wf-struct-op"
              :options="opOptions"
              :disabled="disabled"
              @update:value="value => patchFilterCond(index, ci, { op: String(value || 'eq') })"
            />
            <NInput
              :value="cond.right"
              size="tiny"
              placeholder="比较值"
              :disabled="disabled"
              @update:value="value => patchFilterCond(index, ci, { right: value })"
            />
            <NButton quaternary circle size="tiny" :disabled="disabled" title="删除条件" @click="removeFilterCond(index, ci)">
              <template #icon><NIcon :size="12"><TrashOutline /></NIcon></template>
            </NButton>
          </div>
          <NButton size="tiny" quaternary :disabled="disabled" @click="addFilterCond(index)">
            <template #icon><NIcon :size="12"><AddOutline /></NIcon></template>
            添加过滤条件
          </NButton>
        </template>

        <div v-else-if="str(row.type) === 'sort'" class="wf-struct-row is-two">
          <NInput
            :value="str(row.field)"
            size="tiny"
            placeholder="排序字段"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'field', value)"
          />
          <NSelect
            :value="str(row.order || 'asc')"
            size="tiny"
            :options="sortOrderOptions"
            :disabled="disabled"
            @update:value="value => patchRow(index, 'order', value)"
          />
        </div>

        <NInput
          v-else-if="str(row.type) === 'unique'"
          :value="str(row.field)"
          size="tiny"
          placeholder="去重字段（留空按整项去重）"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'field', value)"
        />

        <NInputNumber
          v-else-if="str(row.type) === 'limit' || str(row.type) === 'offset'"
          :value="Number(row.count || 0)"
          size="tiny"
          :min="0"
          :max="1000"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'count', value ?? 0)"
        />

        <NInput
          v-else-if="str(row.type) === 'select'"
          :value="selectFields(row) || str(row.field)"
          size="tiny"
          placeholder="保留字段，逗号分隔；留空则取单字段"
          :disabled="disabled"
          @update:value="value => updateSelectFields(index, value)"
        />
      </div>
      <NSelect
        :value="null"
        size="tiny"
        placeholder="添加处理步骤..."
        :options="listOpOptions"
        :disabled="disabled"
        class="wf-struct-add-select"
        @update:value="value => addListOp(String(value || 'filter'))"
      />
    </template>

    <!-- 批量赋值 -->
    <template v-else-if="fieldKey === 'assignOperations'">
      <div v-if="!rows.length" class="wf-struct-empty">可配置多个变量同时赋值</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-row is-assign">
        <NInput
          :value="str(row.target || row.name)"
          size="tiny"
          placeholder="目标变量"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'target', value)"
        />
        <NSelect
          :value="str(row.operator || 'set')"
          size="tiny"
          :options="assignOpOptions"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'operator', value)"
        />
        <NInput
          :value="str(row.value)"
          size="tiny"
          placeholder="值 / 表达式"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'value', value)"
        />
        <NButton quaternary circle size="tiny" :disabled="disabled" title="删除操作" @click="removeRow(index)">
          <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ target: '', operator: 'set', value: '' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加赋值操作
      </NButton>
    </template>

    <!-- 元数据过滤 -->
    <template v-else-if="fieldKey === 'metadataFilters'">
      <div v-if="!rows.length" class="wf-struct-empty">按文档元数据过滤检索结果</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-row is-filter">
        <NSelect
          :value="str(row.field || 'fileName')"
          size="tiny"
          :options="[
            { label: '文件名', value: 'fileName' },
            { label: '文件类型', value: 'fileType' },
            { label: '文件 ID', value: 'fileId' },
            { label: '知识库', value: 'knowledgeBaseCode' },
            { label: '章节路径', value: 'sectionPath' },
            { label: '标题', value: 'title' }
          ]"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'field', value)"
        />
        <NSelect
          :value="str(row.operator || row.op || 'equals')"
          size="tiny"
          :options="opOptions"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'operator', value)"
        />
        <NInput
          :value="str(row.value)"
          size="tiny"
          placeholder="过滤值"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'value', value)"
        />
        <NButton quaternary circle size="tiny" :disabled="disabled" title="删除条件" @click="removeRow(index)">
          <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ field: 'fileName', operator: 'contains', value: '' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加过滤条件
      </NButton>
    </template>

    <!-- 终止条件 / 循环变量 / 聚合项 -->
    <template v-else-if="fieldKey === 'breakConditions'">
      <div v-if="!rows.length" class="wf-struct-empty">未配置终止条件时按循环模式执行完成</div>
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-cond">
        <NInput
          :value="str(row.left)"
          size="tiny"
          placeholder="左值，如 {{last}}"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'left', value)"
        />
        <NSelect
          :value="str(row.op || 'eq')"
          size="tiny"
          class="wf-struct-op"
          :options="opOptions"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'op', value)"
        />
        <NInput
          :value="str(row.right)"
          size="tiny"
          placeholder="右值"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'right', value)"
        />
        <NButton quaternary circle size="tiny" :disabled="disabled" title="删除条件" @click="removeRow(index)">
          <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ left: '{{last}}', op: 'eq', right: '' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加终止条件
      </NButton>
    </template>

    <template v-else-if="fieldKey === 'loopVariables'">
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-row is-two">
        <NInput
          :value="str(row.name)"
          size="tiny"
          placeholder="变量名"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'name', value)"
        />
        <NInput
          :value="str(row.initial)"
          size="tiny"
          placeholder="初始值，如 0"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'initial', value)"
        />
        <NButton quaternary circle size="tiny" :disabled="disabled" title="删除变量" @click="removeRow(index)">
          <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ name: '', initial: '' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加循环变量
      </NButton>
    </template>

    <template v-else-if="fieldKey === 'aggregateItems'">
      <div v-for="(row, index) in rows" :key="index" class="wf-struct-row is-two">
        <NInput
          :value="str(row.name)"
          size="tiny"
          placeholder="字段名"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'name', value)"
        />
        <NInput
          :value="str(row.source)"
          size="tiny"
          placeholder="来源表达式，如 {{last}}"
          :disabled="disabled"
          @update:value="value => patchRow(index, 'source', value)"
        />
        <NButton quaternary circle size="tiny" :disabled="disabled" title="删除聚合项" @click="removeRow(index)">
          <template #icon><NIcon :size="13"><TrashOutline /></NIcon></template>
        </NButton>
      </div>
      <NButton size="tiny" dashed :disabled="disabled" @click="addRow({ name: '', source: '{{last}}' })">
        <template #icon><NIcon :size="13"><AddOutline /></NIcon></template>
        添加聚合项
      </NButton>
    </template>
  </div>
</template>

<style scoped>
.wf-struct { display: flex; flex-direction: column; gap: 7px; }
.wf-struct-empty {
  padding: 9px 10px;
  border: 1px dashed rgb(var(--base-text-color) / 14%);
  border-radius: 8px;
  font-size: 11px;
  line-height: 17px;
  color: rgb(var(--base-text-color) / 45%);
}
.wf-struct-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid rgb(var(--base-text-color) / 10%);
  border-radius: 8px;
  background: rgb(var(--base-text-color) / 2%);
}
.wf-struct-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.wf-struct-grow { flex: 1; }
.wf-struct-role { width: 96px; }
.wf-struct-logic { width: 118px; flex: none; }
.wf-struct-op { width: 112px; flex: none; }
.wf-struct-row {
  display: grid;
  gap: 6px;
  align-items: center;
}
.wf-struct-row.is-kv { grid-template-columns: 1fr 1.4fr auto; }
.wf-struct-row.is-field { grid-template-columns: 1.2fr 0.9fr auto auto; }
.wf-struct-row.is-intent { grid-template-columns: 1fr 1fr auto; }
.wf-struct-row.is-assign { grid-template-columns: 0.9fr 0.9fr 1.2fr auto; }
.wf-struct-row.is-filter { grid-template-columns: 1fr 0.9fr 1fr auto; }
.wf-struct-row.is-two { grid-template-columns: 1fr 1fr auto; }
.wf-struct-cond {
  display: grid;
  grid-template-columns: 1fr 0.8fr 1fr auto;
  gap: 6px;
  align-items: center;
}
.wf-struct-bool {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 58%);
  white-space: nowrap;
}
.wf-struct-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 55%);
}
.wf-struct-add-select { width: 160px; }
</style>