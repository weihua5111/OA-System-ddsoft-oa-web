// 20261127-chenweihua：问答演示静态种子（仿 partner demo/data）。
// 依赖：types/api/answer。被依赖：demo/store。
// 约束：ID 全字符串（与真实雪花同口径）；日期 'yyyy-MM-dd HH:mm:ss'；内容为已消毒 HTML。
import type {
  AnswerVO,
  CategoryVO,
  CommentVO,
  InviteVO,
  PointsAccountVO,
  PointsRecordVO,
  QuestionDetailVO,
  TagVO
} from '@/types/api/answer';

/** 演示数据内部行：在 VO 基础上补标签 id 与软删标记，出参前剥离 */
export interface DemoQuestion extends QuestionDetailVO {
  tagIds: string[];
  deleted?: boolean;
}

export interface DemoTables {
  categories: CategoryVO[];
  tags: TagVO[];
  questions: DemoQuestion[];
  answers: AnswerVO[];
  comments: CommentVO[];
  invites: InviteVO[];
  pointsAccount: PointsAccountVO;
  pointsRecords: PointsRecordVO[];
}

const T = (s: string) => `2026-11-${s}`;

export function buildSeed(meId: string, meName: string): DemoTables {
  const categories: CategoryVO[] = [
    { id: '11', name: '研发效能', sort: 1, status: '0' },
    { id: '12', name: '前端工程', sort: 2, status: '0' },
    { id: '13', name: '数据库', sort: 3, status: '0' },
    { id: '14', name: '后端架构', sort: 4, status: '0' },
    { id: '15', name: '运维部署', sort: 5, status: '0' },
    { id: '16', name: '质量保障', sort: 6, status: '0' },
    { id: '17', name: '产品设计', sort: 7, status: '1' }
  ];

  const tags: TagVO[] = [
    { id: '21', name: 'Spring Boot', useCount: 26 },
    { id: '22', name: '多租户', useCount: 14 },
    { id: '23', name: 'Vue3', useCount: 38 },
    { id: '24', name: '性能优化', useCount: 31 },
    { id: '25', name: 'PostgreSQL', useCount: 19 },
    { id: '26', name: '全文检索', useCount: 12 },
    { id: '27', name: 'Sa-Token', useCount: 9 },
    { id: '28', name: '积分账务', useCount: 7 },
    { id: '29', name: 'Nginx', useCount: 11 },
    { id: '30', name: '单元测试', useCount: 16 }
  ];

  const q = (
    row: Omit<
      DemoQuestion,
      | 'isTop'
      | 'isLiked'
      | 'isCollected'
      | 'collectCount'
      | 'bountyStatus'
      | 'acceptedAnswerId'
      | 'bountyDeadline'
      | 'bountyPoints'
      | 'attachments'
    > &
      Partial<DemoQuestion>
  ): DemoQuestion => ({
    isTop: '0',
    isLiked: false,
    isCollected: false,
    collectCount: 0,
    bountyPoints: 0,
    bountyStatus: 'none',
    bountyDeadline: null,
    acceptedAnswerId: null,
    attachments: [],
    ...row
  });

  const questions: DemoQuestion[] = [
    q({
      id: '10001',
      title: '如何优雅地在 Spring Boot 4 中做多租户数据隔离？',
      content:
        '<p>目前用 <strong>MyBatis-Plus 租户插件</strong> 做行级隔离，但发现两个坑：</p><ol><li>自定义 <code>@Insert</code> 不会自动补 tenant_id；</li><li>异步线程里租户上下文丢失，查到别的租户数据。</li></ol><p>想听下生产环境的完整方案，含越权兜底。</p>',
      categoryId: '11',
      categoryName: '研发效能',
      authorId: meId,
      authorName: meName,
      status: 'open',
      viewCount: 328,
      answerCount: 3,
      likeCount: 24,
      collectCount: 15,
      bountyPoints: 50,
      bountyStatus: 'active',
      bountyDeadline: '2026-12-05 23:59:59',
      tags: ['Spring Boot', '多租户'],
      tagIds: ['21', '22'],
      createTime: T('24 09:12:00'),
      isTop: '1'
    }),
    q({
      id: '10002',
      title: 'Vue3 大表格 5 万行如何稳定保持 60fps？',
      content:
        '<p>页面是虚拟滚动 + 固定列 + 行内编辑。数据量上来后滚动掉帧，编辑时整表重渲染。</p><p>已试过 <code>shallowRef</code>、<code>v-memo</code>，效果有限。求一套可落地的优化路径与度量方法。</p>',
      categoryId: '12',
      categoryName: '前端工程',
      authorId: '2002',
      authorName: '李架构',
      status: 'resolved',
      viewCount: 512,
      answerCount: 1,
      likeCount: 41,
      collectCount: 33,
      bountyPoints: 30,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-20 12:00:00',
      acceptedAnswerId: '20001',
      tags: ['Vue3', '性能优化'],
      tagIds: ['23', '24'],
      createTime: T('22 14:05:00')
    }),
    q({
      id: '10003',
      title: 'PostgreSQL 18 的 pg_trgm 中文检索为什么相似度恒为 0？',
      content:
        '<p><code>similarity(title, ?)</code> 对中文始终返回 0，英文正常。已经建了 GIN 索引。</p><p>怀疑是分词/编码问题，有没有不改 SQL 调用方签名的修法？</p>',
      categoryId: '13',
      categoryName: '数据库',
      authorId: meId,
      authorName: meName,
      status: 'open',
      viewCount: 187,
      answerCount: 1,
      likeCount: 12,
      collectCount: 9,
      tags: ['PostgreSQL', '全文检索'],
      tagIds: ['25', '26'],
      createTime: T('23 10:40:00')
    }),
    q({
      id: '10004',
      title: '生产环境 Sa-Token 多端登录冲突如何排查？',
      content: '<p>移动端登录后 PC 端被踢，日志只看到 token 失效，没有业务埋点。想梳理一套排查顺序。</p>',
      categoryId: '14',
      categoryName: '后端架构',
      authorId: '2003',
      authorName: '王稳健',
      status: 'closed',
      viewCount: 96,
      answerCount: 0,
      likeCount: 5,
      collectCount: 2,
      tags: ['Sa-Token'],
      tagIds: ['27'],
      createTime: T('20 16:20:00')
    }),
    q({
      id: '10005',
      title: '如何设计一个高可用积分账务系统？',
      content:
        '<p>现有积分直接改余额，出现过头像并发扣成负数、冻结积分重复解冻。</p><p>希望讨论：账户流水模型、冻结/解冻幂等、对账补偿三件事的最佳实践。</p>',
      categoryId: '14',
      categoryName: '后端架构',
      authorId: '2004',
      authorName: '赵账房',
      status: 'resolved',
      viewCount: 764,
      answerCount: 1,
      likeCount: 58,
      collectCount: 47,
      bountyPoints: 100,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-18 18:00:00',
      acceptedAnswerId: '20002',
      tags: ['积分账务'],
      tagIds: ['28'],
      createTime: T('19 11:00:00')
    }),
    q({
      id: '10006',
      title: 'Docker Compose 下 Nginx 502 排查清单？',
      content:
        '<p>本地 compose 起来后偶发 502，重启 Nginx 又能恢复。想整理一份从 DNS 解析到 upstream 超时的排查清单。</p>',
      categoryId: '15',
      categoryName: '运维部署',
      authorId: meId,
      authorName: meName,
      status: 'open',
      viewCount: 143,
      answerCount: 1,
      likeCount: 8,
      collectCount: 6,
      tags: ['Nginx'],
      tagIds: ['29'],
      createTime: T('25 08:30:00')
    }),
    q({
      id: '10007',
      title: '单元测试如何避免 Mock 与真实行为漂移？',
      content: '<p>仓储层改动后单测全绿，集成测试却挂了。想讨论单测边界与契约测试的组合方式。</p>',
      categoryId: '16',
      categoryName: '质量保障',
      authorId: '2005',
      authorName: '孙测试',
      status: 'open',
      viewCount: 221,
      answerCount: 2,
      likeCount: 17,
      collectCount: 21,
      tags: ['单元测试'],
      tagIds: ['30'],
      createTime: T('25 15:10:00')
    }),
    q({
      id: '10008',
      title: '企业知识库如何做权限分级与检索召回？',
      content: '<p>文档有公开、部门、项目三级可见性，检索结果还要按权限过滤。想听下索引与鉴权解耦的做法。</p>',
      categoryId: '17',
      categoryName: '产品设计',
      authorId: '2006',
      authorName: '周产品',
      status: 'open',
      viewCount: 88,
      answerCount: 0,
      likeCount: 4,
      collectCount: 3,
      tags: ['全文检索'],
      tagIds: ['26'],
      createTime: T('26 09:45:00')
    })
  ];

  const answers: AnswerVO[] = [
    {
      id: '20001',
      questionId: '10002',
      questionTitle: null,
      content:
        '<p>核心是<strong>把渲染成本从行数解耦</strong>：</p><ol><li>虚拟滚动只渲染可视区，行高必须固定；</li><li>行组件用 <code>shallowRef</code> + 局部响应式，编辑态放在独立 Map；</li><li>列固定用 transform 合成层，避免触发布局；</li><li>滚动期间暂停非关键计算，用 requestIdleCallback 回填。</li></ol><p>我们 8 万行稳定 58–60fps。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 36,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: T('22 18:20:00')
    },
    {
      id: '20002',
      questionId: '10005',
      questionTitle: null,
      content:
        '<p>三件套缺一不可：</p><ol><li><strong>账户+流水</strong>双表，余额只由流水推导，任何变更写一条幂等流水；</li><li>冻结是「可用→冻结」的原子 UPDATE，解冻带唯一业务号防双发；</li><li>每日对账任务重算余额，差异告警并自动补偿。</li></ol><p>余额允许短时负数，但必须在对账窗口内归零。</p>',
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 52,
      isAccepted: true,
      isLiked: true,
      attachments: [],
      createTime: T('19 20:10:00')
    },
    {
      id: '20003',
      questionId: '10001',
      questionTitle: null,
      content:
        '<p>自定义 SQL 的两条守则：</p><ul><li>INSERT 显式带 tenant_id，或交给数据库默认值；</li><li>异步任务用 <code>TransmittableThreadLocal</code> 透传租户上下文，线程池必须包装。</li></ul><p>再加一层 Mapper 拦截器做「无租户条件拒绝执行」兜底。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 19,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 11:30:00')
    },
    {
      id: '20004',
      questionId: '10001',
      questionTitle: null,
      content: '<p>补充一个易忽略点：定时任务扫描全租户时，要显式忽略租户插件，否则只会扫到当前租户。</p>',
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 9,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 15:02:00')
    },
    {
      id: '20005',
      questionId: '10001',
      questionTitle: null,
      content: '<p>我们把租户校验下沉到 Repository 层：所有查询强制拼 tenant_id，单测里用 ArchUnit 禁止绕过。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 6,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('25 09:18:00')
    },
    {
      id: '20006',
      questionId: '10003',
      questionTitle: null,
      content:
        '<p>pg_trgm 对中文按三元组切分，短标题命中率很低。可改为对标题生成相邻双字 gram，用 ILIKE 命中数排序，接口签名保持不变。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 14,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('23 16:45:00')
    },
    {
      id: '20007',
      questionId: '10006',
      questionTitle: null,
      content:
        '<p>从内到外排查：容器 DNS → upstream 解析是否缓存了旧 IP → keepalive 超时 → Nginx worker 连接数 → 后端健康检查。</p>',
      authorId: '2008',
      authorName: '吴运维',
      likeCount: 7,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('25 10:12:00')
    },
    {
      id: '20008',
      questionId: '10007',
      questionTitle: null,
      content: '<p>单测只验行为契约，仓储细节用 Testcontainers 做集成测试；接口层再加契约测试守住 DTO。</p>',
      authorId: '2005',
      authorName: '孙测试',
      likeCount: 11,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('25 17:30:00')
    },
    {
      id: '20009',
      questionId: '10007',
      questionTitle: null,
      content: '<p>给 Mock 加「严格桩」：未声明的调用直接失败，能提前暴露行为漂移。</p>',
      authorId: '2006',
      authorName: '周产品',
      likeCount: 5,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('26 08:05:00')
    },
    {
      id: '20010',
      questionId: '10004',
      questionTitle: null,
      content: '<p>该问题已关闭，历史回答仅作只读保留。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 2,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('20 18:00:00')
    }
  ];

  const comments: CommentVO[] = [
    {
      id: '30001',
      targetType: 'question',
      targetId: '10001',
      content: '异步透传这块有没有现成的线程池包装工具推荐？',
      authorId: '2007',
      authorName: '钱对账',
      replyToId: null,
      replyToName: null,
      createTime: T('24 12:00:00')
    },
    {
      id: '30002',
      targetType: 'question',
      targetId: '10001',
      content: 'TransmittableThreadLocal + TtlExecutors，注意优雅停机时清理。',
      authorId: '2003',
      authorName: '王稳健',
      replyToId: '30001',
      replyToName: '钱对账',
      createTime: T('24 12:20:00')
    },
    {
      id: '30003',
      targetType: 'question',
      targetId: '10001',
      content: '置顶收藏了，正在做同款改造。',
      authorId: meId,
      authorName: meName,
      replyToId: null,
      replyToName: null,
      createTime: T('25 09:30:00')
    },
    {
      id: '30004',
      targetType: 'answer',
      targetId: '20001',
      content: '固定行高这条太关键了，动态行高直接放弃虚拟滚动。',
      authorId: '2005',
      authorName: '孙测试',
      replyToId: null,
      replyToName: null,
      createTime: T('22 19:10:00')
    },
    {
      id: '30005',
      targetType: 'question',
      targetId: '10005',
      content: '对账窗口建议放在凌晨低峰，避免与结算并发。',
      authorId: '2008',
      authorName: '吴运维',
      replyToId: null,
      replyToName: null,
      createTime: T('20 08:15:00')
    },
    {
      id: '30006',
      targetType: 'question',
      targetId: '10003',
      content: '双字 gram 方案已试用，中文命中率明显提升。',
      authorId: '2002',
      authorName: '李架构',
      replyToId: null,
      replyToName: null,
      createTime: T('24 09:00:00')
    },
    {
      id: '30007',
      targetType: 'question',
      targetId: '10006',
      content: '我们最后是 upstream keepalive 太短导致的，调大后稳定。',
      authorId: '2003',
      authorName: '王稳健',
      replyToId: null,
      replyToName: null,
      createTime: T('25 13:40:00')
    },
    {
      id: '30008',
      targetType: 'question',
      targetId: '10007',
      content: '契约测试 +1，DTO 改动能第一时间发现。',
      authorId: meId,
      authorName: meName,
      replyToId: null,
      replyToName: null,
      createTime: T('26 09:00:00')
    }
  ];

  const invites: InviteVO[] = [
    {
      id: '40001',
      questionId: '10001',
      questionTitle: '如何优雅地在 Spring Boot 4 中做多租户数据隔离？',
      inviterName: '李架构',
      status: 'pending',
      createTime: T('24 10:00:00')
    },
    {
      id: '40002',
      questionId: '10005',
      questionTitle: '如何设计一个高可用积分账务系统？',
      inviterName: '赵账房',
      status: 'answered',
      createTime: T('19 12:00:00')
    },
    {
      id: '40003',
      questionId: '10007',
      questionTitle: '单元测试如何避免 Mock 与真实行为漂移？',
      inviterName: '孙测试',
      status: 'pending',
      createTime: T('25 16:00:00')
    }
  ];

  const pointsRecords: PointsRecordVO[] = [
    {
      id: '50001',
      userId: meId,
      bizType: 'QA_ASK',
      bizTypeName: '发布提问',
      refId: '10006',
      delta: 2,
      beforePoints: 1218,
      afterPoints: 1220,
      remark: '发布提问',
      createTime: T('25 08:30:00')
    },
    {
      id: '50002',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20005',
      delta: 5,
      beforePoints: 1220,
      afterPoints: 1225,
      remark: '发布回答 qid=10001',
      createTime: T('25 09:18:00')
    },
    {
      id: '50003',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏冻结',
      refId: '10001',
      delta: -50,
      beforePoints: 1275,
      afterPoints: 1225,
      remark: '设置悬赏',
      createTime: T('24 09:15:00')
    },
    {
      id: '50004',
      userId: meId,
      bizType: 'CHECKIN',
      bizTypeName: '每日签到',
      refId: null,
      delta: 5,
      beforePoints: 1213,
      afterPoints: 1218,
      remark: '签到奖励',
      createTime: T('25 08:00:00')
    },
    {
      id: '50005',
      userId: meId,
      bizType: 'QA_ACCEPTED',
      bizTypeName: '回答被采纳',
      refId: '20003',
      delta: 10,
      beforePoints: 1203,
      afterPoints: 1213,
      remark: '回答被采纳',
      createTime: T('23 18:30:00')
    },
    {
      id: '50006',
      userId: meId,
      bizType: 'ADMIN_ADJUST',
      bizTypeName: '管理员调整',
      refId: null,
      delta: 3,
      beforePoints: 1200,
      afterPoints: 1203,
      remark: '优质内容奖励',
      createTime: T('22 10:00:00')
    }
  ];

  return {
    categories,
    tags,
    questions,
    answers,
    comments,
    invites,
    pointsAccount: { totalPoints: 1280, frozenPoints: 50, availablePoints: 1230 },
    pointsRecords
  };
}
