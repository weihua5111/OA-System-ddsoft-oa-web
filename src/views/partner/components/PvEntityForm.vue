<script setup lang="ts">
/*
  20261114-chenweihua：PvEntity 的表单区块（分节表单 + 行项目编辑）独立成组件，
  主组件 PvEntity.vue 因此回到 500 行以内；渲染结构、字段顺序、校验提示与行项目合计规则全部保持原样。

  表单状态（form / errors）仍由父级 PvEntity 持有：父级的「保存」要拿同一份表单快照、
  「校验」要写同一份错误字典，子组件若自己另存一份，保存时就会与用户看到的内容错位。
  因此这里是对 props.form / props.errors 的就地读写（父级传入的是 reactive 对象，写入即触发重绘）。
*/
/* eslint-disable vue/no-mutating-props -- 见上：表单状态由父级持有，子组件就地编辑同一份对象 */
import { computed, nextTick, ref } from 'vue';
import type { FieldDef, LinesDef } from './PvEntity.vue';

const props = defineProps<{
  fields: FieldDef[];
  statusMap: Record<string, [string, string]>;
  lines: LinesDef | null;
  form: Record<string, any>;
  errors: Record<string, string>;
}>();

/** 字段按 group 归节，节内保持字段定义里的先后顺序 */
const groups = computed(() => {
  const order: string[] = [];
  const map = new Map<string, FieldDef[]>();
  props.fields.forEach(f => {
    const g = f.group ?? '基本信息';
    if (!map.has(g)) {
      map.set(g, []);
      order.push(g);
    }
    map.get(g)!.push(f);
  });
  return order.map(name => ({ name, fields: map.get(name)! }));
});

/** 空行：数值类字段初值 0，其余空串（与父级建行规则一致） */
function emptyLine(): Record<string, any> {
  const l: Record<string, any> = {};
  props.lines?.fields.forEach(lf => {
    l[lf.key] = lf.type === 'number' || lf.type === 'money' ? 0 : '';
  });
  return l;
}
/** 行项目合计：Σ 数量×单价，写回合计字段 */
function recalc(): void {
  if (props.lines?.totalKey) {
    const sum = (props.form[props.lines.key] ?? []).reduce(
      (s: number, l: any) => s + (Number(l.qty) || 0) * (Number(l.price) || 0),
      0
    );
    props.form[props.lines.totalKey] = Math.round(sum);
  }
}
const linesWrap = ref<HTMLElement | null>(null);
function addLine(): void {
  props.form[props.lines!.key].push(emptyLine());
  recalc();
  nextTick(() => {
    const rows = linesWrap.value?.querySelectorAll('.lines-row');
    const last = rows?.[rows.length - 1] as HTMLElement | undefined;
    last?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
    last?.classList.add('line-flash');
    window.setTimeout(() => last?.classList.remove('line-flash'), 900);
  });
}
// 20261114-chenweihua：行下标在模板里是 v-for 索引，源码类型不定时会被推成 string | number，
// 这里按真实语义（数组下标）收窄成数值，避免用 any 压类型。
function removeLine(i: string | number): void {
  const index = typeof i === 'number' ? i : Number(i);
  props.form[props.lines!.key].splice(index, 1);
  recalc();
}
</script>

<template>
  <NForm label-placement="left" label-width="90" size="small" class="pro-form">
    <div v-for="g in groups" :key="g.name" class="form-section">
      <div class="section-title">{{ g.name }}</div>
      <NGrid :cols="3" :x-gap="14">
        <NGi
          v-for="f in g.fields"
          :key="f.key"
          :span="f.span ?? (f.type === 'textarea' || f.type === 'multiselect' || f.type === 'upload' ? 3 : 1)"
        >
          <NFormItem
            :label="f.label"
            :required="f.required"
            :feedback="errors[f.key]"
            :validation-status="errors[f.key] ? 'error' : undefined"
          >
            <NSelect
              v-if="f.type === 'select' || f.type === 'status'"
              :value="form[f.key]"
              :options="
                f.type === 'status' ? Object.entries(statusMap).map(([v, c]) => ({ label: c[0], value: v })) : f.options
              "
              :placeholder="f.placeholder ?? `请选择${f.label}`"
              @update:value="(v: any) => (form[f.key] = v)"
            />
            <NSelect
              v-else-if="f.type === 'multiselect'"
              :value="form[f.key]"
              multiple
              :options="f.options"
              :placeholder="f.placeholder ?? `请选择${f.label}`"
              @update:value="(v: any) => (form[f.key] = v)"
            />
            <input v-else-if="f.type === 'date'" v-model="form[f.key]" type="date" class="pv-date" />
            <NSwitch
              v-else-if="f.type === 'switch'"
              :value="form[f.key]"
              @update:value="(v: boolean) => (form[f.key] = v)"
            />
            <NInput
              v-else-if="f.type === 'textarea'"
              :value="form[f.key]"
              type="textarea"
              :rows="2"
              :placeholder="f.placeholder"
              @update:value="(v: string) => (form[f.key] = v)"
            />
            <div
              v-else-if="f.type === 'number' || f.type === 'money' || f.type === 'wan' || f.type === 'percent'"
              class="num-wrap"
            >
              <NInputNumber
                :value="form[f.key]"
                class="num-input"
                :placeholder="f.placeholder"
                @update:value="(v: number | null) => (form[f.key] = v)"
              />
              <span v-if="f.unit || f.type === 'wan' || f.type === 'percent'" class="unit">
                {{ f.unit ?? (f.type === 'wan' ? '万' : '%') }}
              </span>
            </div>
            <NUpload
              v-else-if="f.type === 'upload'"
              :file-list="form[f.key]"
              :default-upload="false"
              multiple
              @update:file-list="(v: any) => (form[f.key] = v)"
            >
              <NButton size="small">上传附件</NButton>
            </NUpload>
            <NInput
              v-else
              :value="form[f.key]"
              :placeholder="f.placeholder ?? `请输入${f.label}`"
              @update:value="(v: string) => (form[f.key] = v)"
            />
          </NFormItem>
          <div v-if="f.help" class="help">{{ f.help }}</div>
        </NGi>
      </NGrid>
    </div>

    <div v-if="lines" ref="linesWrap" class="form-section">
      <div class="section-title">
        {{ lines.title }}
        <NButton size="tiny" type="primary" quaternary @click="addLine">＋ 添加行</NButton>
      </div>
      <div
        class="lines-head"
        :style="{
          gridTemplateColumns: lines.fields.map(lf => (lf.width ? `${lf.width}px` : '1fr')).join(' ') + ' 40px'
        }"
      >
        <span v-for="lf in lines.fields" :key="lf.key">{{ lf.label }}</span>
        <span />
      </div>
      <div
        v-for="(ln, i) in form[lines.key]"
        :key="i"
        class="lines-row"
        :style="{
          gridTemplateColumns: lines.fields.map(lf => (lf.width ? `${lf.width}px` : '1fr')).join(' ') + ' 40px'
        }"
      >
        <template v-for="lf in lines.fields">
          <NInputNumber
            v-if="lf.type === 'number' || lf.type === 'money'"
            :key="lf.key"
            :value="ln[lf.key]"
            size="small"
            @update:value="
              (v: number | null) => {
                ln[lf.key] = v;
                recalc();
              }
            "
          />
          <NSelect
            v-else-if="lf.type === 'select'"
            :key="lf.key"
            :value="ln[lf.key]"
            size="small"
            :options="lf.options"
            @update:value="(v: any) => (ln[lf.key] = v)"
          />
          <NInput
            v-else
            :key="lf.key"
            :value="ln[lf.key]"
            size="small"
            @update:value="(v: string) => (ln[lf.key] = v)"
          />
        </template>
        <NButton size="tiny" quaternary type="error" @click="removeLine(i)">✕</NButton>
      </div>
      <div class="lines-foot">
        <NButton size="small" type="primary" quaternary @click="addLine">＋ 添加行</NButton>
        <div v-if="lines.totalKey" class="lines-total">
          合计：
          <strong>{{ Number(form[lines.totalKey] ?? 0).toLocaleString() }}</strong>
          元（自动计算 = Σ 数量×单价）
        </div>
      </div>
    </div>
  </NForm>
</template>

<style scoped>
.pro-form {
  max-height: 62vh;
  overflow-y: auto;
  padding-right: 6px;
}
.form-section {
  margin-bottom: 14px;
}
.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 800;
  color: var(--pv-primary);
  margin-bottom: 10px;
  padding-left: 8px;
  border-left: 3px solid var(--pv-primary);
}
.num-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}
.num-input {
  width: 100%;
}
.unit {
  font-size: 12px;
  color: var(--pv-muted);
  flex: 0 0 auto;
}
.pv-date {
  width: 100%;
  height: 34px;
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  padding: 0 10px;
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 13px;
  color-scheme: light dark;
}
.pv-date:focus {
  outline: none;
  border-color: var(--pv-primary);
  box-shadow: 0 0 0 2px var(--pv-primary-soft);
}
.help {
  font-size: 12px;
  color: var(--pv-muted);
  margin: -4px 0 6px;
}
.lines-head,
.lines-row {
  display: grid;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}
.lines-head {
  font-size: 12px;
  color: var(--pv-muted);
  font-weight: 600;
}
.lines-total {
  margin-top: 8px;
  font-size: 13px;
  color: var(--pv-text-2);
  text-align: right;
}
.lines-total strong {
  color: var(--pv-primary);
  font-size: 15px;
}
.lines-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
}
.lines-foot .lines-total {
  margin-top: 0;
}
.line-flash {
  animation: lineFlash 0.9s ease;
  border-radius: 6px;
}
@keyframes lineFlash {
  0% {
    background: var(--pv-primary-soft);
  }
  100% {
    background: transparent;
  }
}
</style>
