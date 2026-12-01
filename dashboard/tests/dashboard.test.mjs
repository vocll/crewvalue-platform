import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const DASHBOARD_ROOT = new URL('..', import.meta.url).pathname
const TMP_DIR = mkdtempSync(join(tmpdir(), 'crewvalue-dash-test-'))
const HARNESS_ENTRY = join(DASHBOARD_ROOT, 'tests', '.ssr_entry_tmp.tsx')

try {
  // 1. Verify built assets & source files contain NO workspace tokens, secrets, or Authorization headers
  const distAssetsDir = join(DASHBOARD_ROOT, 'dist', 'assets')
  const assetFiles = readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'))
  assert.ok(assetFiles.length >= 1, 'Expected built JS bundle in dist/assets')
  for (const file of assetFiles) {
    const content = readFileSync(join(distAssetsDir, file), 'utf-8')
    assert.equal(content.includes('cvw_'), false, 'Bundle must never contain workspace bearer tokens')
    assert.equal(
      content.includes('raw_session_key'),
      false,
      'Bundle must never reference raw_session_key',
    )
    assert.equal(
      content.includes('PROVISION_SECRET'),
      false,
      'Bundle must never contain provisioning secrets',
    )
  }

  const clientSrc = readFileSync(join(DASHBOARD_ROOT, 'src', 'api', 'demoClient.ts'), 'utf-8')
  assert.equal(clientSrc.includes('Authorization'), false, 'Public demoClient must remain logged-out')
  assert.equal(clientSrc.includes('localStorage'), false, 'Public demoClient must not use localStorage')

  // 2. Verify responsive layout classes & accessible landmarks exist across shell and pages
  const shellSrc = readFileSync(
    join(DASHBOARD_ROOT, 'src', 'components', 'layout', 'AppShell.tsx'),
    'utf-8',
  )
  assert.ok(shellSrc.includes('lg:w-[248px]'), 'Desktop 248px sidebar width missing')
  assert.ok(shellSrc.includes('h-[68px]'), 'Header 68px height missing')
  assert.ok(shellSrc.includes('max-w-[1440px]'), '1440px max container width missing')
  assert.ok(shellSrc.includes('mobile-nav-drawer'), 'Mobile slide-over drawer missing')
  assert.ok(shellSrc.includes('aria-expanded={drawerOpen}'), 'Mobile drawer aria-expanded missing')
  assert.ok(shellSrc.includes('hidden sm:flex lg:hidden'), 'Tablet responsive nav strip missing')

  // 3. Render every dashboard route via react-dom/server with logged-out recorded data
  const harnessEntry = HARNESS_ENTRY
  const bundleOut = join(DASHBOARD_ROOT, 'tests', '.ssr_bundle_tmp.mjs')
  const esbuildBin = join(DASHBOARD_ROOT, 'node_modules', '.bin', 'esbuild')

  writeFileSync(
    harnessEntry,
    `
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { getRecordedFallbackSummary } from '${join(DASHBOARD_ROOT, 'src/api/recordedFallback.ts')}'
import { AppShell } from '${join(DASHBOARD_ROOT, 'src/components/layout/AppShell.tsx')}'
import { DemoSummaryProvider } from '${join(DASHBOARD_ROOT, 'src/context/DemoSummaryContext.tsx')}'
import { OverviewPage } from '${join(DASHBOARD_ROOT, 'src/pages/OverviewPage.tsx')}'
import { RunsPage } from '${join(DASHBOARD_ROOT, 'src/pages/RunsPage.tsx')}'
import { WorkItemsPage } from '${join(DASHBOARD_ROOT, 'src/pages/WorkItemsPage.tsx')}'
import { WorkItemDetailPage } from '${join(DASHBOARD_ROOT, 'src/pages/WorkItemDetailPage.tsx')}'
import { EvidencePage } from '${join(DASHBOARD_ROOT, 'src/pages/EvidencePage.tsx')}'
import { CoveragePage } from '${join(DASHBOARD_ROOT, 'src/pages/CoveragePage.tsx')}'
import { AnalyticsPage } from '${join(DASHBOARD_ROOT, 'src/pages/AnalyticsPage.tsx')}'
import { NotFoundPage } from '${join(DASHBOARD_ROOT, 'src/pages/NotFoundPage.tsx')}'
import { AcceptanceEvidenceDrawer } from '${join(DASHBOARD_ROOT, 'src/components/AcceptanceEvidenceDrawer.tsx')}'
import {
  buildReworkChartData,
  buildSanitisedCohortCsv,
  partitionComparableWorkItems,
  sortActivityTimeline,
} from '${join(DASHBOARD_ROOT, 'src/utils/analytics.ts')}'

const summary = getRecordedFallbackSummary()

export {
  buildReworkChartData,
  buildSanitisedCohortCsv,
  partitionComparableWorkItems,
  sortActivityTimeline,
  summary as sampleSummary,
}

export function renderEvidenceDrawer(): string {
  const accRun = summary.work_items[0].attempts[1].acceptance_runs[0]
  return renderToString(
    <AcceptanceEvidenceDrawer
      run={accRun}
      workItemTitle={summary.work_items[0].title}
      attemptNo={2}
      onClose={() => {}}
    />,
  )
}

export function renderRoute(path: string): string {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <DemoSummaryProvider initialSummary={summary}>
        <AppShell>
          <Routes>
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
    </MemoryRouter>,
  )
}
`,
    'utf-8',
  )

  execFileSync(
    esbuildBin,
    [
      harnessEntry,
      '--bundle',
      '--platform=node',
      '--format=esm',
      '--packages=external',
      `--alias:@=${join(DASHBOARD_ROOT, 'src')}`,
      `--alias:@shared=${join(DASHBOARD_ROOT, '..', 'shared')}`,
      `--outfile=${bundleOut}`,
    ],
    { encoding: 'utf-8' },
  )

  const mod = await import(bundleOut)
  const routeExpectations = [
    ['/demo', 'Verified Work Economics Overview', 'Recorded session', 'Recorded session disclosure'],
    ['/demo/runs', 'Projects &amp; Measurement Runs', 'Implement and verify product-status filtering'],
    ['/demo/work-items', 'Work Items &amp; Deliverable Attribution', 'Task A: Implement product-status filtering'],
    ['/demo/work-items/wi-task-a', 'Rework Attribution Retained', 'proof-02-pass'],
    ['/demo/analytics', 'Analytics &amp; Rework Breakdown', 'Export Sanitised CSV'],
    ['/demo/evidence', 'Acceptance Evidence Ledger', 'demo-shop-task-a-v1'],
    ['/demo/coverage', 'Measurement Coverage &amp; Integrity Disclosures', 'Subagent usage excluded'],
    ['/non-existent-route', '404', 'View Not Found'],
  ]

  for (const [route, ...expectedSnippets] of routeExpectations) {
    const html = mod.renderRoute(route)
    for (const snippet of expectedSnippets) {
      assert.ok(html.includes(snippet), `Route ${route} missing expected text: ${snippet}`)
    }
    assert.equal(html.includes('cvw_'), false, `Route ${route} leaked token prefix`)
  }

  // 4. Verify T59–T64 SHOULD HAVE enhancement behaviours
  // T59 Rework chart aggregation & incomplete exclusion
  const reworkRes = mod.buildReworkChartData(mod.sampleSummary.work_items)
  assert.equal(reworkRes.completeRows.length, 1)
  assert.ok(reworkRes.completeRows[0].reworkCredits > 0.17)
  assert.ok(reworkRes.completeRows[0].deliveryCredits > 0.17)
  const partialClone = structuredClone(mod.sampleSummary.work_items[0])
  partialClone.id = 'wi-incomplete'
  partialClone.coverage_status = 'partial'
  partialClone.observed_credits = null
  partialClone.attempts[0].observed_credits = null
  partialClone.attempts[0].coverage_status = 'partial'
  const mixedRework = mod.buildReworkChartData([mod.sampleSummary.work_items[0], partialClone])
  assert.equal(mixedRework.completeRows.length, 1)
  assert.equal(mixedRework.incompleteItems.length, 1)

  // T60 AcceptanceEvidenceDrawer render check
  const drawerHtml = mod.renderEvidenceDrawer()
  assert.ok(drawerHtml.includes('demo-shop-task-a-v1'))
  assert.ok(drawerHtml.includes('proof-02-pass'))
  assert.ok(drawerHtml.includes('Attempt #2'))

  // T61 Model breakdown & T62 Activity timeline deterministic ordering
  assert.equal(mod.sampleSummary.model_breakdown[0].model, 'auto')
  const sortedEvents = mod.sortActivityTimeline(mod.sampleSummary.activity_events)
  for (let i = 1; i < sortedEvents.length; i += 1) {
    assert.ok(sortedEvents[i - 1].occurred_at >= sortedEvents[i].occurred_at)
  }

  // T63 Task comparison partitions complete vs incomplete cleanly
  const cmp = mod.partitionComparableWorkItems([mod.sampleSummary.work_items[0], partialClone])
  assert.equal(cmp.comparable.length, 1)
  assert.equal(cmp.incomparable.length, 1)

  // T64 Sanitised CSV export (includes units/IST/headers, Unknown on nulls, zero secrets, formula safe)
  const csvWithNull = {
    ...mod.sampleSummary,
    work_items: [{ ...mod.sampleSummary.work_items[0], title: '=SUM(1,2) Task' }, partialClone],
  }
  const csv = mod.buildSanitisedCohortCsv(csvWithNull)
  assert.ok(csv.includes('observed_expenditure,unit,coverage_status'))
  assert.ok(csv.includes("'=SUM(1,2) Task"))
  assert.ok(csv.includes(',Unknown,credits,partial,'))
  assert.equal(csv.includes('raw_session_key'), false)
  assert.equal(csv.includes('cvw_'), false)

  console.log(`✓ Verified all ${routeExpectations.length} logged-out routes, mobile/desktop shell markers, secret hygiene, and T59–T64 enhancements`)
} finally {
  rmSync(HARNESS_ENTRY, { force: true })
  rmSync(join(DASHBOARD_ROOT, 'tests', '.ssr_bundle_tmp.mjs'), { force: true })
  rmSync(TMP_DIR, { recursive: true, force: true })
}
