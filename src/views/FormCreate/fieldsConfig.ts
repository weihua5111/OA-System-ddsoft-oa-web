/**
 * FormCreate 表单设计器字段配置
 * 移植自 fieldsConfig.js (Vue 2)
 * 20260528-添加 TypeScript 类型声明
 */
import { UNIFIED_UPLOAD_PATH } from '@/service/api/unified-upload';

export interface FieldItem {
  type: string;
  label?: string;
  icon?: string;
  span?: number;
  display?: boolean;
  isShowCondition?: boolean;
  condition?: Array<{ conditionValue: string; controlFields: string[] }>;
  component?: string;
  name?: string;
  value?: string;
  style?: Record<string, unknown>;
  readonly?: boolean;
  valueDefault?: string;
  dataType?: string;
  dicData?: Array<{
    label: string;
    value: string | number;
    children?: Array<{ label: string; value: string | number }>;
  }>;
  showAllLevels?: boolean;
  separator?: string;
  parent?: boolean;
  allowInput?: boolean;
  prefixIcon?: string;
  selectData?: unknown[];
  showFileList?: boolean;
  multiple?: boolean;
  limit?: number;
  props?: Record<string, unknown>;
  propsHttp?: Record<string, unknown>;
  canvasOption?: Record<string, unknown>;
  format?: string;
  valueFormat?: string;
  upload?: {
    action?: string;
    oss?: string;
    props?: Record<string, unknown>;
    ali?: Record<string, unknown>;
    qiniu?: Record<string, unknown>;
  };
  showVersion?: boolean;
  heightMode?: string;
  height?: number;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
  toolbar?: string[];
  uploadUrl?: string;
  showToolbar?: boolean;
  labelWidth?: number;
  // 20260629-陈伟华-Umo Editor 扩展配置
  /** 禁止加载的 Umo 扩展名（如 '@tiptap/extension-ai'、'diagram' 等），完整扩展名列表见 Umo 源码 */
  disableExtensions?: string[];
  /** 私有化部署时替换的 CDN 基础 URL，不填则用 Umo npm 包内置资源 */
  cdnUrl?: string;
  /** 是否启用自定义文件上传（默认 false，用 Umo 内置简单上传） */
  enableFileUpload?: boolean;
  /** 文件上传后端接口路径，enableFileUpload=true 时生效 */
  fileUploadUrl?: string;
  /** 允许上传的文件 MIME 类型白名单，enableFileUpload=true 时生效 */
  allowedMimeTypes?: string[];
  /** 单文件最大字节数，enableFileUpload=true 时生效，默认 10MB */
  maxFileSize?: number;
  /** 是否启用导出 PDF/Word 时的进度条提示（默认 true） */
  enableExportPdfProgress?: boolean;
  children?: {
    align?: string;
    headerAlign?: string;
    addBtn?: boolean;
    delBtn?: boolean;
    column?: FieldItem[];
  };
  /** group/table 等容器型字段的顶层子列配置（旧版 fieldsConfig 结构） */
  column?: FieldItem[];
}

export interface FieldGroup {
  title: string;
  type?: string;
  list: FieldItem[];
}

const fieldsConfig: FieldGroup[] = [
  {
    title: '布局字段',
    list: [
      {
        type: 'group',
        label: '分组',
        icon: 'icon-group',
        display: true,
        column: []
      },
      {
        type: 'dynamic',
        component: 'FcDynamic',
        label: '子表单',
        icon: 'icon-table',
        span: 24,
        display: true,
        children: {
          align: 'center',
          headerAlign: 'center',
          addBtn: true,
          delBtn: true,
          column: []
        }
      }
    ]
  },
  {
    title: '文本字段',
    type: 'table',
    list: [
      {
        type: 'title',
        label: '标题',
        name: 'h1',
        value: '请填写标题',
        style: {},
        display: true
      },
      {
        type: 'title',
        label: '正文内容',
        name: 'div',
        value: '请填写内容',
        style: {},
        display: true
      }
    ]
  },
  {
    title: '输入字段',
    list: [
      {
        type: 'input',
        label: '单行文本',
        icon: 'icon-input',
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'password',
        label: '密码',
        icon: 'icon-password',
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'textarea',
        label: '多行文本',
        icon: 'icon-textarea',
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'number',
        label: '计数器',
        icon: 'icon-number',
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'macroinput',
        label: '宏控件',
        icon: 'icon-input',
        span: 24,
        readonly: true,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'calculate',
        label: '计算控件',
        icon: 'icon-input',
        span: 24,
        display: true,
        readonly: true,
        valueDefault: '',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      }
    ]
  },
  {
    title: '选择字段',
    list: [
      {
        type: 'radio',
        label: '单选框组',
        icon: 'icon-radio',
        dataType: 'string',
        dicData: [
          { label: '选项一', value: '0' },
          { label: '选项二', value: '1' },
          { label: '选项三', value: '2' }
        ],
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'checkbox',
        label: '多选框组',
        icon: 'icon-checkbox',
        dataType: 'string',
        dicData: [
          { label: '选项一', value: '0' },
          { label: '选项二', value: '1' },
          { label: '选项三', value: '2' }
        ],
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'select',
        label: '下拉选择器',
        icon: 'icon-select',
        dataType: 'string',
        dicData: [
          { label: '选项一', value: '0' },
          { label: '选项二', value: '1' },
          { label: '选项三', value: '2' }
        ],
        span: 24,
        display: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'cascader',
        label: '级联选择器',
        icon: 'icon-link',
        span: 24,
        display: true,
        dataType: 'string',
        dicData: [
          {
            label: '选项一',
            value: '0',
            children: [
              { label: '选项1-1', value: '11' },
              { label: '选项1-2', value: '12' }
            ]
          },
          { label: '选项二', value: '1' },
          { label: '选项三', value: '2' }
        ],
        showAllLevels: true,
        separator: '/',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'tree',
        label: '树形选择器',
        icon: 'icon-tree',
        span: 24,
        display: true,
        dataType: 'string',
        dicData: [
          {
            label: '选项一',
            value: '0',
            children: [
              { label: '选项1-1', value: '11' },
              { label: '选项1-2', value: '12' }
            ]
          },
          { label: '选项二', value: '1' },
          { label: '选项三', value: '2' }
        ],
        parent: true,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'userSelector',
        label: '用户选择器',
        icon: 'icon-input',
        span: 24,
        display: true,
        readonly: false,
        allowInput: true,
        prefixIcon: 'el-icon-user-solid',
        selectData: [],
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'deptSelector',
        label: '部门选择器',
        icon: 'icon-input',
        span: 24,
        display: true,
        readonly: false,
        allowInput: true,
        prefixIcon: 'el-icon-office-building',
        selectData: [],
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      }
    ]
  },
  {
    title: '上传字段',
    list: [
      {
        type: 'upload',
        label: '上传',
        icon: 'icon-upload',
        span: 24,
        display: true,
        showFileList: true,
        multiple: true,
        limit: 10,
        props: {},
        propsHttp: {},
        canvasOption: {}
      }
    ]
  },
  {
    title: '日期时间字段',
    list: [
      {
        type: 'year',
        label: '年',
        icon: 'icon-year',
        span: 24,
        display: true,
        format: 'yyyy',
        valueFormat: 'yyyy',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'month',
        label: '月',
        icon: 'icon-month',
        span: 24,
        display: true,
        format: 'MM',
        valueFormat: 'MM',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'week',
        label: '周',
        icon: 'icon-week',
        span: 24,
        display: true,
        format: 'yyyy 第 WW 周',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'date',
        label: '日期',
        icon: 'icon-date',
        span: 24,
        display: true,
        format: 'yyyy/MM/dd',
        valueFormat: 'yyyy/MM/dd',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'time',
        label: '时间',
        icon: 'icon-time',
        span: 24,
        display: true,
        format: 'HH:mm:ss',
        valueFormat: 'HH:mm:ss',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'datetime',
        label: '日期时间',
        icon: 'icon-datetime',
        span: 24,
        display: true,
        format: 'yyyy/MM/dd HH:mm:ss',
        valueFormat: 'yyyy/MM/dd HH:mm:ss',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'daterange',
        label: '日期范围',
        icon: 'icon-date-range',
        span: 24,
        display: true,
        format: 'yyyy/MM/dd',
        valueFormat: 'yyyy/MM/dd',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'timerange',
        label: '时间范围',
        icon: 'icon-time-range',
        span: 24,
        display: true,
        format: 'HH:mm:ss',
        valueFormat: 'HH:mm:ss',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      {
        type: 'datetimerange',
        label: '日期时间范围',
        icon: 'icon-datetime-range',
        span: 24,
        display: true,
        format: 'yyyy/MM/dd HH:mm:ss',
        valueFormat: 'yyyy/MM/dd HH:mm:ss',
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      }
    ]
  },
  {
    title: '插件字段',
    list: [
      {
        type: 'ueditor',
        component: 'FcUeditor',
        label: '富文本',
        icon: 'icon-richtext',
        span: 24,
        display: true,
        upload: {
          action: '',
          oss: '',
          props: {},
          ali: {},
          qiniu: {}
        }
      },
      {
        type: 'tyeditor',
        component: 'FcTyeditor',
        label: 'ty编辑器',
        icon: 'icon-richtext',
        span: 24,
        display: true,
        showVersion: true,
        heightMode: 'auto',
        height: 500,
        upload: {
          action: '',
          oss: '',
          props: {},
          ali: {},
          qiniu: {}
        }
      },
      {
        // 20261019-安全整改：type 键 ckeditor 保留仅为兼容存量表单 JSON，组件已换成
        // FcRichTextEditor（tiptap 3.32.0 / MIT）。原 FcCkeditor（CKEditor 5 Decoupled）已删除：
        // SEC-16-04（P1 GPL 双授权）/ SEC-12-06（P2 粘贴型 XSS）。新表单请用 richTextEditor。
        type: 'ckeditor',
        component: 'FcRichTextEditor',
        label: 'ck编辑器',
        icon: 'icon-richtext',
        span: 24,
        display: true,
        showVersion: true,
        heightMode: 'auto',
        height: 500,
        upload: {
          action: '',
          oss: '',
          props: {},
          ali: {},
          qiniu: {}
        }
      },
      {
        // 20261019-安全整改：新增富文本编辑器字段类型（tiptap），替代原 ckeditor。
        // 与 ckeditor 同组件（FcRichTextEditor），新表单一律使用本类型键。
        type: 'richTextEditor',
        component: 'FcRichTextEditor',
        label: '富文本编辑器',
        icon: 'icon-richtext',
        span: 24,
        display: true,
        showVersion: true,
        heightMode: 'auto',
        height: 500,
        upload: {
          action: '',
          oss: '',
          props: {},
          ali: {},
          qiniu: {}
        }
      },
      {
        type: 'tiptap',
        component: 'FcTiptap',
        label: 'Tiptap编辑器',
        icon: 'icon-richtext',
        span: 24,
        display: true,
        placeholder: '请输入内容...',
        heightMode: 'auto',
        height: 400,
        readonly: false,
        disabled: false,
        maxLength: 0,
        toolbar: [
          'copy',
          'cut',
          'paste',
          'bold',
          'italic',
          'underline',
          'strike',
          'superscript',
          'subscript',
          'fontFamily',
          'fontSize',
          'textColor',
          'backgroundColor',
          'shading',
          'border',
          'heading',
          'alignment',
          'lineHeight',
          'bulletList',
          'orderedList',
          'increaseIndent',
          'decreaseIndent',
          'blockquote',
          'codeBlock',
          'link',
          'image',
          'table',
          'horizontalRule',
          'specialSymbol',
          'dateTime',
          'clearFormat',
          'formatPainter',
          'undo',
          'redo',
          'findReplace',
          'comment',
          'importWord',
          'exportWord',
          'exportPdf',
          'pageBackground',
          'pageSize',
          'fullscreen'
        ],
        // 20261123-chenweihua：原 /api/upload/image 是前端臆造地址（后端无此路由），改为统一上传入口
        uploadUrl: UNIFIED_UPLOAD_PATH,
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      },
      // 20260629-陈伟华-新增：专业编辑器（Umo Editor）
      // Umo Editor 基于 Tiptap + TDesign，提供完整的 Word 风格编辑能力
      // （导出 PDF / 插入图表 / 模板 / 协作书签 / 修订模式等），是现有 tyeditor / richTextEditor / tiptap 之外的更专业选择。
      // 注意（20261019-安全整改）：Umo 8.1.0 钉 tiptap 2.11.5，低于 GHSA-cp6q-959q-f8rh 修复线 3.30.4，
      // 且内嵌 echarts 5.6.0（SEC-12-07 在险版本）； SEC-12-07 的彻底关闭需另行走 pnpm overrides + 升级评估。
      // 基础配置：placeholder / height / readonly / display 等在 fieldsConfig 里直接给默认值；
      // 高级配置（禁止扩展 / CDN URL / 文件上传 / 导出进度）由用户在右侧属性面板按需开启。
      {
        type: 'umoEditor',
        component: 'FcUmoEditor',
        label: '专业编辑器',
        icon: 'icon-umo',
        span: 24,
        display: true,
        placeholder: '请输入文档内容...',
        heightMode: 'auto',
        height: 500,
        readonly: false,
        disabled: false,
        // 20260629-陈伟华-Umo 扩展配置
        disableExtensions: [], // 禁止的扩展名列表，空=全部启用
        cdnUrl: '', // 私有化 CDN URL，留空用内置
        enableFileUpload: false, // 默认用 Umo 内置简单上传，不走后端 OSS
        fileUploadUrl: '', // 文件上传后端接口
        allowedMimeTypes: ['image/*', 'video/*', 'audio/*', '.pdf', '.doc', '.docx', '.xls', '.xlsx'],
        maxFileSize: 10485760, // 10MB
        enableExportPdfProgress: true, // 导出时显示进度条
        isShowCondition: false,
        condition: [{ conditionValue: '', controlFields: [] }]
      }
    ]
  }
];

export default fieldsConfig;

// 导出 fields 供 dataForm.vue 使用
export const fields = fieldsConfig;

// widgetEmpty 用于空表单占位
export const widgetEmpty = {
  column: [],
  group: [],
  table: []
};

// getWidget 根据表单类型返回对应的组件
export const getWidget = () => {
  // 动态组件逻辑，根据表单类型返回对应组件
  return 'WidgetForm';
};

// 辅助函数
export const findComponent = (parent: any, name?: string) => {
  if (!parent) return null;
  const nameLower = (name || '').toLowerCase();
  const find = (children: any[]): any => {
    if (!children) return null;
    for (const child of children) {
      if (child.$refs && name && child.$refs[name]) {
        return child.$refs[name];
      }
      if (child.$children && child.$children.length > 0) {
        const found = find(child.$children);
        if (found) return found;
      }
    }
    return null;
  };
  return find(parent.$children || []);
};

export const findTinymceComponent = (parent: any) => {
  if (!parent) return null;
  // 递归查找 TinyMCE 组件
  const find = (component: any): any => {
    if (!component) return null;
    if (component.$refs) {
      for (const key in component.$refs) {
        if (key.toLowerCase().includes('tinymce') || key.toLowerCase().includes('editor')) {
          return component.$refs[key];
        }
      }
    }
    if (component.$children) {
      for (const child of component.$children) {
        const found = find(child);
        if (found) return found;
      }
    }
    return null;
  };
  return find(parent);
};

/*
 * p10b 分区类型适配（仅类型声明，不产生任何运行时代码）：
 * 下列历史遗留模块在当前代码库中缺少对应导出/类型声明，按调用方既有契约做模块增强，
 * 避免在业务文件中使用 @ts-ignore / @ts-expect-error。
 */

/** 旧版 R 信封：历史 FormCreate 代码按 { code, msg/message, data, rows } 读取 */
export interface LegacyApiEnvelope<T = any> {
  code?: string | number;
  msg?: string;
  message?: string;
  data?: T;
  rows?: any[];
  total?: number;
  [key: string]: any;
}

declare module '@/service/api/flow' {
  export function getAllProcess(params?: Record<string, unknown>): Promise<LegacyApiEnvelope<any[]>>;
  export function getProcStepList(params?: Record<string, unknown>): Promise<LegacyApiEnvelope<any[]>>;
  export function getStepForms(params?: Record<string, unknown>): Promise<LegacyApiEnvelope<any[]>>;
}

declare module '@/service/api/system/user' {
  export const userApi: {
    saveUserCommonWords(data: { userId?: string | number; str: string }): Promise<LegacyApiEnvelope>;
    delUserCommonWords(data: { id: string | number }): Promise<LegacyApiEnvelope>;
    getUserCommonWords(data: { userId?: string | number }): Promise<LegacyApiEnvelope>;
  };
}

// 注：@umoteam/editor 无类型声明，已由 src/typings/third-party.d.ts 全局 ambient 声明覆盖，
// 此处不再重复 declare module（重复声明会触发 TS2451/TS2666）。
