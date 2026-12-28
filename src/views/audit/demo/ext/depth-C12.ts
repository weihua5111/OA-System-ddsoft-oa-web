/**
 * 20261227-chenweihua：C12（系统配置 / 审计资源 / 审计人才 / 知识库 / 框架体检）深度补齐共享工具。
 * 仅本分区 29 个页面使用：真实文件下载（CSV 带 BOM / Word 兼容 HTML / Markdown / JSON）、
 * HTML 转义、真实当前时间、前端演示态 ID、内存操作轨迹、CSV 解析与页面级 AI 建议预设。
 * 口径：所有写操作均为前端演示内存态，刷新页面后复位（页面需如实披露）；不修改既有演示 ID 与跨模块引用。
 */
import dayjs from 'dayjs';
import type { AiAdviceData } from '../../types-grc';

const BOM = '\uFEFF';

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

export function fileStamp(): string {
  return dayjs().format('YYYYMMDD-HHmm');
}

export function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

export function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 真实 CSV 下载：带 BOM 防 Excel 乱码；headers 与 rows 均为字符串/数字数组 */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>): void {
  const head = headers.map(csvCell).join(',');
  const body = rows.map(r => r.map(csvCell).join(',')).join('\n');
  downloadBlob(filename, `${BOM}${head}\n${body}`, 'text/csv;charset=utf-8');
}

/** 解析 CSV 文本（支持双引号包裹、"" 转义、CRLF），返回二维数组；供导入校验使用 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/** 批量导入字段说明（模板下载与弹窗字段表共用） */
export interface C12ImportField {
  label: string;
  required?: boolean;
  format?: string;
  example?: string;
}

/** 导入校验问题：error 阻断该行，skip 为重复等跳过项 */
export interface C12ImportIssue {
  rowNo: number;
  kind: 'error' | 'skip';
  message: string;
}

export interface C12ImportRecord {
  rowNo: number;
  cells: Record<string, string>;
}

export interface C12ImportSheet {
  fileName: string;
  headers: string[];
  records: C12ImportRecord[];
  fatal: string[];
}

/** 读取用户选择的文本文件（UTF-8，CSV/JSON 均适用） */
export function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('文件读取失败，请重试'));
    reader.readAsText(file, 'UTF-8');
  });
}

/** 弹出系统文件选择器（仅前端，不依赖组件库 Upload）；取消返回 null */
export function chooseImportFile(accept = '.csv,.json'): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      input.remove();
      resolve(file);
    };
    document.body.appendChild(input);
    input.click();
  });
}

/**
 * 解析批量导入文件：
 * - CSV：首行为表头，支持 BOM、双引号包裹与 "" 转义（复用 parseCsv），数据行号按物理行从 2 起；
 * - JSON：对象数组，或 { rows | data | list | records: [] }，行号按数组序号从 1 起。
 * 致命错误（空文件/JSON 非法/无表头）放入 fatal，由页面明确提示，不产生假成功。
 */
export function parseImportSheet(text: string, fileName: string): C12ImportSheet {
  const empty: C12ImportSheet = { fileName, headers: [], records: [], fatal: [] };
  const trimmed = text.trimStart();
  const isJson = /\.json$/i.test(fileName) || trimmed.startsWith('[') || trimmed.startsWith('{');
  if (isJson) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ...empty, fatal: [`JSON 解析失败：${(e as Error).message}`] };
    }
    let arr: unknown[] | null = null;
    if (Array.isArray(data)) {
      arr = data;
    } else if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      const candidate = obj.rows ?? obj.data ?? obj.list ?? obj.records;
      if (Array.isArray(candidate)) arr = candidate;
    }
    if (!arr) {
      return { ...empty, fatal: ['JSON 结构应为对象数组，或包含 rows / data / list / records 数组字段'] };
    }
    const headers: string[] = [];
    arr.forEach(item => {
      if (item && typeof item === 'object') {
        Object.keys(item as Record<string, unknown>).forEach(k => {
          if (!headers.includes(k)) headers.push(k);
        });
      }
    });
    const records: C12ImportRecord[] = arr.map((item, idx) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const cells: Record<string, string> = {};
      headers.forEach(h => {
        const v = obj[h];
        cells[h] = v === null || v === undefined ? '' : String(v);
      });
      return { rowNo: idx + 1, cells };
    });
    return { fileName, headers, records, fatal: [] };
  }

  const grid = parseCsv(text);
  if (!grid.length) return { ...empty, fatal: ['CSV 内容为空或无法识别'] };
  const headers = grid[0].map(h => h.trim());
  if (!headers.some(Boolean)) return { ...empty, fatal: ['CSV 缺少表头行'] };
  const records: C12ImportRecord[] = grid
    .slice(1)
    .map((r, i) => {
      const cells: Record<string, string> = {};
      headers.forEach((h, ci) => {
        if (h) cells[h] = (r[ci] ?? '').trim();
      });
      return { rowNo: i + 2, cells };
    })
    .filter(r => Object.values(r.cells).some(v => v !== ''));
  return { fileName, headers, records, fatal: [] };
}

/** 校验必需列是否齐全，返回缺失表头名（空数组表示通过） */
export function missingImportHeaders(headers: string[], fields: C12ImportField[]): string[] {
  return fields.filter(f => f.required && !headers.includes(f.label)).map(f => f.label);
}

/** 下载导入模板：带 BOM 的 CSV，首行表头 + 一行示例 */
export function downloadCsvTemplate(filename: string, headers: string[], sample: Array<string | number>): void {
  downloadCsv(filename, headers, [sample]);
}

/** Word 兼容 HTML（.doc）下载；bodyHtml 为已拼好的表格/章节 HTML */
export function downloadWord(filename: string, title: string, bodyHtml: string): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.6;}h1{font-size:18pt;text-align:center;}h2{font-size:14pt;}table{border-collapse:collapse;width:100%;margin:8px 0;}th,td{border:1px solid #333;padding:6px;font-size:10.5pt;vertical-align:top;}th{background:#f0f0f0;}.meta{color:#555;font-size:10.5pt;}</style></head>
<body><h1>${escapeHtml(title)}</h1>${bodyHtml}
<p class="meta" style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}（前端演示数据，刷新后复位）</p>
</body></html>`;
  downloadBlob(filename, `${BOM}${html}`, 'application/msword;charset=utf-8');
}

/** Markdown 文件下载 */
export function downloadMarkdown(filename: string, markdown: string): void {
  downloadBlob(filename, `${BOM}${markdown}`, 'text/markdown;charset=utf-8');
}

/** JSON 文件下载（配置备份/导入模板） */
export function downloadJson(filename: string, data: unknown): void {
  downloadBlob(filename, JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
}

/** 通用内存轨迹（页面级演示留痕） */
export interface DepthTrace {
  at: string;
  operator: string;
  action: string;
  note?: string;
}

export function pushTrace(list: DepthTrace[], action: string, extra?: { note?: string; operator?: string }): void {
  list.unshift({
    at: nowText(),
    operator: extra?.operator || '内控管理员（演示态）',
    action,
    note: extra?.note
  });
}

export function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/** C12 各页 AI 建议预设（只读建议，不修改业务事实；后台数据态由 AiAdvice 自行请求模型） */
const C12_ADVICE: Record<string, AiAdviceData> = {
  'config/role': {
    title: '角色权限最小化与互斥分离建议',
    text: '建议按“最小权限 + 职责分离”复核角色：审计执行与审计复核、权限分配与审批、系统管理与审计日志查看应互斥；内置角色禁止删除，授权用户数与高权限角色（含字段级编辑）建议每季度复核一次，离职/调岗账号及时撤销。',
    basis: ['IIA 全球内部审计准则·治理与控制', '央企内控管理与权限分离要求', '本页角色、权限树与授权用户数据'],
    confidence: 0.88,
    mode: '规则口径建议（演示）'
  },
  'config/scope': {
    title: '数据范围隔离与外部账号到期建议',
    text: '建议核对项目隔离策略是否覆盖跨组织数据访问，外部账号应遵循最小授权、到期自动回收与延期审批；长期未使用（超过 90 天）的外部账号建议停用并复核访问日志。',
    basis: ['央企数据安全与外包人员管理要求', '本页隔离策略、外部账号与访问日志'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'config/flow': {
    title: '流程绑定与审批节点配置建议',
    text: '建议确认各审计业务流程均绑定有效审批流，关键节点（报告签发、整改销号、问责处理）不得跳过复核；停用流程前应检查在途单据，避免在途任务悬空。',
    basis: ['IIA 质量保证与改进程序', '本页流程绑定与回调测试记录'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'config/form': {
    title: '表单字段与校验完整性建议',
    text: '建议为审计底稿、问题整改等表单补齐必填、长度与跨字段校验，下拉选项变更后同步检查历史数据兼容；字段级权限应与角色权限矩阵保持一致。',
    basis: ['审计工作底稿编制规范', '本页表单设计器字段与预览'],
    confidence: 0.83,
    mode: '规则口径建议（演示）'
  },
  'config/template': {
    title: '文书模板版本与变量规范建议',
    text: '建议统一审计通知书、底稿、报告等模板的版本号、密级与变量占位符，废止模板保留只读归档；模板发布前应经复核，避免使用过期法规名称与口径。',
    basis: ['审计文书质量控制要求', '本页模板库版本与变量'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'config/rule': {
    title: '编码规则与字典治理建议',
    text: '建议编码规则保持前缀、年度与流水位稳定，避免并发重号；字典项停用而非物理删除，确保历史单据可回溯；关键字段字典变更应评估跨模块引用影响。',
    basis: ['主数据管理与审计轨迹要求', '本页编码规则与字典'],
    confidence: 0.86,
    mode: '规则口径建议（演示）'
  },
  'config/calendar': {
    title: '日历节假日与 SLA 工作日建议',
    text: '建议每年末维护次年法定节假日与企业调休，确保整改期限、审计计划排期与 SLA 计算准确；里程碑日期调整应同步评估对在途任务的影响。',
    basis: ['工作日计算与期限管理口径', '本页节假日与里程碑'],
    confidence: 0.82,
    mode: '规则口径建议（演示）'
  },
  'config/notify': {
    title: '消息模板与订阅触达建议',
    text: '建议关键预警（整改超期、审计临近、审批待办）至少配置站内信 + 邮件双通道，模板变量缺失时给出兜底文案；订阅应允许按组织/角色收敛，避免消息轰炸。',
    basis: ['预警闭环与通知可达性要求', '本页消息模板与订阅'],
    confidence: 0.83,
    mode: '规则口径建议（演示）'
  },
  'config/job': {
    title: '定时任务运维与失败重试建议',
    text: '建议为同步、预警扫描、报告生成等任务配置失败告警与重试策略，关注执行时长与数据量增长；停用任务前确认无下游依赖，手动执行应留痕。',
    basis: ['运维稳定性与可观测性要求', '本页任务与执行日志'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'config/integration': {
    title: '开放应用与 Webhook 安全建议',
    text: '建议定期轮换 AppSecret 与 Webhook 签名密钥，按最小权限授权并校验回调来源；停用应用前确认无活跃订阅与在途推送，推送失败应可重试并记录。',
    basis: ['API 安全与第三方集成管理要求', '本页应用、Webhook 与调用记录'],
    confidence: 0.87,
    mode: '规则口径建议（演示）'
  },
  'config/ai': {
    title: 'AI 模型配置与使用边界建议',
    text: '建议生产环境优先选择通过安全评估的模型服务，密钥加密存储并定期轮换；AI 仅提供解读与建议，业务事实、定级与审批仍由确定性规则和人工负责，建议开启调用用量与审计留痕。',
    basis: ['AI 治理与数据安全要求', '本页供应商、Agent 与评测配置'],
    confidence: 0.9,
    mode: '规则口径建议（演示）'
  },
  'config/monitor': {
    title: '监控告警与容量基线建议',
    text: '建议对接口耗时、错误率、队列积压、数据库连接与任务失败设置阈值告警，建立容量基线并定期演练故障恢复；监控刷新失败时不得提示成功。',
    basis: ['可用性 99.99% 与可观测性要求', '本页监控指标与告警'],
    confidence: 0.86,
    mode: '规则口径建议（演示）'
  },
  'config/tenant': {
    title: '多租户隔离与国际化建议',
    text: '建议租户编码全局唯一且创建后不可改，隔离策略、套餐配额与到期时间纳入统一台账；国际化文案变更应同步校验各语言完整性，到期前自动提醒续费。',
    basis: ['SaaS 多租户隔离与合规要求', '本页租户与国际化配置'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'resource/staff': {
    title: '审计人员负荷与资质匹配建议',
    text: '建议按专业资质、证书有效期与可投入率匹配项目组，证书 90 天内到期人员优先安排继续教育；高负荷人员（负荷率 > 90%）应及时调配，避免审计质量风险。',
    basis: ['IIA 人员胜任能力与资源配置要求', '本页人员、资质与负荷数据'],
    confidence: 0.86,
    mode: '规则口径建议（演示）'
  },
  'resource/plan': {
    title: '资源排期冲突与预算建议',
    text: '建议排期时校验人员时间冲突与项目起止顺序，人天与日费用于项目人力成本测算；关键岗位应设置 AB 角，避免人员请假导致现场审计中断。',
    basis: ['审计计划与资源管理最佳实践', '本页排期、人天与费用'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'resource/org': {
    title: '审计机构制度与版本治理建议',
    text: '建议审计制度、操作手册与机构职责按版本统一管理，发布前完成会签与修订说明，废止版本只读归档；分支机构制度应与集团口径保持一致并定期对标。',
    basis: ['内部审计章程与制度体系要求', '本页机构、制度与版本历史'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'resource/performance': {
    title: '审计绩效考核指标建议',
    text: '建议考核兼顾项目质量、整改推动、底稿规范与知识贡献，避免单纯以发现问题数量考核；评分应保留考核说明与申诉记录，年度口径保持一致。',
    basis: ['审计人员绩效管理最佳实践', '本页考核周期、评分与说明'],
    confidence: 0.83,
    mode: '规则口径建议（演示）'
  },
  'knowledge/list': {
    title: '知识库分类与密级管理建议',
    text: '建议知识条目按业务域与密级分类，定期复核过期法规与失效模板；重要知识应关联案例、法规与底稿，下载与引用行为纳入留痕，避免知识孤岛。',
    basis: ['知识管理与信息安全要求', '本页知识条目、版本与标签'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'knowledge/rag': {
    title: '法规问答引用与幻觉防控建议',
    text: '建议问答必须给出法规名称、条款与来源链接，无可靠检索结果时明确告知而非编造；高频问题应沉淀为知识条目并定期更新法规库。',
    basis: ['RAG 可信检索与审计取证要求', '本页问答会话与引用'],
    confidence: 0.88,
    mode: '规则口径建议（演示）'
  },
  'knowledge/achievement': {
    title: '审计成果转化与推广建议',
    text: '建议对优秀审计成果、管理建议与整改案例进行采纳率跟踪与跨单位推广，推广前完成脱敏与评审；采纳率低的成果应复盘适用性。',
    basis: ['审计成果运用与价值创造要求', '本页成果、采纳与推广记录'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'talent/staff': {
    title: '人才档案与职业发展建议',
    text: '建议人才档案覆盖岗位、资质、培训学时、绩效与轮岗记录，调岗/离职状态流转保留审批轨迹；关键审计岗位建立继任计划与能力差距分析。',
    basis: ['审计人才队伍建设要求', '本页档案与状态流转'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'talent/competency': {
    title: '胜任力模型评估建议',
    text: '建议按专业能力、审计方法、沟通影响与职业操守多维建模，评估结果与培训、项目分派和晋升挂钩；权重调整应留痕并定期校准。',
    basis: ['IIA 胜任能力框架', '本页模型、权重与评估'],
    confidence: 0.86,
    mode: '规则口径建议（演示）'
  },
  'talent/training': {
    title: '培训计划与学时闭环建议',
    text: '建议培训计划与能力差距、法规更新和项目需求联动，报名、开班、考勤与学时认定闭环管理；未完成必修学时人员在项目分派时提示。',
    basis: ['审计人员持续职业发展（CPD）要求', '本页培训计划、报名与学时'],
    confidence: 0.84,
    mode: '规则口径建议（演示）'
  },
  'talent/expert': {
    title: '专家库准入与回避建议',
    text: '建议外部专家实行准入评审、专业分类与定期评价，参与项目时执行利益冲突申报与回避；暂停/恢复专家资格应记录原因并通知使用部门。',
    basis: ['外部审计专家管理与独立性要求', '本页专家、专长与状态'],
    confidence: 0.86,
    mode: '规则口径建议（演示）'
  },
  'knowledge/graph': {
    title: '知识图谱关系维护建议',
    text: '建议图谱节点覆盖风险、控制、法规、案例与流程，关系类型保持统一口径；孤立节点与重复实体应定期治理，新增关系需可追溯来源。',
    basis: ['知识图谱与审计语义层建设要求', '本页图谱节点与关系'],
    confidence: 0.83,
    mode: '规则口径建议（演示）'
  },
  'knowledge/case': {
    title: '案例库脱敏与复用建议',
    text: '建议案例入库前完成脱敏与密级评定，按行业、风险类型与问题成因标签化，支持同类项目检索复用；案例更新应保留版本与引用记录。',
    basis: ['审计案例库建设与保密要求', '本页案例、金额与标签'],
    confidence: 0.85,
    mode: '规则口径建议（演示）'
  },
  'knowledge/law': {
    title: '法规库时效与效力建议',
    text: '建议法规库按发布/施行/废止日期管理时效，新旧法规变更同步影响评估与问答语料；条文内容应可追溯至官方来源，引用计数反映实际使用。',
    basis: ['法规库时效性与合规检索要求', '本页法规、条文与发布日期'],
    confidence: 0.87,
    mode: '规则口径建议（演示）'
  },
  'knowledge/contrib': {
    title: '知识贡献激励与审核建议',
    text: '建议贡献审核重点核查真实性、脱敏与版权，通过后按贡献度积分激励；驳回需填写原因并反馈贡献人，积分规则调整应留痕公示。',
    basis: ['知识管理激励机制要求', '本页贡献、审核与积分'],
    confidence: 0.82,
    mode: '规则口径建议（演示）'
  },
  'framework/checkup': {
    title: '框架对标体检整改建议',
    text: '建议按 IIA 标准、COSO 内控与央企监管要求逐项体检，缺口项明确整改责任、期限与复核证据；体检结果与风险库、整改台账联动，避免“只体检不整改”。',
    basis: ['IIA 国际内部审计专业实务框架', 'COSO 内控框架与央企监管要求', '本页体检项与整改状态'],
    confidence: 0.89,
    mode: '规则口径建议（演示）'
  }
};

export function c12Advice(key: string): AiAdviceData {
  return (
    C12_ADVICE[key] || {
      title: '本页审计作业建议',
      text: '建议按审计方法论与央企内控要求完善台账维护、状态流转、留痕与导出，确保演示数据可正式用于评审与验收。',
      basis: ['审计数字化深度补齐口径'],
      confidence: 0.8,
      mode: '规则口径建议（演示）'
    }
  );
}
