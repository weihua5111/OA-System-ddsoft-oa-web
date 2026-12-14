/**
 * 表单「上传/附件」控件（type=upload → fcUpload）的项目实现
 *
 * 20261213-chenweihua：不再用「取内置组件再覆盖若干 option」的写法。
 *   【原因】原先是 {...originUpload} 展开 @form-create/element-ui 内置的 fcUpload，
 *   再改 props/created/watch/methods —— 等于把内置的 render、闭包里的 Lt/Bt 转换函数、
 *   formCreateParser 一起继承过来。内置实现属于 node_modules 的内部细节，升级或加载顺序
 *   一变（例如流程表单只等运行时段、不再加载设计器入口）就会静默退回内置的 picture-card
 *   照片墙。这里直接按 OA 的实际需求写成真组件，注册只是普通的组件注册，不依赖内置实现。
 *
 * 与内置保持等价的部分（改了会和设计器/表单运行时表现不一致，逐条对应）：
 *   1. formCreateParser：limit=1 时表单值是单值（字符串或单个对象），不是数组；
 *   2. inheritAttrs:false + $attrs 透传 ElUpload：accept/multiple/drag/data/headers/
 *      beforeUpload/autoUpload/withCredentials 等属性由设计器配置直传，不需要逐个声明；
 *   3. 根节点 ._fc-upload 与 ._fc-exceed 类名：设计器表格表单（TableForm.vue）、
 *      dataForm.vue 的样式修正依赖这些类名；
 *   4. mounted 里 emit('fc.el')：form-create 靠它拿到真实元素做 props/effects 绑定；
 *   5. key=文件数：与内置一致，文件数量变化时重建 ElUpload，避免 ElUpload 内部 lists
 *      与外部 fileList 不同步。
 *
 * 与内置不同的地方（都是 OA 侧的实际要求）：
 *   a) listType 默认按「点击上传」按钮渲染（内置默认是 148×148 的 picture-card 照片墙，
 *      与设计器画布、流程表单两边都不一致）；规则里显式配了 listType 时仍按配置走。
 *   b) 上传统一走 form-create-upload 的 /admin/file_upload/direct（内置走
 *      formCreateInject.api.fetch + 空 action，会 404）。
 *   c) 落库保留原始中文文件名：内置只 emit url 数组，回显时只能从 url 里截后端 UUID；
 *      这里 emit { name, url } 对象数组，name 取用户选文件时的原始名。
 *   d) 回显对象补齐 ElUpload 必需字段（uid/status）：历史数据里对象只有 {name,url}，
 *      没有这两个字段 ElUpload 不渲染、点不开。
 *   e) 预览统一转调全站预览入口（内置在 text 模式下直接 window.open(url)，历史数据只有
 *      fileHref 没有 url 时会打开 about:blank）；内置配套的照片墙预览弹窗（previewVisible
 *      + ElDialog + modalTitle/previewMask）因此永远用不到，一并去掉，不留死代码。
 *
 * 使用方：deferredBootstrap 阶段 2 注册共享运行时实例；form-create-src/index.js 注册设计器
 *         实例（两套独立注册表，但组件对象与 formCreateParser 是同一份，不会有两处漂移）。
 */
import { h } from 'vue';
import { ElButton, ElIcon, ElUpload } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import { openFilePreview } from '@/components/file-viewer';
import { createElUploadRequest } from '../form-create-upload';

/** 上传请求实现只建一次，避免每次渲染重新包装 axios 调用 */
const uploadRequest = createElUploadRequest();

/** 按按钮渲染的列表类型，其余（picture-card 等）渲染成缩略图上传框 */
const BUTTON_LIST_TYPES = ['text', 'picture'];

/**
 * 表单值 → 文件数组。
 * limit=1 的规则存的是单值（字符串 url 或 {name,url} 对象），null/undefined/'' 视作没附件，
 * 其它标量包成单元素数组，与内置的归一化行为一致。
 */
function toArray(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (value === null || value === undefined || value === '') {
    return [];
  }
  return [value];
}

/**
 * 表单值 → ElUpload 的 fileList。
 * 每一项同时给出 url/name 与 file/value 引用：内置的 update 依赖 file/value 取原始对象，
 * 这里保留同样的结构，规则里 onSuccess（`file.url = info.fileHref`）改的也是这一层。
 * 对象项缺 uid/status 时补齐，否则 ElUpload 不会把它当成已完成文件（文件名空白、点击无响应）。
 */
function toFileList(value) {
  return toArray(value)
    .map((item, index) => {
      let file;
      if (item && typeof item === 'object') {
        // {name,url} 新格式，或后端/历史数据的 {fileName,fileHref} 对象
        file = {
          ...item,
          name: item.name || item.fileName || (item.url || item.fileHref || '').split('/').pop(),
          url: item.url || item.fileHref || '',
          uid: item.uid || Date.now() + index,
          status: item.status || 'success'
        };
      } else if (typeof item === 'string') {
        // 老数据：纯 url 字符串
        file = {
          url: item,
          name: decodeURIComponent(item.split('/').pop() || item),
          uid: Date.now() + index,
          status: 'success'
        };
      } else {
        return undefined;
      }
      return { ...file, file, value: file };
    })
    .filter(Boolean);
}

const FcUpload = {
  name: 'fcUpload',
  inheritAttrs: false,
  // form-create 用它把控件值与表单值互相转换，声明在组件上即可被运行时识别
  formCreateParser: {
    toFormValue(value) {
      return toArray(value);
    },
    toValue(list, rule) {
      return rule.prop.props.limit === 1 ? list[0] || '' : list;
    }
  },
  props: {
    modelValue: [Array, String, Object],
    // 默认按钮渲染，规则里显式配置时以配置为准
    listType: { type: String, default: 'text' },
    uploadText: String,
    httpRequest: { type: Function, default: uploadRequest },
    onPreview: Function,
    formCreateInject: Object
  },
  emits: ['update:modelValue', 'change', 'remove', 'fc.el'],
  data() {
    return {
      fileList: []
    };
  },
  created() {
    this.fileList = toFileList(this.modelValue);
  },
  watch: {
    modelValue(val) {
      this.fileList = toFileList(val);
    }
  },
  methods: {
    /**
     * 点击文件名/缩略图。
     * 规则里配了 preview 事件（form-create 会作为 onPreview 传进来）就交给它，
     * 否则统一转调全站预览入口 —— 内置的默认分支是 window.open(file.url)，
     * 历史数据只有 fileHref 没有 url 时会打开 about:blank。
     */
    handlePreview(file) {
      if (this.onPreview) {
        this.onPreview(...arguments);
        return;
      }
      const info = file && typeof file === 'object' ? file : {};
      openFilePreview({
        fileName: info.name || info.fileName || '文件',
        fileHref: info.url || info.fileHref || '',
        fileSize: info.size ?? info.fileSize ?? null
      });
    },
    handleChange(file, fileList) {
      this.$emit('change', ...arguments);
      if (file.status === 'success') {
        this.update(fileList);
      }
    },
    handleRemove(file, fileList) {
      this.$emit('remove', ...arguments);
      this.update(fileList);
    },
    /**
     * 回写表单值：emit { name, url } 对象数组。
     * name 取 UploadFile 上的原始文件名（用户选中的中文名），url 取上传响应的文件地址
     * （规则里 onSuccess 会把 info.fileHref 写到 file.url 上，兜底再读一次响应体）。
     * 仍在上传中、拿不到地址的项直接丢掉，避免把空串写进表单值。
     */
    update(fileList) {
      const files = fileList
        .map(item => {
          const origin = item.file || item;
          const url = item.url || origin.response?.fileHref;
          if (!url) {
            return undefined;
          }
          return { name: origin.name || item.name || url.split('/').pop(), url };
        })
        .filter(Boolean);
      this.$emit('update:modelValue', files);
    },
    doHttpRequest(options) {
      if (this.httpRequest) {
        return this.httpRequest(options);
      }
      // 规则里显式清空 httpRequest 时退回 form-create 的 fetch 上传（与内置一致）
      options.source = 'upload';
      return this.formCreateInject?.api?.fetch(options);
    }
  },
  render() {
    const count = toArray(this.modelValue).length;
    const listType = this.listType || 'text';
    const slots = {
      default: () => {
        if (this.$slots.default) {
          return this.$slots.default();
        }
        if (BUTTON_LIST_TYPES.includes(listType)) {
          const inject = this.formCreateInject;
          return [
            h(ElButton, { type: 'primary' }, {
              default: () => [(inject && inject.t && inject.t('clickToUpload')) || this.uploadText || '点击上传']
            })
          ];
        }
        return [h(ElIcon, null, { default: () => [h(Plus)] })];
      }
    };
    // 除 default 外的插槽（tip 等）原样透传给 ElUpload
    Object.keys(this.$slots).forEach(key => {
      if (key !== 'default') {
        slots[key] = this.$slots[key];
      }
    });
    // 内置的照片墙图片预览弹窗没有保留：预览一律走 openFilePreview（见 e)），
    // 弹窗与 previewVisible 都是死代码
    return h('div', { class: '_fc-upload' }, [
      h(
        ElUpload,
        {
          key: count,
          ...this.$attrs,
          listType,
          // 达到 limit 后隐藏上传入口，样式由 ._fc-upload._fc-exceed 控制
          class: { '_fc-exceed': this.$attrs.limit ? this.$attrs.limit <= count : false },
          ref: 'upload',
          fileList: this.fileList,
          httpRequest: this.doHttpRequest,
          onPreview: this.handlePreview,
          onChange: this.handleChange,
          onRemove: this.handleRemove
        },
        slots
      )
    ]);
  },
  mounted() {
    this.$emit('fc.el', this.$refs.upload);
  }
};

/**
 * 注册到 form-create 实例（可传多个；共享运行时实例与设计器实例是两套注册表）。
 * 同一个组件对象，重复调用只是再注册一次，不会重复构造。
 *
 * @param {...Object} targets form-create 实例
 */
export function registerFcUpload(...targets) {
  targets.forEach(target => {
    if (target) {
      target.component('fcUpload', FcUpload);
    }
  });
}

export default FcUpload;
