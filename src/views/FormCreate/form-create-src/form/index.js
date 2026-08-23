import formCreate from '@form-create/element-ui';
import FcEditor from '@form-create/component-wangeditor';
import FcTitle from '../components/FcTitle.vue';
import SignaturePad from '../components/SignaturePad.vue';
import TableForm from '../components/tableForm/TableForm.vue';
import Table from '../components/table/Table.vue';
// 20260629-陈伟华-运行时注册 Umo Editor 组件（form-create 渲染 rule.component 时用）。
// tyeditor/ckeditor/tiptap 对应依赖未装，暂不注册。
import FcUmoEditor from '../../component/FcUmoEditor.vue';
// import FcTyeditor from '../../component/FcTyeditor.vue';
// import FcCkeditor from '../../component/FcCkeditor.vue';
// import FcTiptap from '../../component/FcTiptap.vue';
import '../style/icon.css';

const install = (formCreate) => {
    formCreate.component('FcEditor', FcEditor);
    formCreate.component('FcTitle', FcTitle);
    formCreate.component('SignaturePad', SignaturePad);
    formCreate.component('TableForm', TableForm);
    formCreate.component('FcTable', Table);
    // 20260629-陈伟华-新增：Umo Editor 运行时组件。
    // tyeditor/ckeditor/tiptap 对应依赖未装，暂不注册。
    formCreate.component('FcUmoEditor', FcUmoEditor);
}

install(formCreate);

export default install;
