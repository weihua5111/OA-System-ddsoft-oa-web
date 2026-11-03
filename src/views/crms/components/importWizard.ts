/**
 * 批量导入向导的共享类型与文案
 *
 * 20261029-chenweihua：原型里「批量导入」是 Axure 母版上的一个动态面板，
 * 客户列表 / 公海客户 / 垃圾客户 / 回款 / 报销 / 退款 / 回款计划 / 发票 / 费用 / 订单
 * 这些列表页的「导入」按钮打开的都是它 —— 十一个页面写十一个向导，
 * 改一次文案要改十一次，漏一次就有一个页面的导入向导和原型对不上。
 * 所以这里把步骤、文案、示例异常行集中成一份，各页只传「当前模块名」。
 *
 * 20261102-chenweihua（BP-06）：导入流程接上后端后，
 * **表头与预览数据不再在前端写死** —— 改成从
 * `GET /crm/import/{module}/template` 与 `POST /crm/import/{module}/preview` 取。
 * 前端写死一份表头、后端再写一份，迟早会对不上，
 * 而对不上的后果是「下载的模板」和「预览的列」不一样，用户却不知道该信哪个。
 */
import { ref } from 'vue';
import { fetchCrmImportModules } from '@/service/api/crms';
import type { CrmImportModule } from '@/types/api/crms';

/** 向导步骤 */
export type CrmImportStepKey = 'upload' | 'preview' | 'importing' | 'records';

/** 步骤定义 */
export interface CrmImportStepDef {
  key: CrmImportStepKey;
  /** 步骤条上的序号 */
  index: number;
  /** 步骤条上的名称 */
  label: string;
}

/**
 * 步骤条：上传文件 → 数据预览 → 导入数据 → 导入记录。
 *
 * 20261029-chenweihua：原型第一屏只给了前两个步骤的名，
 * 后两个步骤是从「导入记录」面板的文字反推出来的，序号按原型的 1~4 排。
 */
export const CRM_IMPORT_STEPS: CrmImportStepDef[] = [
  { key: 'upload', index: 1, label: '上传文件' },
  { key: 'preview', index: 2, label: '数据预览' },
  { key: 'importing', index: 3, label: '导入数据' },
  { key: 'records', index: 4, label: '导入记录' }
];

/** 模板与上传区的文案 */
export const CRM_IMPORT_TEMPLATE = {
  /** 第 1 步面板标题 */
  panelTitle: '填写导入数据信息',
  /** 模板下载区的说明 */
  downloadHint: '请按照数据模板的格式准备导入数据，模板中的表头名称不可更改，表头行不能删除',
  /** 下载按钮文案 */
  downloadLabel: '下载模板',
  /** 模板文件名 */
  fileName: 'TableTemplate.xls',
  /** 模板文件大小（原型给的示例值） */
  fileSizeText: '(23.5 KB)',
  /** 上传区的标题 */
  uploadLabel: '上传填好的信息表',
  /** 上传区的格式与体量限制 */
  uploadHint: '文件后缀名必须为xls 或 xlsx （即Excel格式），文件大小不得大于10M，最多支持导入3000条数据',
  /**
   * 留空列的处理规则（**与模块无关**，所以放前端；模块相关的规则走后端的 tips）。
   *
   * 20261102-chenweihua：这一句是**必须写出来**的 ——
   * 用户批量导入时习惯只填要改的那几列，
   * 若服务端拿默认值去覆盖，一次导入就能把一整批「成交客户」降回「潜在客户」，
   * 而页面上一个提示都没有，用户只能等业务出错才发现。
   */
  blankHint: '更新已有数据时，表格里留空的列保持原值不变；需要清空某列，请在资料编辑页操作'
  // 20261102-chenweihua：原来这里有一份「同名数据的处理规则」的硬编码文案，
  // 现已改成由**后端模板**给（template.tips）—— 判重口径每个模块不一样，
  // 前端按模块硬编码一份的话，加一个模块就要改前端一处（迟早漏）。
} as const;

/**
 * 导入记录区的文案。
 *
 * 20261102-chenweihua：成功提示里的条数从「1000 条」改成**真实条数** ——
 * 原型那个数字是示例，写死在页面上会让用户以为系统导进去了一千条。
 */
export const CRM_IMPORT_RECORD = {
  /** 正常条数标签 */
  normalLabel: '正常数量条数:',
  /** 异常条数标签 */
  abnormalLabel: '异常数量条数:',
  /** 异常明细的标题 */
  abnormalTitle: '异常提示：',
  /** 重新上传 */
  reuploadLabel: '重新上传',
  /** 上一步 */
  prevLabel: '上一步',
  /** 下一步 */
  nextLabel: '下一步',
  /** 导入中的进度文案模板（{current} / {total}） */
  progressTemplate: '正在导入数据({current}/{total})',
  /** 完成后的提示模板（{count} 是真实入库条数） */
  successTemplate: '您已成功导入 {count} 条数据',
  /** 完成态标题 */
  doneTitle: '批量导入完成'
} as const;

/**
 * 原型《批量导入》面板底部那段说明的标题。
 *
 * 20261030-chenweihua：request 域原先自建了一份导入面板来补这一句，
 * 导致同一块面板有两份实现。现在统一放到共享模块，各页面只有一处可改。
 */
export const CRM_IMPORT_SPECIAL_HINT_TITLE = '特别提示';

/**
 * 模块未接入批量导入时的提示。
 *
 * 20261102-chenweihua：BP-06 只落了「客户 / 联系人 / 线索」三个模块的真导入，
 * 其余模块点了导入要**明确说清是哪个模块没接**，
 * 而不是给一个空模板让用户以为自己下的表不对。
 *
 * <p>模块名由后端的清单接口给（{@link useCrmImportSupport}），
 * 前端不按模块硬编码中文名 —— 否则加一个模块就要改前端一处文案。
 */
export const CRM_IMPORT_MODULE_NOT_READY =
  '该模块的批量导入尚未接入（进度总表 BP-06），当前只能查看导入记录；请先用「新增」逐条录入。';

/**
 * 模块未接入时的按钮提示（禁用态）。
 *
 * 20261102-chenweihua：按钮禁用比点了再弹提示好 ——
 * 点了才知道导不了，用户已经白点了一次。
 */
export function crmImportUnsupportedHint(moduleName?: string): string {
  const name = moduleName ? `「${moduleName}」` : '该模块';
  return `${name}的批量导入尚未接入，请先用「新增」逐条录入`;
}

/**
 * 已接入批量导入的模块清单（BP-06）。
 *
 * 20261102-chenweihua：清单由**后端声明**，前端只取一次并缓存 ——
 * ① 前端不再维护一份「哪些模块支持导入」的常量（两份清单迟早对不上，
 * 对不上时表现是「按钮能点，点了说没接入」）；
 * ② 取不到清单时**不禁用**按钮（宁可让用户点进去看到向导的说明，
 * 也不要给一个永远点不动的按钮）。
 *
 * <p>20261103-chenweihua：把「还在取」和「取失败」拆成两种状态 ——
 * 原来两者都是 {@code modules === null}，于是**清单还在飞的这一瞬间**
 * 按钮对所有域都是可点的，用户手快点一下就撞上
 * 「「商机」的批量导入尚未接入」—— 在后端留下一条 ERROR 日志。
 * 现在 {@link CrmImportModulesState} 分三态：
 * <ul>
 *   <li>{@code loading}：还在取 ⇒ 按钮先别让点（转圈）；</li>
 *   <li>{@code ready}：取到了 ⇒ 按清单判支持与否；</li>
 *   <li>{@code failed}：取失败 ⇒ 沿用原口径，**不禁用**（宁可让用户点进去看到向导说明）。</li>
 * </ul>
 */
export type CrmImportModulesState = 'loading' | 'ready' | 'failed';

const importModules = ref<CrmImportModule[] | null>(null);
const importModulesState = ref<CrmImportModulesState>('loading');
let importModulesInflight: Promise<void> | null = null;

/** 取模块清单（只取一次，失败也不重试） */
export async function loadCrmImportModules(): Promise<void> {
  // 已经取到过、或已确定取失败 —— 都不再重试（失败不重试是既定口径）。
  if (importModulesState.value !== 'loading') return;
  if (!importModulesInflight) {
    importModulesInflight = fetchCrmImportModules()
      .then(list => {
        importModules.value = list;
        importModulesState.value = 'ready';
      })
      .catch(() => {
        // 取不到就保持 null —— 前端按「未知处理」，不禁用按钮
        importModules.value = null;
        importModulesState.value = 'failed';
      })
      .finally(() => {
        importModulesInflight = null;
      });
  }
  await importModulesInflight;
}

/** 模块清单的响应式引用 */
export function useCrmImportSupport() {
  return {
    /** 模块清单；null = 还没取到或取失败 */
    modules: importModules,
    /** 清单的取回状态（决定「导入」按钮此刻该不该让点） */
    state: importModulesState,
    /** 取清单（幂等） */
    load: loadCrmImportModules
  };
}

/**
 * 某模块是否支持批量导入。
 *
 * @param module 模块标识
 * @param modules 模块清单；null = 未知（清单还在取或取失败），按「支持」处理
 *
 * <p>20261103-chenweihua：**调用方要先看 {@link CrmImportModulesState}** ——
 * 清单还在取（loading）时不能拿这个函数当准（它会返回 true），
 * 那种情况下按钮应该转圈而不是让点。
 */
export function isCrmImportSupported(module: string, modules: CrmImportModule[] | null): boolean {
  if (!modules) return true;
  return modules.some(item => item.module === module && item.supported);
}

/** 某模块的中文名；清单里查不到时返回 undefined */
export function crmImportModuleName(module: string, modules: CrmImportModule[] | null): string | undefined {
  if (!modules) return undefined;
  return modules.find(item => item.module === module)?.moduleName;
}
