import cx from 'clsx'
import _isEmpty from 'lodash/isEmpty'
import { useState, useEffect, useContext, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { useRetentionProxy } from '~/hooks/useAnalyticsProxy'
import type { RetentionResponse } from '~/api/api.server'
import { useCurrentProject } from '~/providers/CurrentProjectProvider'
import Loader from '~/ui/Loader'
import LoadingBar from '~/ui/LoadingBar'

import DashboardHeader from '../../View/components/DashboardHeader'
import {
  ViewProjectContext,
  RefreshTriggersContext,
} from '../../View/ViewProject'
import { getFormatDate } from '../../View/ViewProject.helpers'

function getRetentionCellColor(value: number, isDark: boolean): string {
  if (value <= 0) {
    return isDark ? 'bg-slate-800' : 'bg-gray-100'
  }

  if (value >= 80) return isDark ? 'bg-emerald-700' : 'bg-emerald-200'
  if (value >= 60) return isDark ? 'bg-emerald-800' : 'bg-emerald-100'
  if (value >= 40) return isDark ? 'bg-teal-800' : 'bg-teal-100'
  if (value >= 20) return isDark ? 'bg-teal-900' : 'bg-teal-50'
  return isDark ? 'bg-slate-700' : 'bg-gray-50'
}

function RetentionTable({
  data,
  isDark,
}: {
  data: RetentionResponse
  isDark: boolean
}) {
  const { t } = useTranslation('common')
  const { cohorts, granularity } = data

  if (_isEmpty(cohorts)) {
    return (
      <div className='flex min-h-[200px] flex-col items-center justify-center'>
        <p className='text-lg font-semibold text-gray-900 dark:text-gray-50'>
          {t('project.noRetentionTitle')}
        </p>
        <p className='mt-2 text-sm text-gray-600 dark:text-gray-400'>
          {t('project.noRetentionContent')}
        </p>
      </div>
    )
  }

  // Find the maximum number of periods across all cohorts
  const maxPeriods = Math.max(...cohorts.map((c) => c.periods.length))

  const periodLabel =
    granularity === 'day' ? 'Day' : granularity === 'week' ? 'Week' : 'Month'

  return (
    <div className='overflow-x-auto'>
      <table className='min-w-full border-collapse text-sm'>
        <thead>
          <tr>
            <th className='sticky left-0 z-10 bg-white px-3 py-2 text-left text-xs font-medium text-gray-500 dark:bg-slate-900 dark:text-gray-400'>
              {t('project.retentionCohort')}
            </th>
            <th className='px-3 py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-400'>
              {t('project.retentionVisitors')}
            </th>
            {Array.from({ length: maxPeriods }, (_, i) => (
              <th
                key={i}
                className='px-3 py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-400'
              >
                {`${periodLabel} ${i}`}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cohorts.map((cohort) => (
            <tr key={cohort.cohort} className='border-t border-gray-200 dark:border-slate-700'>
              <td className='sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2 text-xs font-medium text-gray-900 dark:bg-slate-900 dark:text-gray-50'>
                {cohort.cohort}
              </td>
              <td className='whitespace-nowrap px-3 py-2 text-center text-xs text-gray-600 dark:text-gray-400'>
                {cohort.visitors.toLocaleString()}
              </td>
              {cohort.periods.map((pct, i) => (
                <td
                  key={i}
                  className={cx(
                    'whitespace-nowrap px-3 py-2 text-center text-xs font-medium',
                    getRetentionCellColor(pct, isDark),
                    pct > 0
                      ? 'text-gray-900 dark:text-gray-50'
                      : 'text-gray-400 dark:text-gray-600',
                  )}
                >
                  {pct > 0 ? `${pct}%` : '-'}
                </td>
              ))}
              {/* Fill remaining cells if this cohort has fewer periods */}
              {Array.from(
                { length: maxPeriods - cohort.periods.length },
                (_, i) => (
                  <td
                    key={`empty-${i}`}
                    className='whitespace-nowrap px-3 py-2 text-center text-xs text-gray-400 dark:text-gray-600'
                  >
                    -
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const RetentionView = () => {
  const { project } = useCurrentProject()
  const { retentionRefreshTrigger } = useContext(RefreshTriggersContext)
  const { period, dateRange, timezone } = useContext(ViewProjectContext)
  const isMountedRef = useRef(true)
  const { fetchRetention, isLoading } = useRetentionProxy()

  const { t } = useTranslation('common')

  const [retentionData, setRetentionData] = useState<RetentionResponse | null>(
    null,
  )
  const [analyticsLoading, setAnalyticsLoading] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)

  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const loadData = async () => {
      if (!project?.id) return

      if (retentionData) {
        setDataLoading(true)
      } else {
        setAnalyticsLoading(true)
      }

      const from = dateRange ? getFormatDate(dateRange[0]) : undefined
      const to = dateRange ? getFormatDate(dateRange[1]) : undefined

      const result = await fetchRetention(project.id, {
        period,
        from,
        to,
        timezone,
      })

      if (isMountedRef.current) {
        setRetentionData(result || null)
        setAnalyticsLoading(false)
        setDataLoading(false)
      }
    }

    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id, period, dateRange, timezone, retentionRefreshTrigger])

  if (analyticsLoading) {
    return (
      <div className='min-h-page-height flex flex-col'>
        <Loader />
      </div>
    )
  }

  return (
    <div>
      <LoadingBar isLoading={dataLoading || isLoading} />
      <DashboardHeader hideTimeBucket />
      <div className='mt-4 rounded-xl border border-gray-200 bg-white p-4 shadow-xs dark:border-slate-800/50 dark:bg-slate-800/25'>
        {retentionData ? (
          <RetentionTable data={retentionData} isDark={isDark} />
        ) : (
          <div className='flex min-h-[200px] flex-col items-center justify-center'>
            <p className='text-lg font-semibold text-gray-900 dark:text-gray-50'>
              {t('project.noRetentionTitle')}
            </p>
            <p className='mt-2 text-sm text-gray-600 dark:text-gray-400'>
              {t('project.noRetentionContent')}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default RetentionView
