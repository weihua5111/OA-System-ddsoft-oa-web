import uniqueId from '@form-create/utils/lib/unique';
import { getInjectArg, localeProps } from '../../utils';

const label = '上传';
const name = 'upload';

export default {
  menu: 'main',
  icon: 'icon-upload',
  label,
  name,
  input: true,
  event: ['change', 'remove', 'preview', 'error', 'progress', 'exceed'],
  languageKey: ['clickToUpload'],
  validate: ['array'],
  rule({ t }) {
    return {
      type: name,
      field: uniqueId(),
      title: t('com.upload.name'),
      info: '',
      $required: false,
      props: {
        // 20261109-chenweihua-运行时附件由 RenderField 的 http-request 统一上传，规则里不再保存上传地址
        action: '',
        onSuccess: '$FNX:const info = $inject.args[0];\nconst file = $inject.args[1];\n\nfile.url = info.fileHref;'
      }
    };
  },
  props(_, { t }) {
    // 20261129-chenweihua：这里不再提供「文件列表类型(listType)」选项。
    // 上传控件统一按常规按钮渲染（见 form-create-src/index.js 里对 fcUpload 的覆盖），
    // 留选项会让用户把照片墙样式重新配回规则里，与运行时表单的表现又不一致。
    return localeProps(t, `${name}.props`, [
      {
        // 20261215-chenweihua：扫码上传开关。默认 false ⇒ 老表单零变化；
        // 打开后控件旁出现「扫码上传」按钮（阅读模式/禁用时不显示）。
        // 词条 com.upload.props.scanUpload 未登记时 localeProps 保留这里的中文 title。
        type: 'switch',
        field: 'scanUpload',
        title: '允许扫码上传',
        value: false
      },
      {
        type: 'switch',
        field: 'disabled'
      },
      {
        type: 'switch',
        field: 'multiple'
      },
      {
        type: 'input',
        field: 'action'
      },
      {
        type: 'input',
        field: 'accept'
      },
      {
        type: 'FnInput',
        field: 'beforeUpload',
        props: {
          body: true,
          button: true,
          fnx: true,
          args: [getInjectArg(t)],
          name: 'beforeUpload'
        }
      },
      {
        type: 'FnInput',
        field: 'beforeRemove',
        props: {
          body: true,
          button: true,
          fnx: true,
          args: [getInjectArg(t)],
          name: 'beforeRemove'
        }
      },
      {
        type: 'FnInput',
        field: 'onSuccess',
        warning: t('com.upload.info'),
        props: {
          body: true,
          button: true,
          fnx: true,
          args: [getInjectArg(t)],
          name: 'onSuccess'
        }
      },
      {
        type: 'TableOptions',
        field: 'headers',
        props: {
          column: [
            { label: t('props.key'), key: 'label' },
            { label: t('props.value'), key: 'value' }
          ],
          valueType: 'object'
        }
      },
      {
        type: 'TableOptions',
        field: 'data',
        props: {
          column: [
            { label: t('props.key'), key: 'label' },
            { label: t('props.value'), key: 'value' }
          ],
          valueType: 'object'
        }
      },
      {
        type: 'switch',
        field: 'withCredentials'
      },
      {
        type: 'switch',
        field: 'autoUpload',
        value: true
      },
      {
        type: 'inputNumber',
        field: 'limit',
        props: { min: 0 }
      }
    ]);
  }
};
