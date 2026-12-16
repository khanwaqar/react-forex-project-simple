import { Link } from 'react-router-dom'
import { ArrowLeftRight } from 'lucide-react'
import { EmptyState } from '../components/ui/Primitives'

export default function NotFoundPage() {
  return (
    <div className="page-stack">
      <EmptyState
        title="This ForexPulse page isn’t here"
        description="The address may have changed. Return to the currency dashboard or use the navigation menu."
        action={
          <Link to="/" className="button button-primary">
            <ArrowLeftRight size={15} />
            Open ForexPulse
          </Link>
        }
      />
    </div>
  )
}
