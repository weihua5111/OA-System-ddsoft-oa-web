/**
 * 合同数据源统一出口
 *
 * 依赖：demoContractRepository
 * 被依赖：所有合同中心页面
 * 约束：页面只能从这里取 repository；后端阶段的 httpContractRepository 在此替换常量即可，
 *       避免每个页面各自判断 demoMode 导致口径不一致。
 */

import { demoContractRepository } from './demoContractRepository';
import type { ContractRepository } from './contractRepository';

const activeRepository: ContractRepository = demoContractRepository;

export const contractRepository = activeRepository;
export const dataSource = activeRepository.source;
export const isDemoMode = dataSource.key === 'demo';

export type {
  ContractRepository,
  ContractSnapshot,
  DataSourceMeta,
  TrendPoint,
  EngineData
} from './contractRepository';
