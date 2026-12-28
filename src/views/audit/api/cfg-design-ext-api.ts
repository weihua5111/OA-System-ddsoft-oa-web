/**
 * 20261225-chenweihua：W11 配置中心 · 流程 / 表单 / 文书模板 / 编码规则与字典数据出口。
 * 演示态走 ../demo/ext/cfg-design 内存库；后台态走 /audit/v1/cfg/** 接口。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/cfg-design';
import type { PageData } from '../types';
import type {
  CodeRule,
  DesignerField,
  DictType,
  DocTemplate,
  FlowBinding,
  FormDesign,
  TemplateType
} from '../demo/ext/cfg-design';

registerNumericKeys(['seqLength', 'sort', 'seqLength']);

export const cfgDesignApi = {
  flow: {
    page: (params: { domain?: string; status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.flowPage(params),
        () => http<PageData<FlowBinding>>({ url: `${BASE}/cfg/flow/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.flowDetail(id),
        () => http<FlowBinding>({ url: `${BASE}/cfg/flow/${id}`, method: 'get' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.flowToggle(id),
        () => http({ url: `${BASE}/cfg/flow/${id}/toggle`, method: 'post' })
      ),
    testCallback: (id: string) =>
      via(
        () => demo.flowTestCallback(id),
        () =>
          http<{ success: boolean; message: string }>({ url: `${BASE}/cfg/flow/${id}/test-callback`, method: 'post' })
      ),
    create: (cmd: demo.FlowSaveCmd) =>
      via(
        () => demo.flowCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/flow/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.FlowSaveCmd) =>
      via(
        () => demo.flowUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/flow/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.flowRemove(id),
        () => http({ url: `${BASE}/cfg/flow/${id}`, method: 'delete' })
      )
  },
  form: {
    list: () =>
      via(
        () => demo.formList(),
        () => http<FormDesign[]>({ url: `${BASE}/cfg/form/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.formDetail(id),
        () => http<FormDesign>({ url: `${BASE}/cfg/form/${id}`, method: 'get' })
      ),
    save: (cmd: { id?: string; name: string; bizObject: string; fields: DesignerField[] }) =>
      via(
        () => demo.formSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/form/save`, method: 'post', data: cmd })
      ),
    moveField: (formId: string, fieldId: string, direction: 'UP' | 'DOWN') =>
      via(
        () => demo.formFieldMove(formId, fieldId, direction),
        () => http({ url: `${BASE}/cfg/form/${formId}/field/${fieldId}/move`, method: 'post', data: { direction } })
      ),
    removeField: (formId: string, fieldId: string) =>
      via(
        () => demo.formFieldRemove(formId, fieldId),
        () => http({ url: `${BASE}/cfg/form/${formId}/field/${fieldId}`, method: 'delete' })
      ),
    remove: (id: string) =>
      via(
        () => demo.formRemove(id),
        () => http({ url: `${BASE}/cfg/form/${id}`, method: 'delete' })
      )
  },
  template: {
    page: (params: { type?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.templatePage(params),
        () => http<PageData<DocTemplate>>({ url: `${BASE}/cfg/template/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.templateDetail(id),
        () => http<DocTemplate>({ url: `${BASE}/cfg/template/${id}`, method: 'get' })
      ),
    save: (cmd: { id?: string; name: string; type: TemplateType; body: string; variables: string[] }) =>
      via(
        () => demo.templateSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/template/save`, method: 'post', data: cmd })
      ),
    publish: (id: string) =>
      via(
        () => demo.templatePublish(id),
        () => http({ url: `${BASE}/cfg/template/${id}/publish`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.templateRemove(id),
        () => http({ url: `${BASE}/cfg/template/${id}`, method: 'delete' })
      )
  },
  rule: {
    list: () =>
      via(
        () => demo.ruleList(),
        () => http<CodeRule[]>({ url: `${BASE}/cfg/code-rule/list`, method: 'get' })
      ),
    update: (
      id: string,
      cmd: { name: string; prefix: string; datePattern: CodeRule['datePattern']; seqLength: number; separator: string }
    ) =>
      via(
        () => demo.ruleUpdate(id, cmd),
        () => http({ url: `${BASE}/cfg/code-rule/${id}/update`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.ruleToggle(id),
        () => http({ url: `${BASE}/cfg/code-rule/${id}/toggle`, method: 'post' })
      ),
    create: (cmd: {
      name: string;
      prefix: string;
      datePattern: CodeRule['datePattern'];
      seqLength: number;
      separator: string;
    }) =>
      via(
        () => demo.ruleCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/code-rule/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.ruleRemove(id),
        () => http({ url: `${BASE}/cfg/code-rule/${id}`, method: 'delete' })
      )
  },
  dict: {
    list: () =>
      via(
        () => demo.dictTypeList(),
        () => http<DictType[]>({ url: `${BASE}/cfg/dict/type/list`, method: 'get' })
      ),
    itemSave: (typeId: string, cmd: { id?: string; label: string; value: string; sort: number }) =>
      via(
        () => demo.dictItemSave(typeId, cmd),
        () => http({ url: `${BASE}/cfg/dict/${typeId}/item/save`, method: 'post', data: cmd })
      ),
    itemToggle: (typeId: string, itemId: string) =>
      via(
        () => demo.dictItemToggle(typeId, itemId),
        () => http({ url: `${BASE}/cfg/dict/${typeId}/item/${itemId}/toggle`, method: 'post' })
      ),
    itemRemove: (typeId: string, itemId: string) =>
      via(
        () => demo.dictItemRemove(typeId, itemId),
        () => http({ url: `${BASE}/cfg/dict/${typeId}/item/${itemId}`, method: 'delete' })
      ),
    typeCreate: (cmd: { code: string; name: string; remark: string }) =>
      via(
        () => demo.dictTypeCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/dict/type/create`, method: 'post', data: cmd })
      ),
    typeRemove: (id: string) =>
      via(
        () => demo.dictTypeRemove(id),
        () => http({ url: `${BASE}/cfg/dict/type/${id}`, method: 'delete' })
      )
  }
};

export default cfgDesignApi;
