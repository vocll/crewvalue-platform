import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { DemoSummaryProvider } from '@/context/DemoSummaryContext'
import { AnalyticsPage } from '@/pages/AnalyticsPage'
import { CoveragePage } from '@/pages/CoveragePage'
import { EvidencePage } from '@/pages/EvidencePage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OverviewPage } from '@/pages/OverviewPage'
import { RunsPage } from '@/pages/RunsPage'
import { WorkItemDetailPage } from '@/pages/WorkItemDetailPage'
import { WorkItemsPage } from '@/pages/WorkItemsPage'

export function App() {
  return (
    <BrowserRouter>
      <DemoSummaryProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/demo" replace />} />
            <Route path="/demo" element={<OverviewPage />} />
            <Route path="/demo/runs" element={<RunsPage />} />
            <Route path="/demo/work-items" element={<WorkItemsPage />} />
            <Route path="/demo/work-items/:id" element={<WorkItemDetailPage />} />
            <Route path="/demo/analytics" element={<AnalyticsPage />} />
            <Route path="/demo/evidence" element={<EvidencePage />} />
            <Route path="/demo/coverage" element={<CoveragePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AppShell>
      </DemoSummaryProvider>
    </BrowserRouter>
  )
}

export default App
