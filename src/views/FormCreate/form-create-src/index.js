import { h } from 'vue';
import draggable from 'vuedraggable/src/vuedraggable';
import FcEditor from '../component/FcUmoEditor.vue';
import FcUmoEditor from '../component/FcUmoEditor.vue';
// 20261019-安全整改：富文本编辑器（tiptap 3.32.0 / MIT），替代原 FcCkeditor（CKEditor 5）。
// 删除原因：SEC-16-04（CKEditor 5 全家族 GPL-2.0+ 双授权）/ SEC-12-06（粘贴型 XSS）。
import FcRichTextEditor from '../component/FcRichTextEditor.vue';
import FcDesigner from './components/FcDesigner.vue';
import DragTool from './components/DragTool.vue';
import Struct from './components/Struct.vue';
import OptionTextInput from './components/OptionsTextInput.vue';
import Row from './components/Row.vue';
import HtmlEditor from './components/HtmlEditor.vue';
import FnEditor from './components/FnEditor.vue';
import FnInput from './components/FnInput.vue';
import FetchConfig from './components/FetchConfig.vue';
import ConfigItem from './components/style/ConfigItem.vue';
import FieldInput from './components/FieldInput.vue';
import EventConfig from './components/EventConfig.vue';
import FnConfig from './components/FnConfig.vue';
import TableView from './components/table/TableView.vue';
import Table from './components/table/Table.vue';
import Validate from './components/Validate.vue';
import DragBox from './components/DragBox.vue';
import Required from './components/Required.vue';
import TableOptions from './components/TableOptions.vue';
import TreeOptions from './components/TreeOptions.vue';
import TableFormView from './components/tableForm/TableFormView.vue';
import TableForm from './components/tableForm/TableForm.vue';
import SignaturePad from './components/SignaturePad.vue';
// 20261126-chenweihua：宏控件运行时组件（自动取当前时间/用户信息并写回表单值）
import MacroField from './components/MacroField.vue';
import FcTitle from './components/FcTitle.vue';
import TableFormColumnView from './components/tableForm/TableFormColumnView.vue';
import SizeInput from './components/style/SizeInput.vue';
import ColorInput from './components/style/ColorInput.vue';
import StyleConfig from './components/style/StyleConfig.vue';
import LanguageInput from './components/language/LanguageInput.vue';
import ValueInput from './components/ValueInput.vue';
import formCreate, { designerForm } from './utils/form';
import { createElUploadRequest } from '../form-create-upload';
// 20261215-chenweihua：扫码上传入口（规则属性 scanUpload 为 true 时才渲染，默认关闭）
import ScanUploadEntry from '../scan-upload/ScanUploadEntry.vue';
// 20261202-chenweihua：附件预览统一走全站入口，避免 fcUpload 默认分支 window.open(file.url) 拿到空值打开 about:blank
import { openFilePreview } from '@/components/file-viewer';
// 20261127-chenweihua：流程详情页按这份清单按需注册运行时控件，见 runtime-widgets.js 文件头
import { RUNTIME_WIDGET_LOADERS } from './runtime-widgets';
// 20261215-chenweihua：自研高阶组件（展示/图表/字段），静态注册到设计器与共享 form-create 实例；
// 流程详情页走 extra/widgets.js 的按需加载表，不引这份静态入口。
import { EXTRA_COMPONENTS } from './extra';
// 20260629-陈伟华-注册"运行时壳子"组件到 form-create 和 designerForm。
// UmoEditor 已完整集成（@umoteam/editor 包已装、FcUmoEditor.vue 接好）。
// 20261019-安全整改：FcRichTextEditor（富文本编辑器）替代原 FcCkeditor（CKEditor 5）。
// tyeditor/tiptap 的运行时壳子未接线（无 npm 依赖/组件文件），维持暂不挂载。
import {
  compareVersion,
  copyTextToClipboard,
  getInjectArg,
  localeOptions,
  localeProps,
  makeOptionsRule,
  makeRequiredRule,
  makeTreeOptions,
  makeTreeOptionsRule,
  toJSON
} from './utils/index';
import globalUseLocale, { t } from './utils/locale';
import './style/index.css';
import './style/icon.css';
import './utils/highlight/style.css';
import menus from './config/menu';
import dragRuleList from './config/index';

const addComponent = (id, component, previewComponent) => {
  // 20261127-chenweihua：注册到运行时实例的控件必须同时登记在 runtime-widgets.js 里，
  // 否则流程详情页按 type 按需注册时会漏掉它，该字段静默不渲染（开发期直接报错，别等上线踩）
  if (import.meta.env.DEV && !(id in RUNTIME_WIDGET_LOADERS)) {
    console.error(`[FormCreate] 控件 ${id} 未登记到 runtime-widgets.js，流程详情页将无法渲染该控件`);
  }
  designerForm.component(id, previewComponent || component);
  formCreate.component(id, component);
};

designerForm.component('draggable', draggable);
designerForm.component('DragTool', DragTool);
designerForm.component('DragBox', DragBox);
designerForm.component('Validate', Validate);
designerForm.component('Struct', Struct);
designerForm.component('OptionTextInput', OptionTextInput);
designerForm.component('HtmlEditor', HtmlEditor);
designerForm.component('FetchConfig', FetchConfig);
designerForm.component('FnEditor', FnEditor);
designerForm.component('FnInput', FnInput);
designerForm.component('Required', Required);
designerForm.component('TableOptions', TableOptions);
designerForm.component('TreeOptions', TreeOptions);
designerForm.component('TableFormColumn', TableFormColumnView);
designerForm.component('EventConfig', EventConfig);
designerForm.component('ColorInput', ColorInput);
designerForm.component('SizeInput', SizeInput);
designerForm.component('StyleConfig', StyleConfig);
designerForm.component('LanguageInput', LanguageInput);
designerForm.component('ConfigItem', ConfigItem);
designerForm.component('FieldInput', FieldInput);
designerForm.component('FnConfig', FnConfig);
designerForm.component('FcRow', Row);
designerForm.component('ValueInput', ValueInput);
addComponent('FcEditor', FcEditor);
addComponent('FcTitle', FcTitle);
addComponent('SignaturePad', SignaturePad);
// 20261126-chenweihua：注册宏控件。addComponent 挂在共享 formCreate 实例上，
// 设计器画布与流程表单 FormCreateRenderer（同一 @form-create/element-ui 实例）都能解析
addComponent('MacroField', MacroField);
addComponent('TableForm', TableForm, TableFormView);
addComponent('FcTable', Table, TableView);
// 20260629-陈伟华-注册 Umo Editor 运行时组件。
// 20261019-安全整改：注册富文本编辑器运行时组件，
// 同时覆盖 designerForm（设计器画布预览）与 formCreate（运行时渲染，FormCreateRenderer 同实例）。
// tyeditor/tiptap 对应依赖未装，暂不注册。
// 20261127-chenweihua-修复：这两类控件的 rule.type 与组件 id 不同名
// （rule/umoEditor.js -> umoEditor，rule/richTextEditor.js -> richTextEditor），
// 原先只注册 Fc* 造成「拖进设计器后画布空白、详情页也不渲染」。两个 id 都注册。
addComponent('FcUmoEditor', FcUmoEditor);
addComponent('umoEditor', FcUmoEditor);
addComponent('FcRichTextEditor', FcRichTextEditor);
addComponent('richTextEditor', FcRichTextEditor);
// 20261215-chenweihua：注册自研高阶组件（id 与 extra/rules.js 的 rule.type 一致）
Object.entries(EXTRA_COMPONENTS).forEach(([id, component]) => addComponent(id, component));

// 20261129-chenweihua：上传控件在设计器画布/预览里是 148x148 的照片墙，占位过大。
// 原因：element-ui 插件内置的 fcUpload 组件把 listType 默认成 picture-card，
// 而 OA 运行时表单（RenderField）本来就是常规按钮形态，两边不一致。
// 处理：复制一份插件内置组件，只把 listType 的默认值改成 text（渲染成「点击上传」按钮），
// 同时注入 httpRequest 统一走 /admin/file_upload/direct。
//
// 20261201-chenweihua 增强：
//   a) httpRequest 默认值（之前 fcUpload 依赖 formCreateInject.api.fetch，
//      默认用 action 空字符串做地址 → 404）。
//   b) 覆盖 update 方法：原 update 只 emit url 数组 → parseFile 从 url 里拆 getFileName
//      得到 UUID 文件名（如 /form/2026-12/fb439c9a-...pdf）。
//      新 update emit { name, url } 对象数组，name 直接取 UploadFile.name（原始中文名）。
const FcUploadHttpRequest = createElUploadRequest();
const originUpload = formCreate.component('fcUpload') || designerForm.component('fcUpload');
if (originUpload) {
  // 20261213-chenweihua：modelValue → ElUpload fileList 的转换。
  // 原 fcUpload 闭包里的 Lt(t, e) 函数对 object 类型直接原样返回：
  //   function Lt(t, e) { return typeof t == 'object' ? t : { url: t, name: Mn(t), uid: e }; }
  // 覆盖 update emit {name,url} 对象数组后，刷新回来 modelValue=[{name,url}]，
  // Lt 直接返回这个对象，没有 uid/status/is_string → ElUpload 不认，文件名空、打不开。
  // 这里统一补齐 ElUpload 必需字段，同时兼容字符串（老数据）和对象（新数据）两种格式。
  function modelValueToFileList(val) {
    const arr = Array.isArray(val) ? val : [null, undefined, ''].includes(val) ? [] : [val];
    return arr
      .map((item, idx) => {
        let file;
        if (item && typeof item === 'object') {
          // 新格式：{name, url}（覆盖后 update emit 的），或完整 UploadFile 对象
          file = {
            ...item,
            name: item.name || item.fileName || (item.url ? item.url.split('/').pop() : ''),
            url: item.url || item.fileHref || '',
            uid: item.uid || Date.now() + idx,
            status: item.status || 'success'
          };
        } else if (typeof item === 'string' && item) {
          // 老格式：纯 URL 字符串
          file = { url: item, name: item.split('/').pop(), uid: Date.now() + idx, status: 'success' };
        } else {
          return undefined;
        }
        // 原 Bt 包一层 { ...file, file, value }，保持与原组件一致
        return { ...file, file: file, value: file };
      })
      .filter(Boolean);
  }

  const FcUpload = {
    ...originUpload,
    props: {
      ...originUpload.props,
      listType: { type: String, default: 'text' },
      // 20261215-chenweihua：必须显式声明，否则 scanUpload 会留在 $attrs 里被透传给 ElUpload
      // （变成 DOM 上的野生属性）。默认 false ⇒ 老表单零变化。
      scanUpload: { type: Boolean, default: false },
      httpRequest: { type: Function, default: FcUploadHttpRequest },
      // 20261202-chenweihua：原组件默认预览分支在 listType=text 时直接 window.open(file.url)，
      // 历史数据/回显对象常只有 fileHref 没有 url，取到 undefined → 打开 about:blank。
      // 注入默认预览函数转调全站统一入口（内部做空值守卫与类型分流），设计器/运行时两条路径一并覆盖。
      onPreview: {
        type: Function,
        default: function (file) {
          const info = file && typeof file === 'object' ? file : {};
          openFilePreview({
            fileName: info.name || info.fileName || '文件',
            fileHref: info.url || info.fileHref || '',
            fileSize: info.size ?? info.fileSize ?? null
          });
        }
      }
    },
    // 20261213-chenweihua：覆盖 created 和 watch.modelValue。
    // 原逻辑用闭包里的 he().map(Lt).map(Bt)，Lt 对 object 直接原样返回，
    // 缺 uid/status → ElUpload 不认。改用上面的 modelValueToFileList 统一补齐。
    created() {
      this.fileList = modelValueToFileList(this.modelValue);
    },
    watch: {
      modelValue(val) {
        this.fileList = modelValueToFileList(val);
      }
    },
    methods: {
      ...originUpload.methods,
      /**
       * 20261215-chenweihua：扫码上传收到的文件并入当前列表，口径与本地上传完全一致
       * （{ name, url }，url 为 fileHref），再走同一个 update 回写表单值。
       */
      handleScanReceived(files) {
        const appended = (files || []).map((item, index) => ({
          name: item.fileName,
          url: item.fileHref,
          fileHref: item.fileHref,
          size: item.fileSize,
          uid: Date.now() + index,
          status: 'success'
        }));
        if (!appended.length) return;
        this.fileList = [...this.fileList, ...appended];
        this.update(this.fileList);
      },
      /**
       * 20261201-chenweihua：覆盖原 update。
       * 原 update: emit url 字符串数组 → parseFile 走 getFileName(url) 拆 UUID。
       * 新 update: emit { name, url } 对象数组 → parseFile 直接返回对象，
       * name 从 UploadFile 对象取（原始中文名，不是后端 UUID）。
       */
      update(fileList) {
        const files = fileList
          .map(v => {
            // ElUpload 的 UploadFile 对象有原始 .name（中文名），parseUpload 包了一层
            // { ...UploadFile对象, file, value }，所以 .name 直接就能取到
            const uploadFile = v.file || v;
            const url = v.url || (uploadFile && uploadFile.response && uploadFile.response.fileHref);
            const name = uploadFile && uploadFile.name ? uploadFile.name : v.name;
            if (!url) return undefined;
            return { name: name || url.split('/').pop(), url };
          })
          .filter(f => f !== undefined);
        this.$emit('update:modelValue', files);
      }
    },
    /**
     * 20261215-chenweihua：包一层 render，在原控件下方挂「扫码上传」入口。
     * 只在规则属性 scanUpload 为 true、且非阅读模式、非禁用时渲染；其余情况原样返回，
     * 画布/预览/流程表单的既有结构与类名（._fc-upload / ._fc-exceed）完全不动。
     */
    render() {
      const base = originUpload.render.call(this);
      const inject = this.formCreateInject;
      if (!this.scanUpload || (inject && inject.preview) || this.$attrs.disabled) return base;
      return h('div', { class: '_fc-upload-scan' }, [
        base,
        h(ScanUploadEntry, {
          accept: this.$attrs.accept,
          onReceived: files => this.handleScanReceived(files)
        })
      ]);
    }
  };
  designerForm.component('fcUpload', FcUpload);
  formCreate.component('fcUpload', FcUpload);
}

const install = function (Vue) {
  Vue.component('FcDesigner', FcDesigner);
};

const addMenu = function (menu, before) {
  if (!Array.isArray(menu)) {
    menu = [menu];
  }
  if (before) {
    menus.unshift(...menu);
  } else {
    menus.push(...menu);
  }
};

const addDragRule = function (dragRule, before) {
  if (!Array.isArray(dragRule)) {
    dragRule = [dragRule];
  }
  if (before) {
    dragRuleList.unshift(...dragRule);
  } else {
    dragRuleList.push(...dragRule);
  }
};

FcDesigner.install = install;
FcDesigner.makeOptionsRule = makeOptionsRule;
FcDesigner.copyTextToClipboard = copyTextToClipboard;
FcDesigner.getInjectArg = getInjectArg;
FcDesigner.localeOptions = localeOptions;
FcDesigner.localeProps = localeProps;
FcDesigner.makeRequiredRule = makeRequiredRule;
FcDesigner.makeTreeOptions = makeTreeOptions;
FcDesigner.makeTreeOptionsRule = makeTreeOptionsRule;
FcDesigner.toJSON = toJSON;
FcDesigner.formCreate = formCreate;
FcDesigner.designerForm = designerForm;
FcDesigner.component = addComponent;
FcDesigner.useLocale = globalUseLocale;
FcDesigner.addMenu = addMenu;
FcDesigner.addDragRule = addDragRule;
FcDesigner.t = t;

FcDesigner.utils = {
  copyTextToClipboard,
  getInjectArg,
  localeOptions,
  localeProps,
  makeOptionsRule,
  makeRequiredRule,
  makeTreeOptions,
  makeTreeOptionsRule,
  toJSON
};

const minVersion = '3.2.24';

if (compareVersion(minVersion, formCreate.version) === 1) {
  console.warn(`Please use FormCreate version ${minVersion} or greater, see https://github.com/xaboy/form-create.`);
}

FcDesigner.version = '3.5.0';

if (typeof window !== 'undefined') {
  window.FcDesigner = FcDesigner;
}

export default FcDesigner;

export {
  formCreate,
  designerForm,
  install,
  copyTextToClipboard,
  getInjectArg,
  localeOptions,
  localeProps,
  makeOptionsRule,
  makeRequiredRule,
  makeTreeOptions,
  makeTreeOptionsRule,
  addDragRule,
  addMenu,
  toJSON
};
