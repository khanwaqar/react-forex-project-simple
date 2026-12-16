import { ExternalLink, Info, LockKeyhole, Scale, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeading, InlineNotice, PageHeading } from '../../components/ui/Primitives'

export default function PrivacyPage() {
  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PRIVACY · SOURCES · METHODOLOGY"
        title="A clear view of the data behind the numbers"
        description="ForexPulse is a local-first information and calculation tool. It does not connect to banks or move money."
      />
      <div className="privacy-grid">
        <Card>
          <CardHeading
            title="Exchange-rate provider"
            description="Public daily reference data, not a live trading feed."
            action={
              <span className="privacy-icon">
                <Globe />
              </span>
            }
          />
          <div className="privacy-copy">
            <p>
              ForexPulse uses Frankfurter v2's daily blended middle/reference rates, sourced from central
              banks and other official institutions. The returned provider observation date travels with each
              value; rates may be published at different times, be unavailable on a given date, or be revised.
              There is no guaranteed availability or SLA.
            </p>
            <p>
              Frankfurter documents coverage of 219 currencies and 132 source institutions. It states that the
              default blend is its own calculation, not an official fixing from any single institution. For
              accounting, tax or legal use that requires an official series, consult the named institution and
              its current terms.
            </p>
            <a
              className="external-source-link"
              href="https://frankfurter.dev/"
              target="_blank"
              rel="noreferrer"
            >
              Frankfurter documentation <ExternalLink size={14} />
            </a>
            <a
              className="external-source-link"
              href="https://frankfurter.dev/methodology/"
              target="_blank"
              rel="noreferrer"
            >
              Rate methodology <ExternalLink size={14} />
            </a>
          </div>
        </Card>
        <Card>
          <CardHeading
            title="Your local data"
            description="No account and no cloud synchronization."
            action={
              <span className="privacy-icon">
                <LockKeyhole size={18} />
              </span>
            }
          />
          <div className="privacy-copy">
            <p>
              Theme, currency preferences, favorites and rate watches are stored in local browser storage.
              Travel budgets, expense descriptions, holdings and saved calculator records are stored in
              IndexedDB on this device. Persisted provider query cache contains rate data and observation
              dates to support offline display; cached values retain their original date and are labelled as
              cached/stale.
            </p>
            <p>
              These browser stores are not encrypted or synchronized by ForexPulse. Anyone with access to the
              browser profile/device may be able to see them. Use{' '}
              <Link to="/settings">Settings & local data</Link> to export a validated backup, import one, or
              explicitly clear app data. Clearing browser data removes local records.
            </p>
            <p>
              Do not save information on a shared device if it should remain private. ForexPulse does not
              request bank credentials, payment details or account connections.
            </p>
          </div>
        </Card>
        <Card>
          <CardHeading
            title="Network requests & permissions"
            description="Only the features you use make requests."
            action={
              <span className="privacy-icon">
                <ShieldCheck size={18} />
              </span>
            }
          />
          <div className="privacy-copy">
            <p>
              Searches and currency/rate/date requests go directly to <code>api.frankfurter.dev</code>. The
              provider receives standard network request metadata such as your IP address; ForexPulse sends no
              account ID or financial-calculation records. No analytics or advertising trackers are included.
            </p>
            <p>
              Browser notifications are optional and use the browser's permission flow. Rate watches are
              checked when you open the watches page or manually choose “Check now”; they do not run
              continuously or in the background. Denying notification permission does not affect other
              features.
            </p>
            <p>
              OpenStreetMap or other map tiles, location permission, and third-party payment integrations are
              not used.
            </p>
          </div>
        </Card>
        <Card>
          <CardHeading
            title="Financial information disclaimer"
            description="Know what the calculations can—and cannot—tell you."
            action={
              <span className="privacy-icon">
                <Scale size={18} />
              </span>
            }
          />
          <div className="privacy-copy">
            <p>
              Exchange rates are indicative reference values unless a value is explicitly labelled as a
              user-entered manual quote or provider-specific official reference. Actual banks and transfer
              services may use different rates, spreads and fees. Historical performance does not predict
              future rates.
            </p>
            <p>
              Calculators use the amounts, rates, fees and percentages supplied by the user. Any tax rate is a
              user-provided scenario, not a statutory tax computation. Remittance quote comparison does not
              retrieve quotations or initiate transfers. Holding values are informational and are not
              investment advice. ForexPulse does not provide legal, tax or investment advice and does not
              execute transactions.
            </p>
          </div>
        </Card>
      </div>
      <InlineNotice tone="warning">
        Do not rely on ForexPulse as a sole source for a financial transaction, tax filing, customs duty,
        legal obligation or investment decision. Verify applicable amounts with the relevant provider or
        authority.
      </InlineNotice>
    </div>
  )
}

function Globe() {
  return <Info size={18} />
}
