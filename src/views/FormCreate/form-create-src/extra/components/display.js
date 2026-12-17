/**
 * 20261215-chenweihua：FcDesigner Pro 高阶组件自研实现 —— 展示/辅助类。
 *
 * 统一约定（与仓库既有自定义控件一致）：
 *   - 输入型组件：props.modelValue + emits('update:modelValue')，由 form-create 双向绑定；
 *   - 展示型组件：无 field，只吃 props；
 *   - 组件 id 必须与 extra/rules.js 里 rule.type 完全一致，并在 runtime-widgets.js 登记，
 *     否则流程详情页会静默不渲染。
 *
 * 全部用 render 函数（h）实现：无 SFC 编译开销、无额外运行时依赖，bundle 最小。
 */
import { computed, defineComponent, h, onMounted, ref, watch } from 'vue';
import {
  ElButton,
  ElDescriptions,
  ElDescriptionsItem,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElInputNumber,
  ElTooltip
} from 'element-plus';
import JsBarcode from 'jsbarcode';
import { encodeData, rendererRect } from 'beautify-qrcode';
import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
import { uploadFormCreateFile } from '../../../form-create-upload';

/** markdown-it 单例：渲染是纯函数，实例可复用（避免每次挂载重新解析插件） */
let md = null;
function getMarkdown() {
  if (!md) md = new MarkdownIt({ html: false, linkify: true, breaks: true });
  return md;
}

/* ------------------------------------------------------------------ 条形码 */

export const FcBarcode = defineComponent({
  name: 'FcBarcode',
  props: {
    value: { type: String, default: '' },
    format: { type: String, default: 'CODE128' },
    height: { type: Number, default: 60 },
    barWidth: { type: Number, default: 2 },
    displayValue: { type: Boolean, default: true },
    background: { type: String, default: '#ffffff' },
    lineColor: { type: String, default: '#000000' }
  },
  setup(props) {
    const svg = ref(null);
    const error = ref('');

    const render = () => {
      error.value = '';
      if (!svg.value) return;
      if (!props.value) {
        svg.value.innerHTML = '';
        return;
      }
      try {
        JsBarcode(svg.value, props.value, {
          format: props.format,
          height: props.height,
          width: props.barWidth,
          displayValue: props.displayValue,
          background: props.background,
          lineColor: props.lineColor,
          margin: 0
        });
      } catch {
        // 内容含该编码不支持的字符（中文进 CODE128 等）：清空并给出可读提示，不抛错
        svg.value.innerHTML = '';
        error.value = '当前内容无法生成条形码';
      }
    };

    onMounted(render);
    // 背景色也要重绘：只改 background 时条形码不会自动更新
    watch(
      () => [
        props.value,
        props.format,
        props.height,
        props.barWidth,
        props.displayValue,
        props.lineColor,
        props.background
      ],
      render
    );

    return () =>
      h('div', { class: 'fc-barcode', style: 'width:100%' }, [
        h('svg', { ref: svg }),
        error.value ? h('div', { class: 'fc-barcode-error', style: 'color:#f56c6c;font-size:12px' }, error.value) : null
      ]);
  }
});

/* ------------------------------------------------------------------ 二维码 */

export const FcQrcode = defineComponent({
  name: 'FcQrcode',
  props: {
    value: { type: String, default: '' },
    size: { type: Number, default: 180 },
    // beautify-qrcode 的容错率编码：1=>7%(L) 0=>15%(M) 3=>25%(Q) 2=>30%(H)
    correctLevel: { type: Number, default: 1 },
    darkColor: { type: String, default: '#000000' },
    lightColor: { type: String, default: '#ffffff' }
  },
  setup(props) {
    const state = computed(() => {
      if (!props.value) return { url: '', failed: false };
      try {
        const svg = rendererRect(
          encodeData({
            text: props.value,
            width: props.size,
            height: props.size,
            correctLevel: props.correctLevel,
            isSpace: false
          }),
          // 颜色由渲染器参数决定：信息点与定位点用前景色，底色由外层背景承担
          { otherColor: props.darkColor, posColor: props.darkColor }
        );
        return { url: `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`, failed: false };
      } catch {
        return { url: '', failed: true };
      }
    });

    return () =>
      state.value.url
        ? h('img', {
            class: 'fc-qrcode',
            src: state.value.url,
            width: props.size,
            height: props.size,
            alt: '二维码',
            style: `background:${props.lightColor}`
          })
        : h(
            'div',
            { class: 'fc-qrcode-empty', style: 'color:#909399;font-size:12px' },
            state.value.failed ? '二维码内容过长或含不支持的字符，无法生成' : '请输入二维码内容'
          );
  }
});

/* ------------------------------------------------------------------ Markdown */

export const FcMarkdown = defineComponent({
  name: 'FcMarkdown',
  props: {
    content: { type: String, default: '' }
  },
  setup(props) {
    const html = computed(() => DOMPurify.sanitize(getMarkdown().render(props.content || '')));
    return () => h('div', { class: 'fc-markdown', style: 'width:100%', innerHTML: html.value });
  }
});

/* ------------------------------------------------------------------ 音频 / 视频 */

/** 上传按钮：走统一附件入口，返回可直接访问的相对地址 */
function useUploader(accept) {
  const loading = ref(false);
  const message = ref('');
  const pick = async onDone => {
    const input = document.createElement('input');
    input.type = 'file';
    if (accept) input.accept = accept;
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      loading.value = true;
      message.value = '';
      try {
        const info = await uploadFormCreateFile(file);
        onDone(info.fileHref);
      } catch (e) {
        message.value = e instanceof Error ? e.message : '上传失败';
      } finally {
        loading.value = false;
      }
    };
    input.click();
  };
  return { loading, message, pick };
}

const mediaBase = {
  src: { type: String, default: '' },
  controls: { type: Boolean, default: true },
  autoplay: { type: Boolean, default: false },
  loop: { type: Boolean, default: false },
  muted: { type: Boolean, default: false },
  allowUpload: { type: Boolean, default: false },
  formCreateInject: { type: Object, default: () => ({}) }
};

export const FcAudio = defineComponent({
  name: 'FcAudio',
  props: { ...mediaBase },
  emits: ['change'],
  setup(props, { emit }) {
    const { loading, message, pick } = useUploader('audio/*');
    const current = ref('');
    // 阅读模式下只播放，不允许再上传替换
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    watch(
      () => props.src,
      v => {
        current.value = v;
      },
      { immediate: true }
    );
    // 上传结果必须写回规则，否则保存/重开设计器后地址会丢
    const applySrc = v => {
      current.value = v;
      const rule = props.formCreateInject?.rule;
      if (rule && rule.props) rule.props.src = v;
      emit('change', v);
    };
    return () =>
      h('div', { class: 'fc-media', style: 'width:100%' }, [
        h('audio', {
          src: current.value,
          controls: props.controls,
          autoplay: props.autoplay,
          loop: props.loop,
          muted: props.muted,
          style: 'width:100%'
        }),
        props.allowUpload && !readonly.value
          ? h(ElButton, { size: 'small', loading: loading.value, onClick: () => pick(applySrc) }, () => '上传音频')
          : null,
        message.value ? h('div', { style: 'color:#f56c6c;font-size:12px' }, message.value) : null
      ]);
  }
});

export const FcVideo = defineComponent({
  name: 'FcVideo',
  props: { ...mediaBase, poster: { type: String, default: '' }, height: { type: Number, default: 360 } },
  emits: ['change'],
  setup(props, { emit }) {
    const { loading, message, pick } = useUploader('video/*');
    const current = ref('');
    // 阅读模式下只播放，不允许再上传替换
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    watch(
      () => props.src,
      v => {
        current.value = v;
      },
      { immediate: true }
    );
    // 上传结果必须写回规则，否则保存/重开设计器后地址会丢
    const applySrc = v => {
      current.value = v;
      const rule = props.formCreateInject?.rule;
      if (rule && rule.props) rule.props.src = v;
      emit('change', v);
    };
    return () =>
      h('div', { class: 'fc-media', style: 'width:100%' }, [
        h('video', {
          src: current.value,
          poster: props.poster,
          controls: props.controls,
          autoplay: props.autoplay,
          loop: props.loop,
          muted: props.muted,
          style: `width:100%;height:${props.height}px;background:#000`
        }),
        props.allowUpload && !readonly.value
          ? h(ElButton, { size: 'small', loading: loading.value, onClick: () => pick(applySrc) }, () => '上传视频')
          : null,
        message.value ? h('div', { style: 'color:#f56c6c;font-size:12px' }, message.value) : null
      ]);
  }
});

/* ------------------------------------------------------------------ 内嵌页面 */

export const FcIframe = defineComponent({
  name: 'FcIframe',
  props: {
    src: { type: String, default: '' },
    width: { type: String, default: '100%' },
    height: { type: Number, default: 400 },
    allowFullscreen: { type: Boolean, default: true },
    // 默认沙箱：放行脚本/表单/弹窗，禁止顶层导航与下载；
    // 故意不带 allow-same-origin —— 同时开脚本+同源时，内嵌页能拿到父页面权限并自行摘掉 sandbox
    sandbox: { type: String, default: 'allow-scripts allow-forms allow-popups' },
    title: { type: String, default: '内嵌页面' }
  },
  setup(props) {
    const safeSrc = computed(() => {
      const raw = (props.src || '').trim();
      // 只允许 http/https，避免 javascript: 伪协议执行脚本
      return /^https?:\/\//i.test(raw) ? raw : '';
    });
    return () =>
      safeSrc.value
        ? h('iframe', {
            class: 'fc-iframe',
            src: safeSrc.value,
            width: props.width,
            height: props.height,
            title: props.title,
            sandbox: props.sandbox,
            allowfullscreen: props.allowFullscreen ? 'true' : undefined,
            style: 'border:1px solid var(--el-border-color-lighter);border-radius:4px'
          })
        : h('div', { style: 'color:#909399;font-size:12px' }, '请填写 http/https 页面地址');
  }
});

/* ------------------------------------------------------------------ 文字提示 */

export const FcTooltip = defineComponent({
  name: 'FcTooltip',
  props: {
    content: { type: String, default: '' },
    text: { type: String, default: '提示文字' },
    placement: { type: String, default: 'top' },
    effect: { type: String, default: 'dark' },
    trigger: { type: String, default: 'hover' }
  },
  setup(props) {
    return () =>
      h(
        ElTooltip,
        { content: props.content, placement: props.placement, effect: props.effect, trigger: props.trigger },
        () => h('span', { class: 'fc-tooltip-text', style: 'cursor:help;border-bottom:1px dashed #c0c4cc' }, props.text)
      );
  }
});

/* ------------------------------------------------------------------ 下拉菜单 */

export const FcDropdown = defineComponent({
  name: 'FcDropdown',
  props: {
    options: { type: Array, default: () => [] },
    buttonText: { type: String, default: '下拉菜单' },
    trigger: { type: String, default: 'hover' },
    type: { type: String, default: 'primary' },
    size: { type: String, default: 'default' },
    splitButton: { type: Boolean, default: false },
    placement: { type: String, default: 'bottom' },
    disabled: { type: Boolean, default: false }
  },
  emits: ['command'],
  setup(props, { emit }) {
    const onCommand = command => emit('command', command);
    return () =>
      h(
        ElDropdown,
        {
          trigger: props.trigger,
          placement: props.placement,
          splitButton: props.splitButton,
          type: props.type,
          size: props.size,
          disabled: props.disabled,
          onCommand
        },
        {
          // 拆分按钮模式下，ElDropdown 自己把 default 插槽包成主按钮，这里只能给文字
          default: () =>
            props.splitButton
              ? props.buttonText
              : h(ElButton, { type: props.type, size: props.size }, () => props.buttonText),
          dropdown: () =>
            h(ElDropdownMenu, null, () =>
              (props.options || []).map((item, index) =>
                h(
                  ElDropdownItem,
                  {
                    key: item.command ?? index,
                    command: item.command ?? item.value,
                    disabled: Boolean(item.disabled),
                    divided: Boolean(item.divided)
                  },
                  () => item.label ?? String(item.command ?? item.value ?? '')
                )
              )
            )
        }
      );
  }
});

/* ------------------------------------------------------------------ 描述列表 */

export const FcDescriptions = defineComponent({
  name: 'FcDescriptions',
  props: {
    items: { type: Array, default: () => [] },
    title: { type: String, default: '' },
    column: { type: Number, default: 3 },
    border: { type: Boolean, default: true },
    size: { type: String, default: 'default' },
    direction: { type: String, default: 'horizontal' },
    labelAlign: { type: String, default: 'left' }
  },
  setup(props) {
    return () =>
      h(
        ElDescriptions,
        {
          title: props.title,
          column: props.column,
          border: props.border,
          size: props.size,
          direction: props.direction
        },
        () =>
          (props.items || []).map((item, index) =>
            // labelAlign 是 ElDescriptionsItem 的属性，ElDescriptions 本身不认
            h(
              ElDescriptionsItem,
              {
                key: index,
                label: item.label,
                span: item.span || 1,
                labelAlign: props.labelAlign,
                align: item.align
              },
              () => item.content ?? ''
            )
          )
      );
  }
});

/* ------------------------------------------------------------------ 金额（大写回显） */

const CN_NUM = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const CN_UNIT = ['', '拾', '佰', '仟'];
const CN_BIG = ['', '万', '亿', '兆'];

/** 人民币大写：整数部分按四位分级，小数部分按角/分；空值返回空串（不是「零元整」） */
export function toChineseAmount(amount) {
  if (amount === undefined || amount === null || amount === '') return '';
  const num = Number(amount);
  if (!Number.isFinite(num)) return '';
  const fixed = Math.abs(num).toFixed(2);
  // 四舍五入后就是 0（0.004、-0.001 等）：直接给「零元整」，不能出现「整」「负整」
  if (fixed === '0.00') return '零元整';
  const negative = num < 0;
  const [intPart, decPart] = fixed.split('.');
  let out = '';
  if (Number(intPart) > 0) {
    const groups = [];
    for (let i = intPart.length; i > 0; i -= 4) groups.unshift(intPart.slice(Math.max(0, i - 4), i));
    groups.forEach((group, gi) => {
      const groupIndex = groups.length - 1 - gi;
      let groupText = '';
      let zeroFlag = false;
      for (let i = 0; i < group.length; i += 1) {
        const digit = Number(group[i]);
        const pos = group.length - 1 - i;
        if (digit === 0) {
          zeroFlag = true;
        } else {
          // 前面已经补过零（整组全零）时不再重复补，否则 100000001 会变成「壹亿零零壹」
          const head = out + groupText;
          if (zeroFlag && head && !head.endsWith('零')) groupText += '零';
          zeroFlag = false;
          groupText += CN_NUM[digit] + CN_UNIT[pos];
        }
      }
      if (groupText) {
        out += groupText + CN_BIG[groupIndex];
        return;
      }
      // 整组全零：只有「后面还有非零组」才需要补一个零（100000001 → 壹亿零壹）；
      // 尾部全零组不补，否则 10000 会变成「壹万零元整」
      const hasLater = groups.slice(gi + 1).some(later => /[1-9]/.test(later));
      if (out && hasLater && !out.endsWith('零')) out += '零';
    });
    out += '元';
  }
  const jiao = Number(decPart[0]);
  const fen = Number(decPart[1]);
  if (jiao === 0 && fen === 0) {
    out += '整';
  } else {
    if (jiao > 0) out += `${CN_NUM[jiao]}角`;
    else if (intPart !== '0') out += '零';
    if (fen > 0) out += `${CN_NUM[fen]}分`;
  }
  return (negative ? '负' : '') + out;
}

export const FcAmount = defineComponent({
  name: 'FcAmount',
  props: {
    modelValue: { type: [Number, String], default: undefined },
    precision: { type: Number, default: 2 },
    showUpper: { type: Boolean, default: true },
    showInput: { type: Boolean, default: true },
    unit: { type: String, default: '元' },
    disabled: { type: Boolean, default: false },
    placeholder: { type: String, default: '请输入金额' },
    min: { type: Number, default: undefined },
    max: { type: Number, default: undefined },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    // 阅读模式（预览/详情只回显）：form-create 通过 inject 下发 preview
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    const upper = computed(() => (props.showUpper ? toChineseAmount(props.modelValue) : ''));
    const onInput = value => {
      emit('update:modelValue', value);
      emit('change', value);
    };
    const input = () =>
      h(ElInputNumber, {
        // 清空时 EP 发出 null；统一按「没填」处理，否则大写会回显成「零元整」
        modelValue: props.modelValue === '' || props.modelValue === null ? undefined : props.modelValue,
        precision: props.precision,
        disabled: props.disabled || readonly.value,
        placeholder: props.placeholder,
        min: props.min,
        max: props.max,
        controlsPosition: 'right',
        style: 'width:100%',
        'onUpdate:modelValue': onInput
      });
    const body = () => {
      if (!props.showInput) return h('span', { class: 'fc-amount-text' }, `${props.modelValue ?? '-'} ${props.unit}`);
      if (!props.unit) return input();
      // 单位在输入框模式下也要可见（面板里配了 unit 就该生效）
      return h('div', { style: 'display:flex;align-items:center;gap:6px' }, [
        h('div', { style: 'flex:1;min-width:0' }, [input()]),
        h('span', { class: 'fc-amount-unit', style: 'color:#606266;white-space:nowrap' }, props.unit)
      ]);
    };
    return () =>
      h('div', { class: 'fc-amount', style: 'width:100%' }, [
        body(),
        upper.value
          ? h('div', { class: 'fc-amount-upper', style: 'color:#909399;font-size:12px;margin-top:4px' }, upper.value)
          : null
      ]);
  }
});

/* ------------------------------------------------------------------ 时长 */

/** 秒 → "2天3小时4分钟5秒"（只输出非零段） */
export function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const units = [
    ['天', 86400],
    ['小时', 3600],
    ['分钟', 60],
    ['秒', 1]
  ];
  const parts = [];
  let rest = total;
  units.forEach(([label, size]) => {
    const value = Math.floor(rest / size);
    if (value > 0) {
      parts.push(`${value}${label}`);
      rest -= value * size;
    }
  });
  return parts.length ? parts.join('') : '0秒';
}

export const FcDuration = defineComponent({
  name: 'FcDuration',
  props: {
    modelValue: { type: [Number, String], default: undefined },
    // 输入单位：second / minute，值统一按「秒」存储
    unit: { type: String, default: 'second' },
    showInput: { type: Boolean, default: true },
    disabled: { type: Boolean, default: false },
    placeholder: { type: String, default: '请输入时长' },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    // 阅读模式（预览/详情只回显）：只展示文本，不允许再改
    const readonly = computed(() => Boolean(props.formCreateInject?.preview));
    const factor = computed(() => (props.unit === 'minute' ? 60 : 1));
    const blank = computed(
      () => props.modelValue === undefined || props.modelValue === null || props.modelValue === ''
    );
    const shown = computed(() => {
      if (blank.value) return undefined;
      const v = Number(props.modelValue);
      if (!Number.isFinite(v)) return undefined;
      return v / factor.value;
    });
    const text = computed(() => (blank.value ? '' : formatDuration(props.modelValue)));
    const onInput = value => {
      const seconds = value === undefined || value === null ? value : Math.round(Number(value) * factor.value);
      emit('update:modelValue', seconds);
      emit('change', seconds);
    };
    return () =>
      h('div', { class: 'fc-duration', style: 'width:100%' }, [
        props.showInput
          ? h(ElInputNumber, {
              modelValue: shown.value,
              disabled: props.disabled || readonly.value,
              placeholder: props.placeholder,
              min: 0,
              controlsPosition: 'right',
              style: 'width:100%',
              'onUpdate:modelValue': onInput
            })
          : null,
        h(
          'div',
          { class: 'fc-duration-text', style: 'color:#909399;font-size:12px;margin-top:4px' },
          text.value || '未填写'
        )
      ]);
  }
});
