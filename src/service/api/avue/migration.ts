import { request } from '@/service/request';

/**
 * 20261004-chenweihua：Avue 字段三步迁移（G1）前端接口
 * <p>契约对齐后端 AvueFieldMigrationController：plan 只出 pending 计划不落库执行，
 * execute/rollback 只重放存档脚本；id 一律 String 进出防雪花精度丢失。
 */

/** 一条漂移迁移记录（后端 toView 口径，列表不带脚本正文） */
export interface AvueMigrationVO {
  id: string;
  formKey: string;
  tableName: string;
  /** rename / drop / type */
  changeKind: string;
  oldField?: string;
  newField?: string;
  oldType?: string;
  newType?: string;
  /** pending / done / rolled_back */
  status: string;
  createTime?: string;
  executedAt?: string;
}

/** 漂移检测并生成迁移计划（旧的 pending 计划会被服务端作废重出） */
export function fetchMigrationPlan(formKey: string) {
  return request<AvueMigrationVO[]>({
    url: '/avue/migration/plan',
    method: 'post',
    data: { formKey }
  });
}

/** 执行一条 pending 迁移（单事务原子，失败整体回退） */
export function fetchMigrationExecute(id: string) {
  return request<AvueMigrationVO>({
    url: `/avue/migration/${id}/execute`,
    method: 'post'
  });
}

/** 回滚一条已执行迁移（重放存档的回滚脚本；精度回滚可能截断迁移后写入的值） */
export function fetchMigrationRollback(id: string) {
  return request<AvueMigrationVO>({
    url: `/avue/migration/${id}/rollback`,
    method: 'post'
  });
}

/** 迁移历史（pending/done/rolled_back 全量，最新在前） */
export function fetchMigrationHistory(formKey: string) {
  return request<AvueMigrationVO[]>({
    url: '/avue/migration/history',
    method: 'get',
    params: { formKey }
  });
}
