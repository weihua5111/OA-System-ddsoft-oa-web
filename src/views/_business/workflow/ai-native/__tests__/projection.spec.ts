import { describe, expect, it } from 'vitest';
import {
  buildChainTimelineBlock,
  buildHandoffResult,
  llmAdvisoryNotice,
  normalizeLlmState,
  projectChainStepsView,
  projectLlmAdvisoryBlocks,
  projectReadResult,
  projectWriteResult,
  riskLevelLabel,
  safeText,
  zhLabel
} from '../capabilities/projection';
import { getCapability, validateCapabilityInput } from '../capabilities/registry';
import type { AgentPlanStep, AgentStepState } from '../agent/types';

type ProjectResult = ReturnType<typeof projectReadResult>;

function findKpiItem(result: ProjectResult, key: string): { value: string | number; tone?: string } {
  const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
  const item = (kpi.data.items as Array<{ key: string; value: string | number; tone?: string }>).find(
    entry => entry.key === key
  );
  if (!item) throw new Error(`缺少 KPI 项：${key}`);
  return item;
}

function noticeTextOf(result: ProjectResult, blockId?: string): string {
  const notice = blockId
    ? result.blocks.find(block => block.id === blockId)
    : result.blocks.find(block => block.type === 'notice');
  return String((notice?.data as { text?: string } | undefined)?.text ?? '');
}

describe('safety / 入参校验', () => {
  it('safeText 去除 HTML、脚本协议并截断长度', () => {
    expect(safeText('<img src=x onerror=alert(1)>标题')).not.toContain('<');
    const scriptScheme = ['javascript', ':'].join('');
    const scriptUrl = `${scriptScheme}alert(1)`;
    expect(safeText(scriptUrl)).not.toContain(scriptScheme);
    expect(safeText('https://evil.example/x')).toBe('[链接]');
    expect(safeText('abcdef', 4)).toBe('abcd…');
    expect(safeText(null)).toBe('');
  });

  it('validateCapabilityInput 校验整数范围、必填与 JSON 对象并只保留声明字段', () => {
    const todo = getCapability('workflow.todo.list')!;
    expect(validateCapabilityInput(todo, { limit: '5', extra: 'x' })).toEqual({
      ok: true,
      errors: [],
      args: { limit: 5 }
    });
    expect(validateCapabilityInput(todo, { limit: 99 }).ok).toBe(false);
    expect(validateCapabilityInput(todo, { limit: 'abc' }).ok).toBe(false);

    const detail = getCapability('workflow.inst.detail')!;
    const missing = validateCapabilityInput(detail, {});
    expect(missing.ok).toBe(false);
    expect(missing.errors[0]).toContain('流程实例 ID');

    const start = getCapability('workflow.instance.start')!;
    const parsed = validateCapabilityInput(start, {
      title: ' 出差申请 ',
      procKey: 'travel',
      variables: '{"days":3}'
    });
    expect(parsed.ok).toBe(true);
    expect(parsed.args).toEqual({ title: '出差申请', procKey: 'travel', variables: { days: 3 } });
    expect(validateCapabilityInput(start, { title: 'x', variables: '[1,2]' }).ok).toBe(false);
  });
});

describe('只读结果投影（真实 Action 返回 → 白名单块）', () => {
  it('workflow.todo.list → kpiGrid + dataTable + nextActions，且带 sourceRefs/fallbackRoute', () => {
    const result = projectReadResult('workflow.todo.list', {
      count: 2,
      todos: [
        {
          taskId: 'T-1',
          taskName: '请假审批',
          processInstanceId: 'INST-1',
          businessType: 'leave',
          businessKey: 'L-1',
          createTime: '2026-12-28 10:00:00'
        },
        {
          taskId: 'T-2',
          taskName: '报销审批',
          processInstanceId: 'INST-2',
          businessType: 'expense',
          businessKey: 'E-2',
          createTime: '2026-12-28 11:00:00'
        }
      ],
      dataReady: true,
      notice: '',
      sourceRefs: []
    });
    expect(result.demo).toBe(false);
    expect(result.dataReady).toBe(true);
    expect(result.sourceRefs.map(ref => ref.id)).toEqual(['T-1', 'T-2']);
    const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
    expect((kpi.data.items as Array<{ value: number }>)[0].value).toBe(2);
    expect(kpi.fallbackRoute).toBe('/workflow/workflow/task');
    const table = result.blocks.find(block => block.type === 'dataTable')!;
    expect(table.type).toBe('dataTable');
    expect((table.data.rows as Array<Record<string, unknown>>)[0].taskId).toBe('T-1');
    expect((table.data.rowActions as Array<{ askPrefix: string }>)[0].askPrefix).toBe('查看流程详情 instId=');
    expect(table.sourceRefs[0].route).toContain('/workflow/workflow/task?aiHandoff=1');
  });

  it('dataReady=false 时不生成 KPI 占位数字，输出 notice 块', () => {
    const result = projectReadResult('workflow.todo.list', {
      count: 0,
      todos: [],
      dataReady: false,
      notice: '当前无权查看待办',
      sourceRefs: []
    });
    expect(result.dataReady).toBe(false);
    expect(result.blocks.some(block => block.type === 'kpiGrid')).toBe(false);
    const notice = result.blocks.find(block => block.type === 'notice')!;
    expect(notice.data.text).toBe('当前无权查看待办');
  });

  it('workflow.done.list / workflow.initiated.list 投影为对应表格列', () => {
    const done = projectReadResult('workflow.done.list', {
      count: 1,
      items: [
        { taskId: 'T-9', taskName: '已办任务', processInstanceId: 'INST-9', status: 'APPROVED', endTime: '2026-12-27' }
      ],
      dataReady: true,
      sourceRefs: []
    });
    const doneTable = done.blocks.find(block => block.type === 'dataTable')!;
    expect((doneTable.data.columns as Array<{ key: string }>).map(col => col.key)).toContain('status');
    // 审计修复：status 枚举在展示层映射中文（原始 code 保留在 statusCode 行字段）。
    expect((doneTable.data.rows as Array<Record<string, unknown>>)[0].status).toBe('已通过');
    expect((doneTable.data.rows as Array<Record<string, unknown>>)[0].statusCode).toBe('APPROVED');

    const initiated = projectReadResult('workflow.initiated.list', {
      count: 1,
      items: [
        {
          instId: 'INST-7',
          name: '年假申请',
          processName: '请假流程',
          sn: 'SN-7',
          status: 'RUNNING',
          currentStepName: '部门审批',
          businessType: 'leave',
          startTime: '2026-12-28'
        }
      ],
      dataReady: true,
      sourceRefs: []
    });
    const initTable = initiated.blocks.find(block => block.type === 'dataTable')!;
    expect((initTable.data.rows as Array<Record<string, unknown>>)[0].instId).toBe('INST-7');
    expect(initiated.sourceRefs[0]).toMatchObject({ type: 'workflowInstance', id: 'INST-7' });
  });

  it('workflow.inst.detail → kpiGrid + timeline（步骤与审批意见）', () => {
    const result = projectReadResult(
      'workflow.inst.detail',
      {
        instance: {
          instId: 'INST-5',
          name: '出差申请',
          processName: '出差流程',
          sn: 'SN-5',
          starter: '张三',
          status: 'RUNNING',
          currentStepName: '部门审批',
          startTime: '2026-12-28 09:00:00'
        },
        steps: [
          {
            stepName: '发起',
            sortNo: 1,
            receiveTime: '2026-12-28 09:00:00',
            dealTime: '2026-12-28 09:05:00',
            dealUser: '张三'
          }
        ],
        opinions: [
          {
            userName: '李四',
            stepName: '部门审批',
            content: '同意',
            approvalResult: 'APPROVED',
            postTime: '2026-12-28 10:00:00'
          }
        ],
        dataReady: true,
        sourceRefs: []
      },
      { instId: 'INST-5' }
    );
    expect(result.dataReady).toBe(true);
    const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
    // 审计修复：流程状态 KPI 展示中文“审批中”（原断言英文 RUNNING，断言意图不变：状态来自实例数据）。
    expect((kpi.data.items as Array<{ key: string; value: string }>).find(item => item.key === 'status')?.value).toBe(
      '审批中'
    );
    const timeline = result.blocks.find(block => block.type === 'timeline')!;
    expect(timeline.data.items).toHaveLength(2);
    expect(result.sourceRefs[0].route).toContain('instId=INST-5');
  });

  it('workflow.inst.detail 无实例数据时 dataReady=false 并提示', () => {
    const result = projectReadResult(
      'workflow.inst.detail',
      { instance: {}, steps: [], opinions: [], dataReady: false, notice: '流程实例不存在或无权查看', sourceRefs: [] },
      { instId: 'INST-404' }
    );
    expect(result.dataReady).toBe(false);
    expect(result.blocks.some(block => block.type === 'notice')).toBe(true);
  });
});

describe('写回执与 L3 handoff 投影', () => {
  it('workflow.instance.start 回执投影实例卡片与 KPI', () => {
    const cap = getCapability('workflow.instance.start')!;
    const result = projectWriteResult(
      cap,
      { title: '出差申请', procKey: 'travel' },
      { success: true, instId: 'INST-NEW-1', sn: 'SN-NEW-1', status: 'RUNNING' }
    );
    expect(result.dataReady).toBe(true);
    const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
    expect((kpi.data.items as Array<{ key: string; value: string }>).find(item => item.key === 'instId')?.value).toBe(
      'INST-NEW-1'
    );
    expect(result.blocks.some(block => block.type === 'objectCards')).toBe(true);
    expect(result.sourceRefs.some(ref => ref.type === 'workflowInstance' && ref.id === 'INST-NEW-1')).toBe(true);
  });

  it('d30101.save / d30103.save / workflow.ai.step 回执投影', () => {
    const modelCap = getCapability('d30101.save')!;
    const saved = projectWriteResult(
      modelCap,
      { modelJson: '{"key":"m1"}' },
      { success: true, modelKey: 'leave-v1', status: 'DRAFT', origin: 'AI', idempotent: false }
    );
    expect(saved.blocks.some(block => block.type === 'kpiGrid')).toBe(true);
    expect(saved.blocks.some(block => block.type === 'notice')).toBe(true);

    const stepCap = getCapability('workflow.ai.step')!;
    const stepResult = projectWriteResult(
      stepCap,
      { goal: '整理待办' },
      { status: 'ACCEPTED', result: { taskId: 'agent-task-1' } }
    );
    const draft = stepResult.blocks.find(block => block.type === 'draftDocument')!;
    expect((draft.data.sections as Array<{ heading: string }>).length).toBeGreaterThanOrEqual(1);
  });

  it('W5 workflow.form.prefill → objectCards + dataTable + notice，块均带 sourceRefs/fallbackRoute', () => {
    const result = projectReadResult('workflow.form.prefill', {
      dataReady: true,
      recommendedTemplate: { formKey: 'travel', formName: '出差申请', confidence: 0.92, reason: '事由与模板匹配' },
      candidates: [{ formKey: 'leave', formName: '请假申请', score: 0.61, reason: '关键词相近' }],
      fields: [
        { label: '出差事由', value: '拜访客户', confidence: 0.9, source: 'text', required: true, needsConfirm: true }
      ],
      notices: ['预填字段需人工确认'],
      sourceRefs: [{ type: 'workflowModel', id: 'travel', title: '出差申请' }]
    });
    const cards = result.blocks.find(block => block.type === 'objectCards')!;
    expect((cards.data.items as Array<{ id: string }>).map(item => item.id)).toContain('travel');
    const table = result.blocks.find(block => block.type === 'dataTable')!;
    expect((table.data.rows as Array<Record<string, unknown>>)[0].label).toBe('出差事由');
    expect(result.blocks.some(block => block.type === 'notice')).toBe(true);
    expect(result.blocks.some(block => block.type === 'nextActions')).toBe(true);
    for (const block of result.blocks) {
      expect(Array.isArray(block.sourceRefs)).toBe(true);
      expect(block.fallbackRoute).toBe('/workflow/workflow/start');
    }
    expect(result.sourceRefs.map(ref => ref.id)).toContain('travel');
  });

  it('W5 workflow.precheck → kpiGrid(verdict/riskScore/riskLevel) + dataTable(checks) + notice', () => {
    const result = projectReadResult('workflow.precheck', {
      dataReady: true,
      verdict: 'WARN',
      riskScore: 42,
      riskLevel: 'MEDIUM',
      summary: '存在 1 项需人工复核',
      checks: [
        {
          code: 'AMOUNT_THRESHOLD',
          name: '金额阈值',
          result: 'WARN',
          detail: '接近阈值',
          ruleRef: 'smart-route-v1#amount'
        }
      ],
      sourceRefs: []
    });
    const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
    const keys = (kpi.data.items as Array<{ key: string }>).map(item => item.key);
    expect(keys).toEqual(expect.arrayContaining(['verdict', 'riskScore', 'riskLevel']));
    const table = result.blocks.find(block => block.type === 'dataTable')!;
    expect((table.data.rows as Array<Record<string, unknown>>)[0].code).toBe('AMOUNT_THRESHOLD');
    const notice = result.blocks.find(block => block.type === 'notice')!;
    expect(notice.data.text).toContain('人工复核');
    for (const block of result.blocks) {
      expect(block.fallbackRoute).toBe('/workflow/workflow/start');
      expect(Array.isArray(block.sourceRefs)).toBe(true);
    }
  });

  it('W5 workflow.task.brief → objectCards + timeline + dataTable(evidence) + notice 与任务引用', () => {
    const result = projectReadResult(
      'workflow.task.brief',
      {
        dataReady: true,
        task: {
          taskId: 'T-1',
          taskName: '请假审批',
          processInstanceId: 'INST-1',
          applicant: '张三',
          createTime: '2026-12-28 10:00:00'
        },
        brief: {
          oneLine: '建议通过，风险低',
          amount: 12000,
          recommendation: { suggest: 'APPROVE', confidence: 0.88, reason: '历史相似单均通过' },
          riskPoints: [{ level: 'LOW', title: '金额未超阈值', evidenceRef: 'rule:amount' }],
          evidenceRefs: [{ type: 'precheck', ref: 'PC-1', label: '预审结果', value: 'PASS' }]
        },
        sourceRefs: []
      },
      { taskId: 'T-1' }
    );
    expect(result.blocks.some(block => block.type === 'objectCards')).toBe(true);
    const timeline = result.blocks.find(block => block.type === 'timeline')!;
    expect(timeline.data.items).toHaveLength(1);
    const evidence = result.blocks.find(block => block.type === 'dataTable')!;
    expect((evidence.data.rows as Array<Record<string, unknown>>)[0].ref).toBe('PC-1');
    expect(result.sourceRefs.some(ref => ref.type === 'workflowTask' && ref.id === 'T-1')).toBe(true);
    for (const block of result.blocks) {
      expect(block.fallbackRoute).toContain('/workflow/workflow/approval');
    }
  });

  it('W5 workflow.route.evaluate → timeline(path) + kpiGrid + nextActions', () => {
    const result = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      riskLevel: 'MEDIUM',
      riskScore: 55,
      autoApproveEligible: false,
      autoApproveBlockReasons: ['风险分高于直通阈值'],
      path: [
        { step: 1, node: '部门审批', mode: 'SINGLE', assigneeRole: '部门负责人', slaHours: 24, reason: '金额区间命中' }
      ],
      sourceRefs: []
    });
    const timeline = result.blocks.find(block => block.type === 'timeline')!;
    expect((timeline.data.items as Array<{ action: string }>)[0].action).toContain('部门审批');
    const kpi = result.blocks.find(block => block.type === 'kpiGrid')!;
    expect((kpi.data.items as Array<{ key: string }>).map(item => item.key)).toContain('eligible');
    expect(result.blocks.some(block => block.type === 'nextActions')).toBe(true);
    const notice = result.blocks.find(block => block.type === 'notice')!;
    expect(notice.data.text).toContain('风险分高于直通阈值');
    for (const block of result.blocks) expect(block.fallbackRoute).toBe('/workflow/workflow/approval');
  });

  it('W5 workflow.post.status → dataTable + notice，并派生实例 sourceRefs', () => {
    const result = projectReadResult('workflow.post.status', {
      dataReady: true,
      count: 1,
      items: [
        {
          instanceId: 'INST-9',
          actionType: 'LEDGER',
          status: 'SUCCESS',
          retries: 0,
          detail: '台账分录已生成',
          idempotencyKey: 'idem-1',
          updatedAt: '2026-12-28 12:00:00'
        }
      ],
      sourceRefs: []
    });
    const table = result.blocks.find(block => block.type === 'dataTable')!;
    // 审计修复：台账 actionType 枚举映射中文（LEDGER→台账记录，原始 code 保留在 actionTypeCode）。
    expect((table.data.rows as Array<Record<string, unknown>>)[0].actionType).toBe('台账记录');
    expect((table.data.rows as Array<Record<string, unknown>>)[0].actionTypeCode).toBe('LEDGER');
    expect(result.sourceRefs.some(ref => ref.type === 'workflowInstance' && ref.id === 'INST-9')).toBe(true);
    for (const block of result.blocks) expect(block.fallbackRoute).toBe('/workflow/workflow/monitor');
  });

  it.each([
    ['workflow.form.prefill', { dataReady: false, notice: '未匹配到模板' }],
    ['workflow.precheck', { dataReady: false }],
    ['workflow.task.brief', { dataReady: false }],
    ['workflow.route.evaluate', { dataReady: false }],
    ['workflow.post.status', { dataReady: false }]
  ])('W5 %s 空/不可用数据必须输出 notice 兜底且块结构完整', (capabilityId, payload) => {
    const result = projectReadResult(capabilityId, payload);
    expect(result.dataReady).toBe(false);
    const notice = result.blocks.find(block => block.type === 'notice');
    expect(notice, capabilityId).toBeTruthy();
    expect(notice!.data.text).toBeTruthy();
    for (const block of result.blocks) {
      expect(Array.isArray(block.sourceRefs)).toBe(true);
      expect(block.fallbackRoute).toBeTruthy();
    }
  });

  it('未知 capability 走默认 notice 兜底块（不渲染未知组件、不抛错）', () => {
    const result = projectReadResult('workflow.unknown.future', { dataReady: true, sourceRefs: [] });
    expect(result.blocks).toHaveLength(1);
    expect(result.blocks[0].type).toBe('notice');
    expect(result.blocks[0].fallbackRoute).toBeTruthy();
  });

  it('L3 handoffOnly 输出 approvalCard + notice + nextActions，标 handoff 且不进入网关', () => {
    const cap = getCapability('workflow.task.approve')!;
    const result = buildHandoffResult(cap, { taskId: 'T-1', opinion: '同意' });
    const card = result.blocks.find(block => block.type === 'approvalCard')!;
    expect((card.data as { state: string }).state).toBe('handoff');
    expect((card.data as { handoff: boolean }).handoff).toBe(true);
    expect((card.data as { capabilityId: string }).capabilityId).toBe('workflow.task.approve');
    expect((card.data as { approvalRoute: string }).approvalRoute).toContain('taskId=T-1');
    expect(result.blocks.some(block => block.type === 'notice')).toBe(true);
    const next = result.blocks.find(block => block.type === 'nextActions')!;
    expect((next.data.items as Array<{ route?: string }>)[0].route).toContain(
      '/workflow/workflow/approval?aiHandoff=1'
    );
    expect(result.actionProposal?.handoff).toBe(true);
  });
});

describe('审计整改：不确定语义 / 中文映射 / 契约漏投影 / handoff 等级', () => {
  it('zhLabel 覆盖枚举字典，未收录值原样返回且空值为占位符（不返回 undefined）', () => {
    expect(zhLabel('verdict', 'PASS')).toBe('通过');
    expect(zhLabel('riskLevel', 'MEDIUM')).toBe('中风险');
    expect(zhLabel('routeMode', 'COUNTERSIGN')).toBe('会签');
    expect(zhLabel('suggest', 'REVIEW')).toBe('需人工复核');
    expect(zhLabel('actionType', 'LEDGER_ENTRY')).toBe('台账分录');
    expect(zhLabel('ledgerStatus', 'DONE')).toBe('已完成');
    expect(zhLabel('prefillSource', 'text')).toBe('文本抽取');
    expect(zhLabel('boolean', true)).toBe('是');
    expect(zhLabel('boolean', false)).toBe('否');
    expect(zhLabel('verdict', 'WEIRD_CODE')).toBe('WEIRD_CODE');
    expect(zhLabel('verdict', null)).toBe('—');
    expect(zhLabel('verdict', undefined)).toBe('—');
  });

  it('precheck verdict=UNKNOWN/INCOMPLETE 时 tone 非 success 且渲染中文结论', () => {
    const unknown = projectReadResult('workflow.precheck', {
      dataReady: true,
      verdict: 'UNKNOWN',
      riskLevel: 'UNKNOWN',
      riskScore: 0,
      checks: [],
      sourceRefs: []
    });
    const unknownVerdict = findKpiItem(unknown, 'verdict');
    expect(unknownVerdict.value).toBe('未评估');
    expect(unknownVerdict.tone).not.toBe('success');
    expect(['default', 'warn']).toContain(unknownVerdict.tone);
    expect(findKpiItem(unknown, 'riskLevel').value).toBe('未评估');

    const incomplete = projectReadResult('workflow.precheck', {
      dataReady: true,
      verdict: 'INCOMPLETE',
      riskLevel: 'UNKNOWN',
      riskScore: 0,
      checks: [],
      sourceRefs: []
    });
    const incompleteVerdict = findKpiItem(incomplete, 'verdict');
    expect(incompleteVerdict.value).toBe('未完成评估');
    expect(incompleteVerdict.tone).not.toBe('success');
    expect(incompleteVerdict.tone).toBe('warn');
  });

  it('precheck dataReady=false 时结论/风险分用中性 tone 并显式标注“数据未就绪”', () => {
    const result = projectReadResult('workflow.precheck', {
      dataReady: false,
      verdict: 'UNKNOWN',
      riskLevel: 'UNKNOWN',
      riskScore: 0,
      sourceRefs: []
    });
    const verdict = findKpiItem(result, 'verdict');
    expect(verdict.value).toBe('数据未就绪');
    expect(verdict.tone).toBe('default');
    expect(findKpiItem(result, 'riskScore').tone).toBe('default');
    expect(findKpiItem(result, 'riskLevel').tone).toBe('default');
    expect(noticeTextOf(result)).toBeTruthy();
  });

  it('route eligible 三态：true→符合；就绪且 false→不符合；未就绪/缺字段→未知（数据未就绪）', () => {
    const eligible = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      autoApproveEligible: true,
      sourceRefs: []
    });
    expect(findKpiItem(eligible, 'eligible')).toMatchObject({ value: '符合', tone: 'success' });

    const ineligible = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      autoApproveEligible: false,
      sourceRefs: []
    });
    expect(findKpiItem(ineligible, 'eligible')).toMatchObject({ value: '不符合', tone: 'warn' });

    const notReady = projectReadResult('workflow.route.evaluate', {
      dataReady: false,
      autoApproveEligible: false,
      sourceRefs: []
    });
    const unknownItem = findKpiItem(notReady, 'eligible');
    expect(unknownItem.value).toBe('未知（数据未就绪）');
    expect(unknownItem.tone).toBe('default');

    const missingField = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      sourceRefs: []
    });
    expect(findKpiItem(missingField, 'eligible').value).toBe('未知（数据未就绪）');
  });

  it('route path mode 与 precheck check result 渲染中文', () => {
    const route = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      path: [{ step: 1, node: '财务复核', mode: 'COUNTERSIGN', assigneeRole: '财务', slaHours: 8 }],
      sourceRefs: []
    });
    const timeline = route.blocks.find(block => block.type === 'timeline')!;
    expect((timeline.data.items as Array<{ action: string }>)[0].action).toContain('会签');

    const precheck = projectReadResult('workflow.precheck', {
      dataReady: true,
      verdict: 'WARN',
      checks: [{ code: 'C1', name: '规则', result: 'UNAVAILABLE', detail: '无数据源' }],
      sourceRefs: []
    });
    const table = precheck.blocks.find(block => block.type === 'dataTable')!;
    const row = (table.data.rows as Array<Record<string, unknown>>)[0];
    expect(row.result).toBe('不可用');
    expect(row.resultCode).toBe('UNAVAILABLE');
  });

  it('brief 渲染 what 正文；historySimilar 空 samples 显示无相似历史，approximate 显示近似声明', () => {
    const result = projectReadResult(
      'workflow.task.brief',
      {
        dataReady: true,
        task: { taskId: 'T-1', taskName: '请假审批' },
        brief: {
          what: '本次为 3 天年假申请，需核对额度与交接安排。',
          historySimilar: {
            count: 0,
            samples: [],
            approximate: true,
            notice: '基于实例状态近似统计，非审批结论'
          }
        },
        sourceRefs: []
      },
      { taskId: 'T-1' }
    );
    const whatBlock = result.blocks.find(block => block.type === 'draftDocument')!;
    expect(JSON.stringify(whatBlock.data.sections)).toContain('3 天年假申请');

    const historyTable = result.blocks.find(block => block.id === 'blk-wf-brief-history')!;
    expect(historyTable).toBeTruthy();
    expect(historyTable.notice).toContain('近 30 天无相似历史');

    const approxNotice = result.blocks.find(block => block.id === 'blk-wf-brief-history-approx')!;
    expect(approxNotice).toBeTruthy();
    expect(noticeTextOf(result, 'blk-wf-brief-history-approx')).toContain('近似统计');
  });

  it('brief historySimilar.samples 非空时渲染中文结果列并保留原始 code', () => {
    const result = projectReadResult(
      'workflow.task.brief',
      {
        dataReady: true,
        task: { taskId: 'T-2' },
        brief: {
          historySimilar: {
            count: 1,
            samples: [{ title: '上次年假', amount: 3000, result: 'APPROVED', time: '2026-11-01' }],
            approximate: false
          }
        },
        sourceRefs: []
      },
      { taskId: 'T-2' }
    );
    const historyTable = result.blocks.find(block => block.id === 'blk-wf-brief-history')!;
    const row = (historyTable.data.rows as Array<Record<string, unknown>>)[0];
    expect(row.title).toBe('上次年假');
    expect(row.result).toBe('已通过');
    expect(row.resultCode).toBe('APPROVED');
    expect(result.blocks.some(block => block.id === 'blk-wf-brief-history-approx')).toBe(false);
  });

  it('route 渲染 breakdown 评分小表与 policyVersion', () => {
    const result = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      riskLevel: 'LOW',
      riskScore: 12,
      autoApproveEligible: true,
      breakdown: { amountScore: 80, riskScore: 90, historyScore: 70 },
      policyVersion: 'smart-route-v1',
      path: [],
      sourceRefs: []
    });
    const breakdown = result.blocks.find(block => block.id === 'blk-wf-route-breakdown')!;
    expect(breakdown).toBeTruthy();
    const rows = breakdown.data.rows as Array<Record<string, unknown>>;
    expect(rows.map(row => row.item)).toEqual(['金额分', '风险分', '历史分']);
    expect(rows[0].score).toBe(80);
    expect(rows[1].score).toBe(90);
    expect(rows[2].score).toBe(70);
    expect(findKpiItem(result, 'policyVersion').value).toBe('smart-route-v1');
  });

  it('route 缺 breakdown/policyVersion 时不渲染对应块且不抛错', () => {
    const result = projectReadResult('workflow.route.evaluate', {
      dataReady: true,
      riskLevel: 'MEDIUM',
      sourceRefs: []
    });
    expect(result.blocks.some(block => block.id === 'blk-wf-route-breakdown')).toBe(false);
    expect(result.blocks.some(block => block.type === 'kpiGrid')).toBe(true);
  });

  it('handoff apply/rollback/dispatch 按 capability.riskLevel 渲染 L2/L2/L1，notice 不写死 L3，深链带 recordId/instanceId', () => {
    const applyCap = getCapability('workflow.autoapprove.apply')!;
    const apply = buildHandoffResult(applyCap, { taskId: 'T-1', amount: 100 });
    const applyCard = apply.blocks.find(block => block.type === 'approvalCard')!;
    const applyData = applyCard.data as Record<string, unknown>;
    expect(applyData.riskLevel).toBe('MID');
    expect(applyData.riskLevelText).toBe('L2');
    expect(applyData.approvalRoute).toContain('taskId=T-1');
    const applyNotice = noticeTextOf(apply);
    expect(applyNotice).toContain('L2');
    expect(applyNotice).not.toContain('属于 L3');
    expect(applyNotice).toContain('审批中心');

    const rollbackCap = getCapability('workflow.autoapprove.rollback')!;
    const rollback = buildHandoffResult(rollbackCap, { recordId: 'R-9', reason: '误批回滚' });
    const rollbackCard = rollback.blocks.find(block => block.type === 'approvalCard')!;
    const rollbackData = rollbackCard.data as Record<string, unknown>;
    expect(rollbackData.riskLevel).toBe('MID');
    expect(rollbackData.riskLevelText).toBe('L2');
    expect(String(rollbackData.approvalRoute)).toContain('recordId=R-9');
    expect(noticeTextOf(rollback)).toContain('L2');
    expect(noticeTextOf(rollback)).not.toContain('属于 L3');
    expect(rollback.sourceRefs.some(ref => ref.type === 'workflowTask' && ref.id === 'R-9')).toBe(true);
    const rollbackNext = rollback.blocks.find(block => block.type === 'nextActions')!;
    expect((rollbackNext.data.items as Array<{ route?: string }>)[0].route).toContain('recordId=R-9');

    const dispatchCap = getCapability('workflow.post.dispatch')!;
    const dispatch = buildHandoffResult(dispatchCap, { instanceId: 'INST-9' });
    const dispatchCard = dispatch.blocks.find(block => block.type === 'approvalCard')!;
    const dispatchData = dispatchCard.data as Record<string, unknown>;
    expect(dispatchData.riskLevel).toBe('LOW');
    expect(dispatchData.riskLevelText).toBe('L1');
    expect(String(dispatchData.approvalRoute)).toContain('instanceId=INST-9');
    expect(noticeTextOf(dispatch)).toContain('L1');
    expect(noticeTextOf(dispatch)).not.toContain('属于 L3');
    expect(noticeTextOf(dispatch)).toContain('监控');
    expect(dispatch.sourceRefs.some(ref => ref.type === 'workflowInstance' && ref.id === 'INST-9')).toBe(true);
    const dispatchNext = dispatch.blocks.find(block => block.type === 'nextActions')!;
    expect((dispatchNext.data.items as Array<{ route?: string }>)[0].route).toContain('instanceId=INST-9');
  });

  it('handoff 既有 L3 能力仍如实显示 L3（等级来自 capability 而非写死）', () => {
    const cap = getCapability('workflow.task.approve')!;
    const result = buildHandoffResult(cap, { taskId: 'T-1' });
    const card = result.blocks.find(block => block.type === 'approvalCard')!;
    expect((card.data as Record<string, unknown>).riskLevelText).toBe('L3');
    expect(noticeTextOf(result)).toContain('L3');
  });
});

describe('T-06 风险芯片中文投影 riskLevelLabel', () => {
  it('LOW/MID/MEDIUM/HIGH 显中文，UNKNOWN/空值显“未知（数据未就绪）”', () => {
    expect(riskLevelLabel('LOW')).toBe('低风险');
    expect(riskLevelLabel('MID')).toBe('中风险');
    expect(riskLevelLabel('MEDIUM')).toBe('中风险');
    expect(riskLevelLabel('HIGH')).toBe('高风险');
    expect(riskLevelLabel('UNKNOWN')).toBe('未知（数据未就绪）');
    expect(riskLevelLabel('')).toBe('未知（数据未就绪）');
    expect(riskLevelLabel(null)).toBe('未知（数据未就绪）');
    expect(riskLevelLabel(undefined)).toBe('未知（数据未就绪）');
    // 既有 zhLabel 字典口径不变（KPI 等场景仍为“未评估”）。
    expect(zhLabel('riskLevel', 'UNKNOWN')).toBe('未评估');
    expect(zhLabel('riskLevel', 'MID')).toBe('中风险');
  });
});

describe('PLAN §1.1 链式步骤展示投影', () => {
  const plan: AgentPlanStep[] = [
    { stepId: 's1', capabilityId: 'workflow.todo.list', args: { limit: 10 }, reason: '查待办', dependsOn: [] },
    {
      stepId: 's2',
      capabilityId: 'workflow.inst.detail',
      args: { instId: '{{steps.s1.data.instanceId}}', keyword: '前缀{{steps.s1.data.name}}' },
      reason: '查详情',
      dependsOn: ['s1']
    }
  ];
  const states: Record<string, AgentStepState> = {
    s1: { stepId: 's1', status: 'done' },
    s2: {
      stepId: 's2',
      status: 'failed',
      errorCode: 'AI_CHAIN_INPUT_UNRESOLVED',
      errorMessage: '占位符无法解析：steps.s1.data.instanceId'
    }
  };

  it('步骤状态中文、依赖与占位符可读化，不裸显 {{...}}', () => {
    const rows = projectChainStepsView(plan, states, {});
    expect(rows).toHaveLength(2);
    expect(rows[0].statusLabel).toBe('已完成');
    expect(rows[1].statusLabel).toBe('失败');
    expect(rows[1].dependsOnText).toContain('s1');
    expect(rows[1].argsText).toContain('步骤 s1 的结果（data.instanceId）');
    expect(rows[1].argsText).not.toContain('{{');
    expect(rows[1].errorCode).toBe('AI_CHAIN_INPUT_UNRESOLVED');
    expect(rows[1].errorMessage).toContain('无法解析');
  });

  it('缺失状态按 pending 展示，不把未执行步骤渲染成完成', () => {
    const rows = projectChainStepsView(plan, undefined, undefined);
    expect(rows.every(row => row.status === 'pending' && row.statusLabel === '等待中')).toBe(true);
  });

  it('buildChainTimelineBlock 复用 timeline 白名单块并携带可读摘要', () => {
    const block = buildChainTimelineBlock('run-1', projectChainStepsView(plan, states, {}));
    expect(block.type).toBe('timeline');
    const items = block.data.items as Array<{ action: string; detail: string }>;
    expect(items).toHaveLength(2);
    expect(items[1].action).toContain('失败');
    expect(items[1].detail).toContain('步骤 s1 的结果');
    expect(JSON.stringify(block)).not.toContain('{{steps.');
  });
});

describe('PLAN §1.2 LLM advisory 独立建议区', () => {
  it('步骤 llm=DEGRADED 生成诚实降级提示，且不与规则块混淆', () => {
    const blocks = projectLlmAdvisoryBlocks({
      runId: 'run-1',
      stepId: 's1',
      llm: { status: 'DEGRADED', code: 'AI_MODEL_UNAVAILABLE', notice: '模型网关 503' }
    });
    const degraded = blocks.find(block => block.id === 'blk-wf-llm-degraded-s1')!;
    expect(degraded).toBeTruthy();
    expect(degraded.type).toBe('notice');
    expect(String(degraded.data.text)).toContain('AI 模型未参与');
    expect(String(degraded.data.text)).toContain('确定性结果');
    expect(String(degraded.data.text)).toContain('AI_MODEL_UNAVAILABLE');
  });

  it('meta.llmDegraded 也能生成运行级降级提示；SKIPPED 文案诚实', () => {
    const blocks = projectLlmAdvisoryBlocks({
      runId: 'run-2',
      meta: {
        mode: 'hybrid',
        planner: 'workflow-deterministic-rule-v1',
        startedAt: '',
        llmDegraded: true,
        llmError: { code: 'AI_TIMEOUT', message: '上游超时' }
      }
    });
    expect(blocks[0].id).toBe('blk-wf-llm-degraded-run-2');
    expect(String(blocks[0].data.text)).toContain('AI_TIMEOUT');

    const skipped = projectLlmAdvisoryBlocks({
      runId: 'run-3',
      meta: { mode: 'hybrid', planner: 'p', startedAt: '', llmSkipped: 'AI_PROVIDER_UNCONFIGURED' }
    });
    expect(String(skipped[0].data.text)).toContain('AI 模型未参与');
    expect(String(skipped[0].data.text)).toContain('AI_PROVIDER_UNCONFIGURED');
  });

  it('llmReview 渲染为独立建议文档并带“不改变规则结论”横幅与 advisory 标记', () => {
    const blocks = projectLlmAdvisoryBlocks({
      runId: 'run-4',
      stepId: 's2',
      llm: { status: 'USED' },
      llmReview: {
        summary: '建议优先核实任务截止时间',
        riskPoints: ['存在逾期风险', { title: '权限', detail: '需复核办理人' }],
        suggestions: ['补充附件', '转交主管']
      }
    });
    const review = blocks.find(block => block.id === 'blk-wf-llm-review-s2')!;
    expect(review.type).toBe('draftDocument');
    expect(review.title).toContain('AI 评审建议');
    expect(review.notice).toContain('不改变规则结论');
    expect(review.data.advisory).toBe(true);
    expect(review.data.kind).toBe('llmReview');
    const serialized = JSON.stringify(review.data);
    expect(serialized).toContain('建议优先核实任务截止时间');
    expect(serialized).toContain('补充附件');
    expect(serialized).toContain('需复核办理人');
  });

  it('modelSuggestions 渲染独立建议表（MODEL 来源/置信度），不覆盖确定性抽取', () => {
    const blocks = projectLlmAdvisoryBlocks({
      runId: 'run-5',
      stepId: 's3',
      modelSuggestions: [
        { field: 'instId', suggestedValue: 'INST-9', origin: 'MODEL', confidence: 0.92, advisory: true },
        { field: 'title', value: '请假申请', origin: 'MODEL', confidence: 0.6 }
      ]
    });
    const table = blocks.find(block => block.id === 'blk-wf-llm-suggestions-s3')!;
    expect(table.type).toBe('dataTable');
    expect(table.title).toContain('AI 抽取建议');
    expect(table.notice).toContain('不覆盖确定性抽取');
    expect(table.data.advisory).toBe(true);
    const rows = table.data.rows as Array<Record<string, string>>;
    expect(rows[0].suggestedValue).toBe('INST-9');
    expect(rows[0].confidenceText).toBe('92%');
    expect(rows[0].originText).toContain('AI 模型');
    expect(rows[1].confidenceText).toBe('60%');
  });

  it('无任何 LLM 信息时不产生 advisory 块；normalizeLlmState 对脏数据安全', () => {
    expect(projectLlmAdvisoryBlocks({ runId: 'run-6' })).toEqual([]);
    expect(normalizeLlmState(null)).toBeNull();
    expect(normalizeLlmState('bad')).toBeNull();
    expect(normalizeLlmState({ status: 'used' })?.status).toBe('USED');
    expect(llmAdvisoryNotice(null)).toBe('');
    expect(llmAdvisoryNotice({ status: 'USED' })).toContain('不改变规则结论');
  });
});

describe('R3 个人视角修复：todo/done 详情动作取 hex instId，业务总数不被分页截断', () => {
  it('workflow.todo.list：表格含 instId 列，rowAction.field=instId（不是数字 processInstanceId），KPI 用业务总数 41', () => {
    const todos = Array.from({ length: 10 }, (_, i) => ({
      taskId: `T-${i + 1}`,
      taskName: '请假审批',
      instId: `HEX-INST-${i + 1}`,
      processInstanceId: String(110057 + i),
      currentStepName: '部门审批',
      businessType: 'leave',
      businessKey: `L-${i + 1}`,
      createTime: '2026-12-29 10:00:00'
    }));
    const result = projectReadResult('workflow.todo.list', {
      count: 41,
      returned: 10,
      todos,
      dataReady: true,
      notice: '',
      sourceRefs: []
    });
    const table = result.blocks.find(block => block.type === 'dataTable')!;
    const colKeys = (table.data.columns as Array<{ key: string }>).map(col => col.key);
    expect(colKeys).toContain('instId');
    expect(colKeys).toContain('currentStepName');
    const row = (table.data.rows as Array<Record<string, unknown>>)[0];
    expect(row.instId).toBe('HEX-INST-1');
    expect(row.processInstanceId).toBe('110057');
    const action = (table.data.rowActions as Array<{ field: string; askPrefix: string }>)[0];
    expect(action.field).toBe('instId');
    expect(action.askPrefix).toBe('查看流程详情 instId=');
    expect(findKpiItem(result, 'todoCount').value).toBe(41);
  });

  it('workflow.done.list：表格含 instId 列，rowAction.field=instId，状态中文直出，instId 为空行为 null（按钮不可点不发送 null）', () => {
    const done = projectReadResult('workflow.done.list', {
      count: 68,
      returned: 2,
      items: [
        {
          taskId: 'T-1',
          taskName: '请假审批',
          instId: 'HEX-D1',
          processInstanceId: '110001',
          status: '已办结',
          endTime: '2026-12-28 09:00:00',
          source: 'DEALT'
        },
        {
          taskId: 'T-2',
          taskName: '报销审批',
          instId: null,
          processInstanceId: '110002',
          status: '已终止',
          endTime: '2026-12-27 09:00:00',
          source: 'INITIATED'
        }
      ],
      dataReady: true,
      sourceRefs: []
    });
    const table = done.blocks.find(block => block.type === 'dataTable')!;
    const colKeys = (table.data.columns as Array<{ key: string }>).map(col => col.key);
    expect(colKeys).toContain('instId');
    const rows = table.data.rows as Array<Record<string, unknown>>;
    expect(rows[0].instId).toBe('HEX-D1');
    expect(rows[0].status).toBe('已办结');
    expect(rows[1].instId).toBeNull();
    expect(rows[1].status).toBe('已终止');
    const action = (table.data.rowActions as Array<{ field: string }>)[0];
    expect(action.field).toBe('instId');
    expect(findKpiItem(done, 'doneCount').value).toBe(68);
  });
});
