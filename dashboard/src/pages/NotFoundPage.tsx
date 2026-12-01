import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'

export function NotFoundPage() {
  return (
    <Card className="py-14 px-6 text-center max-w-lg mx-auto">
      <p className="text-xs font-semibold uppercase tracking-widest text-evergreen">404</p>
      <h1 className="type-h2 mt-2">View Not Found</h1>
      <p className="text-sm text-neutral-500 mt-2">
        That CREWVALUE route does not exist. Return to the public demo overview to inspect verified
        AI delivery economics.
      </p>
      <Link
        to="/demo"
        className="inline-flex items-center gap-2 mt-5 px-4 py-2 rounded-md text-sm font-semibold bg-forest text-lime hover:bg-evergreen hover:text-paper transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Demo Overview
      </Link>
    </Card>
  )
}
