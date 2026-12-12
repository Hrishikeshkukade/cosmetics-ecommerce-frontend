import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/api/endpoints';

export const businessStatsKey = ['admin', 'business-stats'] as const;

/** Counts per verification status; PENDING = new or resubmitted applications waiting for the team. */
export const useBusinessStats = (refetchInterval?: number) =>
  useQuery({ queryKey: businessStatsKey, queryFn: adminApi.businessStats, refetchInterval });
