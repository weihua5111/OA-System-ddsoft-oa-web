/**
 * 20261227-chenweihua：草稿生成能力 —— workpaper.draft、report.draft/export、special.draft。
 * 仅生成结构化草稿块（draftDocument），不调用 Word/打印/DOM；导出由渲染层消费 exportFormats。
 */
import type { AuditCapability } from '../types';
import type { DraftSectionData } from '../../blocks/types';
import { resolveRepo } from '../repository';
import { getSpecialType } from '../../demo/ext/special-catalog';
import { draftBlock, makeRef, makeResult, noticeBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str, strArray, workpaperDomainRoute } from '../shared/capability';

const ALL_FORMATS = ['CSV', 'WORD', 'PRINT'] as const;

const WORKPAPER_DOMAIN_KEY: Record<string, string> = {
  eng: 'special/eng',
  it: 'special/it',
  overseas: 'special/overseas',
  econ: 'special/econ-resp',
  inv: 'special/inv'
};

function workpaperDomainKey(domain: string): string {
  return WORKPAPER_DOMAIN_KEY[domain] || 'special/center';
}

function focusSection(focus: string[]): DraftSectionData | null {
  if (!focus.length) return null;
  return { heading: '本次关注重点（AI 建议，需审计人员复核）', points: focus.map(f => `• ${f}`) };
}

export const draftCapabilities: AuditCapability[] = [
  {
    id: 'audit.workpaper.draft',
    title: '审计底稿提纲生成',
    description:
      '按领域/关注重点/项目生成底稿提纲；domain=eng 时包含超概、变更签证与结算核减要点，支持 CSV/WORD/PRINT 导出。',
    kind: 'DRAFT',
    domain: 'workpaper',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string', description: '如 eng/it/overseas/econ/inv' },
      focus: { type: 'array', items: { type: 'string' } },
      projectIds: { type: 'array', items: { type: 'string' } }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const domain = str(a.domain, 'eng');
      const focus = strArray(a.focus);
      const projectIds = strArray(a.projectIds);
      const repo = resolveRepo(ctx);
      const refs = [makeRef('workpaper', `wp-draft-${domain}`, '底稿提纲', ROUTES.workpaperLibrary, 'workpaper.draft')];
      const sections: DraftSectionData[] = [];

      if (domain === 'eng') {
        const data = (await repo.engOverrun({ projectIds })) as unknown as {
          rows: Array<{ code: string; name: string; overrunRate: number }>;
          cost: { estimateWan: number; approvedWan: number; submittedWan: number; reductionWan: number };
          visa: { count: number; high: number; exposureWan: number };
          snapshot: { outline: Array<{ heading: string; points: string[] }> };
        };
        sections.push({
          heading: '一、关键测算（工程审计标杆演示口径）',
          points: [
            `超概项目 ${data.rows.length} 个（阈值 10%）；批复概算 ${data.cost.estimateWan} 万元、审定金额 ${data.cost.approvedWan} 万元、送审 ${data.cost.submittedWan} 万元、结算核减 ${data.cost.reductionWan} 万元。`,
            `变更签证命中 ${data.visa.count} 条，其中高风险 ${data.visa.high} 条，签证敞口约 ${data.visa.exposureWan} 万元。`,
            ...data.rows.map(r => `• ${r.code} ${r.name}：超概幅度 ${(r.overrunRate * 100).toFixed(2)}%。`)
          ]
        });
        data.snapshot.outline.forEach(s => sections.push({ heading: s.heading, points: s.points }));
      } else {
        const def = getSpecialType(workpaperDomainKey(domain));
        sections.push({
          heading: '一、审计目标与范围',
          points: def ? [def.summary, `审计范围：${def.scope}`] : ['按审计实施方案确定目标、范围与期间。']
        });
        if (def) {
          sections.push({
            heading: '二、审计程序',
            points: def.programs
              .slice(0, 10)
              .map(p => `• [${p.code}] ${p.name}：${p.method}（数据源：${p.dataSource}）`)
          });
          sections.push({
            heading: '三、重点风险与取证',
            points: def.risks.slice(0, 8).map(r => `• ${r.area}｜${r.risk}（${r.level}，信号：${r.signal}）`)
          });
          sections.push({
            heading: '四、底稿模板',
            points: def.templates.map(t => `• ${t.name}（${t.phase}${t.required ? '，必备' : ''}）`)
          });
        } else {
          sections.push({ heading: '二、审计程序与证据', points: ['按项目实施方案列示程序、样本、证据与执行人。'] });
        }
      }
      const focusSec = focusSection(focus);
      if (focusSec) sections.unshift(focusSec);
      sections.push({
        heading: '五、复核与归档',
        points: ['编制人/复核人/日期签署齐全；证据索引与底稿一一对应；问题定性引用有效法规条款。']
      });

      const doc = draftBlock(
        `审计工作底稿提纲（${domain.toUpperCase()}）`,
        {
          title: `审计工作底稿提纲 · ${domain.toUpperCase()}`,
          sections,
          exportFormats: [...ALL_FORMATS],
          footer: 'AI 生成提纲仅供审计人员参考，事实与定性以审计证据和复核结论为准；演示数据，刷新复位。'
        },
        { refs, fallbackRoute: ROUTES.workpaperLibrary }
      );
      return makeResult([doc], refs);
    }
  },

  {
    id: 'audit.report.draft',
    title: '审计报告草稿生成',
    description: '按报告类型/项目生成结构化审计报告草稿（摘要、范围、发现、建议、整改），支持 WORD/PRINT/CSV。',
    kind: 'DRAFT',
    domain: 'report',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      type: { type: 'string', description: '报告类型，如 special/econ/eng/it/overseas' },
      projectId: { type: 'string' },
      title: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const type = str(a.type, 'general');
      const projectId = str(a.projectId);
      const title = str(a.title, '审计报告（AI 草稿）');
      const repo = resolveRepo(ctx);
      const overview = await repo.projectOverview(projectId || undefined);
      const counts = overview.counts as Record<string, number>;
      const refs = [makeRef('report', projectId || `report-${type}`, title, ROUTES.reportCenter, 'report.draft')];
      const sections: DraftSectionData[] = [
        {
          heading: '一、审计概况',
          points: [
            `报告类型：${type}；项目：${projectId || '全部审计项目'}。`,
            `本期问题 ${counts.findings ?? 0} 项，其中未闭环 ${counts.openFindings ?? 0} 项、高风险 ${counts.highFindings ?? 0} 项；审计程序 ${counts.procedures ?? 0} 项，底稿 ${counts.workpapers ?? 0} 份。`
          ]
        },
        {
          heading: '二、审计范围与方法',
          points: ['依据年度审计计划与审计实施方案，采用检查、监盘、函证、重新计算、数据分析与穿行测试等方法。']
        },
        {
          heading: '三、审计发现',
          points: ['按问题类别、金额、责任主体与定性依据列示（详见 audit.finding.list 与底稿索引）。']
        },
        {
          heading: '四、审计建议',
          points: ['针对体制机制、流程控制与责任追究提出可执行整改建议，明确责任单位与时限。']
        },
        {
          heading: '五、整改跟踪',
          points: ['整改任务纳入台账管理，实行销号验收；未闭环问题持续跟踪并在下次审计中回头看。']
        }
      ];
      const doc = draftBlock(
        title,
        {
          title,
          sections,
          exportFormats: ['WORD', 'PRINT', 'CSV'],
          footer: '本报告为 AI 辅助生成的演示草稿，不构成正式审计结论；正式报告须经审计组复核与审批。'
        },
        { refs, fallbackRoute: ROUTES.reportCenter }
      );
      return makeResult([doc], refs);
    }
  },

  {
    id: 'audit.report.export',
    title: '审计报告导出载荷',
    description: '生成可导出报告的结构化载荷（WORD/PRINT/CSV）；能力本身不操作 DOM 或下载，由渲染层执行。',
    kind: 'DRAFT',
    domain: 'report',
    requiresApproval: false,
    inputSchema: objectSchema({
      reportId: { type: 'string' },
      format: { type: 'string', enum: ['WORD', 'PRINT', 'CSV'] }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input) {
      const a = asObject(input);
      const format = str(a.format, 'WORD');
      const reportId = str(a.reportId, 'RPT-DEMO-001');
      const refs = [makeRef('report', reportId, '审计报告导出', ROUTES.reportCenter, 'report.export')];
      const notice = noticeBlock(
        'info',
        `已生成 ${format} 导出载荷（演示环境不触发真实下载）；请在报告中心由前端渲染层调用导出。`,
        { refs, fallbackRoute: ROUTES.reportCenter }
      );
      const doc = draftBlock(
        `报告导出载荷 ${reportId}`,
        {
          title: `审计报告 ${reportId}`,
          sections: [
            {
              heading: '导出说明',
              points: [`目标格式：${format}`, '正文与表格均为结构化数据，渲染层负责 WORD/打印/CSV 序列化与水印。']
            }
          ],
          exportFormats: ['WORD', 'PRINT', 'CSV'],
          footer: '演示导出载荷，不包含后端文件。'
        },
        { refs, fallbackRoute: ROUTES.reportCenter }
      );
      return makeResult([notice, doc], refs);
    }
  },

  {
    id: 'audit.special.draft',
    title: '专项审计报告草稿',
    description: '按专项 domain 生成报告草稿；domain=overseas 时含敞口 KPI、币种明细与结论，支持 WORD/PRINT/CSV。',
    kind: 'DRAFT',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string' },
      focus: { type: 'array', items: { type: 'string' } },
      title: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const domain = str(a.domain, 'overseas');
      const focus = strArray(a.focus);
      const title = str(a.title, domain === 'overseas' ? '境外业务风险敞口审计报告（草稿）' : '专项审计报告（草稿）');
      const repo = resolveRepo(ctx);
      const refs = [makeRef('special_type', domain, title, workpaperDomainRoute(domain), 'special.draft')];
      const sections: DraftSectionData[] = [];

      if (domain === 'overseas') {
        const data = (await repo.overseasExposure({})) as unknown as {
          totals: {
            exposureWan: number;
            unhedgedWan: number;
            taxExposureWan: number;
            screeningWan: number;
            complianceHits: number;
            taxRisks: number;
            entities: number;
          };
          rows: Array<{
            currency: string;
            entity: string;
            exposureCny: number;
            unhedgedCny: number;
            hedgedPct: number;
          }>;
          aiResult: {
            outline: Array<{ heading: string; points: string[] }>;
            risks: Array<{ title: string; evidence: string; suggestion: string }>;
          };
        };
        const t = data.totals;
        sections.push({
          heading: '一、审计概要与敞口 KPI',
          points: [
            `覆盖境外机构/项目 ${t.entities} 个；外币敞口折人民币 ${t.exposureWan} 万元，未套保敞口 ${t.unhedgedWan} 万元。`,
            `税务风险敞口测算 ${t.taxExposureWan} 万元（${t.taxRisks} 项）；跨境合规筛查命中 ${t.complianceHits} 项、筛查涉及金额 ${t.screeningWan} 万元（筛查口径，非问题金额）。`
          ]
        });
        sections.push({
          heading: '二、币种敞口明细（万元）',
          points: data.rows.map(
            r =>
              `• ${r.currency}｜${r.entity}：敞口 ${r.exposureCny}，未套保 ${r.unhedgedCny}，套保比例 ${r.hedgedPct}%。`
          )
        });
        sections.push({
          heading: '三、主要风险与结论',
          points: data.aiResult.risks.map(r => `• ${r.title}：${r.evidence} 建议：${r.suggestion}`)
        });
        data.aiResult.outline.forEach(s => sections.push({ heading: s.heading, points: s.points }));
        sections.push({
          heading: '四、审计建议与整改',
          points: [
            '完善套保策略与汇率敏感性月度报告；补齐转让定价与常设机构文档；清理未归集账户并补办跨境登记；建立境外合规与税务日历。'
          ]
        });
      } else {
        const def = getSpecialType(domain);
        sections.push({
          heading: '一、审计概况',
          points: def ? [def.summary, `审计范围：${def.scope}`] : ['按专项审计方案执行。']
        });
        if (def) {
          sections.push({ heading: '二、审计目标', points: def.objectives.map(o => `• ${o}`) });
          sections.push({
            heading: '三、重点风险',
            points: def.risks.map(r => `• ${r.area}：${r.risk}（${r.level}）`)
          });
          sections.push({
            heading: '四、审计程序与发现',
            points: def.programs.slice(0, 8).map(p => `• [${p.code}] ${p.name}：${p.method}`)
          });
          sections.push({
            heading: '五、定性依据与建议',
            points: def.questions
              .slice(0, 6)
              .map(q => `• ${q.type}：${q.symptom}（依据：${q.basis}；处理：${q.handling}）`)
          });
        }
      }
      const focusSec = focusSection(focus);
      if (focusSec) sections.unshift(focusSec);
      const doc = draftBlock(
        title,
        {
          title,
          sections,
          exportFormats: ['WORD', 'PRINT', 'CSV'],
          footer: 'AI 辅助生成草稿，数据来自演示标杆模块，正式报告须经复核审批。'
        },
        { refs, fallbackRoute: workpaperDomainRoute(domain) }
      );
      return makeResult([doc], refs);
    }
  }
];
