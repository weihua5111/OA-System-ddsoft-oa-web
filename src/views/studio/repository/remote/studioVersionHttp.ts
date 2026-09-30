/**
 * Studio 版本快照 HTTP 客户端（文档 35 §3.3 / §4.3）
 *
 * 版本历史进入后台化双写：pushVersion 保存时本地立即可用（离线兜底），
 * 同时异步 POST 到 studio_version 表作为主存储；启动/切项目时由
 * syncLocalVersions 把本地积压条目补推上后台（幂等，靠 backendId 去重）。
 *
 * 后端列表接口刻意不含 snapshot 大字段（《StudioVersionRepositoryImpl》
 * 注释：一个快照可达数 MB，随列表返回会让打开版本面板拉取几十 MB）；
 * 本前端面板以本地快照为数据源，因此这里只封装「列表元信息 + 保存」两个接口，
 * 恢复/对比仍走本地 decodeVersionData，兑现后端「只在需要时取 snapshot」的设计意图。
 *
 * 开发日期：2026-09-30
 * 作者：chenweihua
 */

import { request } from '@/service/request';

const BASE = '/studio/version';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

/** 后端 R 包装由 request 拦截器解开，此处只解 { data, error } 扁平结果 */
async function unwrap<T>(result: Promise<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

/** 与后端 StudioVersion 实体对齐；id 经 ToStringSerializer 序列化为字符串 */
export interface StudioVersionMeta {
  id: string;
  projectId: string;
  /** 单页快照的页 ID；整文档快照为 null */
  pageId: string | null;
  versionLabel: string | null;
  nodeCount: number;
  createBy: string;
  createTime: string;
}

export interface CreateStudioVersionPayload {
  projectId: string;
  /** 整文档快照传 null（与本地 VersionEntry 结构一致） */
  pageId: string | null;
  versionLabel: string;
  /** 与页面 content 同构的 JSON 字符串，后端原样留档不解析 */
  snapshot: string;
  nodeCount: number;
}

export const studioVersionHttp = {
  /** 查询某项目的版本列表（不含 snapshot 大字段，仅元信息） */
  async listStudioVersions(projectId: string): Promise<StudioVersionMeta[]> {
    const raw = await unwrap<StudioVersionMeta[] | null>(
      request({
        url: `${BASE}/list/${encodeURIComponent(projectId)}`,
        method: 'get'
      })
    );
    return Array.isArray(raw) ? raw : [];
  },

  /** 保存一个版本，返回后端生成的版本 ID（雪花 ID 字符串） */
  async createStudioVersion(payload: CreateStudioVersionPayload): Promise<string> {
    const id = await unwrap<string>(
      request({
        url: BASE,
        method: 'post',
        headers: WRITE_HEADERS,
        data: payload
      })
    );
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error('保存版本响应缺少版本ID');
    }
    return id;
  }
};
