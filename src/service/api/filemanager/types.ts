import { request } from "@/service/request";

export interface FileRecord {
  id: number;
  userId: string;
  fileId: number;
  fileName: string;
  fileType: string;
  type: number;
  createTime: string;
  updateTime: string;
  fileSize?: number;
  fileSuffix?: string;
  fileHref?: string;
  filePath?: string;
}

export interface FileRecordListResult {
  list: FileRecord[];
  total: number;
  pageNo: number;
  pageSize: number;
}
