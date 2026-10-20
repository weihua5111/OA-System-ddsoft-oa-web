import formCreate from '@form-create/element-ui';
import FcEditor from '@form-create/component-wangeditor';
import FcTitle from '../components/FcTitle.vue';
import SignaturePad from '../components/SignaturePad.vue';
import TableForm from '../components/tableForm/TableForm.vue';
import Table from '../components/table/Table.vue';
// 20260629-陈伟华-运行时注册 Umo Editor 组件（form-create 渲染 rule.component 时用）。
// 20261019-安全整改：原 FcCkeditor（CKEditor 5，GPL 双授权 + 粘贴型 XSS）已删除；
// 替代者 FcRichTextEditor 的运行时注册在 form-create-src/index.js 的 addComponent（本文件当前无调用方）。
// tyeditor/tiptap 对应运行时壳子未接线，暂不注册。
import FcUmoEditor from '../../component/FcUmoEditor.vue';
// import FcTyeditor from '../../component/Tyeditor.vue';
// import FcTiptap from '../../component/Tiptap.vue';
import '../style/icon.css';

const install = formCreate => {
  formCreate.component('FcEditor', FcEditor);
  formCreate.component('FcTitle', FcTitle);
  formCreate.component('SignaturePad', SignaturePad);
  formCreate.component('TableForm', TableForm);
  formCreate.component('FcTable', Table);
  // 20260629-陈伟华-新增：Umo Editor 运行时组件。
  // tyeditor/tiptap 对应运行时壳子未接线，暂不注册（ckeditor 已于 20261019 安全整改删除）。
  formCreate.component('FcUmoEditor', FcUmoEditor);
};

install(formCreate);

export default install;
