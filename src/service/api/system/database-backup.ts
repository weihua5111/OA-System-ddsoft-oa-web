import { request } from '@/service/request';

export interface DatabaseBackupRecord {
  id: string;
  backupName: string;
  databaseName: string;
  backupType: 'FULL';
  fileSize: number | null;
  triggerType: 'MANUAL' | 'SCHEDULED';
  status: 'RUNNING' | 'SUCCESS' | 'FAILED';
  errorMessage?: string;
  backupTime: string;
}

export interface DatabaseBackupSetting {
  id?: string;
  databaseName: string;
  enabled: '0' | '1';
  cycle: 'daily' | 'weekly' | 'monthly';
  executeTime: string;
  retentionCount: number;
  lastRunTime?: string;
}

export interface DatabaseBackupOverview {
  recordCount: number;
  totalSize: number;
  latestBackup: DatabaseBackupRecord | null;
  setting: DatabaseBackupSetting;
  databaseName: string;
  lastBackupTime: string | null;
  nextRunTime: string | null;
  running: boolean;
}

export interface DatabaseBackupConfig {
  enabled: boolean;
  cycle: 'daily' | 'weekly' | 'monthly';
  time: string;
  retention: number;
  lastRunTime: string | null;
  nextRunTime: string | null;
}

const baseUrl = '/fe/business/database-backup';

export function fetchBackupOverview() {
  return request<DatabaseBackupOverview>({ url: `${baseUrl}/overview`, method: 'get' });
}

export function fetchBackupRecords() {
  return request<DatabaseBackupRecord[]>({ url: `${baseUrl}/records`, method: 'get' });
}

export function fetchBackupConfig() {
  return request<DatabaseBackupConfig>({ url: `${baseUrl}/config`, method: 'get' });
}

export function updateBackupSetting(data: DatabaseBackupSetting) {
  return request<DatabaseBackupSetting>({ url: `${baseUrl}/setting`, method: 'put', data });
}

export function updateBackupConfig(data: DatabaseBackupConfig) {
  return request<DatabaseBackupConfig>({ url: `${baseUrl}/config`, method: 'put', data });
}

export function createFullDatabaseBackup(databaseName?: string) {
  return request<DatabaseBackupRecord>({
    url: `${baseUrl}/full`,
    method: 'post',
    params: databaseName ? { databaseName } : undefined,
    timeout: 30 * 60 * 1000
  });
}

export function createManualBackup() {
  return request<DatabaseBackupRecord & { name?: string }>({
    url: `${baseUrl}/full`,
    method: 'post',
    timeout: 30 * 60 * 1000
  });
}

export function deleteDatabaseBackup(id: string) {
  return request<void>({ url: `${baseUrl}/${id}`, method: 'delete' });
}

export function restoreDatabaseBackup(id: string) {
  return request<void>({ url: `${baseUrl}/${id}/restore`, method: 'post', timeout: 30 * 60 * 1000 });
}

export function downloadDatabaseBackup(id: string) {
  return request<Blob>({
    url: `${baseUrl}/${id}/download`,
    method: 'get'
  } as any);
}
