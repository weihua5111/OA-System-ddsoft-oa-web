import { request } from '@/service/request';

/**
 * Teable API服务
 */
export namespace TeableApi {
  // 表格管理
  export const createTable = (data: CreateTableDto) => {
    return request<TableInfo>('/teable/tables', {
      method: 'POST',
      data
    });
  };

  export const getTableList = (params: TableQueryDto) => {
    return request<PageResult<TableInfo>>('/teable/tables', {
      method: 'GET',
      params
    });
  };

  export const getTableDetail = (tableId: string) => {
    return request<TableDetail>(`/teable/tables/${tableId}`, {
      method: 'GET'
    });
  };

  export const updateTable = (tableId: string, data: UpdateTableDto) => {
    return request<TableInfo>(`/teable/tables/${tableId}`, {
      method: 'PUT',
      data
    });
  };

  export const deleteTable = (tableId: string) => {
    return request<void>(`/teable/tables/${tableId}`, {
      method: 'DELETE'
    });
  };

  // 数据操作
  export const createRecords = (tableId: string, data: CreateRecordsDto) => {
    return request<RecordResult>(`/teable/tables/${tableId}/records`, {
      method: 'POST',
      data
    });
  };

  export const getRecords = (tableId: string, params: RecordQueryDto) => {
    return request<PageResult<RecordInfo>>(`/teable/tables/${tableId}/records`, {
      method: 'GET',
      params
    });
  };

  export const updateRecords = (tableId: string, data: UpdateRecordsDto) => {
    return request<RecordResult>(`/teable/tables/${tableId}/records`, {
      method: 'PATCH',
      data
    });
  };

  export const deleteRecords = (tableId: string, recordIds: string[]) => {
    return request<void>(`/teable/tables/${tableId}/records`, {
      method: 'DELETE',
      params: { recordIds: recordIds.join(',') }
    });
  };

  // 数据同步
  export const syncOaToTeable = (data: SyncOaToTeableDto) => {
    return request<SyncResult>('/teable/sync/oa-to-teable', {
      method: 'POST',
      data
    });
  };

  export const syncTeableToOa = (data: SyncTeableToOaDto) => {
    return request<SyncResult>('/teable/sync/teable-to-oa', {
      method: 'POST',
      data
    });
  };

  export const getSyncStatus = (syncId: string) => {
    return request<SyncStatus>(`/teable/sync/status/${syncId}`, {
      method: 'GET'
    });
  };

  export const triggerFullSync = (data: FullSyncDto) => {
    return request<SyncResult>('/teable/sync/full', {
      method: 'POST',
      data
    });
  };
}

// 类型定义
interface CreateTableDto {
  name: string;
  description?: string;
  workspaceId?: string;
  schema: {
    fields: Array<{
      name: string;
      type: string;
      title: string;
      required?: boolean;
      options?: string[];
    }>;
  };
}

interface TableQueryDto {
  workspaceId?: string;
  page?: number;
  pageSize?: number;
}

interface TableInfo {
  tableId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

interface TableDetail extends TableInfo {
  schema: any;
  views: any[];
}

interface CreateRecordsDto {
  records: Array<{
    fields: Record<string, any>;
  }>;
}

interface RecordQueryDto {
  page?: number;
  pageSize?: number;
  filter?: string;
  sort?: string;
}

interface RecordInfo {
  id: string;
  fields: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

interface RecordResult {
  records: RecordInfo[];
  createdRecords: RecordInfo[];
  updatedRecords: RecordInfo[];
}

interface SyncOaToTeableDto {
  sourceType: string;
  sourceIds?: string[];
  targetTableId: string;
  mapping: Record<string, string>;
}

interface SyncTeableToOaDto {
  sourceTableId: string;
  sourceRecordIds?: string[];
  targetType: string;
  mapping: Record<string, string>;
}

interface SyncResult {
  syncId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total: number;
  success: number;
  failed: number;
  message?: string;
}

interface SyncStatus {
  syncId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  total: number;
  success: number;
  failed: number;
  startTime: string;
  endTime?: string;
  errorMessage?: string;
}

interface FullSyncDto {
  syncType: string;
  direction: 'oa-to-teable' | 'teable-to-oa';
}

interface PageResult<T> {
  records: T[];
  total: number;
  page: number;
  pageSize: number;
}

interface UpdateTableDto {
  name?: string;
  description?: string;
  schema?: any;
}

interface UpdateRecordsDto {
  records: Array<{
    id: string;
    fields: Record<string, any>;
  }>;
}
