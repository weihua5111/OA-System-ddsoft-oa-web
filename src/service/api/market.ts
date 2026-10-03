/**
 * 招标市场 API
 * @author chenweihua
 */
import { request } from '@/service/request';
import {
  fetchAppCategoryList,
  fetchAppRanking,
  fetchCollegeChapterList,
  fetchCollegeMyLearning,
  fetchCollegeStartLearn,
  fetchCollegeUpdateProgress,
  fetchFormMarketDetail,
  fetchFormMarketList,
  fetchHhyMarketAppDetail,
  fetchHhyMarketAppList,
  fetchLibraryBookDetail,
  fetchLibraryBookFavorite,
  fetchLibraryBookList,
  fetchLibraryBookRanking,
  fetchLibraryBookRecommend,
  fetchLibraryBookUnfavorite,
  fetchLibraryCategoryList,
  fetchLibraryChapterList,
  fetchLineTableConfig,
  fetchLineTableList,
  fetchMarketAppMy,
  fetchMobileDeployConfig,
  fetchPcImConfig,
  fetchProcessMarketDetail,
  fetchProcessMarketList,
  fetchTenderAttachments,
  fetchTenderDetailExtended,
  fetchTenderEnroll,
  fetchTenderNoticeDetail,
  fetchTenderNoticeList,
  fetchTenderPublish
} from '@/service/api/market/index';

/** 招标列表查询参数 */
export interface TenderListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  region?: string;
  industry?: string;
  category?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  orderBy?: string;
}

/** 招标详情参数 */
export interface TenderDetailParams {
  id: string | number;
}

/** 招标收藏参数 */
export interface TenderFavoriteParams {
  id: string | number;
}

/** 我的收藏参数 */
export interface MyFavoritesParams {
  pageNo?: number;
  pageSize?: number;
}

/** 公告列表查询参数 */
export interface NoticeListParams {
  pageNo?: number;
  pageSize?: number;
  type?: string;
  keyword?: string;
}

/** 资讯列表查询参数 */
export interface InfoListParams {
  pageNo?: number;
  pageSize?: number;
  category?: string;
  keyword?: string;
}

/** 招标统计 */
export interface TenderStats {
  total: number;
  todayNew: number;
  totalBudget: number;
  opportunities: number;
}

/** 招标项 */
export interface TenderItem {
  id: string | number;
  tenderTitle: string;
  tenderCode?: string;
  tenderType?: string;
  status: string;
  region?: string;
  industry?: string;
  budgetAmount?: number;
  deadline?: string;
  publishTime?: string;
  createTime?: string;
  publisherName?: string;
  publisherAvatar?: string;
  publisherCompany?: string;
  publisherTenders?: number;
  publisherSuccess?: number;
  readCount?: number;
  favoriteCount?: number;
  applyCount?: number;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  contactAddress?: string;
  tenderContent?: string;
  favorited?: boolean;
  tags?: string[];
}

/** 公告项 */
export interface NoticeItem {
  id: string | number;
  title: string;
  type: string;
  typeName?: string;
  content?: string;
  summary?: string;
  publishTime?: string;
  createTime?: string;
  author?: string;
  readCount?: number;
  readStatus?: number;
}

/** 资讯项 */
export interface InfoItem {
  id: string | number;
  title: string;
  category: string;
  categoryName?: string;
  content?: string;
  summary?: string;
  coverImage?: string;
  author?: string;
  publishTime?: string;
  createTime?: string;
  readCount?: number;
}

/** Banner项 */
export interface BannerItem {
  id: string | number;
  image: string;
  title: string;
  subtitle?: string;
  link?: string;
}

/** 分类项 */
export interface CategoryItem {
  id: string | number;
  name: string;
  value?: string;
  icon?: string;
  count?: number;
}

/** API统一返回结果 */
export interface ApiResult<T> {
  code: number;
  data: T;
  msg?: string;
  message?: string;
}

/** 分页结果 */
export interface PageResult<T> {
  list: T[];
  records?: T[];
  total: number;
  pageNo: number;
  pageSize: number;
  totalPages?: number;
}

/** Mock招标列表数据 */
const generateMockTenderList = (params: TenderListParams): PageResult<TenderItem> => {
  const list: TenderItem[] = [];
  const total = 156;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const titles = [
    '智慧城市信息系统升级采购项目',
    '医院信息管理系统升级改造项目',
    '政务云服务平台运维服务采购',
    '智慧校园一期工程建设咨询',
    '城市交通智能化改造采购项目',
    '企业数字化转型咨询服务',
    '网络安全等级保护建设项目',
    '智能园区系统集成项目',
    '数字化办公管理系统采购',
    '视频会议系统建设采购'
  ];

  const regions = ['北京市', '上海市', '广东省', '浙江省', '江苏省', '四川省', '湖北省', '山东省'];
  const industries = ['IT服务', '工程建设', '咨询服务', '物资采购', '其他'];
  const statuses = ['pending', 'ongoing', 'finished'];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    list.push({
      id: `tender_${index + 1}`,
      tenderTitle: titles[index % titles.length],
      tenderCode: `ZB2026${String(index + 1).padStart(4, '0')}`,
      tenderType: industries[index % industries.length],
      status: statuses[index % statuses.length],
      region: regions[index % regions.length],
      industry: industries[index % industries.length],
      budgetAmount: Math.floor(Math.random() * 500 + 10) * 10000,
      deadline: '2026-05-15',
      publishTime: '2026-03-15 09:30:00',
      createTime: '2026-03-15 09:30:00',
      publisherName: '张经理',
      publisherAvatar: '',
      publisherCompany: '北京科技有限公司',
      readCount: Math.floor(Math.random() * 1000),
      favoriteCount: Math.floor(Math.random() * 100),
      applyCount: Math.floor(Math.random() * 50),
      favorited: Math.random() > 0.7
    });
  }

  return { list, total, pageNo, pageSize };
};

/** Mock公告列表数据 */
const generateMockNoticeList = (params: NoticeListParams): PageResult<NoticeItem> => {
  const list: NoticeItem[] = [];
  const total = 45;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const titles = [
    '关于2026年度供应商资质审核的通知',
    '2026年第一季度采购代理机构考核结果公示',
    '关于规范采购流程的通知',
    '关于开展政府采购代理机构专项检查的通知',
    '关于优化营商环境的通知',
    '关于加强招投标监管的通知'
  ];

  const types = ['system', 'policy', 'guide'];
  const typeNames = { system: '系统通知', policy: '政策法规', guide: '操作指南' };

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const type = types[index % types.length];
    list.push({
      id: `notice_${index + 1}`,
      title: titles[index % titles.length],
      type,
      typeName: typeNames[type as keyof typeof typeNames],
      summary: '为规范政府采购行为，提高采购效率，现将相关事项通知如下，请各代理机构严格执行...',
      publishTime: '2026-03-20 10:00:00',
      createTime: '2026-03-20 10:00:00',
      author: '管理员',
      readCount: Math.floor(Math.random() * 500),
      readStatus: Math.random() > 0.3 ? 1 : 0
    });
  }

  return { list, total, pageNo, pageSize };
};

/** Mock资讯列表数据 */
const generateMockInfoList = (params: InfoListParams): PageResult<InfoItem> => {
  const list: InfoItem[] = [];
  const total = 32;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const titles = [
    '最新政府采购政策解读与实操要点',
    '招投标流程优化与效率提升方案',
    '供应商管理最佳实践分享',
    '数字化转型背景下的采购新模式',
    '政府采购法实施条例解读',
    '招投标争议解决机制研究'
  ];

  const categories = ['policy', 'law', 'practice', 'guide'];
  const categoryNames = { policy: '政策法规', law: '法律法规', practice: '实务操作', guide: '操作指南' };

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const category = categories[index % categories.length];
    list.push({
      id: `info_${index + 1}`,
      title: titles[index % titles.length],
      category,
      categoryName: categoryNames[category as keyof typeof categoryNames],
      summary: '本文详细介绍了最新政策的主要变化及对企业的影响，为相关从业者提供参考...',
      coverImage: `https://picsum.photos/400/200?random=${index}`,
      author: '政策研究员',
      publishTime: '2026-03-18 14:00:00',
      createTime: '2026-03-18 14:00:00',
      readCount: Math.floor(Math.random() * 1000)
    });
  }

  return { list, total, pageNo, pageSize };
};

/** API函数 */

/** 获取招标列表 */
export const fetchTenderList = (params: TenderListParams) => {
  return new Promise<PageResult<TenderItem>>(resolve => {
    setTimeout(() => {
      resolve(generateMockTenderList(params));
    }, 300);
  });
};

/** 获取招标详情 */
export const fetchTenderDetail = (id: string | number) => {
  return new Promise<TenderItem>(resolve => {
    setTimeout(() => {
      resolve({
        id,
        tenderTitle: '智慧城市信息系统升级采购项目',
        tenderCode: 'ZB202603150001',
        tenderType: 'IT服务',
        status: 'pending',
        region: '北京市',
        industry: 'IT服务',
        budgetAmount: 5000000,
        deadline: '2026-05-15 18:00:00',
        publishTime: '2026-03-15 09:30:00',
        createTime: '2026-03-15 09:30:00',
        publisherName: '张经理',
        publisherCompany: '北京科技有限公司',
        publisherTenders: 25,
        publisherSuccess: 18,
        readCount: 856,
        favoriteCount: 45,
        applyCount: 12,
        contactPerson: '张经理',
        contactPhone: '010-12345678',
        contactEmail: 'lilian@company.com',
        contactAddress: '北京市朝阳区建国路88号',
        tenderContent: `<p>智慧城市建设项目实施方案</p>
<p>本项目旨在通过信息化手段提升城市管理服务水平，打造智慧化城市管理体系。我公司凭借丰富的项目经验和专业技术团队，为贵单位提供全方位的智慧城市解决方案。</p>
<p>项目主要内容包括：</p>
<ul>
<li>城市数据中心建设与运维</li>
<li>智慧交通管理系统部署</li>
<li>智慧安防监控系统集成</li>
<li>城市公共服务平台开发</li>
</ul>
<p>项目实施计划</p>
<ol>
<li>第一阶段：需求调研与方案设计（2个月）</li>
<li>第二阶段：系统开发与部署（6个月）</li>
<li>第三阶段：试运行与优化（2个月）</li>
<li>第四阶段：正式上线与验收（1个月）</li>
</ol>
<p>项目预期成果</p>
<p>通过本项目的实施，将显著提升城市管理效率，为市民提供更加便捷的公共服务。</p>
<p>联系方式：010-12345678</p>`,
        favorited: false
      });
    }, 300);
  });
};

/** 获取招标统计 */
export const fetchTenderStats = () => {
  return new Promise<TenderStats>(resolve => {
    setTimeout(() => {
      resolve({
        total: 156,
        todayNew: 12,
        totalBudget: 285600000,
        opportunities: 89
      });
    }, 200);
  });
};

/** 收藏招标 */
export const fetchTenderFavorite = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '收藏成功' });
    }, 200);
  });
};

/** 取消收藏招标 */
export const fetchTenderUnfavorite = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '取消收藏成功' });
    }, 200);
  });
};

/** 获取我的收藏列表 */
export const fetchTenderMyFavorites = (params: MyFavoritesParams) => {
  return new Promise<PageResult<TenderItem>>(resolve => {
    setTimeout(() => {
      const mockParams: TenderListParams = { ...params };
      const result = generateMockTenderList(mockParams);
      result.list = result.list.map(item => ({ ...item, favorited: true }));
      resolve(result);
    }, 300);
  });
};

/** 获取公告列表 */
export const fetchNoticeList = (params: NoticeListParams) => {
  return new Promise<PageResult<NoticeItem>>(resolve => {
    setTimeout(() => {
      resolve(generateMockNoticeList(params));
    }, 300);
  });
};

/** 获取公告详情 */
export const fetchNoticeDetail = (id: string | number) => {
  return new Promise<NoticeItem>(resolve => {
    setTimeout(() => {
      resolve({
        id,
        title: '关于2026年度供应商资质审核的通知',
        type: 'system',
        typeName: '系统通知',
        content:
          '<p>各供应商注意：</p><p>为规范政府采购行为，确保采购质量，现组织开展2026年度供应商资质审核工作，请各供应商按时提交审核材料...</p>',
        summary: '为规范政府采购行为，确保采购质量，现组织开展2026年度供应商资质审核工作...',
        publishTime: '2026-03-20 10:00:00',
        createTime: '2026-03-20 10:00:00',
        author: '管理员',
        readCount: 256
      });
    }, 300);
  });
};

/** 获取资讯列表 */
export const fetchInfoList = (params: InfoListParams) => {
  return new Promise<PageResult<InfoItem>>(resolve => {
    setTimeout(() => {
      resolve(generateMockInfoList(params));
    }, 300);
  });
};

/** 获取资讯详情 */
export const fetchInfoDetail = (id: string | number) => {
  return new Promise<InfoItem>(resolve => {
    setTimeout(() => {
      resolve({
        id,
        title: '最新政府采购政策解读与实操要点',
        category: 'policy',
        categoryName: '政策法规',
        content: '<p>本文详细介绍了2026年最新政府采购政策的主要变化...</p>',
        summary: '本文详细介绍了2026年最新政府采购政策的主要变化及对企业的影响，为相关从业者提供参考...',
        coverImage: 'https://picsum.photos/800/400?random=1',
        author: '政策研究员',
        publishTime: '2026-03-18 14:00:00',
        createTime: '2026-03-18 14:00:00',
        readCount: 1523
      });
    }, 300);
  });
};

/** 获取Banner列表 */
export const fetchBannerList = () => {
  return new Promise<BannerItem[]>(resolve => {
    setTimeout(() => {
      resolve([
        {
          id: 1,
          image: 'https://picsum.photos/1200/400?random=10',
          title: '智慧城市建设解决方案',
          subtitle: '专业的信息化建设服务，助力企业数字化转型',
          link: '/market/tender'
        },
        {
          id: 2,
          image: 'https://picsum.photos/1200/400?random=11',
          title: '政府采购培训课程',
          subtitle: '专业的培训服务，提升采购人员专业能力',
          link: '/market/tender'
        },
        {
          id: 3,
          image: 'https://picsum.photos/1200/400?random=12',
          title: '供应商入驻招募',
          subtitle: '优质供应商招募中，欢迎加入我们的采购平台',
          link: '/market/tender'
        }
      ]);
    }, 200);
  });
};

/** 获取分类列表 */
export const fetchCategoryList = () => {
  return new Promise<CategoryItem[]>(resolve => {
    setTimeout(() => {
      resolve([
        { id: 'all', name: '全部分类', count: 156 },
        { id: 'it', name: 'IT服务', count: 45 },
        { id: 'engineering', name: '工程建设', count: 38 },
        { id: 'consulting', name: '咨询服务', count: 28 },
        { id: 'goods', name: '物资采购', count: 25 },
        { id: 'other', name: '其他', count: 20 }
      ]);
    }, 200);
  });
};

/** 学院课程项 */
export interface CollegeCourseItem {
  id: string | number;
  courseName: string;
  categoryId?: string | number;
  categoryName?: string;
  columnId?: string | number;
  columnName?: string;
  coverImage?: string;
  courseDesc?: string;
  courseContent?: string;
  isFree?: boolean;
  price?: number;
  status?: 'pending' | 'published' | 'offline' | 'rejected';
  studentCount?: number;
  teacherName?: string;
  duration?: number;
  rating?: number;
  createTime?: string;
  chapters?: { chapterName: string; videoUrl: string; duration: number }[];
}

/** 学院课程列表参数 */
export interface CollegeCourseListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string | number;
  type?: string;
  sortBy?: string;
}

/** Mock学院分类数据 */
const generateMockCollegeCategories = (): CategoryItem[] => [
  { id: 1, name: '前端开发' },
  { id: 2, name: '后端开发' },
  { id: 3, name: '运维部署' },
  { id: 4, name: '产品设计' },
  { id: 5, name: '人工智能' }
];

/** Mock学院栏目数据 */
const generateMockCollegeColumns = (): CategoryItem[] => [
  { id: 1, name: '精品课程' },
  { id: 2, name: '实战项目' },
  { id: 3, name: '内部培训' },
  { id: 4, name: '公开课' }
];

/** Mock学院课程数据 */
const generateMockCollegeCourses = (): CollegeCourseItem[] => {
  const categories = generateMockCollegeCategories();
  const columns = generateMockCollegeColumns();

  return Array.from({ length: 18 }, (_, index) => {
    const category = categories[index % categories.length];
    const column = columns[index % columns.length];
    const id = index + 1;
    const isFree = index % 3 === 0;
    const statusList: CollegeCourseItem['status'][] = ['pending', 'published', 'offline'];

    return {
      id,
      courseName: [
        'Vue 3 企业级项目实战',
        'Spring Boot 微服务开发',
        'Docker 与 Kubernetes 入门',
        '产品设计方法论',
        'AI 应用开发基础'
      ][index % 5],
      categoryId: category.id,
      categoryName: category.name,
      columnId: column.id,
      columnName: column.name,
      coverImage: `https://picsum.photos/240/135?random=${id + 300}`,
      courseDesc: '面向企业业务场景的系统化课程，包含理论讲解与实践案例。',
      courseContent: '<p>这是课程详情示例内容。</p>',
      isFree,
      price: isFree ? 0 : 99 + index * 10,
      status: statusList[index % statusList.length],
      studentCount: 100 + index * 23,
      teacherName: ['张老师', '李老师', '王老师'][index % 3],
      duration: 60 + index * 5,
      rating: 4 + (index % 10) / 10,
      createTime: `2026-03-${String((index % 28) + 1).padStart(2, '0')} 10:00:00`,
      chapters: [
        { chapterName: '课程介绍', videoUrl: 'https://example.com/video-1', duration: 15 },
        { chapterName: '核心知识', videoUrl: 'https://example.com/video-2', duration: 30 },
        { chapterName: '案例实战', videoUrl: 'https://example.com/video-3', duration: 45 }
      ]
    };
  });
};

/** 获取学院分类列表 */
export const fetchCollegeCategoryList = () => {
  return new Promise<CategoryItem[]>(resolve => {
    setTimeout(() => resolve(generateMockCollegeCategories()), 200);
  });
};

/** 获取学院栏目列表 */
export const fetchCollegeColumnList = () => {
  return new Promise<CategoryItem[]>(resolve => {
    setTimeout(() => resolve(generateMockCollegeColumns()), 200);
  });
};

/** 获取学院课程列表 */
export const fetchCollegeCourseList = (params: CollegeCourseListParams = {}) => {
  return new Promise<PageResult<CollegeCourseItem>>(resolve => {
    setTimeout(() => {
      let list = generateMockCollegeCourses();

      if (params.keyword) {
        const keyword = String(params.keyword).trim().toLowerCase();
        list = list.filter(item => item.courseName.toLowerCase().includes(keyword));
      }

      if (
        params.categoryId !== undefined &&
        params.categoryId !== null &&
        params.categoryId !== '' &&
        params.categoryId !== 'all'
      ) {
        list = list.filter(item => String(item.categoryId) === String(params.categoryId));
      }

      if (params.sortBy === 'createTime') {
        list = [...list].sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)));
      }

      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 10;
      const start = (pageNo - 1) * pageSize;
      const records = list.slice(start, start + pageSize);

      resolve({
        list: records,
        records,
        total: list.length,
        pageNo,
        pageSize,
        totalPages: Math.ceil(list.length / pageSize)
      });
    }, 250);
  });
};

/** 获取学院课程详情 */
export const fetchCollegeCourseDetail = (id: string | number) => {
  return new Promise<CollegeCourseItem | null>(resolve => {
    setTimeout(() => {
      const item = generateMockCollegeCourses().find(course => String(course.id) === String(id)) || null;
      resolve(item);
    }, 200);
  });
};

export {
  fetchAppCategoryList,
  fetchAppRanking,
  fetchCollegeChapterList,
  fetchCollegeMyLearning,
  fetchCollegeStartLearn,
  fetchCollegeUpdateProgress,
  fetchFormMarketDetail,
  fetchFormMarketList,
  fetchHhyMarketAppDetail,
  fetchHhyMarketAppList,
  fetchLibraryBookDetail,
  fetchLibraryBookList,
  fetchLibraryBookRanking,
  fetchLibraryBookRecommend,
  fetchLibraryCategoryList,
  fetchLibraryChapterList,
  fetchLibraryBookFavorite,
  fetchLibraryBookUnfavorite,
  fetchLineTableConfig,
  fetchLineTableList,
  fetchMarketAppMy,
  fetchMobileDeployConfig,
  fetchPcImConfig,
  fetchProcessMarketDetail,
  fetchProcessMarketList,
  fetchTenderAttachments,
  fetchTenderDetailExtended,
  fetchTenderEnroll,
  fetchTenderNoticeDetail,
  fetchTenderNoticeList,
  fetchTenderPublish
};

export const fetchMarketAppList = fetchHhyMarketAppList;
export const fetchMarketAppDetail = fetchHhyMarketAppDetail;
export const fetchCourseList = fetchCollegeCourseList;

/** 百科分类项 */
export interface WikiCategoryItem {
  id: string | number;
  categoryName: string;
  entryCount?: number;
  icon?: string;
}

/** 百科词条项 */
export interface WikiEntryItem {
  id: string | number;
  entryTitle: string;
  categoryId?: string | number;
  categoryName?: string;
  entryContent?: string;
  summary?: string;
  tags?: string[];
  viewCount?: number;
  likeCount?: number;
  favoriteCount?: number;
  version?: number;
  contributorName?: string;
  updateTime?: string;
  createTime?: string;
  references?: { title?: string; description?: string; url: string }[];
}

/** 百科词条列表参数 */
export interface WikiEntryListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string | number;
}

/** 百科词条保存参数 */
export interface WikiEntrySaveParams {
  entryTitle: string;
  entryContent: string;
  categoryId?: string | number;
  changeContent?: string;
}

/** 百科版本项 */
export interface WikiVersionItem {
  id: string;
  version: number;
  changeContent?: string;
  updateTime: string;
  contributorName?: string;
}

const generateMockWikiCategories = (): WikiCategoryItem[] => [
  { id: 1, categoryName: 'IT技术', entryCount: 36, icon: 'chip' },
  { id: 2, categoryName: '企业管理', entryCount: 24, icon: 'business' },
  { id: 3, categoryName: '行业知识', entryCount: 18, icon: 'library' },
  { id: 4, categoryName: '生活百科', entryCount: 12, icon: 'food' },
  { id: 5, categoryName: '其他', entryCount: 9, icon: 'construct' }
];

const generateMockWikiEntries = (): WikiEntryItem[] => {
  const categories = generateMockWikiCategories();

  return Array.from({ length: 24 }, (_, index) => {
    const category = categories[index % categories.length];
    const id = index + 1;
    const title = [
      'Vue 3 组合式 API 指南',
      '微服务架构设计原则',
      '企业 OKR 制度详解',
      '网络安全基础知识',
      '知识库内容治理规范'
    ][index % 5];

    return {
      id,
      entryTitle: title,
      categoryId: category.id,
      categoryName: category.categoryName,
      entryContent: `<h1>${title}</h1><h2 id="heading-0">概述</h2><p>这是 ${title} 的示例正文内容，用于页面联调。</p><h2 id="heading-1">实践建议</h2><p>这里提供若干实践建议与说明。</p>`,
      summary: `${title} 相关的基础介绍、核心概念与实践建议。`,
      tags: ['知识库', '示例', category.categoryName],
      viewCount: 200 + index * 17,
      likeCount: 30 + index,
      favoriteCount: 12 + (index % 8),
      version: 1 + (index % 4),
      contributorName: ['张三', '李四', '王五'][index % 3],
      updateTime: `2026-04-${String((index % 28) + 1).padStart(2, '0')} 09:30:00`,
      createTime: `2026-03-${String((index % 28) + 1).padStart(2, '0')} 10:00:00`,
      references: [
        { title: '官方文档', description: '参考资料', url: 'https://example.com/doc' },
        { title: '实践案例', description: '案例链接', url: 'https://example.com/case' }
      ]
    };
  });
};

/** 获取百科分类列表 */
export const fetchWikiCategoryList = () => {
  return new Promise<WikiCategoryItem[]>(resolve => {
    setTimeout(() => resolve(generateMockWikiCategories()), 200);
  });
};

/** 获取百科词条列表 */
export const fetchWikiEntryList = (params: WikiEntryListParams = {}) => {
  return new Promise<PageResult<WikiEntryItem>>(resolve => {
    setTimeout(() => {
      let list = generateMockWikiEntries();

      if (params.keyword) {
        const keyword = String(params.keyword).trim().toLowerCase();
        list = list.filter(item => item.entryTitle.toLowerCase().includes(keyword));
      }

      if (
        params.categoryId !== undefined &&
        params.categoryId !== null &&
        params.categoryId !== '' &&
        params.categoryId !== 'all'
      ) {
        list = list.filter(item => String(item.categoryId) === String(params.categoryId));
      }

      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 10;
      const start = (pageNo - 1) * pageSize;
      const records = list.slice(start, start + pageSize);

      resolve({
        list: records,
        records,
        total: list.length,
        pageNo,
        pageSize,
        totalPages: Math.ceil(list.length / pageSize)
      });
    }, 250);
  });
};

/** 获取百科词条详情 */
export const fetchWikiEntryDetail = (id: string | number) => {
  return new Promise<WikiEntryItem | null>(resolve => {
    setTimeout(() => {
      const item = generateMockWikiEntries().find(entry => String(entry.id) === String(id)) || null;
      resolve(item);
    }, 200);
  });
};

/** 创建百科词条 */
export const fetchWikiEntryCreate = (data: WikiEntrySaveParams) => {
  return new Promise<{ code: number; msg: string; data: WikiEntryItem }>(resolve => {
    setTimeout(() => {
      resolve({
        code: 0,
        msg: '创建成功',
        data: {
          id: `wiki-${Date.now()}`,
          entryTitle: data.entryTitle,
          entryContent: data.entryContent,
          categoryId: data.categoryId,
          version: 1,
          updateTime: '2026-06-07 11:40:00'
        }
      });
    }, 300);
  });
};

/** 更新百科词条 */
export const fetchWikiEntryUpdate = (id: string | number, data: WikiEntrySaveParams) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => {
      resolve({
        code: 0,
        msg: '更新成功',
        data: { id }
      });
    }, 300);
  });
};

/** 获取百科版本列表 */
export const fetchWikiVersionList = (id: string | number) => {
  return new Promise<WikiVersionItem[]>(resolve => {
    setTimeout(() => {
      resolve([
        {
          id: `${id}-v3`,
          version: 3,
          changeContent: '补充实践建议',
          updateTime: '2026-05-20 14:00:00',
          contributorName: '张三'
        },
        {
          id: `${id}-v2`,
          version: 2,
          changeContent: '修正术语说明',
          updateTime: '2026-05-10 11:20:00',
          contributorName: '李四'
        },
        {
          id: `${id}-v1`,
          version: 1,
          changeContent: '首次创建',
          updateTime: '2026-04-28 09:00:00',
          contributorName: '王五'
        }
      ]);
    }, 200);
  });
};

/** 百科点赞 */
export const fetchWikiEntryLike = (id: string | number) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '点赞成功', data: { id } }), 120);
  });
};

/** 百科收藏 */
export const fetchWikiEntryFavorite = (id: string | number) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '收藏成功', data: { id } }), 120);
  });
};

/** 获取地区列表 */
export const fetchRegionList = () => {
  return new Promise<CategoryItem[]>(resolve => {
    setTimeout(() => {
      resolve([
        { id: 'all', name: '全国', count: 156 },
        { id: 'north', name: '华北地区', count: 35 },
        { id: 'east', name: '华东地区', count: 42 },
        { id: 'south', name: '华南地区', count: 38 },
        { id: 'center', name: '华中地区', count: 18 },
        { id: 'southwest', name: '西南地区', count: 12 },
        { id: 'northwest', name: '西北地区', count: 8 },
        { id: 'northeast', name: '东北地区', count: 6 }
      ]);
    }, 200);
  });
};

// ============================================================
// 知识库 API - Library API
// ============================================================

/** 知识库文件列表查询参数 */
export interface LibraryFileListParams {
  pageNo?: number;
  pageSize?: number;
  moduleId?: number;
  id?: string;
  lanmu?: string; // 栏目ID
  mold?: string; // 模型ID
  title?: string;
  keyword?: string;
  managerAuth?: number; // 1=管理员 2=普通用户
  volumeSort?: boolean; // 按卷宗排序
  orderBy?: string; // 排序:"volume desc"
}

/** 知识库文件项 */
export interface LibraryFileItem {
  id: string | number;
  fileName?: string;
  title?: string;
  subtitle?: string;
  cover?: string;
  thumbnailPath?: string;
  label?: string;
  briefing?: string;
  content?: string;
  fileShowNames?: string; // w=word p=ppt x=excel
  fileType?: string;
  path?: string;
  parentPath?: string;
  score?: number;
  download?: number;
  readCount?: number;
  rating?: number;
  createTime?: string;
}

/** 知识库文件列表响应 */
export interface LibraryFileListResponse {
  fileDatas: LibraryFileItem[];
  fansCount?: number;
  followCount?: number;
  browseCount?: number;
  user?: {
    name: string;
    photo: string;
    company?: { name: string };
    postName?: string;
  };
}

/** 知识库栏目 */
export interface LibraryColumn {
  id: string;
  name: string;
  managerAuth?: number;
}

/** 知识库分类项/模型项 */
export interface LibraryClassItem {
  id: string;
  columnId: string;
  columnName: string;
  name: string;
}

/** 知识库用户信息 */
export interface LibraryUserInfo {
  fansCount: number;
  followCount: number;
  browseCount: number;
  user: {
    name: string;
    photo: string;
    company?: { name: string };
    postName?: string;
  };
}

/** 知识库Banner分组 */
export type LibraryBannerGroup = LibraryFileItem[];

/** 知识库文件夹节点 */
export interface LibraryFolderNode {
  id: string;
  fileShowName: string;
  fileType: string;
  children?: LibraryFolderNode[];
}

/** 知识库搜索热词参数 */
export interface LibrarySearchHotParams {
  pageNo?: number;
  pageSize?: number;
  orderBy?: string;
}

/** 创建知识库文档参数 */
export interface CreateLibraryDocParams {
  parentPath?: string;
  fileType?: string;
  fileName?: string;
  cover?: string;
  path?: string;
  title?: string;
  subtitle?: string;
  briefing?: string;
  type?: number;
  lanmu?: string;
  mold?: string;
  label?: string;
}

/** Mock栏目数据 */
const generateMockLibraryColumns = (): LibraryColumn[] => [
  { id: 'col-1', name: '技术文档库', managerAuth: 1 },
  { id: 'col-2', name: '产品手册库', managerAuth: 2 },
  { id: 'col-3', name: '培训资料库', managerAuth: 2 },
  { id: 'col-4', name: '模板素材库', managerAuth: 2 }
];

/** Mock分类数据 */
const generateMockLibraryClasses = (columnId: string): LibraryClassItem[] => {
  const map: Record<string, LibraryClassItem[]> = {
    'col-1': [
      { id: 'cls-1-1', columnId: 'col-1', columnName: '技术文档库', name: 'Word文档' },
      { id: 'cls-1-2', columnId: 'col-1', columnName: '技术文档库', name: 'PPT演示' },
      { id: 'cls-1-3', columnId: 'col-1', columnName: '技术文档库', name: 'Excel表格' }
    ],
    'col-2': [
      { id: 'cls-2-1', columnId: 'col-2', columnName: '产品手册库', name: 'Java开发指南' },
      { id: 'cls-2-2', columnId: 'col-2', columnName: '产品手册库', name: '前端开发指南' },
      { id: 'cls-2-3', columnId: 'col-2', columnName: '产品手册库', name: '运维手册' }
    ],
    'col-3': [
      { id: 'cls-3-1', columnId: 'col-3', columnName: '培训资料库', name: '新员工培训' },
      { id: 'cls-3-2', columnId: 'col-3', columnName: '培训资料库', name: '技能提升培训' }
    ],
    'col-4': [
      { id: 'cls-4-1', columnId: 'col-4', columnName: '模板素材库', name: '合同模板' },
      { id: 'cls-4-2', columnId: 'col-4', columnName: '模板素材库', name: '报告模板' }
    ]
  };
  return (
    map[columnId] || [
      { id: `${columnId}-1`, columnId, columnName: '分类', name: '分类A' },
      { id: `${columnId}-2`, columnId, columnName: '分类', name: '分类B' },
      { id: `${columnId}-3`, columnId, columnName: '分类', name: '分类C' }
    ]
  );
};

/** Mock文件数据 */
const generateMockLibraryFiles = (params: LibraryFileListParams): LibraryFileItem[] => {
  const titles = [
    'Spring Boot 企业级应用开发指南',
    'Vue3 企业级应用实战教程',
    'MySQL 数据库性能优化与实践',
    'Kubernetes 容器编排实战',
    'Python 数据分析与机器学习',
    '企业数字化转型解决方案',
    'Redis 缓存技术与最佳实践',
    '微服务架构设计与实现',
    'DevOps 持续集成与部署实践',
    '企业级项目管理实践指南'
  ];

  const fileTypes = [
    { ext: 'docx', icon: 'w', label: 'Word文档' },
    { ext: 'pptx', icon: 'p', label: 'PPT演示' },
    { ext: 'xlsx', icon: 'x', label: 'Excel表格' }
  ];

  const count = params.pageSize || 5;
  return Array.from({ length: count }, (_, i) => {
    const ft = fileTypes[i % 3];
    return {
      id: `lib-file-${i + 1}`,
      fileName: `${titles[i % titles.length]}.${ft.ext}`,
      title: titles[i % titles.length],
      cover: `https://picsum.photos/240/147?random=${i + 100}`,
      thumbnailPath: `https://picsum.photos/240/147?random=${i + 100}`,
      label: ['热门推荐', '最新上传', '精选文档'][i % 3],
      briefing: '本资料详细介绍了相关技术的原理、实践方法和最佳实践，适用于企业级应用开发参考。',
      fileShowNames: ft.icon,
      fileType: ft.ext,
      score: 4 + Math.random(),
      download: Math.floor(Math.random() * 10000),
      readCount: Math.floor(Math.random() * 50000),
      rating: 4 + Math.random() * 0.8,
      createTime: '2026-03-15 10:00:00'
    };
  });
};

/** Mock用户数据 */
const generateMockLibraryUser = (): LibraryUserInfo => ({
  fansCount: 128,
  followCount: 45,
  browseCount: 1024,
  user: {
    name: '技术总监',
    photo: 'https://picsum.photos/45/45?random=1',
    company: { name: '科技有限公司' },
    postName: '技术总监'
  }
});

/** Mock文件夹树数据 */
const generateMockFolderTree = (): any => {
  return [
    {
      id: 'folder-1',
      fileShowName: '技术文档',
      fileType: 'folder',
      children: [
        { id: 'folder-1-1', fileShowName: 'Java', fileType: 'folder', children: [] },
        { id: 'folder-1-2', fileShowName: '前端', fileType: 'folder', children: [] }
      ]
    },
    {
      id: 'folder-2',
      fileShowName: '培训资料',
      fileType: 'folder',
      children: []
    },
    {
      id: 'folder-3',
      fileShowName: '项目文档',
      fileType: 'folder',
      children: []
    }
  ];
};

/** API函数 */

/** 获取知识库栏目列表 */
export const fetchLibraryColumns = (moduleId: number = 7, managerAuth?: number) => {
  return new Promise<LibraryColumn[]>(resolve => {
    setTimeout(() => {
      let cols = generateMockLibraryColumns();
      if (managerAuth) cols = cols.filter(c => c.managerAuth === managerAuth);
      resolve(cols);
    }, 200);
  });
};

/** 获取知识库分类列表 */
export const fetchLibraryClasses = (moduleId: number = 7, columnId: string) => {
  return new Promise<LibraryClassItem[]>(resolve => {
    setTimeout(() => resolve(generateMockLibraryClasses(columnId)), 200);
  });
};

/** 获取知识库文件列表 */
export const fetchLibraryFileList = (params: LibraryFileListParams = {}) => {
  return new Promise<LibraryFileListResponse>(resolve => {
    setTimeout(() => {
      const files = generateMockLibraryFiles(params);
      const user = params.managerAuth === 1 ? generateMockLibraryUser() : undefined;
      resolve({ fileDatas: files, ...user });
    }, 300);
  });
};

/** 获取知识库用户信息 */
export const fetchLibraryUserInfo = () => {
  return new Promise<LibraryUserInfo>(resolve => {
    setTimeout(() => resolve(generateMockLibraryUser()), 200);
  });
};

/** 获取热门搜索词 */
export const fetchLibrarySearchHot = (params: LibrarySearchHotParams = {}) => {
  return new Promise<string[]>(resolve => {
    setTimeout(() => {
      resolve(['Java', 'Spring', 'Vue', '数据库优化', 'Python', 'Docker', 'K8s']);
    }, 200);
  });
};

/** 获取文件夹目录树 */
export const fetchLibraryFolderTree = () => {
  return new Promise<LibraryFolderNode[]>(resolve => {
    setTimeout(() => resolve(generateMockFolderTree()), 200);
  });
};

/** 获取文件夹子节点 */
export const fetchLibraryFolderChildren = (fileId: string) => {
  return new Promise<LibraryFolderNode[]>(resolve => {
    setTimeout(() => {
      resolve([
        { id: `child-${fileId}-1`, fileShowName: '子文件夹A', fileType: 'folder', children: [] },
        { id: `child-${fileId}-2`, fileShowName: '子文件夹B', fileType: 'folder', children: [] }
      ]);
    }, 200);
  });
};

/** 创建知识库文档 */
export const createLibraryDoc = (params: CreateLibraryDocParams) => {
  return new Promise(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '创建成功', data: { id: `new-doc-${Date.now()}` } }), 500);
  });
};

/** 增加阅读数 */
export const incrementLibraryReadCount = (fileId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '更新成功' }), 100);
  });
};

/** 增加下载数 */
export const incrementLibraryDownloadCount = (fileId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '更新成功' }), 100);
  });
};

/** 获取知识库排行榜 */
export const fetchLibraryRanking = (type: 'hot' | 'week' | 'month' = 'hot') => {
  return new Promise<LibraryFileItem[]>(resolve => {
    setTimeout(() => {
      const files = generateMockLibraryFiles({ pageSize: 10 });
      files.forEach((f, i) => {
        f.score = 5 - i * 0.3 + Math.random() * 0.5;
        f.download = (10 - i) * 1234 + Math.floor(Math.random() * 100);
        f.readCount = (10 - i) * 5678 + Math.floor(Math.random() * 500);
      });
      resolve(files);
    }, 300);
  });
};

// ============================================================
// 问答社区 API
// ============================================================

/** 问答问题项 */
export interface AnswerQuestion {
  id: string | number;
  questionTitle: string;
  questionContent?: string;
  categoryName?: string;
  categoryId?: string;
  tags?: string[];
  rewardPoints?: number;
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  readCount?: number;
  answerCount?: number;
  followCount?: number;
  accepted?: boolean;
  isFollowing?: boolean;
  isFavorited?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** 问答回答项 */
export interface AnswerItem {
  id: string | number;
  questionId: string | number;
  answerContent: string;
  userId: string | number;
  userName?: string;
  userPhoto?: string;
  likeCount?: number;
  dislikeCount?: number;
  accepted?: boolean;
  isFavorited?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** 问答用户信息 */
export interface AnswerUser {
  id: string | number;
  userName: string;
  userPhoto?: string;
  domain?: string;
  answerCount?: number;
  acceptedCount?: number;
  acceptedRate?: number;
  totalLikes?: number;
  rank?: number;
}

/** 问答标签 */
export interface AnswerTag {
  id: string | number;
  name: string;
  count?: number;
  color?: string;
}

/** 问答排行项 */
export interface AnswerRankingItem {
  id: string | number;
  type?: 'user' | 'question';
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  questionId?: string | number;
  questionTitle?: string;
  title?: string;
  answerCount?: number;
  acceptedCount?: number;
  acceptedRate?: number;
  readCount?: number;
  accepted?: boolean;
  score?: number;
}

/** 问答问题列表查询参数 */
export interface AnswerQuestionListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string;
  sortBy?: 'new' | 'hot' | 'unanswered';
  tags?: string[];
  userId?: string | number;
  isMyQuestion?: boolean;
}

/** 问答回答列表查询参数 */
export interface AnswerListParams {
  pageNo?: number;
  pageSize?: number;
  questionId: string | number;
  sortBy?: 'default' | 'likes' | 'time';
  userId?: string | number;
  isMyAnswer?: boolean;
}

/** 创建问题参数 */
export interface CreateQuestionParams {
  categoryId: string;
  title: string;
  content: string;
  tags?: string[];
  rewardPoints?: number;
  isPublic?: boolean;
}

/** 创建回答参数 */
export interface CreateAnswerParams {
  questionId: string | number;
  content: string;
  attachments?: string[];
  isAnonymous?: boolean;
}

/** 问答统计 */
export interface AnswerStats {
  questionCount: number;
  answerCount: number;
  userCount: number;
  acceptedCount: number;
  todayNewQuestions: number;
}

/** Mock问题列表数据 */
const generateMockQuestionList = (params: AnswerQuestionListParams): { list: AnswerQuestion[]; total: number } => {
  const list: AnswerQuestion[] = [];
  const total = 156;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const titles = [
    'Flowable流程引擎如何实现动态表单处理',
    'PostgreSQL 数据库索引优化与实践',
    'Vue3 组件库开发实战经验分享',
    'Spring Boot 微服务架构设计问题',
    'Docker 容器网络配置详解',
    'Kubernetes Pod 调度策略分析',
    'React Hooks 使用最佳实践',
    'TypeScript 类型体操技巧分享',
    '企业数字化转型解决方案',
    'Redis 缓存穿透与雪崩处理'
  ];

  const categories = [
    { id: 'it', name: 'IT技术' },
    { id: 'process', name: '流程引擎' },
    { id: 'product', name: '产品设计' },
    { id: 'operation', name: '运维管理' },
    { id: 'data', name: '数据管理' }
  ];

  const allTags = [
    'JavaScript',
    'Vue',
    'React',
    'TypeScript',
    'Node.js',
    'Java',
    'Spring Boot',
    'Python',
    'Docker',
    'K8s',
    '数字化转型',
    '最佳实践',
    'Redis',
    'MySQL'
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const category = categories[index % categories.length];
    const questionTags = allTags.slice(index % 5, (index % 5) + 3);

    list.push({
      id: `q_${index + 1}`,
      questionTitle: titles[index % titles.length],
      questionContent: `<p>请教一下关于${titles[index % titles.length]}的相关问题...</p>`,
      categoryName: category.name,
      categoryId: category.id,
      tags: questionTags,
      rewardPoints: index % 3 === 0 ? ((index % 5) + 1) * 10 : 0,
      userName: ['张三', '李四', '王五', '赵六'][index % 4],
      userPhoto: '',
      readCount: Math.floor(Math.random() * 5000) + 100,
      answerCount: Math.floor(Math.random() * 20),
      followCount: Math.floor(Math.random() * 100),
      accepted: Math.random() > 0.7,
      createTime: new Date(Date.now() - index * 86400000).toISOString()
    });
  }

  return { list, total };
};

/** Mock回答列表数据 */
const generateMockAnswerList = (params: AnswerListParams): { list: AnswerItem[]; total: number } => {
  const list: AnswerItem[] = [];
  const total = 12;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const contents = [
    '根据我的经验，Flowable 提供了 ExecutionListener 和 TaskListener 接口，可以通过实现这些接口来处理动态表单。具体实现方式如下...',
    '关于索引优化，建议先分析慢查询日志，使用 EXPLAIN 命令查看执行计划，然后针对高频查询创建合适的索引。',
    '这个问题需要从多个角度考虑：首先分析业务场景，然后选择合适的技术方案，最后进行性能测试和优化。',
    '动态表单处理的关键是数据模型的灵活设计。建议使用JSON字段存储表单数据，通过反射机制动态解析。'
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    list.push({
      id: `a_${index + 1}`,
      questionId: params.questionId,
      userId: `u_${(index % 4) + 1}`,
      answerContent: contents[index % contents.length],
      userName: ['用户A', '技术专家B', '资深开发C', '架构师D'][index % 4],
      userPhoto: '',
      likeCount: Math.floor(Math.random() * 50),
      dislikeCount: Math.floor(Math.random() * 5),
      accepted: index === 0,
      createTime: new Date(Date.now() - index * 86400000).toISOString()
    });
  }

  return { list, total };
};

/** Mock用户排行数据 */
const generateMockUserRanking = (): AnswerRankingItem[] => {
  const users: AnswerRankingItem[] = [
    {
      id: 'u1',
      type: 'user',
      userName: '用户A',
      userPhoto: '',
      answerCount: 256,
      acceptedCount: 198,
      acceptedRate: 77
    },
    {
      id: 'u2',
      type: 'user',
      userName: '资深开发C',
      userPhoto: '',
      answerCount: 189,
      acceptedCount: 145,
      acceptedRate: 77
    },
    {
      id: 'u3',
      type: 'user',
      userName: '架构师D',
      userPhoto: '',
      answerCount: 145,
      acceptedCount: 102,
      acceptedRate: 70
    },
    {
      id: 'u4',
      type: 'user',
      userName: '技术专家B',
      userPhoto: '',
      answerCount: 120,
      acceptedCount: 85,
      acceptedRate: 71
    },
    {
      id: 'u5',
      type: 'user',
      userName: '运维工程师',
      userPhoto: '',
      answerCount: 98,
      acceptedCount: 78,
      acceptedRate: 80
    },
    {
      id: 'u6',
      type: 'user',
      userName: '前端开发者',
      userPhoto: '',
      answerCount: 89,
      acceptedCount: 65,
      acceptedRate: 73
    },
    {
      id: 'u7',
      type: 'user',
      userName: '后端工程师',
      userPhoto: '',
      answerCount: 76,
      acceptedCount: 52,
      acceptedRate: 68
    },
    {
      id: 'u8',
      type: 'user',
      userName: '数据库管理员',
      userPhoto: '',
      answerCount: 65,
      acceptedCount: 45,
      acceptedRate: 69
    },
    {
      id: 'u9',
      type: 'user',
      userName: 'DevOps工程师',
      userPhoto: '',
      answerCount: 54,
      acceptedCount: 38,
      acceptedRate: 70
    },
    {
      id: 'u10',
      type: 'user',
      userName: '产品经理',
      userPhoto: '',
      answerCount: 45,
      acceptedCount: 32,
      acceptedRate: 71
    }
  ];
  return users;
};

/** Mock问题排行数据 */
const generateMockQuestionRanking = (): AnswerRankingItem[] => {
  const questions: AnswerRankingItem[] = [
    {
      id: 'q1',
      type: 'question',
      questionTitle: 'Flowable流程引擎如何实现动态表单处理',
      answerCount: 15,
      readCount: 2560,
      accepted: true
    },
    {
      id: 'q2',
      type: 'question',
      questionTitle: 'PostgreSQL 数据库索引优化与实践',
      answerCount: 12,
      readCount: 1890,
      accepted: true
    },
    {
      id: 'q3',
      type: 'question',
      questionTitle: 'Vue3 组件库开发实战经验分享',
      answerCount: 10,
      readCount: 1560,
      accepted: false
    },
    {
      id: 'q4',
      type: 'question',
      questionTitle: 'Spring Boot 微服务架构设计问题',
      answerCount: 8,
      readCount: 1230,
      accepted: true
    },
    {
      id: 'q5',
      type: 'question',
      questionTitle: 'Docker 容器网络配置详解',
      answerCount: 7,
      readCount: 980,
      accepted: false
    },
    {
      id: 'q6',
      type: 'question',
      questionTitle: 'Kubernetes Pod 调度策略分析',
      answerCount: 6,
      readCount: 860,
      accepted: true
    },
    {
      id: 'q7',
      type: 'question',
      questionTitle: 'React Hooks 使用最佳实践',
      answerCount: 5,
      readCount: 720,
      accepted: false
    },
    {
      id: 'q8',
      type: 'question',
      questionTitle: 'TypeScript 类型体操技巧分享',
      answerCount: 4,
      readCount: 650,
      accepted: true
    },
    {
      id: 'q9',
      type: 'question',
      questionTitle: '企业数字化转型解决方案',
      answerCount: 4,
      readCount: 580,
      accepted: false
    },
    {
      id: 'q10',
      type: 'question',
      questionTitle: 'Redis 缓存穿透与雪崩处理',
      answerCount: 3,
      readCount: 490,
      accepted: true
    }
  ];
  return questions;
};

/** API函数 */

/** 获取问答统计 */
export const fetchAnswerStats = () => {
  return new Promise<AnswerStats>(resolve => {
    setTimeout(() => {
      resolve({
        questionCount: 1568,
        answerCount: 4235,
        userCount: 856,
        acceptedCount: 1234,
        todayNewQuestions: 28
      });
    }, 200);
  });
};

/** 获取问答问题列表 */
export const fetchAnswerQuestionList = (params: AnswerQuestionListParams = {}) => {
  return new Promise<PageResult<AnswerQuestion>>(resolve => {
    setTimeout(() => {
      const result = generateMockQuestionList(params);
      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 10;
      resolve({
        list: result.list,
        records: result.list,
        total: result.total,
        pageNo,
        pageSize,
        totalPages: Math.ceil(result.total / pageSize)
      });
    }, 300);
  });
};

/** 获取问答问题详情 */
export const fetchAnswerQuestionDetail = (id: string | number) => {
  return new Promise<AnswerQuestion>(resolve => {
    setTimeout(() => {
      resolve({
        id,
        questionTitle: 'Flowable流程引擎如何实现动态表单处理',
        questionContent:
          '<p>请教一下关于Flowable流程引擎中动态表单处理的实现方式。具体需求是：根据不同的流程节点，动态渲染不同的表单字段。</p>',
        categoryName: 'IT技术',
        categoryId: 'it',
        tags: ['Flowable', 'BPMN', 'Java'],
        rewardPoints: 50,
        userName: '张三',
        userPhoto: '',
        readCount: 1256,
        answerCount: 3,
        followCount: 45,
        accepted: false,
        createTime: new Date().toISOString()
      });
    }, 300);
  });
};

/** 创建问答问题 */
export const createAnswerQuestion = (data: CreateQuestionParams) => {
  return new Promise<{ id: string | number }>(resolve => {
    setTimeout(() => {
      resolve({ id: `q_${Date.now()}` });
    }, 500);
  });
};

/** 更新问答问题 */
export const updateAnswerQuestion = (id: string | number, data: Partial<CreateQuestionParams>) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '更新成功' });
    }, 300);
  });
};

/** 删除问答问题 */
export const deleteAnswerQuestion = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '删除成功' });
    }, 300);
  });
};

/** 获取问答回答列表 */
export const fetchAnswerList = (params: AnswerListParams) => {
  return new Promise<{ list: AnswerItem[]; total: number }>(resolve => {
    setTimeout(() => {
      resolve(generateMockAnswerList(params));
    }, 300);
  });
};

/** 创建问答回答 */
export const createAnswer = (data: CreateAnswerParams) => {
  return new Promise<{ id: string | number }>(resolve => {
    setTimeout(() => {
      resolve({ id: `a_${Date.now()}` });
    }, 500);
  });
};

/** 更新问答回答 */
export const updateAnswer = (id: string | number, data: { content: string }) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '更新成功' });
    }, 300);
  });
};

/** 删除问答回答 */
export const deleteAnswer = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '删除成功' });
    }, 300);
  });
};

/** 采纳问答回答 */
export const acceptAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已采纳回答' });
    }, 300);
  });
};

/** 点赞问答回答 */
export const likeAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '点赞成功' });
    }, 200);
  });
};

/** 点踩问答回答 */
export const dislikeAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已点踩' });
    }, 200);
  });
};

/** 收藏问答回答 */
export const favoriteAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已收藏' });
    }, 200);
  });
};

/** 收藏问答问题 */
export const favoriteQuestion = (questionId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已收藏' });
    }, 200);
  });
};

/** 关注问答问题 */
export const followQuestion = (questionId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已关注' });
    }, 200);
  });
};

/** 关注问答用户 */
export const followUser = (userId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已关注' });
    }, 200);
  });
};

/** 获取问题排行榜 */
export const fetchQuestionRanking = (type: 'hot' | 'new' = 'hot', limit: number = 10) => {
  return new Promise<AnswerRankingItem[]>(resolve => {
    setTimeout(() => {
      const list = generateMockQuestionRanking();
      resolve(list.slice(0, limit));
    }, 300);
  });
};

/** 获取用户排行榜 */
export const fetchUserRanking = (type: 'accepted' | 'answers' | 'likes' = 'accepted', limit: number = 10) => {
  return new Promise<AnswerRankingItem[]>(resolve => {
    setTimeout(() => {
      const list = generateMockUserRanking();
      if (type === 'answers') {
        list.sort((a, b) => (b.answerCount || 0) - (a.answerCount || 0));
      } else if (type === 'likes') {
        list.sort((a, b) => (b.acceptedCount || 0) - (a.acceptedCount || 0));
      }
      resolve(list.slice(0, limit));
    }, 300);
  });
};

/** 获取热门标签 */
export const fetchAnswerHotTags = (limit: number = 20) => {
  return new Promise<AnswerTag[]>(resolve => {
    setTimeout(() => {
      const tags: AnswerTag[] = [
        { id: 1, name: 'JavaScript', count: 256 },
        { id: 2, name: 'Vue', count: 198 },
        { id: 3, name: 'React', count: 175 },
        { id: 4, name: 'TypeScript', count: 156 },
        { id: 5, name: 'Node.js', count: 134 },
        { id: 6, name: 'Java', count: 123 },
        { id: 7, name: 'Spring Boot', count: 112 },
        { id: 8, name: 'Python', count: 98 },
        { id: 9, name: 'Docker', count: 87 },
        { id: 10, name: 'Kubernetes', count: 76 },
        { id: 11, name: '数字化转型', count: 65 },
        { id: 12, name: '最佳实践', count: 58 },
        { id: 13, name: 'Redis', count: 52 },
        { id: 14, name: 'MySQL', count: 48 },
        { id: 15, name: 'MongoDB', count: 42 }
      ];
      resolve(tags.slice(0, limit));
    }, 200);
  });
};

/** 获取问答达人 */
export const fetchAnswerExperts = (limit: number = 10) => {
  return new Promise<AnswerUser[]>(resolve => {
    setTimeout(() => {
      const users = generateMockUserRanking();
      resolve(
        users.slice(0, limit).map(u => ({
          id: u.id,
          userName: u.userName || '匿名用户',
          userPhoto: u.userPhoto,
          answerCount: u.answerCount,
          acceptedCount: u.acceptedCount,
          acceptedRate: u.acceptedRate
        }))
      );
    }, 200);
  });
};

/** 获取问答分类列表 */
export const fetchAnswerCategoryList = () => {
  return new Promise<AnswerTag[]>(resolve => {
    setTimeout(() => {
      resolve([
        { id: 1, name: '前端开发', count: 120 },
        { id: 2, name: '后端开发', count: 98 },
        { id: 3, name: '数据库', count: 76 },
        { id: 4, name: '运维部署', count: 54 },
        { id: 5, name: '架构设计', count: 43 }
      ]);
    }, 200);
  });
};

/** 兼容旧命名：获取问题列表 */
export const fetchQuestionList = (params: AnswerQuestionListParams = {}) => fetchAnswerQuestionList(params);

/** 兼容旧命名：发布回答 */
export const fetchAnswerReplyPublish = (questionId: string | number, content: string) => {
  return createAnswer({ questionId, content });
};

/** 兼容旧命名：采纳回答 */
export const fetchAnswerAcceptReply = (questionId: string | number, answerId: string | number) => {
  return acceptAnswer(answerId);
};

/** 兼容旧命名：点赞问题 */
export const fetchAnswerQuestionLike = (questionId: string | number) => {
  return favoriteQuestion(questionId);
};

/** 获取我的问答问题列表 */
export const fetchMyAnswerQuestions = (params: AnswerQuestionListParams) => {
  return new Promise<{ list: AnswerQuestion[]; total: number }>(resolve => {
    setTimeout(() => {
      const result = generateMockQuestionList(params);
      resolve(result);
    }, 300);
  });
};

/** 获取我的问答回答列表 */
export const fetchMyAnswers = (params: AnswerListParams) => {
  return new Promise<{ list: AnswerItem[]; total: number }>(resolve => {
    setTimeout(() => {
      const result = generateMockAnswerList(params);
      resolve(result);
    }, 300);
  });
};
