/**
 * 20261227-chenweihua：WRITE 能力 audit.remediation.create（B.3 写链路状态机）。
 * - 首次调用（无审批执行器透传的 idempotencyKey，或显式 approved=false）：只返回 actionProposal，
 *   不修改任何内存业务数据；提案由 write/proposals.ts 纯函数构造。
 * - 审批通过后 W3 执行器以 { ...proposal.params, idempotencyKey } 调用 execute：
 *   以 idempotencyKey 幂等写入 DemoRepository 内存态（同键最多一次），返回 timeline + notice + objectCards。
 * 不调用网络/后端，能力内部不做二次确认。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { actorOf, asObject, objectSchema, str } from '../shared/capability';
import { cardsBlock, makeRef, makeResult, noticeBlock, timelineBlock } from '../shared/blocks';
import { buildActionProposal } from './proposals';

export const remediationWriteCapabilities: AuditCapability[] = [
  {
    id: 'audit.remediation.create',
    title: '创建整改任务（写操作·需审批）',
    description: '审批通过后由执行器调用：按幂等键写入整改内存台账并留痕；同 key 重复执行不重复创建。',
    kind: 'WRITE',
    domain: 'remediation',
    requiresApproval: true,
    permission: 'audit:remediation:create',
    idempotencyKeyRule:
      'audit.remediation.create:{findingId}:{owner}:{dueAt}（或使用提案 idempotencyKey 原样透传）；同键重放返回首次记录与 duplicated=true。',
    inputSchema: objectSchema(
      {
        findingId: { type: 'string', description: '关联问题 ID（必填）' },
        findingTitle: { type: 'string' },
        owner: { type: 'string' },
        dueAt: { type: 'string', description: '整改期限 YYYY-MM-DD' },
        measure: { type: 'string', description: '整改措施' },
        suggestion: { type: 'string' },
        idempotencyKey: { type: 'string', description: '审批提案幂等键，由执行器透传' },
        applicant: { type: 'string', description: '申请人（审批执行器透传，缺省取当前操作人）' },
        approver: { type: 'string', description: '审批人（审批执行器透传，缺省“当前审批人”）' }
      },
      ['findingId']
    ),
    outputSchema: {
      type: 'object',
      properties: {
        record: { type: 'object' },
        duplicated: { type: 'boolean' },
        timeline: { type: 'array' }
      }
    },
    async execute(input, ctx) {
      const a = asObject(input);
      const findingId = str(a.findingId);
      const refs = [
        makeRef(
          'remediation',
          findingId || 'unknown',
          '整改任务创建',
          '/audit/remediation/dashboard',
          'remediation.create'
        )
      ];
      if (!findingId) {
        const notice = noticeBlock('error', '缺少必填参数 findingId，未生成提案也未执行写入。', {
          refs,
          fallbackRoute: '/audit/finding/list',
          dataReady: false,
          notice: '缺少必填参数 findingId，未生成提案也未执行写入。'
        });
        return makeResult([notice], refs, false, '缺少 findingId');
      }
      // B.3：显式拒绝审批时明确失败，零写入、不重新生成提案
      if (a.approved === false) {
        const rejectNotice = noticeBlock('error', '该写操作未获批准，未执行任何写入；如需继续请重新发起审批。', {
          refs,
          fallbackRoute: '/audit/remediation/dashboard',
          dataReady: false,
          notice: '写操作未获批准，未执行写入。'
        });
        return makeResult([rejectNotice], refs, false, '写操作未获批准，未执行写入。');
      }
      // E-04：申请人/审批人由审批执行器透传，缺省回退当前操作人与“当前审批人”
      const actor = actorOf(ctx);
      const applicant = str(a.applicant) || actor.name;
      const approver = str(a.approver) || '当前审批人';
      // B.3：无审批执行器幂等键的首次调用只产出提案，零写入
      const idempotencyKey = str(a.idempotencyKey);
      if (!idempotencyKey) {
        const proposal = buildActionProposal('audit.remediation.create', {
          findingId,
          findingTitle: str(a.findingTitle) || undefined,
          owner: str(a.owner) || undefined,
          dueAt: str(a.dueAt) || undefined,
          measure: str(a.measure) || undefined,
          suggestion: str(a.suggestion) || undefined,
          applicant,
          approver
        });
        const proposalNotice = noticeBlock(
          'info',
          '已生成整改创建提案，待人工确认与审批；审批通过后由执行器携带 idempotencyKey 调用 execute，届时才写入演示内存台账。',
          { refs, fallbackRoute: '/audit/remediation/dashboard' }
        );
        return { blocks: [proposalNotice], sourceRefs: refs, dataReady: true, actionProposal: proposal };
      }
      const repo = resolveRepo(ctx);
      const result = await repo.createRemediation(
        {
          findingId,
          findingTitle: str(a.findingTitle) || undefined,
          owner: str(a.owner) || undefined,
          dueAt: str(a.dueAt) || undefined,
          measure: str(a.measure) || undefined,
          suggestion: str(a.suggestion) || undefined,
          applicant,
          approver
        },
        idempotencyKey,
        actor
      );

      const record = result.record;
      const card = cardsBlock(
        result.duplicated ? '整改任务已存在（幂等命中，未重复创建）' : '整改任务已创建（内存态，待审批流转）',
        [
          {
            type: 'remediation',
            id: record.id,
            title: record.findingTitle,
            status: record.status,
            route: '/audit/remediation/dashboard',
            description: `${record.measure}`,
            metrics: [
              { label: '问题编号', value: record.findingId },
              { label: '责任人', value: record.owner },
              { label: '期限', value: record.dueAt },
              { label: '幂等', value: result.duplicated ? '重复执行' : '首次写入' }
            ]
          }
        ],
        { refs, fallbackRoute: '/audit/remediation/dashboard' }
      );
      const timeline = timelineBlock('整改审批与执行轨迹', result.timeline, {
        refs,
        fallbackRoute: '/audit/remediation/dashboard'
      });
      const notice = noticeBlock(
        'info',
        result.duplicated
          ? `幂等键 ${idempotencyKey} 已处理过，返回既有整改记录 ${record.id}，未产生重复写入。`
          : `已按审批通过结果创建整改任务 ${record.id}（${record.findingId}），写入前端演示内存态并记录轨迹；刷新页面后复位。`,
        { refs, fallbackRoute: '/audit/remediation/dashboard' }
      );
      return makeResult([card, timeline, notice], refs);
    }
  }
];
