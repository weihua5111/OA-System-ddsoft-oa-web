// 20261127-chenweihua：问答演示静态种子（仿 partner demo/data）。
// 依赖：types/api/answer。被依赖：demo/store。
// 约束：ID 全字符串（与真实雪花同口径）；日期 'yyyy-MM-dd HH:mm:ss'；内容为已消毒 HTML。
// 数据规模：10 分类 / 34 标签 / 30 问题 / 39 回答 / 30 评论 / 12 邀请 / 22 条积分流水；
// answerCount 与回答种子逐题对齐，resolved 必有 acceptedAnswerId，active 悬赏合计 = 账户冻结额。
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
    { id: '17', name: '产品设计', sort: 7, status: '1' },
    { id: '18', name: 'AI 应用', sort: 8, status: '0' },
    { id: '19', name: '移动端', sort: 9, status: '0' },
    { id: '20', name: '安全合规', sort: 10, status: '0' }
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
    { id: '30', name: '单元测试', useCount: 16 },
    { id: '31', name: 'Kubernetes', useCount: 18 },
    { id: '32', name: 'Nacos', useCount: 6 },
    { id: '33', name: 'MyBatis-Plus', useCount: 22 },
    { id: '34', name: '唯一索引', useCount: 8 },
    { id: '35', name: 'RAG', useCount: 27 },
    { id: '36', name: '向量检索', useCount: 15 },
    { id: '37', name: '虚拟线程', useCount: 13 },
    { id: '38', name: '限流', useCount: 10 },
    { id: '39', name: 'Playwright', useCount: 9 },
    { id: '40', name: '企业微信', useCount: 12 },
    { id: '41', name: '分区表', useCount: 7 },
    { id: '42', name: '灰度发布', useCount: 11 },
    { id: '43', name: '幂等', useCount: 14 },
    { id: '44', name: '研发效能', useCount: 21 },
    { id: '45', name: 'H5', useCount: 16 },
    { id: '46', name: '移动适配', useCount: 8 },
    { id: '47', name: '安全审计', useCount: 19 },
    { id: '48', name: '知识库', useCount: 24 },
    { id: '49', name: '前端监控', useCount: 9 },
    { id: '50', name: '分库分表', useCount: 6 },
    { id: '51', name: 'Docker', useCount: 20 },
    { id: '52', name: '事务', useCount: 18 },
    { id: '53', name: 'SLA', useCount: 5 },
    { id: '54', name: '权限', useCount: 17 }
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
      createTime: T('22 14:05:00'),
      isCollected: true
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
      answerCount: 1,
      likeCount: 5,
      collectCount: 2,
      bountyPoints: 20,
      bountyStatus: 'refunded',
      bountyDeadline: '2026-11-22 18:00:00',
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
      createTime: T('19 11:00:00'),
      isCollected: true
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
    }),
    q({
      id: '10009',
      title: 'Nacos 2.3 在 K8s 下频繁选主漂移怎么定位？',
      content:
        '<p>三节点 StatefulSet 部署，最近频繁出现 leader 切换，业务侧表现为配置短暂不可读。已排查网络抖动与 GC，无明确结论。</p><p>想确认：Raft 日志、集群地址、就绪探针三处最容易踩的坑分别是什么？</p>',
      categoryId: '15',
      categoryName: '运维部署',
      authorId: '2008',
      authorName: '吴运维',
      status: 'open',
      viewCount: 176,
      answerCount: 2,
      likeCount: 9,
      collectCount: 7,
      tags: ['Kubernetes', 'Nacos'],
      tagIds: ['31', '32'],
      createTime: T('27 09:10:00')
    }),
    q({
      id: '10010',
      title: 'MyBatis-Plus 逻辑删除与唯一索引冲突如何设计？',
      content:
        '<p>表上有逻辑删除列，业务唯一键仍然要求唯一。直接建唯一索引后，删除再新建会撞历史行。</p><p>目前想到的方案：唯一索引带 del_flag、改成删除时改写业务键、或用部分唯一索引。各方案的代价是什么？</p>',
      categoryId: '13',
      categoryName: '数据库',
      authorId: '2010',
      authorName: '冯数据',
      status: 'resolved',
      viewCount: 402,
      answerCount: 2,
      likeCount: 27,
      collectCount: 19,
      acceptedAnswerId: '20013',
      tags: ['MyBatis-Plus', '唯一索引', 'PostgreSQL'],
      tagIds: ['33', '34', '25'],
      createTime: '2026-10-31 15:20:00'
    }),
    q({
      id: '10011',
      title: '大模型 RAG 知识库召回率低，chunk 策略怎么调？',
      content:
        '<p>内部知识库约 3 万篇文档，当前按 512 token 固定切分，Top5 召回率只有 58%。表格与标题层级经常被切断。</p><p>希望讨论：结构感知切分、父子块、混合检索与重排的落地顺序。</p>',
      categoryId: '18',
      categoryName: 'AI 应用',
      authorId: '2006',
      authorName: '周产品',
      status: 'open',
      viewCount: 986,
      answerCount: 1,
      likeCount: 63,
      collectCount: 58,
      bountyPoints: 80,
      bountyStatus: 'active',
      bountyDeadline: '2026-12-08 23:59:59',
      tags: ['RAG', '向量检索'],
      tagIds: ['35', '36'],
      createTime: T('26 16:40:00'),
      isCollected: true
    }),
    q({
      id: '10012',
      title: 'Spring Boot 4 虚拟线程下 ThreadLocal 失效怎么办？',
      content:
        '<p>开启虚拟线程后，原有基于 ThreadLocal 的租户上下文与链路追踪偶发丢失。线程池包装方案在虚拟线程下不适用。</p><p>想了解 ScopedValue 的迁移路径与 Spring 生态兼容性。</p>',
      categoryId: '11',
      categoryName: '研发效能',
      authorId: '2003',
      authorName: '王稳健',
      status: 'resolved',
      viewCount: 355,
      answerCount: 2,
      likeCount: 31,
      collectCount: 23,
      bountyPoints: 40,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-15 12:00:00',
      acceptedAnswerId: '20016',
      tags: ['Spring Boot', '虚拟线程'],
      tagIds: ['21', '37'],
      createTime: T('12 10:05:00')
    }),
    q({
      id: '10013',
      title: 'Vue3 + Vite 首屏 3.2s，如何定位到具体模块？',
      content:
        '<p>生产首屏 LCP 3.2s，`vite build` 产物 2.1MB。已经拆了路由，但首屏仍加载了图表库和富文本编辑器。</p><p>想听一套从 bundle 分析到运行时加载顺序的定位方法。</p>',
      categoryId: '12',
      categoryName: '前端工程',
      authorId: '2002',
      authorName: '李架构',
      status: 'resolved',
      viewCount: 611,
      answerCount: 2,
      likeCount: 44,
      collectCount: 39,
      bountyPoints: 40,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-18 12:00:00',
      acceptedAnswerId: '20018',
      tags: ['Vue3', '性能优化'],
      tagIds: ['23', '24'],
      createTime: T('11 14:30:00')
    }),
    q({
      id: '10014',
      title: '多租户 SaaS 的租户级限流怎么做？',
      content:
        '<p>网关层做了全局 QPS 限流，但大租户仍然能挤占小租户配额。希望按租户维度做令牌桶，并支持临时提额。</p><p>分布式限流的存储选型与降级策略也想听听。</p>',
      categoryId: '14',
      categoryName: '后端架构',
      authorId: '2007',
      authorName: '钱对账',
      status: 'open',
      viewCount: 268,
      answerCount: 2,
      likeCount: 15,
      collectCount: 12,
      tags: ['多租户', '限流'],
      tagIds: ['22', '38'],
      createTime: T('24 16:15:00')
    }),
    q({
      id: '10015',
      title: 'Playwright 用例在 CI 上偶发超时，如何稳定？',
      content:
        '<p>本地稳定，GitLab Runner 上约 8% 用例超时。已加 `waitForLoadState`，仍有偶发。</p><p>想从网络、动画、并行度、重试四个方向收敛。</p>',
      categoryId: '16',
      categoryName: '质量保障',
      authorId: '2005',
      authorName: '孙测试',
      status: 'open',
      viewCount: 194,
      answerCount: 2,
      likeCount: 12,
      collectCount: 10,
      tags: ['Playwright', '单元测试'],
      tagIds: ['39', '30'],
      createTime: T('23 11:25:00')
    }),
    q({
      id: '10016',
      title: '企业微信侧边栏 H5 的登录态如何与 PC 打通？',
      content:
        '<p>企微侧边栏打开 H5 后拿不到主系统会话，用户需要重复登录。希望在不降低安全性的前提下实现免登。</p><p>OAuth 静默授权、临时票据、跨端 token 三种方案的取舍？</p>',
      categoryId: '12',
      categoryName: '前端工程',
      authorId: '2009',
      authorName: '郑前端',
      status: 'open',
      viewCount: 233,
      answerCount: 1,
      likeCount: 14,
      collectCount: 11,
      tags: ['企业微信', 'Sa-Token'],
      tagIds: ['40', '27'],
      createTime: T('21 09:55:00'),
      isCollected: true
    }),
    q({
      id: '10017',
      title: 'PostgreSQL 分区表 + 逻辑删除的索引怎么建？',
      content:
        '<p>审计日志按月分区，同时有 del_flag。查询条件经常带租户与时间范围。</p><p>分区键、局部索引与全局索引怎么取舍？逻辑删除列要不要进索引？</p>',
      categoryId: '13',
      categoryName: '数据库',
      authorId: '2010',
      authorName: '冯数据',
      status: 'open',
      viewCount: 158,
      answerCount: 1,
      likeCount: 7,
      collectCount: 5,
      tags: ['PostgreSQL', '分区表'],
      tagIds: ['25', '41'],
      createTime: T('22 10:35:00')
    }),
    q({
      id: '10018',
      title: 'Nginx 灰度发布如何按用户 ID 稳定分流？',
      content:
        '<p>希望 10% 用户命中新版本，且同一用户多次访问保持一致。当前用 `split_clients` 按 IP，但移动网络切换后漂移。</p><p>想改为基于用户 ID 的稳定哈希。</p>',
      categoryId: '15',
      categoryName: '运维部署',
      authorId: '2008',
      authorName: '吴运维',
      status: 'resolved',
      viewCount: 287,
      answerCount: 1,
      likeCount: 18,
      collectCount: 16,
      acceptedAnswerId: '20026',
      tags: ['Nginx', '灰度发布'],
      tagIds: ['29', '42'],
      createTime: T('18 15:45:00')
    }),
    q({
      id: '10019',
      title: '接口幂等键应该由前端生成还是后端生成？',
      content:
        '<p>支付与工单创建都要求幂等。争论点：前端生成 UUID 可能被伪造或复用，后端生成又需要两次请求。</p><p>希望给出企业级落地口径与失败重试的处理方式。</p>',
      categoryId: '14',
      categoryName: '后端架构',
      authorId: '2003',
      authorName: '王稳健',
      status: 'resolved',
      viewCount: 522,
      answerCount: 2,
      likeCount: 37,
      collectCount: 28,
      acceptedAnswerId: '20027',
      tags: ['幂等', 'Spring Boot'],
      tagIds: ['43', '21'],
      createTime: T('17 09:20:00')
    }),
    q({
      id: '10020',
      title: '研发效能看板应该盯哪几个先行指标？',
      content:
        '<p>现在的看板只有需求交付数与缺陷数，滞后性太强。想知道哪些指标能提前反映交付风险，又不至于诱导刷数。</p>',
      categoryId: '11',
      categoryName: '研发效能',
      authorId: '2005',
      authorName: '孙测试',
      status: 'open',
      viewCount: 74,
      answerCount: 0,
      likeCount: 3,
      collectCount: 2,
      tags: ['研发效能'],
      tagIds: ['44'],
      createTime: T('27 08:40:00')
    }),
    q({
      id: '10021',
      title: '移动端 H5 键盘弹起遮挡输入框怎么彻底解决？',
      content:
        '<p>iOS Safari 与安卓企微内置浏览器表现不一致：键盘弹起后输入框被遮，滚动后位置又错。</p><p>希望有一套不依赖具体机型的通用处理。</p>',
      categoryId: '19',
      categoryName: '移动端',
      authorId: '2012',
      authorName: '韩移动',
      status: 'open',
      viewCount: 346,
      answerCount: 2,
      likeCount: 21,
      collectCount: 18,
      tags: ['H5', '移动适配'],
      tagIds: ['45', '46'],
      createTime: T('24 11:05:00')
    }),
    q({
      id: '10022',
      title: '安全审计发现 JWT 可被重放，最小修复方案？',
      content:
        '<p>审计报告指出：JWT 未绑定设备、无 jti、过期时间 7 天，截获后可在有效期内重放。</p><p>在不重构登录体系的前提下，最小修复组合是什么？</p>',
      categoryId: '20',
      categoryName: '安全合规',
      authorId: '2011',
      authorName: '陈安全',
      status: 'resolved',
      viewCount: 738,
      answerCount: 2,
      likeCount: 49,
      collectCount: 41,
      bountyPoints: 60,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-16 12:00:00',
      acceptedAnswerId: '20031',
      tags: ['安全审计', 'Sa-Token'],
      tagIds: ['47', '27'],
      createTime: T('10 10:40:00'),
      isCollected: true
    }),
    q({
      id: '10023',
      title: '知识库文档如何做版本化与过期提醒？',
      content:
        '<p>文档更新频繁，旧版本仍被检索命中。希望支持版本对比、过期标记与负责人提醒。</p><p>数据模型与检索索引如何设计？</p>',
      categoryId: '17',
      categoryName: '产品设计',
      authorId: '2006',
      authorName: '周产品',
      status: 'open',
      viewCount: 61,
      answerCount: 0,
      likeCount: 2,
      collectCount: 1,
      tags: ['知识库'],
      tagIds: ['48'],
      createTime: T('27 10:05:00')
    }),
    q({
      id: '10024',
      title: '前端错误监控上报量太大，如何采样与降噪？',
      content:
        '<p>上线后每天 200 万条错误上报，重复堆栈与第三方脚本噪声占了大头。</p><p>希望在不漏掉关键错误的前提下降低 70% 上报量。</p>',
      categoryId: '12',
      categoryName: '前端工程',
      authorId: meId,
      authorName: meName,
      status: 'open',
      viewCount: 419,
      answerCount: 1,
      likeCount: 26,
      collectCount: 22,
      bountyPoints: 20,
      bountyStatus: 'active',
      bountyDeadline: '2026-12-03 23:59:59',
      tags: ['性能优化', '前端监控'],
      tagIds: ['24', '49'],
      createTime: T('26 14:20:00')
    }),
    q({
      id: '10025',
      title: '跨库分页查询怎样保证一致性？',
      content:
        '<p>订单与明细分库后，列表需要按订单维度分页并聚合明细。当前先查订单再批量查明细，偶发总数与行数不一致。</p>',
      categoryId: '13',
      categoryName: '数据库',
      authorId: '2010',
      authorName: '冯数据',
      status: 'closed',
      viewCount: 132,
      answerCount: 1,
      likeCount: 6,
      collectCount: 4,
      bountyPoints: 50,
      bountyStatus: 'refunded',
      bountyDeadline: '2026-11-19 12:00:00',
      tags: ['PostgreSQL', '分库分表'],
      tagIds: ['25', '50'],
      createTime: T('13 09:30:00')
    }),
    q({
      id: '10026',
      title: '团队 Code Review 如何避免形式化？',
      content:
        '<p>现在 Review 基本只回「LGTM」，真正的设计问题评审后才发现。</p><p>希望从清单、分工、时效三方面建立可执行的机制。</p>',
      categoryId: '11',
      categoryName: '研发效能',
      authorId: '2002',
      authorName: '李架构',
      status: 'resolved',
      viewCount: 398,
      answerCount: 2,
      likeCount: 29,
      collectCount: 25,
      bountyPoints: 30,
      bountyStatus: 'settled',
      bountyDeadline: '2026-11-21 12:00:00',
      acceptedAnswerId: '20035',
      tags: ['研发效能', '单元测试'],
      tagIds: ['44', '30'],
      createTime: T('15 16:10:00')
    }),
    q({
      id: '10027',
      title: 'Docker 镜像 1.8G 如何瘦身到 300M？',
      content: '<p>Spring Boot 镜像基于完整 JDK，构建缓存与依赖全打进最终层。目标 300M 以内且保留健康检查。</p>',
      categoryId: '15',
      categoryName: '运维部署',
      authorId: '2008',
      authorName: '吴运维',
      status: 'open',
      viewCount: 205,
      answerCount: 1,
      likeCount: 11,
      collectCount: 8,
      tags: ['Docker'],
      tagIds: ['51'],
      createTime: T('25 14:55:00')
    }),
    q({
      id: '10028',
      title: 'Spring Event 事务提交前发送导致消费丢失？',
      content:
        '<p>订单创建后发领域事件，消费者偶发查不到订单。怀疑事件在事务提交前被消费。</p><p>想确认 `@TransactionalEventListener` 的正确用法与补偿口径。</p>',
      categoryId: '11',
      categoryName: '研发效能',
      authorId: '2003',
      authorName: '王稳健',
      status: 'resolved',
      viewCount: 312,
      answerCount: 1,
      likeCount: 23,
      collectCount: 17,
      acceptedAnswerId: '20038',
      tags: ['Spring Boot', '事务'],
      tagIds: ['21', '52'],
      createTime: T('14 13:25:00')
    }),
    q({
      id: '10029',
      title: '如何设计可观测的工单 SLA 计时？',
      content:
        '<p>工单有响应与解决两个 SLA，跨节假日、跨时区，还要支持暂停与重开。</p><p>希望计时可审计、可回放，并与告警联动。</p>',
      categoryId: '14',
      categoryName: '后端架构',
      authorId: '2004',
      authorName: '赵账房',
      status: 'open',
      viewCount: 55,
      answerCount: 0,
      likeCount: 1,
      collectCount: 1,
      tags: ['SLA'],
      tagIds: ['53'],
      createTime: T('27 09:35:00')
    }),
    q({
      id: '10030',
      title: '前端权限按钮闪烁怎么消除？',
      content: '<p>权限数据异步加载，页面先渲染按钮再根据权限隐藏，出现明显闪烁。刷新与路由切换时都复现。</p>',
      categoryId: '12',
      categoryName: '前端工程',
      authorId: '2009',
      authorName: '郑前端',
      status: 'open',
      viewCount: 167,
      answerCount: 1,
      likeCount: 10,
      collectCount: 9,
      tags: ['Vue3', '权限'],
      tagIds: ['23', '54'],
      createTime: T('26 11:50:00'),
      isCollected: true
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
      attachments: [
        {
          id: 'a20007',
          fileName: 'nginx-upstream-module.pdf',
          fileHref: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html'
        }
      ],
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
    },
    {
      id: '20011',
      questionId: '10009',
      questionTitle: null,
      content:
        '<p>先看 Raft 日志是否出现 snapshot 追赶，再确认三个 Pod 的集群地址是否都写成了 Service 域名。最常见的坑是就绪探针过早通过，Pod 尚未重放完日志就接流量。</p><p>建议把探针改为调用 Nacos 的 health 端点，并加大 initialDelay。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 13,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('27 09:42:00')
    },
    {
      id: '20012',
      questionId: '10009',
      questionTitle: null,
      content:
        '<p>补充：检查 StatefulSet 的 <code>publishNotReadyAddresses</code> 与 PVC 亲和性。跨可用区磁盘延迟抖动也会触发选主。</p>',
      authorId: '2008',
      authorName: '吴运维',
      likeCount: 6,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('27 10:05:00')
    },
    {
      id: '20013',
      questionId: '10010',
      questionTitle: null,
      content:
        "<p>推荐「部分唯一索引 + 删除时改写业务键」的组合：</p><ul><li><code>CREATE UNIQUE INDEX ... ON t(key) WHERE del_flag = '0'</code> 保证活跃行唯一；</li><li>逻辑删除时把 key 追加 <code>#deleted-{id}</code>，避免与历史行冲突；</li><li>查询只走活跃索引，历史行不进唯一约束。</li></ul><p>代价是删除语句要带业务改写，适合删除频率低的配置类表。</p>",
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 22,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: '2026-10-31 18:15:00'
    },
    {
      id: '20014',
      questionId: '10010',
      questionTitle: null,
      content: '<p>如果删除频率高，建议不要复用业务键，直接让业务生成新的稳定编码，历史行只保留原编码。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 8,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('01 09:10:00')
    },
    {
      id: '20015',
      questionId: '10011',
      questionTitle: null,
      content:
        '<p>顺序建议：结构感知切分 → 父子块 → 混合检索（BM25+向量）→ 重排。</p><p>先用标题路径补齐每个 chunk 的上下文，再把表格单独成块并在父块保留摘要；最后用 30 条真实问题做离线评测，别先上复杂模型。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 41,
      isAccepted: false,
      isLiked: false,
      attachments: [
        {
          id: 'a20015',
          fileName: 'pgvector-retrieval-guide.pdf',
          fileHref: 'https://www.postgresql.org/docs/18/pgtrgm.html'
        }
      ],
      createTime: T('26 17:20:00')
    },
    {
      id: '20016',
      questionId: '10012',
      questionTitle: null,
      content:
        '<p>虚拟线程没有稳定的 ThreadLocal 生命周期，必须把上下文改为显式参数或 ScopedValue。Spring Boot 4 已支持在虚拟线程下传播可观测上下文，但业务租户仍建议显式传。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 26,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: T('12 13:40:00')
    },
    {
      id: '20017',
      questionId: '10012',
      questionTitle: null,
      content:
        '<p>过渡期可以用 <code>InheritableThreadLocal</code> + 虚拟线程工厂包装，但不要依赖它做安全边界，只做日志追踪。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 12,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('12 15:10:00')
    },
    {
      id: '20018',
      questionId: '10013',
      questionTitle: null,
      content:
        '<p>三步定位：</p><ol><li><code>vite-bundle-visualizer</code> 看首屏 chunk 组成；</li><li>Performance 面板看 LCP 前的主线程长任务；</li><li>Network 面板确认是否有非首屏模块被预加载。</li></ol><p>图表库与富文本编辑器改为 <code>defineAsyncComponent</code> + 交互时加载，可去掉 800KB 左右。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 33,
      isAccepted: true,
      isLiked: true,
      attachments: [],
      createTime: T('11 17:05:00')
    },
    {
      id: '20019',
      questionId: '10013',
      questionTitle: null,
      content: '<p>别忽略字体与图标：按需引入图标、字体子集化后，首屏还能再省 200–300ms。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 18,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('12 09:30:00')
    },
    {
      id: '20020',
      questionId: '10014',
      questionTitle: null,
      content:
        '<p>网关按 tenantId 维度做令牌桶，Redis + Lua 保证原子性；租户配置里存 QPS 与突发容量，临时提额写带过期时间的覆盖值。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 10,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 17:00:00')
    },
    {
      id: '20021',
      questionId: '10014',
      questionTitle: null,
      content: '<p>降级别忘：Redis 不可用时回退本地令牌桶，宁可粗粒度也不能把全部请求放行。</p>',
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 7,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 18:20:00')
    },
    {
      id: '20022',
      questionId: '10015',
      questionTitle: null,
      content:
        '<p>先关动画与视频自动播放，再固定 viewport 与 locale；CI 并发降到 2，失败自动重试一次并保留 trace。</p>',
      authorId: '2005',
      authorName: '孙测试',
      likeCount: 9,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('23 13:10:00')
    },
    {
      id: '20023',
      questionId: '10015',
      questionTitle: null,
      content: '<p>把「等待网络空闲」改成等待业务就绪信号，超时问题会少一大半。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 6,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('23 14:25:00')
    },
    {
      id: '20024',
      questionId: '10016',
      questionTitle: null,
      content:
        '<p>推荐 OAuth 静默授权换一次性票据，再由后端换主系统 token；票据 60 秒过期且只能用一次。不要直接把主 token 放进 URL。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 16,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('21 11:20:00')
    },
    {
      id: '20025',
      questionId: '10017',
      questionTitle: null,
      content:
        '<p>分区表上唯一索引必须包含分区键；普通查询索引用 (tenant_id, created_at) 局部索引。del_flag 放在索引尾部即可，避免把删除比例写进前导列。</p>',
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 8,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('22 12:05:00')
    },
    {
      id: '20026',
      questionId: '10018',
      questionTitle: null,
      content:
        '<p>用 <code>map $cookie_uid $bucket { default 0; ~^[0-9] 1; }</code> 这类稳定哈希，或直接 <code>hash $http_x_user_id consistent;</code> 配 upstream。关键是分流键必须稳定且服务端可校验。</p>',
      authorId: '2008',
      authorName: '吴运维',
      likeCount: 15,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: T('18 17:10:00')
    },
    {
      id: '20027',
      questionId: '10019',
      questionTitle: null,
      content:
        '<p>企业级口径：幂等键由<strong>客户端生成、服务端校验并落唯一表</strong>。前端用业务维度拼装（如订单号+操作类型），后端以唯一索引兜底并发，重复请求返回首次结果。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 28,
      isAccepted: true,
      isLiked: true,
      attachments: [],
      createTime: T('17 13:30:00')
    },
    {
      id: '20028',
      questionId: '10019',
      questionTitle: null,
      content: '<p>注意失败重试要复用同一个幂等键，不能每次重试重新生成。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 11,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('17 14:05:00')
    },
    {
      id: '20029',
      questionId: '10021',
      questionTitle: null,
      content:
        "<p>监听 <code>visualViewport.resize</code>，用键盘高度设置容器 padding-bottom；滚动用 <code>scrollIntoView({ block: 'center' })</code>，不要用 fixed 定位硬顶。</p>",
      authorId: meId,
      authorName: meName,
      likeCount: 19,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 13:15:00')
    },
    {
      id: '20030',
      questionId: '10021',
      questionTitle: null,
      content: '<p>安卓企微里还要处理返回键收起键盘后的 viewport 不同步，建议加 100ms 延迟重算。</p>',
      authorId: '2012',
      authorName: '韩移动',
      likeCount: 8,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('24 14:40:00')
    },
    {
      id: '20031',
      questionId: '10022',
      questionTitle: null,
      content:
        '<p>最小修复四件套：</p><ol><li>JWT 增加 <code>jti</code> 与设备指纹；</li><li>过期时间压到 30 分钟，配刷新令牌；</li><li>服务端维护 jti 黑名单/一次性使用；</li><li>敏感操作二次校验。</li></ol><p>先做 1+2 就能显著降低重放窗口。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 39,
      isAccepted: true,
      isLiked: false,
      attachments: [
        {
          id: 'a20031',
          fileName: 'OWASP-JWT-Cheat-Sheet.pdf',
          fileHref: 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html'
        }
      ],
      createTime: T('10 14:20:00')
    },
    {
      id: '20032',
      questionId: '10022',
      questionTitle: null,
      content: '<p>别忘了审计日志里记录 jti 与设备指纹，否则事后无法定位重放来源。</p>',
      authorId: '2008',
      authorName: '吴运维',
      likeCount: 13,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('10 16:00:00')
    },
    {
      id: '20033',
      questionId: '10024',
      questionTitle: null,
      content:
        '<p>按「错误指纹」聚合，同指纹每小时只报一条计数；第三方脚本错误直接过滤；采样只对非关键路径生效，支付与登录全量保留。</p>',
      authorId: '2002',
      authorName: '李架构',
      likeCount: 21,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('26 15:10:00')
    },
    {
      id: '20034',
      questionId: '10025',
      questionTitle: null,
      content: '<p>先按订单主表分页拿稳定 ID 集，再回查明细；总数与行数不一致时以主表为准并记录补偿任务。</p>',
      authorId: '2007',
      authorName: '钱对账',
      likeCount: 5,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('13 11:45:00')
    },
    {
      id: '20035',
      questionId: '10026',
      questionTitle: null,
      content:
        '<p>把 Review 拆成三层：规范检查交给工具，设计评审只看接口与数据流，业务逻辑由领域负责人看。每层设 30 分钟时效，超时升级。</p>',
      authorId: '2005',
      authorName: '孙测试',
      likeCount: 24,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: T('15 18:20:00')
    },
    {
      id: '20036',
      questionId: '10026',
      questionTitle: null,
      content: '<p>再加一条：Review 意见必须带「可执行修改建议」，否则视为无效评论。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 9,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('16 09:05:00')
    },
    {
      id: '20037',
      questionId: '10027',
      questionTitle: null,
      content:
        '<p>多阶段构建 + JRE 基础镜像 + 分层缓存，通常能到 250M 左右：</p><pre><code>FROM eclipse-temurin:25-jre AS runtime\nCOPY --from=build /app/build/libs/app.jar /app.jar</code></pre>',
      authorId: '2008',
      authorName: '吴运维',
      likeCount: 14,
      isAccepted: false,
      isLiked: false,
      attachments: [
        {
          id: 'a20037',
          fileName: 'docker-multistage-build.pdf',
          fileHref: 'https://docs.docker.com/build/building/multi-stage/'
        }
      ],
      createTime: T('25 16:40:00')
    },
    {
      id: '20038',
      questionId: '10028',
      questionTitle: null,
      content:
        '<p>用 <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code>，消费失败进重试表；不要用普通 <code>@EventListener</code>，它会在事务提交前触发。</p>',
      authorId: '2003',
      authorName: '王稳健',
      likeCount: 20,
      isAccepted: true,
      isLiked: false,
      attachments: [],
      createTime: T('14 15:10:00')
    },
    {
      id: '20039',
      questionId: '10030',
      questionTitle: null,
      content:
        '<p>路由守卫里先等待权限加载完成再渲染页面；按钮用 <code>v-if</code> 而非事后隐藏，必要时加骨架占位。</p>',
      authorId: meId,
      authorName: meName,
      likeCount: 12,
      isAccepted: false,
      isLiked: false,
      attachments: [],
      createTime: T('26 13:20:00')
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
    },
    {
      id: '30009',
      targetType: 'question',
      targetId: '10009',
      content: '我们当时是 etcd 与 Nacos 混部导致磁盘 IO 抖动，供参考。',
      authorId: '2008',
      authorName: '吴运维',
      replyToId: null,
      replyToName: null,
      createTime: T('27 10:20:00')
    },
    {
      id: '30010',
      targetType: 'answer',
      targetId: '20011',
      content: 'health 端点 + initialDelay 这条已照做，选主频率明显下降。',
      authorId: '2008',
      authorName: '吴运维',
      replyToId: null,
      replyToName: null,
      createTime: T('27 10:35:00')
    },
    {
      id: '30011',
      targetType: 'question',
      targetId: '10010',
      content: '部分唯一索引在 PostgreSQL 上是真香，删除改写成本也能接受。',
      authorId: meId,
      authorName: meName,
      replyToId: null,
      replyToName: null,
      createTime: T('01 10:00:00')
    },
    {
      id: '30012',
      targetType: 'answer',
      targetId: '20013',
      content: '历史数据迁移时注意先清重，否则索引建不上。',
      authorId: '2010',
      authorName: '冯数据',
      replyToId: null,
      replyToName: null,
      createTime: '2026-10-31 19:30:00'
    },
    {
      id: '30013',
      targetType: 'question',
      targetId: '10011',
      content: '父子块 + 重排是我们最后有效的组合，固定 512 确实不行。',
      authorId: '2006',
      authorName: '周产品',
      replyToId: null,
      replyToName: null,
      createTime: T('26 18:05:00')
    },
    {
      id: '30014',
      targetType: 'answer',
      targetId: '20015',
      content: '离线评测集太重要了，没有它调参就是盲猜。',
      authorId: '2002',
      authorName: '李架构',
      replyToId: null,
      replyToName: null,
      createTime: T('26 18:30:00')
    },
    {
      id: '30015',
      targetType: 'question',
      targetId: '10012',
      content: 'ScopedValue 在 Spring 4 里还需要留意虚拟线程调度点。',
      authorId: '2003',
      authorName: '王稳健',
      replyToId: null,
      replyToName: null,
      createTime: T('12 16:00:00')
    },
    {
      id: '30016',
      targetType: 'question',
      targetId: '10013',
      content: '按需加载图表库后我们 LCP 从 3.4s 降到 2.2s。',
      authorId: '2009',
      authorName: '郑前端',
      replyToId: null,
      replyToName: null,
      createTime: T('12 10:20:00')
    },
    {
      id: '30017',
      targetType: 'answer',
      targetId: '20018',
      content: 'Network 面板里发现预加载的教训太真实了。',
      authorId: '2002',
      authorName: '李架构',
      replyToId: null,
      replyToName: null,
      createTime: T('12 10:45:00')
    },
    {
      id: '30018',
      targetType: 'question',
      targetId: '10014',
      content: '临时提额建议带审批与自动回收，否则会变成长期口子。',
      authorId: '2004',
      authorName: '赵账房',
      replyToId: null,
      replyToName: null,
      createTime: T('24 19:10:00')
    },
    {
      id: '30019',
      targetType: 'question',
      targetId: '10015',
      content: '并发降到 2 之后超时率从 8% 到 0.5%，可以试。',
      authorId: '2005',
      authorName: '孙测试',
      replyToId: null,
      replyToName: null,
      createTime: T('23 15:30:00')
    },
    {
      id: '30020',
      targetType: 'question',
      targetId: '10019',
      content: '客户端生成 + 服务端唯一索引，这个组合我们用了两年，稳定。',
      authorId: '2007',
      authorName: '钱对账',
      replyToId: null,
      replyToName: null,
      createTime: T('17 15:00:00')
    },
    {
      id: '30021',
      targetType: 'question',
      targetId: '10021',
      content: 'iOS 上 visualViewport 也有坑，需要同时监听 focus。',
      authorId: '2012',
      authorName: '韩移动',
      replyToId: null,
      replyToName: null,
      createTime: T('24 15:00:00')
    },
    {
      id: '30022',
      targetType: 'answer',
      targetId: '20029',
      content: '固定定位在企微里会整体上移，已改用 padding 方案。',
      authorId: '2012',
      authorName: '韩移动',
      replyToId: null,
      replyToName: null,
      createTime: T('24 15:20:00')
    },
    {
      id: '30023',
      targetType: 'question',
      targetId: '10022',
      content: 'jti 黑名单要注意存储清理，否则 Redis 会膨胀。',
      authorId: '2011',
      authorName: '陈安全',
      replyToId: null,
      replyToName: null,
      createTime: T('10 17:10:00')
    },
    {
      id: '30024',
      targetType: 'answer',
      targetId: '20031',
      content: 'OWASP 这份清单很实用，已转给安全组。',
      authorId: '2008',
      authorName: '吴运维',
      replyToId: null,
      replyToName: null,
      createTime: T('10 17:30:00')
    },
    {
      id: '30025',
      targetType: 'question',
      targetId: '10024',
      content: '指纹聚合后我们上报量降了 78%，关键错误一条没丢。',
      authorId: '2009',
      authorName: '郑前端',
      replyToId: null,
      replyToName: null,
      createTime: T('26 16:00:00')
    },
    {
      id: '30026',
      targetType: 'question',
      targetId: '10026',
      content: '「有效评论必须带建议」这条建议直接写进团队公约。',
      authorId: '2002',
      authorName: '李架构',
      replyToId: null,
      replyToName: null,
      createTime: T('16 09:40:00')
    },
    {
      id: '30027',
      targetType: 'answer',
      targetId: '20035',
      content: '分层 Review 之后，设计问题确实提前暴露了。',
      authorId: '2005',
      authorName: '孙测试',
      replyToId: null,
      replyToName: null,
      createTime: T('16 10:10:00')
    },
    {
      id: '30028',
      targetType: 'question',
      targetId: '10027',
      content: '多阶段构建 + jlink 还能再小一点。',
      authorId: '2003',
      authorName: '王稳健',
      replyToId: null,
      replyToName: null,
      createTime: T('25 17:20:00')
    },
    {
      id: '30029',
      targetType: 'question',
      targetId: '10028',
      content: '重试表 + 死信告警是标配，别只依赖内存重试。',
      authorId: '2007',
      authorName: '钱对账',
      replyToId: null,
      replyToName: null,
      createTime: T('14 16:20:00')
    },
    {
      id: '30030',
      targetType: 'question',
      targetId: '10030',
      content: '路由守卫等待权限加载完成，这个改法最干净。',
      authorId: '2002',
      authorName: '李架构',
      replyToId: null,
      replyToName: null,
      createTime: T('26 14:10:00')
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
    },
    {
      id: '40004',
      questionId: '10009',
      questionTitle: 'Nacos 2.3 在 K8s 下频繁选主漂移怎么定位？',
      inviterName: '吴运维',
      status: 'pending',
      createTime: T('27 09:20:00')
    },
    {
      id: '40005',
      questionId: '10010',
      questionTitle: 'MyBatis-Plus 逻辑删除与唯一索引冲突如何设计？',
      inviterName: '冯数据',
      status: 'answered',
      createTime: '2026-10-31 16:00:00'
    },
    {
      id: '40006',
      questionId: '10011',
      questionTitle: '大模型 RAG 知识库召回率低，chunk 策略怎么调？',
      inviterName: '周产品',
      status: 'pending',
      createTime: T('26 17:00:00')
    },
    {
      id: '40007',
      questionId: '10014',
      questionTitle: '多租户 SaaS 的租户级限流怎么做？',
      inviterName: '钱对账',
      status: 'pending',
      createTime: T('24 17:00:00')
    },
    {
      id: '40008',
      questionId: '10015',
      questionTitle: 'Playwright 用例在 CI 上偶发超时，如何稳定？',
      inviterName: '孙测试',
      status: 'pending',
      createTime: T('23 12:00:00')
    },
    {
      id: '40009',
      questionId: '10019',
      questionTitle: '接口幂等键应该由前端生成还是后端生成？',
      inviterName: '王稳健',
      status: 'answered',
      createTime: T('17 10:00:00')
    },
    {
      id: '40010',
      questionId: '10021',
      questionTitle: '移动端 H5 键盘弹起遮挡输入框怎么彻底解决？',
      inviterName: '韩移动',
      status: 'pending',
      createTime: T('24 11:30:00')
    },
    {
      id: '40011',
      questionId: '10026',
      questionTitle: '团队 Code Review 如何避免形式化？',
      inviterName: '李架构',
      status: 'answered',
      createTime: T('15 17:00:00')
    },
    {
      id: '40012',
      questionId: '10029',
      questionTitle: '如何设计可观测的工单 SLA 计时？',
      inviterName: '赵账房',
      status: 'pending',
      createTime: T('27 10:00:00')
    }
  ];

  // 可用余额事件流：before/after 在下方按事件顺序统一重算，冻结额由活动悬赏实时汇总
  const pointsRecords: PointsRecordVO[] = [
    {
      id: '50001',
      userId: meId,
      bizType: 'CHECKIN',
      bizTypeName: '每日签到',
      refId: null,
      delta: 5,
      beforePoints: 1050,
      afterPoints: 1055,
      remark: '签到奖励',
      createTime: '2026-11-01 08:00:00'
    },
    {
      id: '50002',
      userId: meId,
      bizType: 'ADMIN_ADJUST',
      bizTypeName: '管理员调整',
      refId: null,
      delta: 148,
      beforePoints: 1055,
      afterPoints: 1075,
      remark: '年度知识贡献奖励',
      createTime: '2026-11-02 10:00:00'
    },
    {
      id: '50003',
      userId: meId,
      bizType: 'QA_ASK',
      bizTypeName: '发布提问',
      refId: '10006',
      delta: 2,
      beforePoints: 1075,
      afterPoints: 1077,
      remark: '发布提问',
      createTime: '2026-11-03 09:10:00'
    },
    {
      id: '50004',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20005',
      delta: 5,
      beforePoints: 1077,
      afterPoints: 1082,
      remark: '发布回答 qid=10001',
      createTime: '2026-11-04 11:20:00'
    },
    {
      id: '50005',
      userId: meId,
      bizType: 'QA_ACCEPTED',
      bizTypeName: '回答被采纳',
      refId: '20005',
      delta: 10,
      beforePoints: 1082,
      afterPoints: 1092,
      remark: '回答被采纳',
      createTime: '2026-11-05 15:30:00'
    },
    {
      id: '50006',
      userId: meId,
      bizType: 'QA_ASK',
      bizTypeName: '发布提问',
      refId: '10003',
      delta: 2,
      beforePoints: 1092,
      afterPoints: 1094,
      remark: '发布提问',
      createTime: '2026-11-06 10:40:00'
    },
    {
      id: '50007',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20014',
      delta: 5,
      beforePoints: 1094,
      afterPoints: 1099,
      remark: '发布回答 qid=10010',
      createTime: '2026-11-08 09:10:00'
    },
    {
      id: '50008',
      userId: meId,
      bizType: 'CHECKIN',
      bizTypeName: '每日签到',
      refId: null,
      delta: 5,
      beforePoints: 1099,
      afterPoints: 1104,
      remark: '签到奖励',
      createTime: '2026-11-10 08:00:00'
    },
    {
      id: '50009',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏结算',
      refId: '10013',
      delta: 40,
      beforePoints: 1104,
      afterPoints: 1144,
      remark: '回答被采纳，悬赏结算',
      createTime: '2026-11-12 16:20:00'
    },
    {
      id: '50010',
      userId: meId,
      bizType: 'QA_ACCEPTED',
      bizTypeName: '回答被采纳',
      refId: '20018',
      delta: 10,
      beforePoints: 1144,
      afterPoints: 1154,
      remark: '回答被采纳',
      createTime: '2026-11-14 10:05:00'
    },
    {
      id: '50011',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20029',
      delta: 5,
      beforePoints: 1154,
      afterPoints: 1159,
      remark: '发布回答 qid=10021',
      createTime: '2026-11-16 13:15:00'
    },
    {
      id: '50012',
      userId: meId,
      bizType: 'ADMIN_ADJUST',
      bizTypeName: '管理员调整',
      refId: null,
      delta: 6,
      beforePoints: 1159,
      afterPoints: 1165,
      remark: '知识库整理奖励',
      createTime: '2026-11-18 09:00:00'
    },
    {
      id: '50013',
      userId: meId,
      bizType: 'QA_ASK',
      bizTypeName: '发布提问',
      refId: '10024',
      delta: 2,
      beforePoints: 1165,
      afterPoints: 1167,
      remark: '发布提问',
      createTime: '2026-11-20 14:20:00'
    },
    {
      id: '50014',
      userId: meId,
      bizType: 'CHECKIN',
      bizTypeName: '每日签到',
      refId: null,
      delta: 5,
      beforePoints: 1167,
      afterPoints: 1172,
      remark: '签到奖励',
      createTime: '2026-11-21 08:00:00'
    },
    {
      id: '50015',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏冻结',
      refId: '10011',
      delta: -80,
      beforePoints: 1172,
      afterPoints: 1122,
      remark: '设置悬赏 80 积分',
      createTime: '2026-11-22 09:15:00'
    },
    {
      id: '50016',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20036',
      delta: 5,
      beforePoints: 1122,
      afterPoints: 1127,
      remark: '发布回答 qid=10026',
      createTime: '2026-11-24 09:05:00'
    },
    {
      id: '50017',
      userId: meId,
      bizType: 'QA_ACCEPTED',
      bizTypeName: '回答被采纳',
      refId: '20027',
      delta: 10,
      beforePoints: 1127,
      afterPoints: 1137,
      remark: '回答被采纳',
      createTime: '2026-11-25 10:30:00'
    },
    {
      id: '50018',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏结算',
      refId: '10019',
      delta: 40,
      beforePoints: 1137,
      afterPoints: 1177,
      remark: '回答被采纳，悬赏结算',
      createTime: '2026-11-25 10:32:00'
    },
    {
      id: '50019',
      userId: meId,
      bizType: 'CHECKIN',
      bizTypeName: '每日签到',
      refId: null,
      delta: 5,
      beforePoints: 1177,
      afterPoints: 1182,
      remark: '签到奖励',
      createTime: '2026-11-26 08:00:00'
    },
    {
      id: '50020',
      userId: meId,
      bizType: 'QA_ANSWER',
      bizTypeName: '发布回答',
      refId: '20039',
      delta: 5,
      beforePoints: 1182,
      afterPoints: 1187,
      remark: '发布回答 qid=10030',
      createTime: '2026-11-26 13:25:00'
    },
    {
      id: '50021',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏冻结',
      refId: '10001',
      delta: -50,
      beforePoints: 1187,
      afterPoints: 1227,
      remark: '设置悬赏 50 积分',
      createTime: '2026-11-27 08:30:00'
    },
    {
      id: '50022',
      userId: meId,
      bizType: 'QA_BOUNTY',
      bizTypeName: '悬赏冻结',
      refId: '10024',
      delta: -20,
      beforePoints: 1227,
      afterPoints: 1210,
      remark: '设置悬赏 20 积分',
      createTime: '2026-11-27 09:10:00'
    }
  ];

  // 以事件流重算 before/after，杜绝手写余额漂移；冻结额 = 仍在进行中的悬赏之和
  let running = 1050;
  const ledger: PointsRecordVO[] = pointsRecords.map(record => {
    const beforePoints = running;
    running += record.delta;
    return { ...record, beforePoints, afterPoints: running };
  });
  const frozenPoints = questions
    .filter(item => item.bountyStatus === 'active' && item.bountyPoints > 0)
    .reduce((sum, item) => sum + item.bountyPoints, 0);

  return {
    categories,
    tags,
    questions,
    answers,
    comments,
    invites,
    pointsAccount: {
      totalPoints: running + frozenPoints,
      frozenPoints,
      availablePoints: running
    },
    pointsRecords: ledger
  };
}
