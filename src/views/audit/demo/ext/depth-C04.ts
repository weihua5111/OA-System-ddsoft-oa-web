/**
 * 20261227-C04：审计计划 / 项目作业 / 底稿证据 / 工时 / 对象库分区深度补齐专用工具。
 * 仅 C04 分区页面使用：真实文件下载（CSV 带 BOM / Word HTML / Markdown）、
 * 真实当前时间文本、页面级 AI 建议预设（建议态只读，不改业务事实）。
 * 演示数据均为前端内存态，刷新后复位。
 */
import { ref } from 'vue';
import dayjs from 'dayjs';
import type { AiAdviceData } from '../../types-grc';

/** 真实当前时间 yyyy-MM-dd HH:mm（留痕时间戳统一出口） */
export function nowDateTime(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  triggerDownload(filename, new Blob([content], { type: mime }));
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** 导出 CSV：自动加 UTF-8 BOM，Excel 直接打开不乱码；rows 与 headers 顺序对应 */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [headers.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  triggerDownload(filename, new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
}

/** 导出 Word 可直接打开的 HTML 内核 .doc（非 OOXML .docx） */
export function downloadWordDoc(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${title}</title><style>body{font-family:'宋体',SimSun,serif;font-size:12pt;line-height:1.7}h1{font-size:18pt;text-align:center}h2{font-size:14pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #666;padding:6px 8px;font-size:10.5pt}</style></head><body><h1>${title}</h1>${bodyHtml}</body></html>`;
  triggerDownload(filename, new Blob([`\uFEFF${html}`], { type: 'application/msword;charset=utf-8' }));
}

export function downloadMarkdown(filename: string, markdown: string): void {
  downloadText(filename, `\uFEFF${markdown}`, 'text/markdown;charset=utf-8');
}

// ---------------- 页面级 AI 建议预设（仅演示态；后台态由 AiAdvice 调模型生成） ----------------

function adv(title: string, text: string, basis: string[]): AiAdviceData {
  return { title, text, basis, confidence: 0.86, mode: 'C04 演示规则解读', actionLabel: '采纳为备注' };
}

const C04_ADVICE: Record<string, AiAdviceData> = {
  'universe/list': adv(
    '审计对象库覆盖度解读',
    '对象库按 7 大类维护，当前高风险/重点关注对象应优先纳入年度计划；停用对象仍保留历史画像与审计轨迹，删除仅在无计划引用时允许。建议定期与 HR 主数据同步并复核必审标记。',
    ['对象风险分与等级（评估页维护）', '年度计划条目引用关系', 'HR 组织主数据同步结果']
  ),
  'universe/assessment': adv(
    '对象风险评估口径解读',
    '五维加权评分合计必须为 100%，评分调整需填写理由并留痕；定稿后结果用于年度计划建议池，推送 Top5 仅入池不直接立项，立项须在计划编辑器中编排工时与档期。',
    ['五维权重配置', '对象评分与人工调整记录', '建议池推送状态']
  ),
  'universe/detail': adv(
    '对象画像与审计历史解读',
    '画像汇聚风险趋势、历年项目、未整改问题、预警与举报记录；跨模块明细在来源台账维护，本页提供编辑、状态流转与画像导出。重点关注对象建议在年度计划中安排审计覆盖。',
    ['对象主数据与风险评分', '历年项目与问题台账', '预警/举报记录']
  ),
  'plan/editor': adv(
    '计划编排合规校验解读',
    '条目工时合计不得超过预算，同一对象不得重复编排，必审对象遗漏会黄色提示；已发布计划只读，调整须走计划调整审批。提交前请核对审计组、档期与项目类型。',
    ['计划预算工时', '建议池与必审对象清单', '条目日期与工时校验规则']
  ),
  'plan/adjust': adv(
    '计划调整审批要点',
    '计划调整须登记差异字段（范围/工时/档期/审计组等）与原因，审批通过后差异生效并留痕；驳回须填写意见，申请人可在原调整单基础上重新发起。',
    ['调整单差异对比', '审批意见与状态', '年度计划版本']
  ),
  'plan/monitor': adv(
    '计划执行偏差解读',
    '监控页按计划条目跟踪进度与实际工时，偏差工时与偏差率自动派生；红色预警条目应核对现场进度、底稿完成率与工时归集，必要时发起计划调整。',
    ['计划条目进度', '预算/实际工时', '预警阈值规则']
  ),
  'plan/rolling': adv(
    '三年滚动计划覆盖解读',
    '热力格记录对象在未来三年的计划/已覆盖/逾期状态，切换需确认并留痕；必审对象三年覆盖率是滚动计划核心指标，逾期单元格应优先安排审计资源。',
    ['三年滚动安排矩阵', '必审对象清单', '年度计划执行结果']
  ),
  'project/home': adv(
    '项目总览与阶段门禁解读',
    '项目主页汇总立项信息、团队、方案、程序、任务、里程碑与底稿进度；现场实施前须通过独立性声明、审前调查与方案审批门禁，关键指标由各子页明细实时派生。',
    ['项目主数据与状态', '各子模块明细汇总', '阶段门禁校验结果']
  ),
  'project/team': adv(
    '项目团队与工时配置解读',
    '成员角色、分工与预算工时在本页维护，移除成员前应确认其负责任务已交接；工时汇总与工时填报模块联动，项目实际工时以审批通过的工时单为准。',
    ['项目成员清单', '角色与分工', '工时填报审批数据']
  ),
  'project/independence': adv(
    '独立性声明与回避管理',
    '成员须逐人提交利益关系声明，复核通过后方可进入现场；存在利益冲突的须选择回避并记录回避安排，声明与复核轨迹随项目归档，不可删除。',
    ['成员声明记录', '复核/回避结论', '项目团队名单']
  ),
  'project/pre-audit': adv(
    '审前调查作业要点',
    '审前调查覆盖单位概况、组织、业务、财务、内控与风险线索，调查结论与调查人必填；完成调查是方案编制的前置条件，结论应可追溯到资料来源。',
    ['审前调查事项清单', '调查结论与附件', '风险线索与对象画像']
  ),
  'project/scheme': adv(
    '审计方案版本与审批',
    '方案按版本管理，提交后进入审批，批准后方可指导现场实施；退回须填写意见，新版本号按既有 V1.x 递增。方案调整应保留版本轨迹，不得覆盖历史版本。',
    ['方案版本记录', '审批/退回意见', '审前调查结论']
  ),
  'project/programs': adv(
    '审计程序执行跟踪',
    '审计程序明确审计目标、风险、方法、执行人与结论，程序完成后登记底稿编号与完成数量；程序状态与底稿索引联动，未完成程序不得出具报告。',
    ['审计程序清单', '程序结论与底稿索引', '项目风险评估结果']
  ),
  'project/tasks': adv(
    '审计任务分派与进度',
    '任务按负责人、优先级与计划日期分派，进度 0–100 受控；标记完成须登记实际日期，逾期任务自动标红并在项目主页汇总。任务取消须保留记录。',
    ['任务清单与状态', '里程碑计划', '成员工时']
  ),
  'project/milestones': adv(
    '项目里程碑管控',
    '里程碑记录计划/实际日期、责任人与达成状态，临近与逾期自动预警；里程碑达成是阶段流转依据，实际日期晚于计划日期将标记延期。',
    ['里程碑计划与实际', '项目进度', '预警规则']
  ),
  'project/sampling': adv(
    '审计抽样与样本结果',
    '抽样支持随机/系统/分层/判断/整群方法，样本量、置信水平、重要性与可容忍误差联动测算；样本结果异常须填写说明并关联底稿，抽样记录作为审计证据归档不可删除。',
    ['抽样总体与参数', '样本结果登记', '审计程序与底稿']
  ),
  'workpaper/templates': adv(
    '底稿模板库维护要点',
    '模板按审计类型与周期分类，支持新建、编辑、启停与复制版本；停用模板不影响已生成底稿，复制版本保留原模板内容与使用统计。',
    ['模板分类与状态', '使用次数', '模板版本']
  ),
  'workpaper/qa': adv(
    '底稿质量复核（QA）',
    'QA 任务按复核类型分派，复核评分、结论与问题点必填，批准/退回均留痕；退回底稿须修改后重新提交，QA 记录是底稿归档与报告出具的前置条件。',
    ['QA 检查清单', '复核评分与结论', '底稿复核状态']
  ),
  'workpaper/borrow': adv(
    '底稿借阅与归还',
    '借阅须填写用途与预计归还日期并经审批，批准/驳回意见必填；归还时登记实际归还时间，逾期未还在台账中预警。借阅轨迹随底稿留存。',
    ['借阅申请单', '审批与归还记录', '底稿密级']
  ),
  'workpaper/editor': adv(
    '底稿编制与复核要点',
    '底稿按模板编制，支持保存草稿、提交复核、通过/退回与补充记录；复核意见与操作轨迹在侧栏时间线可见，导出 Word/Markdown 用于归档与共享。',
    ['底稿正文与索引', '复核记录', '证据附件清单']
  ),
  'workpaper/index': adv(
    '项目底稿索引视图',
    '按项目聚合底稿目录、复核状态与结论，支持从索引直接进入编制；索引完整性（缺复核签字、缺证据索引）是 QA 与归档检查重点。',
    ['项目底稿清单', '复核状态', '底稿-证据索引关系']
  ),
  'evidence/list': adv(
    '证据台账管理要点',
    '证据按类型、来源、等级与状态登记，支持收集、编辑、确认、退回与附件补充；证据一经确认不得物理删除，退回须填写原因，保证审计证据链完整可追溯。',
    ['证据登记与状态', '附件与哈希校验', '底稿索引关联']
  ),
  'evidence/detail': adv(
    '证据详情与链完整性',
    '详情呈现证据元数据、附件、来源与留痕时间线，支持确认、退回、补充附件与导出；证据与底稿索引双向关联，哈希校验用于发现篡改。',
    ['证据元数据与附件', '确认/退回轨迹', '哈希校验结果']
  ),
  'interview/list': adv(
    '访谈与会议记录管理',
    '访谈记录关联项目与被访谈单位，访谈人、时长与主题必填；记录须经被访谈人确认，有异议时登记异议说明，确认后的记录作为审计证据归档。',
    ['访谈计划与记录', '确认/异议状态', '关联项目与底稿']
  ),
  'timesheet/my': adv(
    '工时填报与提交口径',
    '按周填报项目工时，支持按日录入、批量填充与周切换；单周工时须在 0–60 小时合理区间，提交后进入审批，审批通过前可撤回修改（以页面状态为准）。',
    ['周工时草稿', '项目与任务', '审批状态']
  ),
  'timesheet/approve': adv(
    '工时审批要点',
    '审批人按人员、周次与状态筛选工时单，单条/批量审批均须填写意见；通过后工时计入项目实际工时与预算执行分析，驳回须说明原因并退回填报人。',
    ['待审批工时单', '项目预算工时', '审批意见与轨迹']
  )
};

export function c04Advice(key: string): AiAdviceData | null {
  return C04_ADVICE[key] || null;
}

export interface BatchDeleteResult {
  ok: number;
  failed: string[];
}

/**
 * C04 r3：台账表格批量勾选 + 批量删除通用状态。
 * 复用各页既有带守卫的 remove 出口（状态/留痕校验不绕过）；仅处理当前已加载行，
 * 并发调用并汇总成败，完成后刷新列表并清空勾选。
 */
export function useBatchDelete<T extends { id: string }>(
  remove: (id: string) => Promise<unknown> | unknown,
  getRows: () => T[],
  options: {
    reload: () => Promise<void> | void;
    canRemove?: (row: T) => boolean;
    nameOf?: (row: T) => string;
  }
) {
  const checkedKeys = ref<string[]>([]);
  const batchLoading = ref(false);

  function onCheckedRowKeys(keys: Array<string | number>): void {
    checkedKeys.value = keys.map(k => String(k));
  }

  function clearChecked(): void {
    checkedKeys.value = [];
  }

  async function runBatchDelete(): Promise<BatchDeleteResult> {
    const selected = getRows().filter(r => checkedKeys.value.includes(r.id));
    const failed: string[] = [];
    const nameOf = options.nameOf || ((row: T) => row.id);
    const removable = selected.filter(row => {
      if (!options.canRemove || options.canRemove(row)) return true;
      failed.push(`${nameOf(row)}（当前状态不允许删除）`);
      return false;
    });
    batchLoading.value = true;
    try {
      const results = await Promise.allSettled(
        removable.map(async row => {
          await remove(row.id);
          return row;
        })
      );
      let ok = 0;
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          ok += 1;
        } else {
          const reason = res.reason instanceof Error ? res.reason.message : '删除失败';
          failed.push(`${nameOf(removable[idx])}（${reason}）`);
        }
      });
      await options.reload();
      clearChecked();
      return { ok, failed };
    } finally {
      batchLoading.value = false;
    }
  }

  return { checkedKeys, batchLoading, onCheckedRowKeys, clearChecked, runBatchDelete };
}
