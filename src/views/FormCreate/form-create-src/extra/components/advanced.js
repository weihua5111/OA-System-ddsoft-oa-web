/**
 * 20261215-chenweihua：自研高阶组件 —— 进阶字段类。
 *
 * - FcArea      省市区级联（数据来自 element-china-area-data，按需动态 import）
 * - FcLocation  位置选择器（高德 JS API 选点 + 手动坐标兜底；无 Key 时退化为手动录入）
 * - FcUnique    唯一值（远程接口或本地数据源查重，重复时拦截提交）
 * - FcEditTable 可编辑表格（列配置驱动单元格控件，行增删；替代 Vxe 的表格表单 Pro）
 *
 * 规则里只放可序列化数据；控件类型、校验器等函数都在组件内部生成。
 */
import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ElButton,
  ElCascader,
  ElDatePicker,
  ElDialog,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn
} from 'element-plus';
import { request } from '@/service/request';

const isBlank = v => v === undefined || v === null || v === '';

/** 唯一值校验器的状态注册表：校验器可能被字符串化后重新 eval，闭包不可靠，状态放全局 */
const UNIQUE_REGISTRY_KEY = '__FC_UNIQUE_REGISTRY__';
if (!globalThis[UNIQUE_REGISTRY_KEY]) globalThis[UNIQUE_REGISTRY_KEY] = new Map();
const UNIQUE_REGISTRY = globalThis[UNIQUE_REGISTRY_KEY];

/* ------------------------------------------------------------------ 省市区 */

export const FcArea = defineComponent({
  name: 'FcArea',
  props: {
    modelValue: { type: Array, default: () => [] },
    // region=省市区；city=省市
    level: { type: String, default: 'region' },
    placeholder: { type: String, default: '请选择' },
    clearable: { type: Boolean, default: true },
    filterable: { type: Boolean, default: true },
    disabled: { type: Boolean, default: false },
    showText: { type: Boolean, default: false },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const options = ref([]);
    const codeToText = ref({});
    // 阅读模式（预览/详情只回显）：form-create 通过 inject 下发 preview
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    let modPromise = null;
    let appliedLevel = '';

    // 省市区数据约 1MB：只有真的用到这个组件才下载；
    // 模块只下载一次，但层级切换要重新挑数据（否则切「省/市」后区级仍可选）
    const load = async () => {
      if (!modPromise) modPromise = import('element-china-area-data');
      const mod = await modPromise;
      if (appliedLevel === props.level) return;
      appliedLevel = props.level;
      options.value = props.level === 'city' ? mod.provinceAndCityData : mod.regionData;
      codeToText.value = mod.codeToText || {};
    };
    onMounted(load);
    watch(() => props.level, load);

    const text = computed(() => (props.modelValue || []).map(code => codeToText.value[code] || code).join(' / '));
    const onChange = value => {
      emit('update:modelValue', value);
      emit('change', value);
    };

    return () =>
      h('div', { class: 'fc-area', style: 'width:100%' }, [
        h(ElCascader, {
          modelValue: props.modelValue,
          options: options.value,
          clearable: props.clearable,
          filterable: props.filterable,
          disabled: props.disabled || readonly.value,
          placeholder: props.placeholder,
          props: { value: 'value', label: 'label', children: 'children', emitPath: true },
          style: 'width:100%',
          'onUpdate:modelValue': onChange
        }),
        props.showText && text.value
          ? h('div', { style: 'color:#909399;font-size:12px;margin-top:4px' }, text.value)
          : null
      ]);
  }
});

/* ------------------------------------------------------------------ 位置选择器 */

const AMAP_URL = 'https://webapi.amap.com/maps?v=2.0&key=';
let amapLoading = null;

/** 高德 JS API 只加载一次；失败不缓存，可重试 */
function loadAmap(key) {
  if (window.AMap) return Promise.resolve(window.AMap);
  if (!amapLoading) {
    amapLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `${AMAP_URL}${encodeURIComponent(key)}`;
      script.onload = () => {
        if (window.AMap) {
          resolve(window.AMap);
          return;
        }
        // 脚本加载成功但没挂上 AMap：同样要清缓存，否则后续重试永远拿到同一个失败结果
        amapLoading = null;
        reject(new Error('地图脚本加载失败'));
      };
      script.onerror = () => {
        amapLoading = null;
        reject(new Error('地图脚本加载失败'));
      };
      document.head.appendChild(script);
    });
  }
  return amapLoading;
}

export const FcLocation = defineComponent({
  name: 'FcLocation',
  props: {
    // { address, latitude, longitude }
    modelValue: { type: Object, default: () => ({}) },
    apiKey: { type: String, default: '' },
    placeholder: { type: String, default: '点击选择位置' },
    dialogTitle: { type: String, default: '选择位置' },
    height: { type: Number, default: 380 },
    disabled: { type: Boolean, default: false },
    clearable: { type: Boolean, default: true },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const visible = ref(false);
    const address = ref('');
    const latitude = ref('');
    const longitude = ref('');
    const failed = ref('');
    const mapEl = ref(null);
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    let map = null;
    let marker = null;

    const display = computed(() => {
      const value = props.modelValue || {};
      if (value.address) return value.address;
      const lat = Number(value.latitude);
      const lng = Number(value.longitude);
      // 坐标必须是有限数字：否则回显会出现「NaN, NaN」
      if (!isBlank(value.latitude) && !isBlank(value.longitude) && Number.isFinite(lat) && Number.isFinite(lng)) {
        return `${lat}, ${lng}`;
      }
      return '';
    });

    const setPoint = (lat, lng, addr) => {
      latitude.value = lat === undefined ? '' : String(lat);
      longitude.value = lng === undefined ? '' : String(lng);
      if (addr !== undefined) address.value = addr;
      if (marker && !isBlank(lng) && !isBlank(lat)) marker.setPosition([Number(lng), Number(lat)]);
    };

    const initMap = async () => {
      if (!props.apiKey || !mapEl.value) return;
      try {
        const AMap = await loadAmap(props.apiKey);
        const center = !isBlank(longitude.value)
          ? [Number(longitude.value), Number(latitude.value)]
          : [116.397428, 39.90923];
        if (!map) {
          map = new AMap.Map(mapEl.value, { zoom: 13, center });
          marker = new AMap.Marker({ position: center, draggable: true });
          marker.setMap(map);
          map.on('click', event => {
            setPoint(event.lnglat.lat, event.lnglat.lng);
            // 逆地理编码：能拿到就回填地址，拿不到不影响选点
            if (AMap.Geocoder) {
              new AMap.Geocoder().getAddress([event.lnglat.lng, event.lnglat.lat], (status, result) => {
                if (status === 'complete' && result?.regeocode?.formattedAddress) {
                  address.value = result.regeocode.formattedAddress;
                }
              });
            }
          });
          marker.on('dragend', event => setPoint(event.lnglat.lat, event.lnglat.lng));
        } else {
          map.setCenter(center);
        }
        failed.value = '';
      } catch (e) {
        failed.value = e instanceof Error ? e.message : '地图加载失败';
      }
    };

    const open = () => {
      if (props.disabled || readonly.value) return;
      const value = props.modelValue || {};
      address.value = value.address || '';
      latitude.value = isBlank(value.latitude) ? '' : String(value.latitude);
      longitude.value = isBlank(value.longitude) ? '' : String(value.longitude);
      failed.value = '';
      visible.value = true;
      nextTick(initMap);
    };

    const confirm = () => {
      // 手动录入的坐标先校验：非法值不能写进表单（否则会变成 NaN，JSON 化后成 null）
      const toNumber = raw => {
        if (isBlank(raw)) return undefined;
        const n = Number(raw);
        return Number.isFinite(n) ? n : Number.NaN;
      };
      const lat = toNumber(latitude.value);
      const lng = toNumber(longitude.value);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        failed.value = '经纬度必须是数字';
        return;
      }
      visible.value = false;
      const value = { address: address.value, latitude: lat, longitude: lng };
      emit('update:modelValue', value);
      emit('change', value);
    };

    const clear = () => {
      const value = {};
      emit('update:modelValue', value);
      emit('change', value);
    };

    // 地图实例必须显式销毁：反复进出表单/预览会泄漏实例、监听与 DOM 引用
    onBeforeUnmount(() => {
      try {
        marker?.setMap?.(null);
        map?.destroy?.();
      } catch {
        // 高德销毁失败不影响卸载
      }
      map = null;
      marker = null;
    });

    return () =>
      h('div', { class: 'fc-location', style: 'width:100%' }, [
        h(
          ElInput,
          {
            modelValue: display.value,
            readonly: true,
            placeholder: props.placeholder,
            disabled: props.disabled || readonly.value,
            onClick: open
          },
          {
            // readonly 下 ElInput 不渲染自带清除图标，清空按钮自己画并拦住冒泡（否则会顺带打开弹窗）
            suffix: () =>
              props.clearable && !readonly.value && !props.disabled && Boolean(display.value)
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
        ),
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
              props.apiKey
                ? h('div', { ref: mapEl, style: `width:100%;height:${props.height}px;margin-bottom:8px` })
                : h(
                    'div',
                    { style: 'color:#909399;font-size:12px;margin-bottom:8px' },
                    '未配置地图 API Key：当前为手动录入坐标模式（在表单配置里填入高德 Key 可启用地图选点）'
                  ),
              failed.value ? h('div', { style: 'color:#f56c6c;font-size:12px;margin-bottom:8px' }, failed.value) : null,
              h('div', { style: 'display:flex;gap:8px;margin-bottom:8px' }, [
                h(ElInput, {
                  modelValue: address.value,
                  placeholder: '详细地址',
                  'onUpdate:modelValue': v => (address.value = v)
                })
              ]),
              h('div', { style: 'display:flex;gap:8px' }, [
                h(ElInput, {
                  modelValue: latitude.value,
                  placeholder: '纬度',
                  'onUpdate:modelValue': v => (latitude.value = v)
                }),
                h(ElInput, {
                  modelValue: longitude.value,
                  placeholder: '经度',
                  'onUpdate:modelValue': v => (longitude.value = v)
                })
              ])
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

/* ------------------------------------------------------------------ 唯一值 */

/** 后端返回形态不统一：布尔 / {exists} / {repeat} / {data:…} 都认 */
function pickExists(data) {
  if (typeof data === 'boolean') return data;
  if (data && typeof data === 'object') {
    if (typeof data.exists === 'boolean') return data.exists;
    if (typeof data.repeat === 'boolean') return data.repeat;
    if ('data' in data) return pickExists(data.data);
  }
  return false;
}

export const FcUnique = defineComponent({
  name: 'FcUnique',
  props: {
    modelValue: { type: [String, Number], default: '' },
    // 远程查重接口；留空则用 dataSource 本地查重
    url: { type: String, default: '' },
    params: { type: Object, default: () => ({}) },
    // 本地候选集（数组），按 valueKey 比对
    dataSource: { type: Array, default: () => [] },
    valueKey: { type: String, default: 'value' },
    // 远程查重时随请求带上的字段名（默认用当前字段 field）
    fieldName: { type: String, default: '' },
    debounce: { type: Number, default: 400 },
    message: { type: String, default: '该值已存在' },
    placeholder: { type: String, default: '请输入' },
    disabled: { type: Boolean, default: false },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const duplicate = ref(false);
    const checking = ref(false);
    const failed = ref('');
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    let timer = null;
    let seq = 0;

    /** 立即查一次给定值，返回「是否重复」；提交校验也走这里，不受防抖影响 */
    const check = async value => {
      // 序号在入口就递增：清空/切本地数据源也要让在途的旧响应作废，
      // 否则旧响应回来会把空值标成「已存在」
      seq += 1;
      const ticket = seq;
      if (isBlank(value)) {
        duplicate.value = false;
        failed.value = '';
        checking.value = false;
        return false;
      }
      if (!props.url) {
        duplicate.value = (props.dataSource || []).some(item => String(item?.[props.valueKey]) === String(value));
        return duplicate.value;
      }
      checking.value = true;
      try {
        const { data, error } = await request({
          url: props.url,
          method: 'get',
          params: {
            ...(props.params || {}),
            field: props.fieldName || props.formCreateInject?.field,
            value
          }
        });
        if (ticket !== seq) return duplicate.value;
        if (error) throw new Error(typeof error === 'string' ? error : '查重请求失败');
        duplicate.value = pickExists(data);
        failed.value = '';
        return duplicate.value;
      } catch (e) {
        if (ticket !== seq) return duplicate.value;
        failed.value = e instanceof Error ? e.message : '查重失败';
        return false;
      } finally {
        if (ticket === seq) checking.value = false;
      }
    };

    const onInput = value => {
      emit('update:modelValue', value);
      emit('change', value);
      clearTimeout(timer);
      timer = setTimeout(() => check(value), props.debounce);
    };

    watch(
      () => [props.url, props.dataSource, props.params, props.fieldName, props.valueKey],
      () => check(props.modelValue),
      { deep: true }
    );

    // 运行时往规则里挂一条校验器：重复时提交会被拦下（校验器是运行时生成的，不进 JSON）。
    // 设计器预览会把规则做一次 JSON 往返（函数被字符串化后重新 eval），闭包变量会丢，
    // 所以状态挂到全局注册表、token 以字面量写进函数体，往返后校验器依然可用。
    onMounted(() => {
      const rule = props.formCreateInject?.rule;
      // 设计器画布里的规则会被导出成 JSON，不能往里挂运行时校验器（会漏进 JSON），画布只做查重提示
      if (!rule || '_menu' in rule) {
        check(props.modelValue);
        return;
      }
      const token = `fcUnique_${Math.random().toString(36).slice(2, 10)}`;
      UNIQUE_REGISTRY.set(token, {
        get duplicate() {
          return duplicate.value;
        },
        get message() {
          return props.message;
        },
        // 提交时现查一次：不等防抖、不信旧结果，否则「重复值在查重返回前提交」会漏过去
        verify: () => check(props.modelValue)
      });
      let validator;
      try {
        // eslint-disable-next-line no-new-func -- 校验器要能扛住「字符串化后重新 eval」，只能用 Function 构造
        validator = new Function(
          `return function(){var s=globalThis.${UNIQUE_REGISTRY_KEY}.get(${JSON.stringify(token)});` +
            'if(!s)return Promise.resolve();' +
            'return Promise.resolve(s.verify()).then(function(dup){' +
            'return dup?Promise.reject(new Error(s.message)):Promise.resolve();});}'
        )();
      } catch {
        validator = () =>
          check(props.modelValue).then(dup => (dup ? Promise.reject(new Error(props.message)) : Promise.resolve()));
      }
      const list = [];
      if (Array.isArray(rule.validate)) list.push(...rule.validate);
      else if (rule.validate) list.push(rule.validate);
      // 同一规则可能被挂载两次（预览重开），先清掉本组件之前挂的校验器
      const kept = list.filter(item => !(item && item.fcUniqueToken));
      kept.push({ type: 'unique', fcUniqueToken: token, validator });
      rule.validate = kept;
      onBeforeUnmount(() => UNIQUE_REGISTRY.delete(token));
      check(props.modelValue);
    });

    return () =>
      h('div', { class: 'fc-unique', style: 'width:100%' }, [
        h(ElInput, {
          modelValue: props.modelValue,
          placeholder: props.placeholder,
          disabled: props.disabled || readonly.value,
          'onUpdate:modelValue': onInput
        }),
        checking.value ? h('div', { style: 'color:#909399;font-size:12px;margin-top:4px' }, '校验中…') : null,
        duplicate.value ? h('div', { style: 'color:#f56c6c;font-size:12px;margin-top:4px' }, props.message) : null,
        failed.value ? h('div', { style: 'color:#e6a23c;font-size:12px;margin-top:4px' }, failed.value) : null
      ]);
  }
});

/* ------------------------------------------------------------------ 可编辑表格 */

const DEFAULT_COLUMN = { type: 'text' };

export const FcEditTable = defineComponent({
  name: 'FcEditTable',
  props: {
    // 行数组；每行是 { [prop]: value }
    modelValue: { type: Array, default: () => [] },
    // 列：[{ prop, label, width, align, type, options, placeholder }]
    columns: { type: Array, default: () => [] },
    addable: { type: Boolean, default: true },
    deletable: { type: Boolean, default: true },
    maxRows: { type: Number, default: 0 },
    minRows: { type: Number, default: 0 },
    disabled: { type: Boolean, default: false },
    border: { type: Boolean, default: true },
    stripe: { type: Boolean, default: false },
    size: { type: String, default: 'default' },
    showIndex: { type: Boolean, default: true },
    addText: { type: String, default: '添加一行' },
    emptyText: { type: String, default: '暂无数据' },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const rows = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []));
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    const commit = next => {
      emit('update:modelValue', next);
      emit('change', next);
    };

    const updateCell = (index, prop, value) => {
      const next = rows.value.map((row, i) => (i === index ? { ...row, [prop]: value } : row));
      commit(next);
    };

    const addRow = () => {
      if (props.maxRows && rows.value.length >= props.maxRows) return;
      const row = {};
      (props.columns || []).forEach(column => {
        row[column.prop] = column.type === 'switch' ? false : undefined;
      });
      commit([...rows.value, row]);
    };

    const removeRow = index => {
      if (rows.value.length <= props.minRows) return;
      commit(rows.value.filter((_, i) => i !== index));
    };

    const renderCell = (column, row, index) => {
      const common = {
        modelValue: row[column.prop],
        disabled: props.disabled || readonly.value,
        placeholder: column.placeholder,
        size: props.size,
        style: 'width:100%',
        'onUpdate:modelValue': value => updateCell(index, column.prop, value)
      };
      switch (column.type) {
        case 'number':
          return h(ElInputNumber, { ...common, controlsPosition: 'right' });
        case 'select':
          return h(
            ElSelect,
            { ...common, clearable: true },
            {
              default: () =>
                (column.options || []).map(opt => h(ElOption, { key: opt.value, label: opt.label, value: opt.value }))
            }
          );
        case 'date':
          return h(ElDatePicker, { ...common, type: 'date', valueFormat: 'YYYY-MM-DD' });
        case 'switch':
          return h(ElSwitch, { ...common });
        default:
          return h(ElInput, common);
      }
    };

    return () =>
      h('div', { class: 'fc-edit-table', style: 'width:100%' }, [
        h(
          ElTable,
          {
            data: rows.value,
            border: props.border,
            stripe: props.stripe,
            size: props.size,
            emptyText: props.emptyText
          },
          {
            default: () => [
              props.showIndex ? h(ElTableColumn, { type: 'index', label: '#', width: 56, align: 'center' }) : null,
              ...(props.columns || []).map((column, i) =>
                h(
                  ElTableColumn,
                  {
                    key: column.prop || i,
                    prop: column.prop,
                    label: column.label ?? column.prop,
                    width: column.width,
                    align: column.align || 'left'
                  },
                  { default: ({ row, $index }) => renderCell({ ...DEFAULT_COLUMN, ...column }, row, $index) }
                )
              ),
              props.deletable && !readonly.value
                ? h(
                    ElTableColumn,
                    { label: '操作', width: 80, align: 'center' },
                    {
                      default: ({ $index }) =>
                        h(
                          ElButton,
                          {
                            type: 'danger',
                            link: true,
                            disabled: props.disabled || rows.value.length <= props.minRows,
                            onClick: () => removeRow($index)
                          },
                          () => '删除'
                        )
                    }
                  )
                : null
            ]
          }
        ),
        props.addable && !readonly.value
          ? h(
              ElButton,
              {
                style: 'margin-top:8px',
                disabled: props.disabled || (Boolean(props.maxRows) && rows.value.length >= props.maxRows),
                onClick: addRow
              },
              () => props.addText
            )
          : null
      ]);
  }
});
