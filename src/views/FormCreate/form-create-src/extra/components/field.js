/**
 * 20261215-chenweihua：FcDesigner Pro 高阶组件自研实现 —— 字段类（参与表单取值）。
 *
 * - FcFormula  计算公式：可序列化的算式字符串 + 自带安全求值器（不 eval、不 new Function）
 * - FcDataSelect 数据选择器：弹窗 + 搜索 + 分页 + 单选/多选 + valueKey/labelKey（静态选项或远程接口）
 * - FcDataTable  数据表格：el-table 封装，列与数据可静态配置或走远程分页接口
 *
 * 统一约定：
 *   - 输入型组件：props.modelValue + emits('update:modelValue')；
 *   - rule 里只放可序列化数据（stripFormCreateFunctions 会剥掉函数字符串），
 *     所以「公式」是字符串、「列/选项」是数组，组件内部才用函数。
 */
import { computed, defineComponent, h, ref, watch, watchEffect } from 'vue';
import { ElButton, ElCheckbox, ElDialog, ElInput, ElPagination, ElRadio, ElTable, ElTableColumn } from 'element-plus';
import { request } from '@/service/request';

/* ------------------------------------------------------------------ 远程分页 */

/** 统一取列表与总数：兼容 {rows}/{list}/{records}/{data:{list,total}} 等后端返回形态 */
function normalizePage(res) {
  const body =
    res && typeof res === 'object' && 'data' in res && res.data && typeof res.data === 'object' ? res.data : res;
  const list = body?.list ?? body?.rows ?? body?.records ?? (Array.isArray(body) ? body : []);
  const rows = Array.isArray(list) ? list : [];
  const total = Number(body?.total ?? body?.count ?? rows.length);
  return { rows, total: Number.isFinite(total) ? total : rows.length };
}

async function fetchPage(url, params) {
  const { data, error } = await request({ url, method: 'get', params });
  if (error) throw new Error(typeof error === 'string' ? error : error?.message || '请求失败');
  return normalizePage(data);
}

const isBlank = v => v === undefined || v === null || v === '';

/* ------------------------------------------------------------------ 计算公式 */

/** 数字字面量 / 标识符（支持 a.b 路径）/ 运算符 */
const TOKEN_RE =
  /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)|(>=|<=|==|!=|&&|\|\||[+\-*/%(),<>!]))/y;

/** 公式字符串 → token 数组；非法字符直接报错（不静默截断） */
function tokenize(src) {
  const tokens = [];
  let index = 0;
  while (index < src.length) {
    TOKEN_RE.lastIndex = index;
    const matched = TOKEN_RE.exec(src);
    if (!matched) {
      if (!src.slice(index).trim()) break;
      throw new Error(`公式含无法识别的字符：${src.slice(index, index + 8)}`);
    }
    index = TOKEN_RE.lastIndex;
    if (matched[1] !== undefined) tokens.push({ t: 'num', v: Number(matched[1]) });
    else if (matched[2] !== undefined) tokens.push({ t: 'id', v: matched[2] });
    else tokens.push({ t: 'op', v: matched[3] });
  }
  return tokens;
}

/** 数值化：空值按 0；数组按各项之和（子表单列可直接参与运算）；非数字返回 NaN */
function num(value) {
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + num(item), 0);
  if (isBlank(value)) return 0;
  if (typeof value === 'boolean') return value ? 1 : 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : Number.NaN;
}

/** 三路比较：-1 / 0 / 1 */
function triCompare(a, b) {
  if (a === b) return 0;
  return a > b ? 1 : -1;
}

/** 比较用：数字按数值比，其余按字符串比 */
function compare(l, r) {
  const ln = num(l);
  const rn = num(r);
  if (Number.isFinite(ln) && Number.isFinite(rn)) return triCompare(ln, rn);
  return triCompare(String(l ?? ''), String(r ?? ''));
}

/** 聚合函数取「展平后的数值列表」，空值不参与 */
function flatten(args) {
  const out = [];
  const walk = value => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (!isBlank(value)) out.push(value);
  };
  args.forEach(walk);
  return out;
}
const numbers = args => flatten(args).map(num).filter(Number.isFinite);

const FUNCS = {
  SUM: args => numbers(args).reduce((a, b) => a + b, 0),
  AVG: args => {
    const list = numbers(args);
    return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
  },
  MIN: args => Math.min(...numbers(args)),
  MAX: args => Math.max(...numbers(args)),
  COUNT: args => flatten(args).length,
  ROUND: args => {
    const [value, digits = 0] = args.map(num);
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
  },
  ABS: args => Math.abs(num(args[0])),
  CEIL: args => Math.ceil(num(args[0])),
  FLOOR: args => Math.floor(num(args[0])),
  IF: args => (args[0] ? args[1] : args[2])
};

/**
 * 递归下降：or → and → 比较 → 加减 → 乘除 → 一元 → 原子。
 * 各层互相引用，写成对象方法（this.xxx）以避免「先用后定义」。
 */
function parse(src) {
  const tokens = tokenize(src);
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => {
    const token = tokens[pos];
    pos += 1;
    return token;
  };
  const isOp = v => peek()?.t === 'op' && peek().v === v;
  const expect = v => {
    if (!isOp(v)) throw new Error(`公式缺少「${v}」`);
    pos += 1;
  };
  const bin = (op, l, r) => ({ t: 'bin', op, l, r });

  const grammar = {
    or() {
      let left = this.and();
      while (isOp('||')) {
        take();
        left = bin('||', left, this.and());
      }
      return left;
    },
    and() {
      let left = this.compare();
      while (isOp('&&')) {
        take();
        left = bin('&&', left, this.compare());
      }
      return left;
    },
    compare() {
      const left = this.add();
      const op = peek();
      if (op?.t === 'op' && ['>', '<', '>=', '<=', '==', '!='].includes(op.v)) {
        take();
        return bin(op.v, left, this.add());
      }
      return left;
    },
    add() {
      let left = this.mul();
      while (isOp('+') || isOp('-')) {
        const op = take().v;
        left = bin(op, left, this.mul());
      }
      return left;
    },
    mul() {
      let left = this.unary();
      while (isOp('*') || isOp('/') || isOp('%')) {
        const op = take().v;
        left = bin(op, left, this.unary());
      }
      return left;
    },
    unary() {
      if (isOp('-') || isOp('+') || isOp('!')) {
        const op = take().v;
        return { t: 'un', op, arg: this.unary() };
      }
      return this.primary();
    },
    primary() {
      const token = take();
      if (!token) throw new Error('公式不完整');
      if (token.t === 'num') return token;
      if (token.t === 'id') {
        if (!isOp('(')) return token;
        take();
        const args = [];
        if (!isOp(')')) {
          args.push(this.or());
          while (isOp(',')) {
            take();
            args.push(this.or());
          }
        }
        expect(')');
        const name = token.v.toUpperCase();
        if (!FUNCS[name]) throw new Error(`不支持的函数：${token.v}`);
        return { t: 'call', name, args };
      }
      if (token.v === '(') {
        const node = this.or();
        expect(')');
        return node;
      }
      throw new Error(`公式语法有误：${token.v}`);
    }
  };

  const ast = grammar.or();
  if (pos < tokens.length) throw new Error('公式尾部有多余内容');
  return ast;
}

/** 编译结果缓存：公式只在配置变更时变，求值频率远高于解析频率 */
const astCache = new Map();
function compile(src) {
  if (!astCache.has(src)) {
    if (astCache.size > 200) astCache.clear();
    astCache.set(src, parse(src));
  }
  return astCache.get(src);
}

/** 二元运算：算术 + 逻辑 + 比较 */
function evalBinary(op, l, r) {
  switch (op) {
    case '+':
      return num(l) + num(r);
    case '-':
      return num(l) - num(r);
    case '*':
      return num(l) * num(r);
    case '/':
      return num(r) === 0 ? Number.NaN : num(l) / num(r);
    case '%':
      return num(r) === 0 ? Number.NaN : num(l) % num(r);
    case '&&':
      return Boolean(l) && Boolean(r);
    case '||':
      return Boolean(l) || Boolean(r);
    case '>':
      return compare(l, r) > 0;
    case '<':
      return compare(l, r) < 0;
    case '>=':
      return compare(l, r) >= 0;
    case '<=':
      return compare(l, r) <= 0;
    case '==':
      return compare(l, r) === 0;
    default:
      return compare(l, r) !== 0;
  }
}

function evaluate(node, get) {
  if (node.t === 'num') return node.v;
  if (node.t === 'id') return get(node.v);
  if (node.t === 'call') return FUNCS[node.name](node.args.map(arg => evaluate(arg, get)));
  if (node.t === 'un') {
    const value = evaluate(node.arg, get);
    if (node.op === '!') return !value;
    return node.op === '-' ? -num(value) : num(value);
  }
  return evalBinary(node.op, evaluate(node.l, get), evaluate(node.r, get));
}

/** 路径取值：a.b.c；中间层是数组（子表单行）时按列收集成数组 */
function resolvePath(form, path) {
  let current = form;
  for (const key of path.split('.')) {
    if (current == null) return undefined;
    current = Array.isArray(current) ? current.map(row => row?.[key]) : current[key];
  }
  return current;
}

export const FcFormula = defineComponent({
  name: 'FcFormula',
  props: {
    modelValue: { type: [Number, String], default: undefined },
    formula: { type: String, default: '' },
    precision: { type: Number, default: 2 },
    showFormula: { type: Boolean, default: false },
    unit: { type: String, default: '' },
    placeholder: { type: String, default: '由公式自动计算' },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const error = ref('');
    const shown = ref('');

    // 表单数据是 form-create 的响应式对象（api.form），在 watchEffect 里读取引用的字段即自动建立依赖
    watchEffect(() => {
      const src = (props.formula || '').trim();
      if (!src) {
        error.value = '';
        shown.value = '';
        // 公式被清空：旧结果不能继续留在字段里被提交
        if (props.modelValue !== undefined) {
          emit('update:modelValue', undefined);
          emit('change', undefined);
        }
        return;
      }
      const self = props.formCreateInject?.field;
      const form = props.formCreateInject?.api?.form || {};
      try {
        const result = evaluate(compile(src), path => {
          if (self && path.split('.')[0] === self) throw new Error('公式不能引用自身');
          return resolvePath(form, path);
        });
        if (typeof result === 'boolean') throw new Error('公式结果应为数字');
        if (!Number.isFinite(result)) throw new Error('公式结果不是有效数字（除数为 0 或字段非数字）');
        const rounded = Number(result.toFixed(Math.max(0, props.precision)));
        error.value = '';
        shown.value = String(rounded);
        if (rounded !== props.modelValue) {
          emit('update:modelValue', rounded);
          emit('change', rounded);
        }
      } catch (e) {
        // 出错时不能留着上一个算式的结果，否则界面上是「旧值 + 报错」自相矛盾，
        // 更糟的是提交时会把旧值一起带走
        shown.value = '';
        error.value = e instanceof Error ? e.message : '公式有误';
        if (props.modelValue !== undefined) {
          emit('update:modelValue', undefined);
          emit('change', undefined);
        }
      }
    });

    return () =>
      h('div', { class: 'fc-formula', style: 'width:100%' }, [
        h(ElInput, {
          modelValue: shown.value,
          readonly: true,
          placeholder: props.placeholder
        }),
        props.unit ? h('span', { class: 'fc-formula-unit' }, props.unit) : null,
        props.showFormula && props.formula ? h('div', { class: 'fc-formula-code' }, props.formula) : null,
        error.value ? h('div', { class: 'fc-formula-error' }, error.value) : null
      ]);
  }
});

/* ------------------------------------------------------------------ 数据选择器 */

export const FcDataSelect = defineComponent({
  name: 'FcDataSelect',
  props: {
    modelValue: { type: [String, Number, Array, Object], default: undefined },
    multiple: { type: Boolean, default: false },
    // 静态候选；给了 url 则以远程为准
    options: { type: Array, default: () => [] },
    url: { type: String, default: '' },
    valueKey: { type: String, default: 'value' },
    labelKey: { type: String, default: 'label' },
    pageSize: { type: Number, default: 10 },
    searchable: { type: Boolean, default: true },
    placeholder: { type: String, default: '请选择' },
    dialogTitle: { type: String, default: '请选择数据' },
    clearable: { type: Boolean, default: true },
    disabled: { type: Boolean, default: false },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const visible = ref(false);
    const keyword = ref('');
    const page = ref(1);
    const list = ref([]);
    const total = ref(0);
    const loading = ref(false);
    const failed = ref('');
    const selected = ref([]);
    const labelCache = ref({});
    // 阅读模式（预览/详情只回显）：不允许再打开选择弹窗
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    // 远程加载序号：连续搜索/翻页时，慢的那次返回不能覆盖新的结果
    let seq = 0;

    const valueOf = row => row?.[props.valueKey];
    const labelOf = row => row?.[props.labelKey];

    /** 已选值（单选也按数组处理，确认时再还原） */
    const current = computed(() => {
      const value = props.modelValue;
      if (!props.multiple) return isBlank(value) ? [] : [value];
      if (Array.isArray(value)) return value;
      return isBlank(value) ? [] : [value];
    });

    const displayText = computed(() => current.value.map(v => labelCache.value[v] ?? v).join('、'));

    /** 列：优先展示 labelKey，再补其余标量字段，最多 8 列 */
    const columns = computed(() => {
      const first = list.value[0];
      if (!first || typeof first !== 'object') return [];
      const keys = Object.keys(first).filter(key => typeof first[key] !== 'object');
      const ordered = [props.labelKey, ...keys.filter(key => key !== props.labelKey && key !== props.valueKey)];
      return ordered.filter(key => keys.includes(key)).slice(0, 8);
    });

    /** 记住「值 → 显示文字」，关闭弹窗后触发器仍能显示文字而不是裸值 */
    const remember = rows => {
      (rows || []).forEach(row => {
        const value = valueOf(row);
        if (!isBlank(value)) labelCache.value[value] = labelOf(row);
      });
    };

    const load = async () => {
      failed.value = '';
      const kw = keyword.value.trim().toLowerCase();
      if (!props.url) {
        // 静态候选：整表记缓存，保证跨页已选项也能显示文字
        remember(props.options);
        const all = (props.options || []).filter(
          row =>
            !kw ||
            String(labelOf(row) ?? '')
              .toLowerCase()
              .includes(kw)
        );
        total.value = all.length;
        const start = (page.value - 1) * props.pageSize;
        list.value = all.slice(start, start + props.pageSize);
        return;
      }
      loading.value = true;
      seq += 1;
      const ticket = seq;
      try {
        const { rows, total: count } = await fetchPage(props.url, {
          keyword: keyword.value.trim(),
          page: page.value,
          pageSize: props.pageSize
        });
        if (ticket !== seq) return;
        list.value = rows;
        total.value = count;
        remember(rows);
      } catch (e) {
        if (ticket !== seq) return;
        failed.value = e instanceof Error ? e.message : '加载失败';
        list.value = [];
        total.value = 0;
      } finally {
        if (ticket === seq) loading.value = false;
      }
    };

    const open = () => {
      if (props.disabled || readonly.value) return;
      selected.value = [...current.value];
      keyword.value = '';
      page.value = 1;
      visible.value = true;
      load();
    };

    const toggle = value => {
      if (isBlank(value)) return;
      if (!props.multiple) {
        selected.value = [value];
        return;
      }
      const exists = selected.value.includes(value);
      selected.value = exists ? selected.value.filter(v => v !== value) : [...selected.value, value];
    };

    const allChecked = computed(
      () => list.value.length > 0 && list.value.every(row => selected.value.includes(valueOf(row)))
    );
    const toggleAll = () => {
      const values = list.value.map(valueOf).filter(v => !isBlank(v));
      selected.value = allChecked.value
        ? selected.value.filter(v => !values.includes(v))
        : [...new Set([...selected.value, ...values])];
    };

    const search = () => {
      page.value = 1;
      load();
    };

    const confirm = () => {
      visible.value = false;
      const value = props.multiple ? [...selected.value] : (selected.value[0] ?? undefined);
      emit('update:modelValue', value);
      emit('change', value);
    };

    const clear = () => {
      const value = props.multiple ? [] : undefined;
      emit('update:modelValue', value);
      emit('change', value);
    };

    watch(
      () => props.options,
      rows => {
        // 候选变化就刷新缓存：表单刚加载（还没打开过弹窗）时回显也要显示文字
        remember(rows);
        if (visible.value) load();
      },
      { immediate: true, deep: true }
    );

    const renderPicker = () =>
      h(
        ElTable,
        {
          data: list.value,
          border: true,
          size: 'small',
          height: 360,
          // 点选择框/单选框本身已经切过一次状态，行点击要跳过，否则一正一反抵消
          onRowClick: (row, _column, event) => {
            if (event?.target?.closest?.('.el-checkbox, .el-radio')) return;
            toggle(valueOf(row));
          }
        },
        {
          default: () => [
            h(
              ElTableColumn,
              { width: 48, align: 'center' },
              {
                header: () =>
                  props.multiple ? h(ElCheckbox, { modelValue: allChecked.value, onChange: toggleAll }) : null,
                // EP 内部会无参探测一次 default 插槽（判断列类型），不能直接解构
                default: scope => {
                  const row = scope?.row;
                  if (!row) return null;
                  return props.multiple
                    ? h(ElCheckbox, {
                        modelValue: selected.value.includes(valueOf(row)),
                        onChange: () => toggle(valueOf(row))
                      })
                    : h(ElRadio, {
                        modelValue: selected.value[0],
                        value: valueOf(row),
                        'onUpdate:modelValue': () => toggle(valueOf(row))
                      });
                }
              }
            ),
            ...columns.value.map(key => h(ElTableColumn, { key, prop: key, label: key, showOverflowTooltip: true }))
          ]
        }
      );

    return () =>
      h('div', { class: 'fc-data-select', style: 'width:100%' }, [
        h('div', { class: 'fc-data-select-trigger', onClick: open }, [
          h(
            ElInput,
            {
              modelValue: displayText.value,
              readonly: true,
              placeholder: props.placeholder,
              disabled: props.disabled || readonly.value
            },
            {
              // ElInput 在 readonly 下不渲染自带的清除图标，清空按钮只能自己画；
              // 点击要拦住冒泡，否则会顺带触发外层的「打开弹窗」
              suffix: () =>
                props.clearable && !readonly.value && !props.disabled && current.value.length > 0
                  ? h(
                      'span',
                      {
                        class: 'fc-clear-btn',
                        style: 'cursor:pointer;color:#c0c4cc;font-size:14px;line-height:1;padding:0 2px',
                        onClick: event => {
                          event.stopPropagation();
                          clear();
                        }
                      },
                      '×'
                    )
                  : null
            }
          )
        ]),
        h(
          ElDialog,
          {
            modelValue: visible.value,
            title: props.dialogTitle,
            width: '720px',
            appendToBody: true,
            onClose: () => (visible.value = false)
          },
          {
            default: () => [
              props.searchable
                ? h('div', { class: 'fc-data-select-search', style: 'display:flex;gap:8px;margin-bottom:8px' }, [
                    h(ElInput, {
                      modelValue: keyword.value,
                      placeholder: '输入关键字搜索',
                      clearable: true,
                      'onUpdate:modelValue': v => (keyword.value = v),
                      onChange: search
                    }),
                    h(ElButton, { type: 'primary', onClick: search }, () => '查询')
                  ])
                : null,
              loading.value ? h('div', { style: 'padding:12px;color:#909399' }, '加载中…') : null,
              failed.value ? h('div', { style: 'color:#f56c6c;font-size:12px;margin-bottom:8px' }, failed.value) : null,
              renderPicker(),
              h(ElPagination, {
                currentPage: page.value,
                pageSize: props.pageSize,
                total: total.value,
                layout: 'total, prev, pager, next',
                style: 'margin-top:8px;justify-content:flex-end',
                'onUpdate:currentPage': v => {
                  page.value = v;
                  load();
                }
              })
            ],
            footer: () => [
              h(ElButton, { onClick: () => (visible.value = false) }, () => '取消'),
              h(ElButton, { type: 'primary', onClick: confirm }, () => '确定')
            ]
          }
        )
      ]);
  }
});

/* ------------------------------------------------------------------ 数据表格 */

export const FcDataTable = defineComponent({
  name: 'FcDataTable',
  props: {
    // 列：[{ prop, label, width, align, sortable }]
    columns: { type: Array, default: () => [] },
    // 静态数据；给了 url 则以远程为准
    data: { type: Array, default: () => [] },
    url: { type: String, default: '' },
    params: { type: Object, default: () => ({}) },
    pageSize: { type: Number, default: 10 },
    pagination: { type: Boolean, default: true },
    stripe: { type: Boolean, default: false },
    border: { type: Boolean, default: true },
    size: { type: String, default: 'default' },
    height: { type: [Number, String], default: undefined },
    showIndex: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无数据' }
  },
  setup(props) {
    const page = ref(1);
    const rows = ref([]);
    const total = ref(0);
    const loading = ref(false);
    const failed = ref('');
    // 排序状态：列上配的是 custom 排序，el-table 只发事件，排序由组件自己落地
    const sort = ref({ prop: '', order: '' });
    // 远程加载序号：连续翻页/改参数时，慢的那次返回不能覆盖新结果
    let seq = 0;

    const compareRows = (a, b, prop) => {
      const av = a?.[prop];
      const bv = b?.[prop];
      const an = Number(av);
      const bn = Number(bv);
      // 两边都是数字按数值比，否则按字符串比（中文用 localeCompare）
      if (!isBlank(av) && !isBlank(bv) && Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
      return String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN');
    };

    const applySort = list => {
      const { prop, order } = sort.value;
      if (!prop || !order) return list;
      const factor = order === 'descending' ? -1 : 1;
      return [...list].sort((a, b) => factor * compareRows(a, b, prop));
    };

    const load = async () => {
      seq += 1;
      const ticket = seq;
      if (!props.url) {
        // 静态数据：先对全量排序再分页，否则只能排当前页
        const all = applySort(props.data || []);
        total.value = all.length;
        const start = props.pagination ? (page.value - 1) * props.pageSize : 0;
        rows.value = props.pagination ? all.slice(start, start + props.pageSize) : all;
        return;
      }
      loading.value = true;
      failed.value = '';
      try {
        const result = await fetchPage(props.url, {
          ...(props.params || {}),
          page: page.value,
          pageSize: props.pageSize,
          ...(sort.value.prop && sort.value.order ? { sortField: sort.value.prop, sortOrder: sort.value.order } : {})
        });
        if (ticket !== seq) return;
        // 后端若不支持排序参数，这里再兜一层本地排序，保证点表头一定有反馈
        rows.value = applySort(result.rows);
        total.value = result.total;
      } catch (e) {
        if (ticket !== seq) return;
        failed.value = e instanceof Error ? e.message : '加载失败';
        rows.value = [];
        total.value = 0;
      } finally {
        if (ticket === seq) loading.value = false;
      }
    };

    watch(
      () => [props.url, props.data, props.pageSize, props.pagination],
      () => {
        // 数据源或每页条数变了：页码必须回第一页，否则会停在超出范围的空白页上
        page.value = 1;
        load();
      },
      { immediate: true, deep: true }
    );
    watch(
      () => props.params,
      () => {
        page.value = 1;
        load();
      },
      { deep: true }
    );

    return () =>
      h('div', { class: 'fc-data-table', style: 'width:100%' }, [
        h(
          ElTable,
          {
            data: rows.value,
            border: props.border,
            stripe: props.stripe,
            size: props.size,
            height: props.height,
            emptyText: props.emptyText,
            onSortChange: ({ prop, order }) => {
              sort.value = { prop: prop || '', order: order || '' };
              page.value = 1;
              load();
            }
          },
          {
            default: () => [
              props.showIndex ? h(ElTableColumn, { type: 'index', label: '#', width: 56, align: 'center' }) : null,
              ...(props.columns || []).map((column, index) =>
                h(ElTableColumn, {
                  key: column.prop || index,
                  prop: column.prop,
                  label: column.label ?? column.prop,
                  width: column.width,
                  align: column.align || 'left',
                  sortable: column.sortable ? 'custom' : false,
                  showOverflowTooltip: true
                })
              )
            ]
          }
        ),
        loading.value ? h('div', { style: 'color:#909399;font-size:12px;margin-top:4px' }, '加载中…') : null,
        failed.value ? h('div', { style: 'color:#f56c6c;font-size:12px;margin-top:4px' }, failed.value) : null,
        props.pagination
          ? h(ElPagination, {
              currentPage: page.value,
              pageSize: props.pageSize,
              total: total.value,
              layout: 'total, prev, pager, next',
              style: 'margin-top:8px;justify-content:flex-end',
              'onUpdate:currentPage': v => {
                page.value = v;
                load();
              }
            })
          : null
      ]);
  }
});
