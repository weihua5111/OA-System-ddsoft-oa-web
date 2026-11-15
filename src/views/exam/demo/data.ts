// 20261115-chenweihua：考试管理系统静态种子数据（决策 E1 临时演示层，后端落地后移除）。
// 依赖：types/api/exam、logic/paper、logic/grading。被依赖：demo/store、demo/source。
// 约束：考试时间相对当前时刻生成（保证任何时刻打开都有「进行中」考试可演示）；
//   已结束考试的成绩由判分逻辑真实算出（不是手填数字），统计页与种子严格一致。
import type {
  AuditLog,
  Candidate,
  CertTemplate,
  Certificate,
  Exam,
  ExamCandidate,
  ExamSession,
  ExamSettings,
  GradingTask,
  Paper,
  Question,
  QuestionCategory,
  QuestionType,
  ScoreRecord,
  SessionQuestion
} from '@/types/api/exam';
import { generateCertNo } from './logic/certificate';
import { gradeObjectiveTotal } from './logic/grading';
import { composePaper, createSeededRng } from './logic/paper';
import { rankScores } from './logic/stats';

const NOW = Date.now();
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();

/* ==================== 分类 ==================== */

export const categories: QuestionCategory[] = [
  { id: 'c1', name: '安全生产', parentId: '' },
  { id: 'c1a', name: '消防安全', parentId: 'c1' },
  { id: 'c1b', name: '电气安全', parentId: 'c1' },
  { id: 'c2', name: '规章制度', parentId: '' },
  { id: 'c3', name: '企业文化', parentId: '' },
  { id: 'c4', name: '产品知识', parentId: '' },
  { id: 'c5', name: '信息安全', parentId: '' },
  { id: 'c5a', name: '数据安全', parentId: 'c5' }
];

/* ==================== 题库 ==================== */

let qSeq = 0;
function defaultAnswer(type: QuestionType): string[] {
  if (type === 'judge') return ['true'];
  if (type === 'single') return ['A'];
  return [];
}
function q(type: QuestionType, categoryId: string, opts: Partial<Question> = {}): Question {
  qSeq += 1;
  const options =
    type === 'single' || type === 'multiple'
      ? (opts.options ?? [
          { key: 'A', text: '选项甲' },
          { key: 'B', text: '选项乙' },
          { key: 'C', text: '选项丙' },
          { key: 'D', text: '选项丁' }
        ])
      : [];
  return {
    id: `q${qSeq}`,
    type,
    categoryId,
    difficulty: opts.difficulty ?? 3,
    stem: opts.stem ?? '',
    options,
    answer: opts.answer ?? defaultAnswer(type),
    referenceAnswer: opts.referenceAnswer ?? '',
    analysis: opts.analysis ?? '',
    score: opts.score ?? 4,
    tags: opts.tags ?? [],
    status: opts.status ?? 'approved',
    children: opts.children ?? [],
    createdBy: '王出题',
    createdAt: '2026-10-20',
    usageCount: opts.usageCount ?? 0
  };
}

interface SingleInput {
  difficulty: number;
  stem: string;
  texts: string[];
  answer: string;
  tags: string[];
  analysis?: string;
}
const single = (cat: string, o: SingleInput) =>
  q('single', cat, {
    difficulty: o.difficulty,
    stem: o.stem,
    options: o.texts.map((text, i) => ({ key: 'ABCD'[i], text })),
    answer: [o.answer],
    tags: o.tags,
    analysis: o.analysis ?? ''
  });

export const questions: Question[] = [
  // —— 单选：安全生产 8 题（q1–q8）——
  single('c1a', {
    difficulty: 1,
    stem: '发生火灾时，以下哪种逃生方式是正确的？',
    texts: ['乘坐电梯快速下楼', '用湿毛巾捂住口鼻低姿沿疏散通道撤离', '返回工位取个人物品', '躲进密闭储藏室等待'],
    answer: 'B',
    tags: ['消防', '应急'],
    analysis: '火灾时电梯可能断电困人，烟气向上蔓延，低姿撤离可减少吸入。'
  }),
  single('c1a', {
    difficulty: 2,
    stem: '灭火器压力表指针处于哪个区域表示压力正常？',
    texts: ['红色区域', '黄色区域', '绿色区域', '黑色区域'],
    answer: 'C',
    tags: ['消防'],
    analysis: '绿区为正常工作压力，红区欠压、黄区超压。'
  }),
  single('c1b', {
    difficulty: 2,
    stem: '发现电线绝缘层破损冒火花，首先应当？',
    texts: ['用手将电线拨开', '立即切断电源并报告', '用水浇灭', '继续使用观察'],
    answer: 'B',
    tags: ['电气', '应急']
  }),
  single('c1', {
    difficulty: 1,
    stem: '进入生产车间必须佩戴的防护用品是？',
    texts: ['安全帽与防护鞋', '墨镜', '蓝牙耳机', '休闲手套'],
    answer: 'A',
    tags: ['劳保']
  }),
  single('c1', {
    difficulty: 3,
    stem: '有限空间作业前必须执行的程序是？',
    texts: ['直接进入作业', '先通风、再检测、后作业', '边作业边通风', '只需口头报备'],
    answer: 'B',
    tags: ['有限空间', '作业许可'],
    analysis: '有限空间作业严格执行「先通风、再检测、后作业」九字原则。'
  }),
  single('c1b', {
    difficulty: 3,
    stem: '设备检修时防止误送电的关键措施是？',
    texts: ['挂「禁止合闸」牌并上锁', '口头通知同事', '快速完成检修', '断开照明电源'],
    answer: 'A',
    tags: ['电气', '上锁挂牌']
  }),
  single('c1a', {
    difficulty: 4,
    stem: '下列关于疏散通道说法正确的是？',
    texts: ['可临时堆放货物', '保持畅通严禁占用', '夜间可以上锁', '宽度不足可缩减'],
    answer: 'B',
    tags: ['消防']
  }),
  single('c1', {
    difficulty: 5,
    stem: '某车间可燃气体报警器持续报警，正确的处置顺序是？',
    texts: ['先查找泄漏点再停机', '立即停机断料、疏散人员、通风检测、查明原因', '关闭报警器继续生产', '等待班长指示'],
    answer: 'B',
    tags: ['应急', '危化'],
    analysis: '报警即视为真实泄漏：先控制风险源与人员疏散，再排查。'
  }),
  // —— 单选：其他分类 4 题（q9–q12）——
  single('c2', {
    difficulty: 1,
    stem: '员工请假 3 天（含）以上须由谁审批？',
    texts: ['直属主管', '部门负责人', '人力资源部', '总经理'],
    answer: 'B',
    tags: ['考勤']
  }),
  single('c3', {
    difficulty: 1,
    stem: '公司核心价值观中排在首位的是？',
    texts: ['客户第一', '利润第一', '规模第一', '速度第一'],
    answer: 'A',
    tags: ['价值观']
  }),
  single('c4', {
    difficulty: 2,
    stem: '旗舰产品 X1 的标准质保期是？',
    texts: ['6 个月', '12 个月', '24 个月', '36 个月'],
    answer: 'C',
    tags: ['产品']
  }),
  single('c5a', {
    difficulty: 3,
    stem: '收到自称 IT 部门的邮件要求点击链接重置密码，应当？',
    texts: ['立即点击修改', '通过官方渠道核实后再操作', '转发给同事确认', '回复邮件询问'],
    answer: 'B',
    tags: ['钓鱼', '安全意识']
  }),
  // —— 多选：安全 4 题（q13–q16）+ 其他 2 题（q17–q18）——
  q('multiple', 'c1', {
    difficulty: 2,
    stem: '下列属于「三违」行为的有？',
    ...{
      options: [
        { key: 'A', text: '违章指挥' },
        { key: 'B', text: '违章作业' },
        { key: 'C', text: '违反劳动纪律' },
        { key: 'D', text: '违反着装品牌要求' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['三违'],
      score: 4
    }
  }),
  q('multiple', 'c1a', {
    difficulty: 3,
    stem: '动火作业现场必须配备的有？',
    ...{
      options: [
        { key: 'A', text: '灭火器材' },
        { key: 'B', text: '监火人' },
        { key: 'C', text: '动火作业票' },
        { key: 'D', text: '音响设备' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['消防', '作业许可'],
      score: 4
    }
  }),
  q('multiple', 'c1b', {
    difficulty: 4,
    stem: '临时用电作业正确的做法包括？',
    ...{
      options: [
        { key: 'A', text: '办理临时用电作业票' },
        { key: 'B', text: '使用带漏电保护的配电装置' },
        { key: 'C', text: '电缆架空或穿管保护' },
        { key: 'D', text: '一个插排串接多个插排' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['电气'],
      score: 4
    }
  }),
  q('multiple', 'c1', {
    difficulty: 3,
    stem: '事故报告应当包含的内容有？',
    ...{
      options: [
        { key: 'A', text: '事故发生时间地点' },
        { key: 'B', text: '简要经过与伤亡情况' },
        { key: 'C', text: '已采取的应急措施' },
        { key: 'D', text: '责任人家庭情况' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['应急', '事故'],
      score: 4
    }
  }),
  q('multiple', 'c5a', {
    difficulty: 3,
    stem: '下列属于敏感数据的有？',
    ...{
      options: [
        { key: 'A', text: '客户身份证号' },
        { key: 'B', text: '未公开财务报表' },
        { key: 'C', text: '员工薪酬明细' },
        { key: 'D', text: '公司公开宣传册' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['数据安全'],
      score: 4
    }
  }),
  q('multiple', 'c2', {
    difficulty: 2,
    stem: '下列符合差旅报销规定的有？',
    ...{
      options: [
        { key: 'A', text: '事前审批' },
        { key: 'B', text: '凭合规发票报销' },
        { key: 'C', text: '超标准部分自行承担' },
        { key: 'D', text: '替他人代报发票' }
      ],
      answer: ['A', 'B', 'C'],
      tags: ['财务'],
      score: 4
    }
  }),
  // —— 判断：安全 8 题（q19–q26）+ 其他 2 题（q27–q28）——
  q('judge', 'c1a', {
    difficulty: 1,
    stem: '消防安全出口可以在夜间上锁以防盗。',
    ...{
      answer: ['false'],
      tags: ['消防'],
      score: 2,
      analysis: '安全出口任何时间都必须保持畅通。'
    }
  }),
  q('judge', 'c1', {
    difficulty: 1,
    stem: '安全帽出现裂纹但只要不影响佩戴就可继续使用。',
    ...{ answer: ['false'], tags: ['劳保'], score: 2 }
  }),
  q('judge', 'c1b', {
    difficulty: 2,
    stem: '非电工人员不得擅自接拉临时电线。',
    ...{ answer: ['true'], tags: ['电气'], score: 2 }
  }),
  q('judge', 'c1', {
    difficulty: 2,
    stem: '班前会可以省略，直接开始作业。',
    ...{ answer: ['false'], tags: ['班组'], score: 2 }
  }),
  q('judge', 'c1a', {
    difficulty: 3,
    stem: '油类火灾可以用水直接扑救。',
    ...{
      answer: ['false'],
      tags: ['消防'],
      score: 2,
      analysis: '油比水轻，用水会使火势蔓延，应用泡沫/干粉灭火器。'
    }
  }),
  q('judge', 'c1', {
    difficulty: 3,
    stem: '高处作业（2 米及以上）必须系挂安全带。',
    ...{ answer: ['true'], tags: ['高处作业'], score: 2 }
  }),
  q('judge', 'c1b', {
    difficulty: 4,
    stem: '漏电保护器动作跳闸后，可强行反复合闸试送电。',
    ...{ answer: ['false'], tags: ['电气'], score: 2 }
  }),
  q('judge', 'c1', {
    difficulty: 4,
    stem: '发生事故后应先抢救设备再抢救人员。',
    ...{
      answer: ['false'],
      tags: ['应急'],
      score: 2,
      analysis: '以人为本，先救人。'
    }
  }),
  q('judge', 'c2', {
    difficulty: 1,
    stem: '员工可以在工作时间从事与岗位无关的兼职。',
    ...{ answer: ['false'], tags: ['纪律'], score: 2 }
  }),
  q('judge', 'c5', {
    difficulty: 2,
    stem: '办公电脑可以安装来历不明的破解软件。',
    ...{ answer: ['false'], tags: ['安全意识'], score: 2 }
  }),
  // —— 填空：安全 4 题（q29–q32）+ 其他 2 题（q33–q34）——
  q('blank', 'c1', {
    difficulty: 2,
    stem: '我国安全生产方针是「安全第一、预防为主、____」。',
    ...{
      answer: ['综合治理'],
      tags: ['方针'],
      score: 4
    }
  }),
  q('blank', 'c1a', {
    difficulty: 2,
    stem: '火警报警电话是____。',
    ...{ answer: ['119'], tags: ['消防', '应急'], score: 4 }
  }),
  q('blank', 'c1', {
    difficulty: 3,
    stem: '「四不放过」指事故原因未查清不放过、责任人员未处理不放过、整改措施未落实不放过、____未受到教育不放过。',
    ...{ answer: ['有关人员|相关人员'], tags: ['事故'], score: 4 }
  }),
  q('blank', 'c1b', {
    difficulty: 3,
    stem: '我国规定的安全电压额定值等级有 42V、36V、24V、12V 和____V。',
    ...{
      answer: ['6'],
      tags: ['电气'],
      score: 4
    }
  }),
  q('blank', 'c3', { difficulty: 1, stem: '公司成立于____年。', ...{ answer: ['2008'], tags: ['司史'], score: 4 } }),
  q('blank', 'c4', {
    difficulty: 2,
    stem: '产品 X1 的额定功率是____W。',
    ...{ answer: ['1200'], tags: ['产品'], score: 4 }
  }),
  // —— 简答 3 题（q35–q37）——
  q('essay', 'c1', {
    difficulty: 4,
    stem: '简述有限空间作业的主要风险及管控措施（不少于 3 条）。',
    ...{
      referenceAnswer:
        '风险：中毒窒息、燃爆、淹溺、坍塌。管控：作业审批；先通风再检测后作业；专人监护；佩戴防护用品；应急救援装备现场备用。答出 3 条风险+3 条措施得满分，酌情给分。',
      score: 20,
      tags: ['有限空间', '简答']
    }
  }),
  q('essay', 'c3', {
    difficulty: 2,
    stem: '谈谈你对「客户第一」价值观的理解，并结合岗位举一个实例。',
    ...{
      referenceAnswer: '理解准确（8 分）+ 实例贴切（12 分）。',
      score: 20,
      tags: ['价值观', '简答']
    }
  }),
  q('essay', 'c5a', {
    difficulty: 4,
    stem: '某同事通过个人网盘传输客户资料图方便，请指出风险并给出合规做法。',
    ...{
      referenceAnswer:
        '风险：数据泄露、不可审计、违反数据安全制度。合规做法：使用公司批准的加密传输渠道、最小授权、留痕审批。',
      score: 20,
      tags: ['数据安全', '简答']
    }
  }),
  // —— 材料题 2 题（q38–q39）——
  q('material', 'c1', {
    difficulty: 4,
    stem: '【材料】某班组在储罐区进行动火作业，未办理作业票，监火人中途离岗，焊机接地线搭接在工艺管线上。作业中火花引燃地沟油气，造成 1 人轻伤。',
    ...{
      score: 14,
      tags: ['事故分析'],
      children: [
        q('single', 'c1', {
          difficulty: 3,
          stem: '本起事故的直接原因是？',
          ...{
            options: [
              { key: 'A', text: '火花引燃地沟油气' },
              { key: 'B', text: '未办理作业票' },
              { key: 'C', text: '监火人离岗' },
              { key: 'D', text: '接地线搭接错误' }
            ],
            answer: ['A'],
            score: 4
          }
        }),
        q('judge', 'c1', {
          difficulty: 3,
          stem: '监火人作业期间可以临时离岗处理其他事务。',
          ...{ answer: ['false'], score: 2 }
        }),
        q('essay', 'c1', {
          difficulty: 4,
          stem: '列出本案例中至少 3 项违章行为并给出整改措施。',
          ...{
            referenceAnswer:
              '违章：无票作业、监火人离岗、接地线搭接错误、地沟未封堵检测。整改：作业票制度、监火人职责、接地规范、动火前清理检测。',
            score: 8
          }
        })
      ]
    }
  }),
  q('material', 'c5a', {
    difficulty: 3,
    stem: '【材料】某员工收到「系统升级」短信，点击链接输入了 OA 账号密码，随后账号在异地登录，客户清单被下载。',
    ...{
      score: 12,
      tags: ['钓鱼', '数据安全'],
      children: [
        q('single', 'c5a', {
          difficulty: 2,
          stem: '该攻击手段属于？',
          ...{
            options: [
              { key: 'A', text: '钓鱼攻击' },
              { key: 'B', text: 'DDoS 攻击' },
              { key: 'C', text: '勒索软件' },
              { key: 'D', text: '物理入侵' }
            ],
            answer: ['A'],
            score: 4
          }
        }),
        q('single', 'c5a', {
          difficulty: 3,
          stem: '发现账号异常后第一时间应当？',
          ...{
            options: [
              { key: 'A', text: '修改密码并报告安全部门' },
              { key: 'B', text: '删除短信了事' },
              { key: 'C', text: '继续观察' },
              { key: 'D', text: '告诉同事帮忙登录看看' }
            ],
            answer: ['A'],
            score: 4
          }
        }),
        q('judge', 'c5a', {
          difficulty: 2,
          stem: '为便于记忆，多个系统可以使用同一密码。',
          ...{ answer: ['false'], score: 4 }
        })
      ]
    }
  })
];

// 使用次数（被试卷引用计数，删除保护用）
questions.forEach(question => {
  question.usageCount = 0;
});

/* ==================== 试卷 ==================== */

export const papers: Paper[] = [
  {
    id: 'p1',
    name: '安全生产上岗考核卷（A 卷）',
    mode: 'fixed',
    description: '覆盖消防/电气/作业许可/应急处置，含 1 道简答人工阅卷。',
    sections: [
      {
        id: 'p1s1',
        title: '一、单选题（每题 4 分）',
        questionType: 'single',
        scoreEach: 4,
        questionIds: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8']
      },
      {
        id: 'p1s2',
        title: '二、多选题（每题 4 分，漏选半分错选零分）',
        questionType: 'multiple',
        scoreEach: 4,
        questionIds: ['q13', 'q14', 'q15', 'q16']
      },
      {
        id: 'p1s3',
        title: '三、判断题（每题 2 分）',
        questionType: 'judge',
        scoreEach: 2,
        questionIds: ['q19', 'q20', 'q21', 'q22', 'q23', 'q24', 'q25', 'q26']
      },
      {
        id: 'p1s4',
        title: '四、填空题（每题 4 分）',
        questionType: 'blank',
        scoreEach: 4,
        questionIds: ['q29', 'q30', 'q31', 'q32']
      },
      { id: 'p1s5', title: '五、简答题（20 分）', questionType: 'essay', scoreEach: 20, questionIds: ['q35'] }
    ],
    totalScore: 100,
    passScore: 60,
    shuffleQuestions: false,
    shuffleOptions: false,
    createdBy: '王出题',
    createdAt: '2026-10-25'
  },
  {
    id: 'p2',
    name: '规章制度随机测验卷',
    mode: 'random',
    description: '一人一卷：单选 10 + 多选 5 + 判断 10，按难度 2:2:1 抽题。',
    sections: [
      {
        id: 'p2s1',
        title: '一、单选题（每题 3 分）',
        questionType: 'single',
        scoreEach: 3,
        questionIds: [],
        rule: { categoryId: '', count: 10, difficultyMix: [2, 2, 1] }
      },
      {
        id: 'p2s2',
        title: '二、多选题（每题 4 分）',
        questionType: 'multiple',
        scoreEach: 4,
        questionIds: [],
        rule: { categoryId: '', count: 5, difficultyMix: [2, 2, 1] }
      },
      {
        id: 'p2s3',
        title: '三、判断题（每题 1 分）',
        questionType: 'judge',
        scoreEach: 1,
        questionIds: [],
        rule: { categoryId: '', count: 10, difficultyMix: [2, 2, 1] }
      }
    ],
    totalScore: 60,
    passScore: 36,
    shuffleQuestions: true,
    shuffleOptions: true,
    createdBy: '王出题',
    createdAt: '2026-10-28'
  },
  {
    id: 'p3',
    name: '信息安全综合测评卷',
    mode: 'mixed',
    description: '固定简答 1 题 + 随机客观题，兼顾问答题与防抄袭。',
    sections: [
      { id: 'p3s1', title: '一、简答题（20 分）', questionType: 'essay', scoreEach: 20, questionIds: ['q37'] },
      {
        id: 'p3s2',
        title: '二、单选题（每题 5 分）',
        questionType: 'single',
        scoreEach: 5,
        questionIds: [],
        rule: { categoryId: '', count: 8, difficultyMix: [2, 2, 1] }
      },
      {
        id: 'p3s3',
        title: '三、判断题（每题 2 分）',
        questionType: 'judge',
        scoreEach: 2,
        questionIds: [],
        rule: { categoryId: '', count: 5, difficultyMix: [1, 1, 1] }
      },
      {
        id: 'p3s4',
        title: '四、填空题（每题 6 分）',
        questionType: 'blank',
        scoreEach: 6,
        questionIds: [],
        rule: { categoryId: '', count: 5, difficultyMix: [1, 1, 1] }
      }
    ],
    totalScore: 100,
    passScore: 60,
    shuffleQuestions: false,
    shuffleOptions: true,
    createdBy: '王出题',
    createdAt: '2026-11-01'
  }
];

// 引用计数：固定选题直接计；随机规则按题型计一次（演示口径）
papers.forEach(paper => {
  paper.sections.forEach(sec => {
    sec.questionIds.forEach(id => {
      const target = questions.find(x => x.id === id);
      if (target) target.usageCount += 1;
    });
  });
});

/* ==================== 考生 ==================== */

export const candidates: Candidate[] = [
  {
    id: 'c01',
    name: '张伟',
    empNo: 'EMP001',
    dept: '生产部',
    email: 'zhangwei@example.com',
    tags: ['班组长'],
    status: 'active'
  },
  { id: 'c02', name: '李娜', empNo: 'EMP002', dept: '生产部', email: 'lina@example.com', tags: [], status: 'active' },
  {
    id: 'c03',
    name: '王强',
    empNo: 'EMP003',
    dept: '生产部',
    email: 'wangqiang@example.com',
    tags: ['新员工'],
    status: 'active'
  },
  {
    id: 'c04',
    name: '刘洋',
    empNo: 'EMP004',
    dept: '研发部',
    email: 'liuyang@example.com',
    tags: [],
    status: 'active'
  },
  {
    id: 'c05',
    name: '陈静',
    empNo: 'EMP005',
    dept: '研发部',
    email: 'chenjing@example.com',
    tags: ['新员工'],
    status: 'active'
  },
  {
    id: 'c06',
    name: '杨帆',
    empNo: 'EMP006',
    dept: '研发部',
    email: 'yangfan@example.com',
    tags: [],
    status: 'active'
  },
  {
    id: 'c07',
    name: '赵敏',
    empNo: 'EMP007',
    dept: '市场部',
    email: 'zhaomin@example.com',
    tags: [],
    status: 'active'
  },
  {
    id: 'c08',
    name: '孙磊',
    empNo: 'EMP008',
    dept: '市场部',
    email: 'sunlei@example.com',
    tags: ['班组长'],
    status: 'active'
  },
  {
    id: 'c09',
    name: '周婷',
    empNo: 'EMP009',
    dept: '财务部',
    email: 'zhouting@example.com',
    tags: [],
    status: 'active'
  },
  { id: 'c10', name: '吴刚', empNo: 'EMP010', dept: '财务部', email: 'wugang@example.com', tags: [], status: 'active' },
  {
    id: 'c11',
    name: '郑爽',
    empNo: 'EMP011',
    dept: '人事部',
    email: 'zhengshuang@example.com',
    tags: ['新员工'],
    status: 'active'
  },
  {
    id: 'c12',
    name: '冯远',
    empNo: 'EMP012',
    dept: '人事部',
    email: 'fengyuan@example.com',
    tags: [],
    status: 'disabled'
  }
];

/* ==================== 考试 ==================== */

const defaultAntiCheat = {
  switchLimit: 3,
  forceSubmit: true,
  disableCopy: true,
  monitorFullscreen: true,
  shuffleQuestions: false,
  shuffleOptions: false
};

export const exams: Exam[] = [
  {
    id: 'e1',
    name: '2026 第四季度安全生产上岗考核',
    paperId: 'p1',
    kind: 'formal',
    description: '生产全员上岗资质考核，含主观简答，人工阅卷后公布成绩。',
    startTime: iso(NOW - 10 * MIN),
    endTime: iso(NOW + 110 * MIN),
    duration: 60,
    lateMinutes: 15,
    maxAttempts: 1,
    antiCheat: { ...defaultAntiCheat },
    scope: { type: 'all', depts: [], candidateIds: [] },
    passScore: 60,
    publishMode: 'manual',
    certTemplateId: 't1',
    status: 'ongoing',
    createdBy: '管理员',
    createdAt: '2026-11-10'
  },
  {
    id: 'e2',
    name: '新员工企业文化入职测验',
    paperId: 'p2',
    kind: 'mock',
    description: '随机抽题一人一卷，交卷自动出分，可重考 1 次。',
    startTime: iso(NOW + 2 * DAY),
    endTime: iso(NOW + 2 * DAY + 4 * HOUR),
    duration: 30,
    lateMinutes: 30,
    maxAttempts: 2,
    antiCheat: { ...defaultAntiCheat, switchLimit: 5, shuffleQuestions: true, shuffleOptions: true },
    scope: { type: 'all', depts: [], candidateIds: [] },
    passScore: 36,
    publishMode: 'auto',
    certTemplateId: '',
    status: 'published',
    createdBy: '管理员',
    createdAt: '2026-11-12'
  },
  {
    id: 'e3',
    name: '信息安全意识季度测评',
    paperId: 'p3',
    kind: 'formal',
    description: '全员信息安全测评，成绩已公布，及格自动颁发证书。',
    startTime: iso(NOW - 3 * DAY),
    endTime: iso(NOW - 3 * DAY + 3 * HOUR),
    duration: 45,
    lateMinutes: 15,
    maxAttempts: 1,
    antiCheat: { ...defaultAntiCheat, shuffleOptions: true },
    scope: { type: 'all', depts: [], candidateIds: [] },
    passScore: 60,
    publishMode: 'manual',
    certTemplateId: 't2',
    status: 'ended',
    createdBy: '管理员',
    createdAt: '2026-11-05'
  },
  {
    id: 'e4',
    name: '产品知识随堂练习（11 月）',
    paperId: 'p2',
    kind: 'practice',
    description: '市场部产品知识练习，草稿待发布。',
    startTime: iso(NOW + 5 * DAY),
    endTime: iso(NOW + 5 * DAY + 2 * HOUR),
    duration: 20,
    lateMinutes: 60,
    maxAttempts: 3,
    antiCheat: { ...defaultAntiCheat, switchLimit: 0, forceSubmit: false },
    scope: { type: 'dept', depts: ['市场部'], candidateIds: [] },
    passScore: 36,
    publishMode: 'auto',
    certTemplateId: '',
    status: 'draft',
    createdBy: '管理员',
    createdAt: '2026-11-14'
  },
  {
    id: 'e5',
    name: '规章制度补考（10 月）',
    paperId: 'p2',
    kind: 'formal',
    description: '10 月未及格人员补考，已归档。',
    startTime: iso(NOW - 20 * DAY),
    endTime: iso(NOW - 20 * DAY + 2 * HOUR),
    duration: 30,
    lateMinutes: 15,
    maxAttempts: 1,
    antiCheat: { ...defaultAntiCheat },
    scope: { type: 'candidates', depts: [], candidateIds: ['c03', 'c05', 'c11'] },
    passScore: 36,
    publishMode: 'manual',
    certTemplateId: '',
    status: 'archived',
    createdBy: '管理员',
    createdAt: '2026-10-18'
  }
];

/* ==================== 参考名单 ==================== */

function ticket(examCode: string, i: number): string {
  return `${examCode}${String(i + 1).padStart(4, '0')}`;
}

export const examCandidates: ExamCandidate[] = [
  // e1：2 正考 / 2 已交 / 1 取消资格 / 其余未考
  ...candidates.slice(0, 11).map((c, i) => ({
    id: `ec1_${c.id}`,
    examId: 'e1',
    candidateId: c.id,
    ticketNo: ticket('AQ2026', i),
    attempts: i < 4 ? 1 : 0,
    status: (['ongoing', 'ongoing', 'submitted', 'submitted', 'disqualified'] as const)[i] ?? 'pending'
  })),
  // e2：全员未考
  ...candidates.map((c, i) => ({
    id: `ec2_${c.id}`,
    examId: 'e2',
    candidateId: c.id,
    ticketNo: ticket('WH2026', i),
    attempts: 0,
    status: 'pending' as const
  })),
  // e3：前 10 人已阅卷
  ...candidates.slice(0, 10).map((c, i) => ({
    id: `ec3_${c.id}`,
    examId: 'e3',
    candidateId: c.id,
    ticketNo: ticket('XX2026', i),
    attempts: 1,
    status: 'graded' as const
  })),
  // e5：3 人补考已阅卷
  ...['c03', 'c05', 'c11'].map((id, i) => ({
    id: `ec5_${id}`,
    examId: 'e5',
    candidateId: id,
    ticketNo: ticket('BK2026', i),
    attempts: 1,
    status: 'graded' as const
  }))
];

/* ==================== 会话 / 阅卷 / 成绩 / 证书（e3 由判分逻辑真实生成） ==================== */

const POLICY = { multipleStrategy: 'partial', blankMatch: 'ignoreCase' } as const;

/** 按考生水平生成一份作答：skill ∈ [0,1] 越高正确率越高 */
function answerPaper(qs: SessionQuestion[], skill: number, seed: number): Record<string, string[]> {
  const rng = createSeededRng(seed);
  const answers: Record<string, string[]> = {};
  const answerOne = (question: Question) => {
    const hit = rng() < skill;
    switch (question.type) {
      case 'single':
      case 'judge':
        answers[question.id] = hit ? [...question.answer] : [question.answer[0] === 'A' ? 'B' : 'A'];
        break;
      case 'multiple':
        answers[question.id] = hit ? [...question.answer] : [question.answer[0], 'D'];
        break;
      case 'blank':
        answers[question.id] = question.answer.map(a => (hit ? a.split('|')[0] : '不知道'));
        break;
      case 'essay':
        answers[question.id] = [
          '结合岗位实际，从制度要求、风险识别、应急处置三方面作答：一是严格执行作业审批，二是作业前风险辨识与检测，三是现场监护与应急准备。'
        ];
        break;
      case 'material':
        question.children.forEach(answerOne);
        break;
      default:
        break;
    }
  };
  qs.forEach(answerOne);
  return answers;
}

interface SessionInput {
  id: string;
  examId: string;
  candidateId: string;
  questions: SessionQuestion[];
  answers: Record<string, string[]>;
  startedAt: number;
  submitTime: number;
  status?: ExamSession['status'];
}
function buildSession(o: SessionInput): ExamSession {
  return {
    id: o.id,
    examId: o.examId,
    candidateId: o.candidateId,
    questions: o.questions,
    answers: o.answers,
    marked: [],
    startedAt: o.startedAt,
    deadline: o.startedAt + 45 * MIN,
    submitTime: o.submitTime,
    switchCount: 0,
    violations: [],
    warnings: [],
    status: o.status ?? 'submitted'
  };
}

export const sessions: ExamSession[] = [];
export const gradingTasks: GradingTask[] = [];
export const scores: ScoreRecord[] = [];
export const certificates: Certificate[] = [];

// —— e3：10 人完整作答 → 自动判分 + 简答已批 → 成绩已公布 → 及格发证 ——
const e3Skills = [0.92, 0.85, 0.55, 0.78, 0.62, 0.88, 0.48, 0.7, 0.81, 0.58];
candidates.slice(0, 10).forEach((c, i) => {
  const qs = composePaper(papers[2].sections, questions, { categories, seed: 1000 + i });
  const startedAt = NOW - 3 * DAY + 10 * MIN;
  const submitTime = startedAt + (25 + i) * MIN;
  const answers = answerPaper(qs, e3Skills[i], 2000 + i);
  const session = buildSession({
    id: `s3_${c.id}`,
    examId: 'e3',
    candidateId: c.id,
    questions: qs,
    answers,
    startedAt,
    submitTime
  });
  sessions.push(session);
  const { objectiveScore, manualQuestionIds } = gradeObjectiveTotal(qs, answers, POLICY);
  const essayScore = Math.round(8 + e3Skills[i] * 12);
  manualQuestionIds.forEach(qid => {
    gradingTasks.push({
      id: `gt3_${c.id}_${qid}`,
      examId: 'e3',
      sessionId: session.id,
      questionId: qid,
      candidateId: c.id,
      answer: answers[qid] ?? [],
      maxScore: qs.find(x => x.id === qid)?.paperScore ?? 20,
      score: essayScore,
      comment: '要点覆盖较全，结合岗位实例，给分合理。',
      grader: '李阅卷',
      status: 'reviewed',
      gradedAt: submitTime + 2 * HOUR
    });
  });
  const total = objectiveScore + essayScore;
  scores.push({
    id: `sc3_${c.id}`,
    examId: 'e3',
    candidateId: c.id,
    sessionId: session.id,
    objectiveScore,
    subjectiveScore: essayScore,
    totalScore: total,
    passed: total >= 60,
    rank: 0,
    status: 'published',
    publishedAt: submitTime + 3 * HOUR,
    disqualified: false
  });
});
rankScores(scores);

let certSeq = 0;
scores
  .filter(s => s.examId === 'e3' && s.passed)
  .forEach(s => {
    certSeq += 1;
    certificates.push({
      id: `cert3_${s.candidateId}`,
      certNo: generateCertNo('XX2026', certSeq),
      templateId: 't2',
      scoreId: s.id,
      examId: 'e3',
      candidateId: s.candidateId,
      issuedAt: s.publishedAt ?? NOW,
      status: 'valid'
    });
  });

// —— e5：3 人补考成绩（归档） ——
['c03', 'c05', 'c11'].forEach((cid, i) => {
  const qs = composePaper(papers[1].sections, questions, { categories, seed: 3000 + i });
  const startedAt = NOW - 20 * DAY + 5 * MIN;
  const answers = answerPaper(qs, 0.75 + i * 0.05, 4000 + i);
  const session = buildSession({
    id: `s5_${cid}`,
    examId: 'e5',
    candidateId: cid,
    questions: qs,
    answers,
    startedAt,
    submitTime: startedAt + 20 * MIN
  });
  sessions.push(session);
  const { objectiveScore } = gradeObjectiveTotal(qs, answers, POLICY);
  scores.push({
    id: `sc5_${cid}`,
    examId: 'e5',
    candidateId: cid,
    sessionId: session.id,
    objectiveScore,
    subjectiveScore: 0,
    totalScore: objectiveScore,
    passed: objectiveScore >= 36,
    rank: i + 1,
    status: 'published',
    publishedAt: startedAt + 2 * HOUR,
    disqualified: false
  });
});

// —— e1：2 人正考中（部分作答）+ 2 人已交卷 ——
const e1Questions = composePaper(papers[0].sections, questions, { categories, seed: 1 });
const e1AnswersFull = answerPaper(e1Questions, 0.85, 5000);
const e1AnswersPartial: Record<string, string[]> = {};
e1Questions.slice(0, 6).forEach(question => {
  e1AnswersPartial[question.id] = e1AnswersFull[question.id];
});
sessions.push({
  ...buildSession({
    id: 's1_c01',
    examId: 'e1',
    candidateId: 'c01',
    questions: e1Questions,
    answers: e1AnswersPartial,
    startedAt: NOW - 8 * MIN,
    submitTime: 0,
    status: 'ongoing'
  }),
  deadline: NOW + 52 * MIN,
  marked: [e1Questions[2].id]
});
sessions.push({
  ...buildSession({
    id: 's1_c02',
    examId: 'e1',
    candidateId: 'c02',
    questions: e1Questions,
    answers: { ...e1AnswersPartial },
    startedAt: NOW - 6 * MIN,
    submitTime: 0,
    status: 'ongoing'
  }),
  deadline: NOW + 54 * MIN,
  switchCount: 1,
  violations: [{ id: 'v_seed_1', type: 'switch_screen', time: NOW - 4 * MIN, detail: '切屏（第 1 次，上限 3 次）' }]
});
const e1Submitted = buildSession({
  id: 's1_c03',
  examId: 'e1',
  candidateId: 'c03',
  questions: e1Questions,
  answers: e1AnswersFull,
  startedAt: NOW - 9 * MIN,
  submitTime: NOW - 2 * MIN
});
sessions.push(e1Submitted);
const e1Graded = gradeObjectiveTotal(e1Questions, e1AnswersFull, POLICY);
gradingTasks.push({
  id: 'gt1_c03',
  examId: 'e1',
  sessionId: e1Submitted.id,
  questionId: 'q35',
  candidateId: 'c03',
  answer: e1AnswersFull.q35 ?? [],
  maxScore: 20,
  comment: '',
  grader: '',
  status: 'pending'
});
scores.push({
  id: 'sc1_c03',
  examId: 'e1',
  candidateId: 'c03',
  sessionId: e1Submitted.id,
  objectiveScore: e1Graded.objectiveScore,
  subjectiveScore: 0,
  totalScore: e1Graded.objectiveScore,
  passed: false,
  rank: 0,
  status: 'unpublished',
  disqualified: false
});
const e1Answers4 = answerPaper(e1Questions, 0.7, 5001);
const e1Submitted4 = buildSession({
  id: 's1_c04',
  examId: 'e1',
  candidateId: 'c04',
  questions: e1Questions,
  answers: e1Answers4,
  startedAt: NOW - 7 * MIN,
  submitTime: NOW - MIN
});
e1Submitted4.switchCount = 2;
e1Submitted4.violations = [
  { id: 'v_seed_2', type: 'switch_screen', time: NOW - 5 * MIN, detail: '切屏（第 1 次，上限 3 次）' },
  { id: 'v_seed_3', type: 'copy', time: NOW - 4 * MIN, detail: '复制行为被拦截并记录' }
];
sessions.push(e1Submitted4);
const e1Graded4 = gradeObjectiveTotal(e1Questions, e1Answers4, POLICY);
gradingTasks.push({
  id: 'gt1_c04',
  examId: 'e1',
  sessionId: e1Submitted4.id,
  questionId: 'q35',
  candidateId: 'c04',
  answer: e1Answers4.q35 ?? [],
  maxScore: 20,
  comment: '',
  grader: '',
  status: 'pending'
});
scores.push({
  id: 'sc1_c04',
  examId: 'e1',
  candidateId: 'c04',
  sessionId: e1Submitted4.id,
  objectiveScore: e1Graded4.objectiveScore,
  subjectiveScore: 0,
  totalScore: e1Graded4.objectiveScore,
  passed: false,
  rank: 0,
  status: 'unpublished',
  disqualified: false
});
// c05 违纪取消资格：记 0
scores.push({
  id: 'sc1_c05',
  examId: 'e1',
  candidateId: 'c05',
  sessionId: '',
  objectiveScore: 0,
  subjectiveScore: 0,
  totalScore: 0,
  passed: false,
  rank: 0,
  status: 'unpublished',
  disqualified: true
});

/* ==================== 证书模板 / 设置 / 日志 ==================== */

export const certTemplates: CertTemplate[] = [
  {
    id: 't1',
    name: '安全生产考核合格证',
    title: '安全生产考核合格证书',
    body: '兹证明 {name} 同志已通过《{exam}》，考核成绩 {score} 分，具备上岗安全资质，特发此证。',
    issuer: '公司安全生产委员会'
  },
  {
    id: 't2',
    name: '培训结业证书',
    title: '培训结业证书',
    body: '兹证明 {name} 已完成《{exam}》全部课程并通过考核（成绩 {score} 分），准予结业。发证日期：{date}。',
    issuer: '公司人力资源部'
  }
];

export const settings: ExamSettings = {
  defaultDuration: 60,
  defaultSwitchLimit: 3,
  multipleStrategy: 'partial',
  blankMatch: 'ignoreCase',
  roleMatrix: {
    admin: [
      'dashboard',
      'questions',
      'papers',
      'exams',
      'candidates',
      'monitor',
      'grading',
      'scores',
      'analytics',
      'certificates',
      'settings',
      'logs',
      'my-exams',
      'my-scores',
      'my-certs'
    ],
    author: ['dashboard', 'questions', 'papers'],
    proctor: ['dashboard', 'exams', 'monitor'],
    grader: ['dashboard', 'grading', 'scores'],
    candidate: ['my-exams', 'my-scores', 'my-certs']
  }
};

export const auditLogs: AuditLog[] = [
  {
    id: 'log1',
    actor: '管理员',
    role: 'admin',
    action: '发布考试',
    target: '信息安全意识季度测评',
    detail: '全员参考，时长 45 分钟',
    time: NOW - 4 * DAY
  },
  {
    id: 'log2',
    actor: '王出题',
    role: 'author',
    action: '审核题目',
    target: 'q38 材料题',
    detail: '审核通过',
    time: NOW - 4 * DAY + HOUR
  },
  {
    id: 'log3',
    actor: '李阅卷',
    role: 'grader',
    action: '批改试卷',
    target: '信息安全意识季度测评',
    detail: '完成 10 份简答批改',
    time: NOW - 3 * DAY + 4 * HOUR
  },
  {
    id: 'log4',
    actor: '管理员',
    role: 'admin',
    action: '发布成绩',
    target: '信息安全意识季度测评',
    detail: '10 条成绩公布，6 人及格自动发证',
    time: NOW - 3 * DAY + 5 * HOUR
  },
  {
    id: 'log5',
    actor: '管理员',
    role: 'admin',
    action: '发布考试',
    target: '2026 第四季度安全生产上岗考核',
    detail: '全员参考，防作弊开启',
    time: NOW - 2 * HOUR
  },
  {
    id: 'log6',
    actor: '赵监考',
    role: 'proctor',
    action: '取消资格',
    target: '陈静（e1）',
    detail: '多次切屏且警告无效',
    time: NOW - 20 * MIN
  },
  {
    id: 'log7',
    actor: '张伟',
    role: 'candidate',
    action: '开始考试',
    target: '2026 第四季度安全生产上岗考核',
    detail: '准考证 AQ20260001',
    time: NOW - 10 * MIN
  },
  {
    id: 'log8',
    actor: '王强',
    role: 'candidate',
    action: '交卷',
    target: '2026 第四季度安全生产上岗考核',
    detail: '用时 23 分钟',
    time: NOW - 5 * MIN
  }
];
