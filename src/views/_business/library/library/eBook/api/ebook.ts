import { request } from '@/service/request';

/** 电子书文件项 */
export interface EbookFileItem {
  id: string | number;
  fileName: string;
  filePath: string;
  relativeUrl?: string;
}

/** 电子书数据模型 */
export interface EbookItem {
  id: string | number;
  title: string;
  subTitle?: string;
  columnId?: string | number;
  columnName?: string;
  classId?: string | number;
  className?: string;
  coverPath?: string;
  url?: string;
  content?: string;
  readCount?: number;
  publicFlag?: number;
  fileList?: EbookFileItem[];
  createBy?: {
    name?: string;
  };
  createTime?: string;
}

/** 电子书列表查询参数 */
export interface EbookListParams {
  pageNo?: number;
  pageSize?: number;
  title?: string;
  columnId?: string | number;
  classId?: string | number;
  startTime?: string;
  endTime?: string;
}

/** 电子书表单数据 */
export interface EbookFormData {
  id?: string | number;
  title: string;
  subTitle?: string;
  moduleId?: string | number;
  columnId?: string | number;
  classId?: string | number;
  coverPath?: string;
  url?: string;
  content?: string;
  fileList?: EbookFileItem[];
  publicFlag?: number;
}

/** 栏目数据模型 */
export interface EbookColumn {
  id: string | number;
  name: string;
  label?: string;
}

/** 分类数据模型 */
export interface EbookClass {
  id: string | number;
  columnId: string | number;
  columnName?: string;
  name: string;
}

/** 电子书列表响应 */
export interface EbookListResponse {
  data: EbookItem[];
  pageNo: number;
  pageSize: number;
  totalCount: number;
}

/** 获取电子书列表 */
export function fetchEbookList(params: EbookListParams) {
  return request<EbookListResponse>({
    url: '/admin/wiki/ebook/list',
    method: 'get',
    params
  });
}

/** 获取电子书详情 */
export function fetchEbookForm(params: { id: string | number }) {
  return request<EbookItem>({
    url: '/admin/wiki/ebook/form',
    method: 'get',
    params
  });
}

/** 保存电子书 */
export function fetchSaveEbook(data: EbookFormData) {
  return request<boolean>({
    url: '/admin/wiki/ebook/save',
    method: 'post',
    data
  });
}

/** 删除电子书 */
export function fetchDeleteEbook(params: { id: string | number }) {
  return request<boolean>({
    url: '/admin/wiki/ebook/delete',
    method: 'delete',
    params
  });
}

/** 获取栏目列表 */
export function fetchColumnList(params?: { moduleId?: number }) {
  return request<EbookColumn[]>({
    url: '/admin/wiki/column/list',
    method: 'get',
    params
  });
}

/** 获取分类列表 */
export function fetchClassList(params: { columnId: string | number }) {
  return request<EbookClass[]>({
    url: '/admin/wiki/class/list',
    method: 'get',
    params
  });
}

/** 上传文件 */
export function fetchUploadFile(data: FormData) {
  return request<{ relativeUrl: string; url: string }>({
    url: '/admin/file/upload',
    method: 'post',
    data,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/** 删除文件 */
export function fetchDeleteFile(data: { delFileUrl: string }) {
  return request<boolean>({
    url: '/admin/file/delete',
    method: 'post',
    data
  });
}

// ============================================================
// Mock 数据（用于前端开发测试）
// ============================================================

const generateMockEbookList = (params: EbookListParams): EbookItem[] => {
  const books: EbookItem[] = [];
  const total = 20;
  const pageSize = params.pageSize || 10;
  const pageNo = params.pageNo || 1;

  const titles = [
    'Spring Boot 企业级开发实战',
    'Vue3 深入浅出指南',
    'TypeScript 高级编程',
    '微服务架构设计模式',
    'Docker 与 Kubernetes 实战',
    'PostgreSQL 高性能数据库',
    'Redis 缓存设计与优化',
    'Python 数据分析全栈',
    '前端工程化实践',
    '算法与数据结构详解',
    '深入理解 JVM 虚拟机',
    'Netty 网络编程权威指南',
    'MySQL 性能优化手册',
    '分布式系统原理实战',
    '云原生架构设计',
    'DevOps 最佳实践',
    'Kafka 消息队列实战',
    'React 设计原理深入',
    '网络安全防护指南',
    '代码整洁之道'
  ];

  const columns = [
    { id: 1, name: '技术文档', label: '技术文档' },
    { id: 2, name: '开发教程', label: '开发教程' },
    { id: 3, name: '架构设计', label: '架构设计' },
    { id: 4, name: '运维部署', label: '运维部署' }
  ];

  const classes = [
    { id: 1, name: 'Java' },
    { id: 2, name: '前端' },
    { id: 3, name: 'Python' },
    { id: 4, name: 'DevOps' },
    { id: 5, name: '数据库' }
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const column = columns[index % columns.length];
    const cls = classes[index % classes.length];

    books.push({
      id: `ebook-${index + 1}`,
      title: titles[index % titles.length],
      subTitle: `《${titles[index % titles.length]}》副标题说明`,
      columnId: column.id,
      columnName: column.name,
      classId: cls.id,
      className: cls.name,
      coverPath: `https://picsum.photos/240/320?random=${index + 50}`,
      url: `https://example.com/ebook/${index + 1}`,
      content: '这是一本关于技术开发的经典书籍，涵盖了核心知识点和最佳实践，适合各层次读者学习参考。内容丰富，案例详实，是提升技术能力的绝佳选择。',
      readCount: Math.floor(Math.random() * 10000),
      publicFlag: 1,
      fileList: [
        { id: `file-${index}-1`, fileName: '配套源码.zip', filePath: `/files/source-${index}.zip` },
        { id: `file-${index}-2`, fileName: '学习笔记.pdf', filePath: `/files/note-${index}.pdf` }
      ],
      createBy: { name: ['张三', '李四', '王五', '赵六'][index % 4] },
      createTime: new Date(Date.now() - index * 86400000).toISOString().replace('T', ' ').substring(0, 19)
    });
  }

  return books;
};

/** Mock: 获取电子书列表 */
export const mockFetchEbookList = (params: EbookListParams = {}): Promise<EbookListResponse> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const pageSize = params.pageSize || 10;
      const pageNo = params.pageNo || 1;
      const total = 20;
      resolve({
        data: generateMockEbookList(params),
        pageNo,
        pageSize,
        totalCount: total
      });
    }, 300);
  });
};

/** Mock: 获取电子书详情 */
export const mockFetchEbookForm = (params: { id: string | number }): Promise<EbookItem> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const index = parseInt(String(params.id).split('-')[1] || '1') - 1;
      const titles = [
        'Spring Boot 企业级开发实战',
        'Vue3 深入浅出指南',
        'TypeScript 高级编程'
      ];
      resolve({
        id: params.id,
        title: titles[index % titles.length],
        subTitle: `《${titles[index % titles.length]}》副标题说明`,
        columnId: 1,
        columnName: '技术文档',
        classId: 1,
        className: 'Java',
        coverPath: `https://picsum.photos/240/320?random=${index + 50}`,
        url: `https://example.com/ebook/${params.id}`,
        content: '这是一本关于技术开发的经典书籍，涵盖了核心知识点和最佳实践，适合各层次读者学习参考。',
        readCount: Math.floor(Math.random() * 10000),
        publicFlag: 1,
        fileList: [
          { id: `file-${index}-1`, fileName: '配套源码.zip', filePath: `/files/source-${index}.zip` },
          { id: `file-${index}-2`, fileName: '学习笔记.pdf', filePath: `/files/note-${index}.pdf` }
        ],
        createBy: { name: '张三' },
        createTime: new Date().toISOString().replace('T', ' ').substring(0, 19)
      });
    }, 300);
  });
};

/** Mock: 保存电子书 */
export const mockSaveEbook = (data: EbookFormData): Promise<{ code: number; message: string }> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ code: 0, message: data.id ? '更新成功' : '创建成功' });
    }, 500);
  });
};

/** Mock: 删除电子书 */
export const mockDeleteEbook = (params: { id: string | number }): Promise<{ code: number; message: string }> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ code: 0, message: '删除成功' });
    }, 300);
  });
};

/** Mock: 获取栏目列表 */
export const mockFetchColumnList = (): Promise<EbookColumn[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve([
        { id: 1, name: '技术文档', label: '技术文档' },
        { id: 2, name: '开发教程', label: '开发教程' },
        { id: 3, name: '架构设计', label: '架构设计' },
        { id: 4, name: '运维部署', label: '运维部署' }
      ]);
    }, 200);
  });
};

/** Mock: 获取分类列表 */
export const mockFetchClassList = (params: { columnId: string | number }): Promise<EbookClass[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const classMap: Record<string, EbookClass[]> = {
        '1': [
          { id: 1, columnId: 1, columnName: '技术文档', name: 'Java' },
          { id: 2, columnId: 1, columnName: '技术文档', name: 'Python' },
          { id: 3, columnId: 1, columnName: '技术文档', name: 'Go' }
        ],
        '2': [
          { id: 4, columnId: 2, columnName: '开发教程', name: 'Vue' },
          { id: 5, columnId: 2, columnName: '开发教程', name: 'React' },
          { id: 6, columnId: 2, columnName: '开发教程', name: 'Angular' }
        ],
        '3': [
          { id: 7, columnId: 3, columnName: '架构设计', name: '微服务' },
          { id: 8, columnId: 3, columnName: '架构设计', name: '分布式' },
          { id: 9, columnId: 3, columnName: '架构设计', name: '高并发' }
        ],
        '4': [
          { id: 10, columnId: 4, columnName: '运维部署', name: 'Docker' },
          { id: 11, columnId: 4, columnName: '运维部署', name: 'Kubernetes' },
          { id: 12, columnId: 4, columnName: '运维部署', name: 'CI/CD' }
        ]
      };
      resolve(classMap[String(params.columnId)] || [
        { id: 1, columnId: params.columnId, columnName: '分类', name: '分类A' },
        { id: 2, columnId: params.columnId, columnName: '分类', name: '分类B' }
      ]);
    }, 200);
  });
};
