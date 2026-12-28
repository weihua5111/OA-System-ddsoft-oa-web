import { describe, expect, it } from 'vitest';
import { buildHandoffResult, projectReadResult, projectWriteResult, safeText } from '../capabilities/projection';
import { getCapability, validateCapabilityInput } from '../capabilities/registry';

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
    expect((doneTable.data.rows as Array<Record<string, unknown>>)[0].status).toBe('APPROVED');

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
    expect((kpi.data.items as Array<{ key: string; value: string }>).find(item => item.key === 'status')?.value).toBe(
      'RUNNING'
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
