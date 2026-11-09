/**
 * 企业微信服务页配置 DTO。
 * 与后端 WecomServicesConfigVo / WecomServicesConfigBo 字段 1:1 对齐。
 */
export interface WecomServicesConfig {
  /** 绑定轮播 ID，空串 = 未配置 */
  carouselId: string;
  /** 绑定信息栏目 ID，空串 = 未配置 */
  infoColumnId: string;
  /** 帮助中心绑定的信息栏目 ID，与 infoColumnId 独立配置，空串 = 未配置 */
  helpColumnId: string;
  /** 服务支持图片资源路径（统一附件 fileHref） */
  serviceImage: string;
  /** 服务支持富文本 HTML */
  serviceHtml: string;
  /** 服务支持应用 ID，最多 4 个 */
  appIds: string[];
  updateTime?: string;
}

export type WecomServicesConfigPayload = Omit<WecomServicesConfig, 'updateTime'>;
