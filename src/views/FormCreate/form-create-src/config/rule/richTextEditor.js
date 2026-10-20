// 20261019-安全整改：富文本编辑器 drag rule 定义
//
// 背景：原 rule/ckeditor.js（CKEditor 5 Decoupled）已删除，原因：
// - 许可证：CKEditor 5 全家族为 GPL-2.0-or-later 或商业双授权（SEC-16-04，P1）
// - XSS：CVE-2025-58064（clipboard 粘贴型）/ CVE-2026-28343（html-support），
//   都发生在编辑器自身上下文、保存之前，渲染层消毒器没有介入机会（SEC-12-06，P2）
//
// 注册链：config/index.js 导入 → addComponent(ruleList) → dragRuleList['richTextEditor']
// 左侧显示位置："辅助组件" 分组（与 umoEditor 同组）
// 画布渲染：FcRichTextEditor.vue（经 form-create-src/index.js 的 addComponent 注册到
//          designerForm 画布 + formCreate 运行时两处）
//
// FcRichTextEditor.vue 通过 props 接收以下字段：
//   - value: HTML 字符串
//   - placeholder: 占位符
//   - readonly: 是否只读
//   - disabled: 是否禁用
//   - heightMode / height: 高度模式 auto=填充到底部 / fixed=固定 px
//   - column.showVersion: 是否启用版本管理（VersionManager）
import uniqueId from '@form-create/utils/lib/unique';

const label = '富文本编辑器';
const name = 'richTextEditor';

export default {
  // 20261019-安全整改：menu=main 基础组件 / aide 辅助组件 / layout 布局组件
  menu: 'aide',
  icon: 'icon-editor',
  label,
  name,
  input: true,
  event: ['change'],
  validate: ['string'],
  rule() {
    return {
      type: name,
      field: uniqueId(),
      // 20261019-安全整改：不走 t('com.richTextEditor.name')——locale 里没有这个键，
      // 翻译器缺键时行为不确定（umoEditor 规则就踩过这个坑），直接用字面量最稳。
      title: label,
      info: '',
      $required: false,
      props: {
        placeholder: '请输入内容...',
        heightMode: 'auto',
        height: 500,
        readonly: false,
        disabled: false,
        showVersion: true
      }
    };
  },
  props() {
    return [];
  }
};
