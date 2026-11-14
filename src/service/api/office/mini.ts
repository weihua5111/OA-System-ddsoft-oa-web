import { request } from '@/service/request';

/**
 * mini-office 双引擎接入封装（后端 /fe/file/office/route 与 /fe/file/office/mini/*）。
 *
 * 引擎选择的权威在后端配置（flowengine.office.engine），前端只问不猜：
 * 打开/新建统一先调 fetchOfficeRoute 拿 { engine, url }，再决定 OnlyOffice 还是 mini-office。
 */

export interface OfficeRouteResult {
  type: string;
  /** 20261111-chenweihua：oa-office 为首选引擎，其余两个是回退目标 */
  engine: 'onlyoffice' | 'mini-office' | 'oa-office';
  /** 配置意图（回退发生时与 engine 不同，用于提示"实际用了备选引擎"） */
  configuredEngine: string;
  available: boolean;
  url: string | null;
  fileName?: string | null;
}

export interface MiniCreateResult {
  fileId: string;
  fileName: string;
  engine: string;
}

export interface MiniTemplateItem {
  id: string;
  name: string;
  type: string;
  blank: boolean;
}

export interface MiniTagItem {
  tag: string;
  cnt: number;
}

/** 查询某文件/某类型应由哪个引擎打开 */
export async function fetchOfficeRoute(params: { fileId?: string | number; type?: string; mode?: string }) {
  const { data, error } = await request.get<OfficeRouteResult>('/fe/file/office/route', { params });
  if (error) return { data: null as OfficeRouteResult | null };
  return { data: data as OfficeRouteResult };
}

/** 新建空白 Office 文件（docx/xlsx/pptx），落库落盘 */
export async function fetchMiniCreate(params: { type: string; name?: string; parentId?: string | number }) {
  const { data, error } = await request.post<MiniCreateResult>('/fe/file/office/mini/create', null, { params });
  if (error) return { data: null as MiniCreateResult | null };
  return { data: data as MiniCreateResult };
}

/** 另存为副本 */
export async function fetchMiniSaveAs(params: {
  fileId: string | number;
  name?: string;
  targetParentId?: string | number;
}) {
  const { data, error } = await request.post<{ fileId: string; fileName: string }>(
    '/fe/file/office/mini/save-as',
    null,
    { params }
  );
  if (error) return { data: null as { fileId: string; fileName: string } | null };
  return { data: data as { fileId: string; fileName: string } };
}

/** 标签聚合（当前用户） */
export async function fetchMiniTags() {
  const { data, error } = await request.get<MiniTagItem[]>('/fe/file/office/mini/tags');
  if (error) return { data: [] as MiniTagItem[] };
  return { data: (data ?? []) as MiniTagItem[] };
}

/** 按标签过滤当前用户文件（返回 FileListItem 形态的 list） */
export async function fetchMiniTagFiles(tag: string, pageNo = 1, pageSize = 50) {
  const { data, error } = await request.get<any[]>(`/fe/file/office/mini/tags/${encodeURIComponent(tag)}/files`, {
    params: { pageNo, pageSize }
  });
  if (error) return { data: [] as any[] };
  return { data: (data ?? []) as any[] };
}

/**
 * 20261114-chenweihua：按 fileId 覆盖保存文件字节（body 为原始二进制）。
 *
 * <p>后端 PUT /fe/file/office/mini/document/{fileId} 是与文件类型无关的「文档字节」通道，
 * 保存语义完整：编辑权限校验 → 新字节落盘 → 旧内容归档 fe_file_version →
 * 主表切路径/大小/md5/版本号+1 → 清缓存 → 记 EDIT 日志。
 * 因此脑图（.mind/.smm 等）直接复用，不必另开一套「覆盖上传」接口。</p>
 */
export async function fetchMiniSaveDocument(fileId: string | number, content: Blob, changeDesc?: string) {
  const { data, error } = await request.put<{ fileId: string; versionNum: number; fileSize: number }>(
    `/fe/file/office/mini/document/${fileId}`,
    content,
    {
      headers: { 'Content-Type': 'application/octet-stream' },
      params: changeDesc ? { changeDesc } : undefined
    }
  );
  if (error) return { data: null };
  return { data };
}

/** 更新文件标签（逗号分隔） */
export async function fetchMiniUpdateTags(fileId: string | number, tags: string) {
  const { error } = await request.put<unknown>(`/fe/file/office/mini/document/${fileId}/tags`, null, {
    params: { tags }
  });
  return { error };
}

/** 模板列表 */
export async function fetchMiniTemplates() {
  const { data, error } = await request.get<MiniTemplateItem[]>('/fe/file/office/mini/templates');
  if (error) return { data: [] as MiniTemplateItem[] };
  return { data: (data ?? []) as MiniTemplateItem[] };
}
