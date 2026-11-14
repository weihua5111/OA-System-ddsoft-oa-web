export type DocType = 'word' | 'excel' | 'ppt' | 'pdf';
export type Badge = 'paid' | 'free' | 'none';
export type ThumbKind = 'text' | 'table' | 'img' | 'cover';

export interface DocItem {
  /** 20261112-chenweihua：真实文件来自文件管理器，后端雪花 ID 是字符串，禁止转 number（会丢精度） */
  id: string | number;
  title: string;
  type: DocType;
  badge: Badge;
  thumb: ThumbKind;
  views: string;
  collects: number;
  rating?: number;
  pages?: number;
  category: string;
  coverTitle?: string;
  /** 20261114-chenweihua：文件首屏封面图地址（后端生成），没有时显示文档骨架占位 */
  coverUrl?: string;
}

// eslint-disable-next-line max-params -- 演示数据构造器，四个参数已是可读性上限内的最简形式
const T = (id: number, title: string, type: DocType = 'word', extra: Partial<DocItem> = {}): DocItem => ({
  id,
  title,
  type,
  badge: 'none',
  thumb: 'text',
  views: '0阅读',
  collects: 0,
  category: '',
  ...extra
});

export const hotDocs: DocItem[] = [
  T(101, '员工请假申请表', 'excel', { views: '484阅读', collects: 1, thumb: 'table' }),
  T(102, '交通安全日的活动总结模板', 'word', { views: '77阅读', collects: 0, thumb: 'text' }),
  T(103, '大型办公房屋租赁合同', 'word', { views: '43阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(104, '人教版小学数学六年级上册重点题型专项练习', 'word', { views: '112阅读', collects: 1, thumb: 'text' }),
  T(105, '捐书感谢信模板', 'word', { views: '28阅读', collects: 0, thumb: 'text' }),
  T(106, '网络订票合作协议范本', 'word', { views: '19阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(107, '个人借款合同协议书格式版', 'word', { views: '48阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(108, '海运运输合同', 'word', { views: '23阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(109, '小学数学六年级下册重点题型专项练习', 'word', { views: '67阅读', collects: 0, thumb: 'text' }),
  T(110, '职业心态培训心得体会模板', 'word', { views: '18阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(111, '股票承销协议样书', 'word', { views: '24阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(112, '出差申请表', 'excel', { views: '1.4k阅读', collects: 4, thumb: 'table' }),
  T(113, '委托材料采购合同简单范文', 'word', { views: '10阅读', collects: 0, thumb: 'text' }),
  T(114, '软件转让协议', 'word', { views: '14阅读', collects: 0, thumb: 'text' })
];

export const examDocs: DocItem[] = [
  T(201, '2025年云南普洱中考物理试题及答案', 'word', { views: '532阅读', collects: 1, badge: 'free', thumb: 'img' }),
  T(202, '2025年四川遂宁中考化学试题及答案', 'word', { views: '278阅读', collects: 1, badge: 'free', thumb: 'text' }),
  T(203, '2025年重庆涪陵中考生物真题及答案', 'word', { views: '287阅读', collects: 1, badge: 'free', thumb: 'text' }),
  T(204, '2025年江苏连云港中考历史试题及答案', 'word', { views: '374阅读', collects: 2, badge: 'free', thumb: 'img' }),
  T(205, '2025年重庆渝中中考化学真题及答案', 'word', { views: '281阅读', collects: 1, badge: 'free', thumb: 'text' }),
  T(206, '2025年山东烟台中考英语试题及答案', 'word', { views: '348阅读', collects: 3, badge: 'free', thumb: 'text' }),
  T(207, '2025年山东淄博中考语文试题及答案', 'word', { views: '289阅读', collects: 2, badge: 'free', thumb: 'text' }),
  T(208, '2025年山东济宁中考数学试题及答案', 'word', { views: '3.1k阅读', collects: 49, thumb: 'text' }),
  T(209, '2025年山东济宁中考语文试题及答案', 'word', { views: '340阅读', collects: 2, thumb: 'text' }),
  T(210, '2025年北京高考数学试题及答案', 'word', { views: '1.2k阅读', collects: 8, thumb: 'text' }),
  T(211, '2025年高考广东数学真题（解析版）', 'pdf', { views: '474阅读', collects: 5, thumb: 'text' }),
  T(212, '2025年浙江高考英语试题及答案', 'word', { views: '636阅读', collects: 3, thumb: 'text' }),
  T(213, '2025年高考山东省政治真题试卷', 'pdf', { views: '866阅读', collects: 11, thumb: 'text' }),
  T(214, '2025年安徽高考语文试题及答案', 'word', { views: '317阅读', collects: 1, thumb: 'text' })
];

export const officeDocs: DocItem[] = [
  T(301, '学校感恩母亲节活动策划方案', 'word', { views: '143阅读', collects: 0, thumb: 'text' }),
  T(302, '大学生低碳万人宣言活动策划方案', 'word', { views: '130阅读', collects: 0, thumb: 'text' }),
  T(303, '长跑比赛活动策划方案', 'word', { views: '123阅读', collects: 0, thumb: 'text' }),
  T(304, '中秋节主题活动策划方案', 'word', { views: '125阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(305, '餐厅升学宴促销活动策划方案', 'word', { views: '108阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(306, '九九重阳节活动策划方案', 'word', { views: '101阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(307, '公司感恩父亲节活动策划方案', 'word', { views: '90阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(308, '幼儿园六一活动策划方案', 'word', { views: '108阅读', collects: 0, thumb: 'text' }),
  T(309, '幼儿园开学活动策划方案中班', 'word', { views: '1.9k阅读', collects: 5, thumb: 'text' }),
  T(310, '防溺水宣传活动策划方案通用', 'word', { views: '467阅读', collects: 1, badge: 'paid', thumb: 'text' }),
  T(311, '2024年保险公司营销方案', 'word', { views: '438阅读', collects: 0, badge: 'paid', thumb: 'text' }),
  T(312, '酒店活动营销方案范文', 'word', { views: '423阅读', collects: 4, badge: 'paid', thumb: 'text' }),
  T(313, '小学跨年歌会活动方案', 'word', { views: '701阅读', collects: 1, thumb: 'text' }),
  T(314, '班级元旦专题活动方案', 'word', { views: '446阅读', collects: 1, thumb: 'text' })
];

export const premiumDocs: DocItem[] = [
  T(401, '培训学校火灾应急预案', 'word', {
    rating: 4.3,
    pages: 3,
    views: '1.2k阅读',
    thumb: 'text',
    coverTitle: 'XX培训学校火灾应急预案'
  }),
  T(402, '石油化工设备维护检修规程', 'word', { rating: 5.0, pages: 43, views: '860阅读', thumb: 'text' }),
  T(403, '中频电炉故障查询手册', 'word', { rating: 4.5, pages: 19, views: '2.3k阅读', thumb: 'text' }),
  T(404, '制药企业安全生产事故应急预案', 'word', { rating: 4.5, pages: 9, views: '540阅读', thumb: 'text' }),
  T(405, '机电设备安装工程安全交底', 'word', { rating: 4.5, pages: 9, views: '720阅读', thumb: 'text' }),
  T(406, '建筑工程消防救援应急预案', 'word', { rating: 4.5, pages: 17, views: '1.8k阅读', thumb: 'text' }),
  T(407, '交通安全设施检测作业指导书', 'word', {
    rating: 5.0,
    pages: 75,
    views: '990阅读',
    thumb: 'cover',
    coverTitle: '作 业 指 导 书'
  }),
  T(408, '山西省煤矿办矿企业标准', 'word', { rating: 4.2, pages: 5, views: '310阅读', thumb: 'text' }),
  T(409, '葡萄酒的作用与功效简介', 'word', { rating: 5.0, pages: 3, views: '660阅读', thumb: 'text' }),
  T(410, '桂林靖江王府导游词', 'word', { rating: 5.0, pages: 4, views: '420阅读', thumb: 'text' }),
  T(411, '园林生态农庄建设项目可行性报告', 'word', { rating: 5.0, pages: 7, views: '510阅读', thumb: 'text' }),
  T(412, '滑块木板模型专题附详解', 'word', { rating: 5.0, pages: 5, views: '1.1k阅读', thumb: 'text' })
];

export const docList: DocItem[] = [
  T(501, '(一模)2026年11月绍兴市2027届高三高考科目诊断性考试物理', 'word', { views: '320阅读', thumb: 'text' }),
  T(502, '普通高等学校军事课教程157', 'ppt', { views: '580阅读', thumb: 'cover', coverTitle: '第一章 中国国防' }),
  T(503, 'GB5763-2008汽车用制动器衬片', 'pdf', {
    views: '1.2k阅读',
    thumb: 'cover',
    coverTitle: '中华人民共和国国家标准'
  }),
  T(504, '【JJ计量标准】JJG 858-1994 标准铑铁电阻温度计检定规程', 'pdf', {
    views: '430阅读',
    thumb: 'cover',
    coverTitle: '中华人民共和国国家计量检定规程'
  }),
  T(505, '2026年医疗器械从业人员继续教育培训班试题(附答案)', 'word', { views: '260阅读', thumb: 'text' }),
  T(506, 'GB11504-1989职业性慢性铅中毒诊断标准及处理原则', 'pdf', {
    views: '180阅读',
    thumb: 'cover',
    coverTitle: '中华人民共和国国家标准'
  }),
  T(507, '2026年法宣在线试题库(含答案)', 'word', { views: '2.1k阅读', thumb: 'text' }),
  T(508, '【初三】【秋季上】【期中】家长会:期中蓄力共赴山海', 'ppt', {
    views: '3.4k阅读',
    collects: 12,
    thumb: 'cover',
    coverTitle: '期中蓄力 共赴山海'
  }),
  T(509, '(2026)放射工作人员培训考试试题(附答案)', 'word', { views: '390阅读', thumb: 'text' }),
  T(510, '2019年四川省对口升学考试研究联合体第一次模拟考试加工制造类专业综合试卷', 'word', {
    views: '150阅读',
    thumb: 'text'
  }),
  T(511, '大学品牌形象塑造研究.pdf', 'pdf', { views: '90阅读', thumb: 'text' }),
  T(512, 'GB/T 19378-2017农药剂型名称及代码.pdf', 'pdf', {
    views: '75阅读',
    thumb: 'cover',
    coverTitle: '农药剂型名称及代码'
  })
];

export const recentBig: DocItem[] = [
  T(601, '机械员考核模拟试题带答案', 'word', { views: '320阅读', thumb: 'text' }),
  T(602, '话务员考核模拟试题带答案', 'word', { views: '280阅读', thumb: 'text' }),
  T(603, '浦江事业编模拟试题带答案', 'word', { views: '410阅读', thumb: 'text' }),
  T(604, '农业经理人战略规划与执行模拟试题带答案', 'word', { views: '190阅读', thumb: 'text' }),
  T(605, '会计综合模拟试题带答案', 'word', { views: '520阅读', thumb: 'text' }),
  T(606, '农业农村金融考核模拟题目带答案', 'word', { views: '260阅读', thumb: 'text' }),
  T(607, '金融学第四版模拟试题带答案', 'word', { views: '380阅读', thumb: 'text' })
];

export const recentLinks: DocItem[] = [
  T(701, '控股集团有限公司人员招聘笔试备考模拟试题带答案', 'word'),
  T(702, '环境监测模拟试题带答案', 'word'),
  T(703, '结构化国企模拟试题带答案', 'word'),
  T(704, '汽车法规模拟试题(含答案)', 'word'),
  T(705, '考试三支一扶模拟试题带答案', 'word'),
  T(706, '汽车钣金实操模拟试题带答案', 'word'),
  T(707, '母婴用品店店员职业发展规划模拟题目带答案', 'word'),
  T(708, '京东入职培训模拟试题带答案', 'word'),
  T(709, '利什曼病血液系统表现模拟试题带答案', 'word'),
  T(710, '工程经济模拟试题带答案', 'word'),
  T(711, '国开电大专科酒店客房服务与管理网上形考、期末', 'word'),
  T(712, '就业政策模拟试题带答案', 'word'),
  T(713, '金融面模拟试题大全带答案', 'word'),
  T(714, '农机G考模拟试题带答案', 'word'),
  T(715, '国家开放大学商务谈判网上形考模拟试题带答案', 'word')
];

export const relatedDocs: DocItem[] = [
  T(801, '交通安全日的活动总结模板', 'word', { views: '77阅读', collects: 0 }),
  T(802, '2024年交通安全日主题活动总结', 'word', { views: '18阅读', collects: 0, badge: 'paid' }),
  T(803, '全国交通安全日活动总结', 'word', { views: '20阅读', collects: 0, badge: 'paid' }),
  T(804, '交通安全日的活动总结范文', 'word', { views: '15阅读', collects: 0, badge: 'paid' }),
  T(805, '2024交通安全日活动总结', 'word', { views: '10阅读', collects: 0, badge: 'paid' }),
  T(806, '学校交通安全日的活动总结', 'word', { views: '27阅读', collects: 0, badge: 'paid' }),
  T(807, '全国交通安全日活动总结报告', 'word', { views: '11阅读', collects: 0, badge: 'paid' }),
  T(808, '全国交通安全日活动总结 (2)', 'word', { views: '18阅读', collects: 0, badge: 'paid' }),
  T(809, '2024全国交通安全日活动总结', 'word', { views: '23阅读', collects: 0, badge: 'paid' }),
  T(810, '全国交通安全日宣传活动总结', 'word', { views: '21阅读', collects: 0, badge: 'paid' }),
  T(811, '2024年上半年交通安全', 'word', { views: '11阅读', collects: 0, badge: 'paid' }),
  T(812, '2024全国交通安全日活动总结 (3)', 'word', { views: '23阅读', collects: 0, badge: 'paid' }),
  T(813, '2024年交通安全日主题宣传', 'word', { views: '10阅读', collects: 0, badge: 'paid' }),
  T(814, '2024年校园交通安全日的活动', 'word', { views: '10阅读', collects: 0, badge: 'paid' }),
  T(815, '交通安全日的活动总结范本', 'word', { views: '13阅读', collects: 0 })
];

export const topCategories = [
  { name: '中考专题', subs: ['最新真题', '复习资料', '教案讲义'] },
  { name: '高考专题', subs: ['最新真题', '复习资料', '教案讲义'] },
  { name: '师生必备', subs: ['试卷习题', '教辅材料', '教案讲义', '教学课件', '班会方案', '家长沟通'] },
  { name: '资格考试', subs: ['司法考试', '教师资格', '英语水平'] },
  { name: '法律合同', subs: ['租赁合同', '借条收据', '买卖合同'] }
];
