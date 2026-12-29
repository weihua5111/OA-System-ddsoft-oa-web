import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import WorkflowBlockRenderer from '../blocks/WorkflowBlockRenderer.vue';
import type { WorkflowBlock } from '../blocks/types';

function makeBlock(partial: Partial<WorkflowBlock> & { type: string }): WorkflowBlock {
  return {
    id: 'blk-test',
    version: '1',
    dataReady: true,
    sourceRefs: [],
    data: {},
    ...partial
  } as WorkflowBlock;
}

describe('WorkflowBlockRenderer：白名单块渲染与交互上报', () => {
  it('kpiGrid 渲染指标值与来源', () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'kpiGrid',
          title: '待办概览',
          data: {
            items: [
              {
                key: 'todoCount',
                label: '待办任务数',
                value: 3,
                unit: '条',
                tone: 'warn',
                sourceRef: { type: 'workflowTask', id: 'T-1' }
              }
            ]
          }
        })
      }
    });
    expect(wrapper.text()).toContain('待办任务数');
    expect(wrapper.text()).toContain('3');
    expect(wrapper.text()).toContain('条');
    expect(wrapper.text()).toContain('workflowTask/T-1');
  });

  it('dataTable 渲染行与行操作，行操作通过 ask 事件上报', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'dataTable',
          title: '我的待办',
          fallbackRoute: '/workflow/workflow/task',
          data: {
            columns: [
              { key: 'taskId', label: '任务 ID' },
              { key: 'taskName', label: '任务名称' },
              { key: 'processInstanceId', label: '流程实例' }
            ],
            rows: [{ taskId: 'T-1', taskName: '请假审批', processInstanceId: 'INST-1' }],
            rowActions: [
              { id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'processInstanceId' }
            ]
          }
        })
      }
    });
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.text()).toContain('请假审批');
    const rowBtn = wrapper.find('tbody button');
    await rowBtn.trigger('click');
    const askEvents = wrapper.emitted('ask');
    expect(askEvents?.[0]?.[0]).toEqual({ blockId: 'blk-test', prompt: '查看流程详情 instId=INST-1' });
  });

  it('approvalCard(pending_confirmation) 按钮发出 approval-action（confirm/reject/cancel）', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'approvalCard',
          title: '发起流程 · 待确认参数',
          fallbackRoute: '/workflow/workflow/start',
          data: {
            capabilityId: 'workflow.instance.start',
            actionLabel: '发起流程',
            paramsPreview: { 申请标题: '出差申请' },
            riskLevel: 'MID',
            approvalRoute: '/workflow/workflow/start?aiHandoff=1',
            idempotencyKey: 'rk-1',
            state: 'pending_confirmation'
          }
        })
      }
    });
    expect(wrapper.find('[data-approval-state="pending_confirmation"]').exists()).toBe(true);
    // T-06：风险芯片显中文，不再直出英文 MID。
    const riskChip = wrapper.find('.wf-chip-risk');
    expect(riskChip.text()).toContain('风险');
    expect(riskChip.text()).toContain('中风险');
    expect(riskChip.text()).not.toContain('MID');
    expect(wrapper.text()).toContain('出差申请');

    const buttons = wrapper.findAll('.wf-approval-actions button');
    const labels = buttons.map(btn => btn.text());
    expect(labels).toContain('确认参数并提交');
    expect(labels).toContain('拒绝');
    expect(labels).toContain('取消');

    const confirmBtn = buttons.find(btn => btn.text() === '确认参数并提交')!;
    await confirmBtn.trigger('click');
    expect(wrapper.emitted('approvalAction')?.[0]?.[0]).toEqual({
      blockId: 'blk-test',
      proposalAction: 'confirm',
      capabilityId: 'workflow.instance.start',
      idempotencyKey: 'rk-1'
    });

    const rejectBtn = buttons.find(btn => btn.text() === '拒绝')!;
    await rejectBtn.trigger('click');
    expect(wrapper.emitted('approvalAction')?.[1]?.[0]).toMatchObject({ proposalAction: 'reject' });
  });

  it('approvalCard(pending_approval) 显示确认单号并提供审批通过/拒绝', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'approvalCard',
          data: {
            capabilityId: 'workflow.instance.start',
            actionLabel: '发起流程',
            paramsPreview: { 申请标题: '出差申请' },
            riskLevel: 'MID',
            approvalRoute: '/workflow/workflow/start?aiHandoff=1',
            idempotencyKey: 'rk-1',
            state: 'pending_approval',
            hitlId: 9001,
            dualReviewRequired: true
          }
        })
      }
    });
    expect(wrapper.text()).toContain('确认单 9001');
    expect(wrapper.text()).toContain('需双人复核');
    const approveBtn = wrapper.findAll('button').find(btn => btn.text() === '审批通过并执行')!;
    await approveBtn.trigger('click');
    expect(wrapper.emitted('approvalAction')?.[0]?.[0]).toMatchObject({ proposalAction: 'approve' });
  });

  it('approvalCard(handoff) 不显示确认/审批按钮，只提供去经典页面办理', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'approvalCard',
          fallbackRoute: '/workflow/workflow/approval?aiHandoff=1&taskId=T-1',
          data: {
            capabilityId: 'workflow.task.approve',
            actionLabel: '审批通过',
            paramsPreview: { 待办任务ID: 'T-1' },
            riskLevel: 'HIGH',
            approvalRoute: '/workflow/workflow/approval?aiHandoff=1&taskId=T-1',
            idempotencyKey: 'handoff:workflow.task.approve:T-1',
            state: 'handoff',
            handoff: true,
            handoffReason: '后端契约为 L3 且 agent_allowed=false'
          }
        })
      }
    });
    expect(wrapper.find('[data-approval-state="handoff"]').exists()).toBe(true);
    const labels = wrapper.findAll('.wf-approval-actions button').map(btn => btn.text());
    expect(labels).not.toContain('确认参数并提交');
    expect(labels).not.toContain('审批通过并执行');
    expect(labels).not.toContain('拒绝');
    expect(labels).toContain('去经典页面办理');
    expect(wrapper.text()).toContain('不会在工作台调用 /action/invoke');

    const classicBtn = wrapper.findAll('.wf-approval-actions button').find(btn => btn.text() === '去经典页面办理')!;
    await classicBtn.trigger('click');
    const actionEvents = wrapper.emitted('blockAction');
    expect(actionEvents?.[0]?.[0]).toMatchObject({
      blockId: 'blk-test',
      action: { kind: 'ROUTE', route: '/workflow/workflow/approval?aiHandoff=1&taskId=T-1' }
    });
  });

  it('未知块类型走 UnknownBlockFallback，展示安全摘要与 fallbackRoute', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: {
          id: 'blk-unknown',
          type: 'chart',
          version: '1',
          dataReady: true,
          sourceRefs: [],
          fallbackRoute: '/workflow/workflow/monitor',
          data: { series: [1, 2, 3] }
        } as unknown as WorkflowBlock
      }
    });
    expect(wrapper.text()).toContain('当前版本不支持该块');
    expect(wrapper.text()).toContain('类型：chart');
    expect(wrapper.text()).toContain('series');
    const fallbackBtn = wrapper.findAll('button').find(btn => btn.text() === '打开经典页面')!;
    await fallbackBtn.trigger('click');
    expect(wrapper.emitted('blockAction')?.[0]?.[0]).toMatchObject({
      action: { kind: 'ROUTE', route: '/workflow/workflow/monitor' }
    });
  });

  it('notice 使用插值渲染，不产生可执行 HTML', () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'notice',
          data: { level: 'warn', text: '<img src=x onerror=alert(1)> 注意' }
        })
      }
    });
    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.text()).toContain('注意');
  });

  it('nextActions 的 CAPABILITY/ROUTE 与 draftDocument/timeline 渲染', async () => {
    const nextWrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'nextActions',
          data: {
            items: [
              { label: '查看我已办流程', kind: 'CAPABILITY', capabilityId: 'workflow.done.list' },
              { label: '打开待办任务页', kind: 'ROUTE', route: '/workflow/workflow/task' }
            ]
          }
        })
      }
    });
    const btns = nextWrapper.findAll('.wf-next-actions button');
    await btns[0].trigger('click');
    await btns[1].trigger('click');
    const events = nextWrapper.emitted('blockAction') ?? [];
    expect(events[0]?.[0]).toMatchObject({
      action: { kind: 'CAPABILITY', capabilityId: 'workflow.done.list' }
    });
    expect(events[1]?.[0]).toMatchObject({ action: { kind: 'ROUTE', route: '/workflow/workflow/task' } });

    const draftWrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'draftDocument',
          title: '差异说明',
          data: {
            title: '差异说明',
            sections: [{ heading: '差异', points: ['第一行', '第二行'] }],
            exportFormats: ['CSV', 'WORD', 'PRINT']
          }
        })
      }
    });
    expect(draftWrapper.text()).toContain('差异说明');
    expect(draftWrapper.text()).toContain('第一行');
    expect(draftWrapper.text()).toContain('CSV / WORD / PRINT');

    const timelineWrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'timeline',
          data: {
            items: [{ at: '2026-12-28 10:00', actor: '张三', action: '步骤：发起', detail: '接收：10:00；办理：10:05' }]
          }
        })
      }
    });
    expect(timelineWrapper.text()).toContain('张三');
    expect(timelineWrapper.text()).toContain('步骤：发起');
    expect(timelineWrapper.text()).toContain('接收：10:00');
  });

  it('T-06 风险芯片：UNKNOWN/空值显“未知（数据未就绪）”，且优先使用下发的中文 label', () => {
    const unknownWrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'approvalCard',
          data: { capabilityId: 'workflow.todo.list', riskLevel: 'UNKNOWN', state: 'handoff' }
        })
      }
    });
    const unknownChip = unknownWrapper.find('.wf-chip-risk');
    expect(unknownChip.text()).toContain('未知（数据未就绪）');
    expect(unknownChip.text()).not.toMatch(/UNKNOWN/);

    const emptyWrapper = mount(WorkflowBlockRenderer, {
      props: { block: makeBlock({ type: 'approvalCard', data: { state: 'handoff' } }) }
    });
    expect(emptyWrapper.find('.wf-chip-risk').text()).toContain('未知（数据未就绪）');

    const labeledWrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'approvalCard',
          data: { riskLevel: 'HIGH', riskLevelLabel: 'L3 高风险（需人工审批）', state: 'handoff' }
        })
      }
    });
    expect(labeledWrapper.find('.wf-chip-risk').text()).toContain('L3 高风险（需人工审批）');
  });

  it('失败块的 RETRY chrome 动作点击后上抛 blockAction（由工作台承接重试）', async () => {
    const wrapper = mount(WorkflowBlockRenderer, {
      props: {
        block: makeBlock({
          type: 'notice',
          title: '执行未完成',
          data: { level: 'error', text: '[AI_CHAIN_INPUT_UNRESOLVED] 占位符无法解析' },
          actions: [{ id: 'blk-test-retry', label: '重试', kind: 'RETRY' }]
        })
      }
    });
    const retryBtn = wrapper.findAll('.wf-block-actions button').find(btn => btn.text() === '重试')!;
    expect(retryBtn.exists()).toBe(true);
    await retryBtn.trigger('click');
    expect(wrapper.emitted('blockAction')?.[0]?.[0]).toEqual({
      blockId: 'blk-test',
      action: { id: 'blk-test-retry', label: '重试', kind: 'RETRY' }
    });
  });
});
