import {
  Activity,
  BarChart3,
  CheckSquare,
  FolderGit2,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  DashboardSkeleton,
  ErrorStateView,
  ToastBanner,
} from '@/components/ui/StateViews'
import { useDemoSummary } from '@/context/DemoSummaryContext'
import { cn } from '@/lib/cn'
import { formatTimestampIST } from '@/utils/format'

interface NavItem {
  to: string
  label: string
  end?: boolean
  icon: typeof LayoutDashboard
}

const NAV_ITEMS: NavItem[] = [
  { to: '/demo', label: 'Overview', end: true, icon: LayoutDashboard },
  { to: '/demo/runs', label: 'Projects / Runs', icon: FolderGit2 },
  { to: '/demo/work-items', label: 'Work Items', icon: CheckSquare },
  { to: '/demo/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/demo/evidence', label: 'Acceptance Evidence', icon: ShieldCheck },
  { to: '/demo/coverage', label: 'Coverage & Caveats', icon: ShieldAlert },
]

export function AppShell({ children }: { children: ReactNode }) {
  const {
    summary,
    loading,
    refreshing,
    error,
    isRecordedFallback,
    retry,
    useRecordedSnapshot,
  } = useDemoSummary()

  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  const handleRefreshClick = async () => {
    await retry()
    setToastMsg('Refreshed summary from public demo API.')
  }

  const modeLabel =
    isRecordedFallback || !summary
      ? 'Recorded session'
      : summary.mode === 'live'
        ? 'Live'
        : 'Recorded session'

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-canvas text-graphite flex flex-col lg:flex-row">
      {/* Desktop 248px sidebar & tablet compact bar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:flex-col lg:w-[248px] lg:shrink-0 bg-forest text-paper border-r border-evergreen/40"
      >
        <div className="h-[68px] px-5 flex items-center gap-3 border-b border-evergreen/40">
          <div className="w-8 h-8 rounded-md bg-lime text-forest flex items-center justify-center font-display font-bold text-sm">
            CV
          </div>
          <div>
            <div className="font-display font-semibold text-base text-paper leading-tight">
              CREWVALUE
            </div>
            <div className="text-[11px] text-neutral-200">Verified AI Economics</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-[120ms]',
                    isActive
                      ? 'bg-evergreen text-lime'
                      : 'text-neutral-100 hover:bg-evergreen/40 hover:text-paper',
                  )
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="p-4 m-3 rounded-md bg-evergreen/30 border border-evergreen/50 text-xs text-neutral-100 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-lime">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Direct-Session Ledger</span>
          </div>
          <p className="text-[11px] text-neutral-200 leading-relaxed">
            No self-reported acceptance. No zero-filled missing usage. Read-only public showcase.
          </p>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-forest/50 transition-opacity duration-[180ms]"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="relative w-64 max-w-[85vw] bg-forest text-paper h-full flex flex-col shadow-modal z-10"
          >
            <div className="h-[68px] px-4 flex items-center justify-between border-b border-evergreen/40">
              <span className="font-display font-semibold text-base text-paper">CREWVALUE</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-md text-neutral-200 hover:bg-evergreen/40"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium',
                        isActive ? 'bg-evergreen text-lime' : 'text-neutral-100 hover:bg-evergreen/40',
                      )
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-[68px] py-2 sm:py-0 bg-paper border-b border-neutral-200 px-4 md:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-md border border-neutral-200 text-forest hover:bg-neutral-100"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-semibold text-sm md:text-base text-forest truncate max-w-full">
                  {summary?.cohort.workspace_name ?? 'CREWVALUE Public Economics Demo'}
                </span>
                <Badge tone={modeLabel === 'Live' ? 'success' : 'forest'}>{modeLabel}</Badge>
                {summary && (
                  <StatusBadge status={summary.metrics.coverage_status} prefix="Coverage" />
                )}
              </div>
              <p className="text-xs text-neutral-500 truncate">
                Captured: {formatTimestampIST(summary?.captured_at)}
                {summary?.synced_at ? ` • Synced: ${formatTimestampIST(summary.synced_at)}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleRefreshClick()}
              disabled={refreshing || loading}
            >
              <RefreshCw
                className={cn('w-3.5 h-3.5', (refreshing || loading) && 'animate-spin')}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{refreshing ? 'Refreshing' : 'Refresh'}</span>
            </Button>
          </div>
        </header>

        {/* Tablet compact nav strip (640px-1024px) */}
        <nav
          aria-label="Section quick links"
          className="hidden sm:flex lg:hidden items-center gap-1 overflow-x-auto px-4 py-2 bg-paper border-b border-neutral-200"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'px-3 py-1.5 rounded-pill text-xs font-semibold whitespace-nowrap transition-colors duration-[120ms]',
                  isActive ? 'bg-forest text-lime' : 'text-graphite hover:bg-neutral-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-5">
          {toastMsg && !error && (
            <ToastBanner message={toastMsg} tone="success" onDismiss={() => setToastMsg(null)} />
          )}

          {isRecordedFallback && (
            <ToastBanner
              tone="warning"
              message="Displaying offline Recorded Baseline Snapshot (canonical sample dataset). Live Worker endpoint is currently disconnected."
              action={
                <Button variant="outline" size="sm" onClick={() => void retry()}>
                  Reconnect API
                </Button>
              }
            />
          )}

          {loading ? (
            <DashboardSkeleton />
          ) : error && !summary ? (
            <ErrorStateView
              message={error}
              retrying={refreshing}
              onRetry={() => void retry()}
              onUseRecordedFallback={useRecordedSnapshot}
            />
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  )
}
