interface LegalLayoutProps {
  kicker: string;
  title: string;
  updated?: string;
  children: React.ReactNode;
}

function LegalLayout({ kicker, title, updated, children }: LegalLayoutProps) {
  return (
    <article className="mx-auto max-w-3xl px-6 py-14 lg:px-10">
      <header className="border-b border-[#DDD7CC] pb-8 dark:border-[#2B518A]">
        <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
          {kicker}
        </p>
        <h1 className="mt-3 font-editorial text-4xl font-medium text-[#161514] sm:text-5xl dark:text-[#F3F1EC]">
          {title}
        </h1>
        {updated && (
          <p className="mt-3 font-mono-tabular text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Last updated: {updated}
          </p>
        )}
      </header>
      <div className="mt-10 space-y-8 text-[15px] leading-[1.8] text-[#161514]/90 dark:text-[#F3F1EC]/90">
        {children}
      </div>
    </article>
  );
}

const OPERATOR_GITHUB = 'https://www.github.com/XDZY-TD';
const INSTITUTION_LOCATION =
  'Assam down town University, Guwahati, Assam, India';
const CONTACT_EMAILS = {
  tushar: 'tushardas261104@gmail.com',
  khungur: 'khungur21@gmail.com',
} as const;

export function PrivacyPage() {
  return (
    <LegalLayout
      kicker="Governance · DPDP Act, 2023 (India)"
      title="Privacy Policy"
      updated="December 2026"
    >
      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          1. Data Fiduciary &amp; Identity
        </h2>
        <p className="mt-2">
          Watchlistd is operated by{' '}
          <a
            href={OPERATOR_GITHUB}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
          >
            {OPERATOR_GITHUB}
          </a>
          , established as a college project from {INSTITUTION_LOCATION}. For
          personal inquiries, data protection requests, or grievance redressal,
          contact{' '}
          <a
            href={`mailto:${CONTACT_EMAILS.tushar}`}
            className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
          >
            {CONTACT_EMAILS.tushar}
          </a>{' '}
          &amp;{' '}
          <a
            href={`mailto:${CONTACT_EMAILS.khungur}`}
            className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
          >
            {CONTACT_EMAILS.khungur}
          </a>
          .
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          2. Digital Personal Data Collected
        </h2>
        <p className="mt-2">
          Acting as a Data Fiduciary under India&rsquo;s Digital Personal Data
          Protection Act, 2023 (DPDP Act, 2023), we collect only the minimal
          digital personal data strictly required to operate your film ledger
          and safeguard account security: your display name, email address,
          salted cryptographic password hash, recorded film ratings and
          timestamps, temporary IP addresses in failed sign-in logs, and
          strictly necessary session and anti-forgery (CSRF) tokens.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          3. Purpose, Affirmative Consent &amp; Legitimate Uses
        </h2>
        <p className="mt-2">
          In accordance with Sections 4, 6, and 7 of the DPDP Act, 2023, your
          account credentials and film ratings are processed strictly on the
          basis of your free, specific, informed, and unambiguous consent to
          maintain your personal archive and generate tailored cinema
          recommendations. Temporary sign-in failure logs and rate-limiting
          records are processed as legitimate security measures to prevent
          unauthorised access and automated abuse.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          4. Disclosures &amp; Cross-Border Transfers
        </h2>
        <p className="mt-2">
          Watchlistd is a non-commercial academic project. We do not sell,
          rent, trade, or share personal data with advertisers, data brokers, or
          third-party analytics platforms. Personal records remain within our
          application hosting infrastructure and are never transferred to any
          country or territory restricted by the Central Government of India
          under Section 16 of the DPDP Act, 2023.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          5. Data Retention &amp; Erasure Schedule
        </h2>
        <p className="mt-2">
          Account profiles and recorded ratings are retained only for as long as
          your account remains active or until you withdraw consent. Failed
          sign-in records are automatically purged after 24 hours; single-use
          password reset hashes expire after one hour and are invalidated
          immediately upon consumption.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          6. Your Rights as a Data Principal (Sections 11–14, DPDP Act, 2023)
        </h2>
        <p className="mt-2">
          Under the Digital Personal Data Protection Act, 2023, every Data
          Principal holds the right to access a summary of their processed
          personal data (Section 11), to seek correction, completion, or
          permanent erasure and withdrawal of consent (Section 12), to register
          a grievance with our designated Grievance Officers and appeal to the
          Data Protection Board of India (Section 13), and to nominate another
          individual to exercise these rights in the event of death or
          incapacity (Section 14). You may download a complete JSON archive or
          permanently erase your account and all ratings directly from your
          Account page at any moment.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          7. Children &amp; Minors Under 18 (Section 9, DPDP Act, 2023)
        </h2>
        <p className="mt-2">
          Under Indian law, any individual below 18 years of age is classified
          as a child. Registration on Watchlistd requires confirmation that you
          are at least 18 years of age, or that you are registering with the
          verifiable consent of a parent or lawful guardian. In full compliance
          with Section 9 of the DPDP Act, 2023, Watchlistd conducts no tracking,
          behavioural monitoring, or targeted advertising of any user.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          8. Security Safeguards &amp; Incident Reporting (DPDP Act &amp; CERT-In)
        </h2>
        <p className="mt-2">
          Reasonable security safeguards are enforced across the platform in
          accordance with Section 8(5) of the DPDP Act, 2023 and the
          Information Technology Act, 2000: passwords are protected using salted
          memory-hard hashing, all database statements are strictly
          parameterized, state-changing requests enforce CSRF verification, and
          transport is secured over HTTPS. In the event of a reportable cyber
          incident or personal data breach, we initiate containment immediately,
          report qualifying cyber incidents to CERT-In within 6 hours as
          mandated under Section 70B of the IT Act, 2000, and intimate the Data
          Protection Board of India and affected Data Principals without undue
          delay (with a detailed report within 72 hours).
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          9. Designated Grievance Officers
        </h2>
        <p className="mt-2">
          In accordance with the DPDP Act, 2023 and the Information Technology
          (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021,
          grievances and data requests are handled by our designated project
          Grievance Officers, <strong>Tushar Das</strong> (
          <a
            href={`mailto:${CONTACT_EMAILS.tushar}`}
            className="underline underline-offset-4"
          >
            {CONTACT_EMAILS.tushar}
          </a>
          ) and <strong>Khungur Boro</strong> (
          <a
            href={`mailto:${CONTACT_EMAILS.khungur}`}
            className="underline underline-offset-4"
          >
            {CONTACT_EMAILS.khungur}
          </a>
          ), at {INSTITUTION_LOCATION}. Inquiries are acknowledged promptly and
          resolved within statutory Indian timelines.
        </p>
      </section>
    </LegalLayout>
  );
}

export function CookiesPage() {
  return (
    <LegalLayout
      kicker="Governance · Browser Storage (India)"
      title="Cookie Policy"
      updated="December 2026"
    >
      <p>
        Watchlistd adheres strictly to data minimisation principles under
        India&rsquo;s Digital Personal Data Protection Act, 2023. We deploy zero
        third-party analytics, zero advertising trackers, and zero social media
        pixels. Only strictly necessary security tokens required to authenticate
        signed-in sessions and prevent cross-site request forgery are stored.
      </p>

      <div className="overflow-x-auto border border-[#DDD7CC] dark:border-[#2B518A]">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b border-[#DDD7CC] bg-[#EFECE5] text-[#161514] dark:border-[#2B518A] dark:bg-[#17386A] dark:text-[#F3F1EC]">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Purpose</th>
              <th className="px-4 py-3 font-medium">Duration</th>
              <th className="px-4 py-3 font-medium">Classification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDD7CC] dark:divide-[#2B518A]">
            <tr>
              <td className="px-4 py-3 font-mono-tabular">watchlistd_session</td>
              <td className="px-4 py-3">
                Authenticates signed-in members via an HttpOnly session token.
              </td>
              <td className="px-4 py-3 font-mono-tabular">7 days</td>
              <td className="px-4 py-3">Strictly necessary</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-mono-tabular">X-CSRF-Token</td>
              <td className="px-4 py-3">
                Session-bound anti-forgery token verified on every rating and
                account mutation.
              </td>
              <td className="px-4 py-3 font-mono-tabular">Session</td>
              <td className="px-4 py-3">Strictly necessary</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
        For questions regarding browser storage or session tokens, contact{' '}
        <a
          href={`mailto:${CONTACT_EMAILS.tushar}`}
          className="underline underline-offset-4"
        >
          {CONTACT_EMAILS.tushar}
        </a>{' '}
        or{' '}
        <a
          href={`mailto:${CONTACT_EMAILS.khungur}`}
          className="underline underline-offset-4"
        >
          {CONTACT_EMAILS.khungur}
        </a>
        .
      </p>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      kicker="Governance · Usage Covenant (India)"
      title="Terms of Service"
      updated="December 2026"
    >
      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          1. Academic Origin &amp; Acceptable Use
        </h2>
        <p className="mt-2">
          Watchlistd is operated by{' '}
          <a
            href={OPERATOR_GITHUB}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            {OPERATOR_GITHUB}
          </a>{' '}
          as a non-commercial college project from {INSTITUTION_LOCATION}. The
          platform is offered solely for personal cinema discovery, rating, and
          educational demonstration. Automated scraping, credential stuffing,
          attempts to bypass rate limits, or any activity prohibited under the
          Information Technology Act, 2000 and the Information Technology
          (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021
          are strictly forbidden.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          2. Eligibility, Accounts &amp; Ratings Content
        </h2>
        <p className="mt-2">
          In accordance with the Indian Contract Act, 1872 and India&rsquo;s
          DPDP Act, 2023, you must be at least 18 years of age—or act with the
          verifiable consent of a parent or lawful guardian—to establish an
          account. You remain responsible for safeguarding your login
          credentials. Your star ratings belong to you and may be revised,
          exported in JSON format, or permanently erased at your discretion.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          3. Disclaimers &amp; Limitation of Liability
        </h2>
        <p className="mt-2">
          As an academic web project, Watchlistd and its recommendation archive
          are provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo;
          basis without warranties of uninterrupted uptime or fitness for a
          commercial purpose. To the fullest extent permitted under the laws of
          India, the project maintainers ({OPERATOR_GITHUB}) and{' '}
          {INSTITUTION_LOCATION} shall not be liable for any indirect,
          incidental, or consequential damages arising from your use of the
          service.
        </p>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          4. Termination &amp; Governing Law (Republic of India)
        </h2>
        <p className="mt-2">
          You may terminate your account and erase all associated data at any
          moment from the Account page. We reserve the right to restrict or
          suspend accounts engaged in security abuse or unlawful conduct. These
          Terms are governed by and construed in accordance with the laws of the
          Republic of India, and any disputes shall be subject to the exclusive
          jurisdiction of the competent courts in Guwahati, Assam, India.
        </p>
      </section>
    </LegalLayout>
  );
}

const CONTRIBUTORS: ReadonlyArray<{
  index: string;
  name: string;
  role: string;
}> = [
  {
    index: '01',
    name: 'Tushar Das',
    role: 'Security & Authentication, Database & Algorithms',
  },
  {
    index: '02',
    name: 'Khungur Boro',
    role: 'Frontend & Backend Design',
  },
  {
    index: '03',
    name: 'Sagarika Nath',
    role: 'Creative Ideation',
  },
  {
    index: '04',
    name: 'Santanu Das',
    role: 'Deployment & Policy guidelines',
  },
];

export function AboutPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <LegalLayout
      kicker="Curatorial Note · Colophon"
      title="About watchlistd"
    >
      <p>
        watchlistd is an editorial cinema archive and personal film ledger
        devoted to quiet deliberation, lasting works of world cinema, and
        thoughtful discovery. Every assessment you record refines a curated
        portrait of your taste without algorithmic noise or distraction.
      </p>

      <section aria-labelledby="contributors-heading">
        <h2
          id="contributors-heading"
          className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
        >
          Contributors
        </h2>

        <ol className="mt-6 divide-y divide-[#DDD7CC] border-y border-[#DDD7CC] dark:divide-[#2B518A] dark:border-[#2B518A]">
          {CONTRIBUTORS.map((person) => (
            <li
              key={person.name}
              className="flex flex-col gap-1.5 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
            >
              <div className="flex items-baseline gap-4 shrink-0">
                <span className="font-mono-tabular text-xs text-[#8C6834] dark:text-[#E6C690]">
                  {person.index}
                </span>
                <span className="font-editorial text-xl font-medium text-[#161514] dark:text-[#F3F1EC]">
                  {person.name}
                </span>
              </div>
              <p className="pl-8 text-sm leading-relaxed text-[#5E5A53] sm:pl-0 sm:text-right dark:text-[#BFD2EA]">
                {person.role}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="pt-4">
        <button
          type="button"
          onClick={() => onNavigate('/recommendations')}
          className="bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
        >
          Inspect Your Recommendations
        </button>
      </div>
    </LegalLayout>
  );
}

export function ContactPage() {
  return (
    <LegalLayout
      kicker="Correspondence · Grievance Desk (India)"
      title="Contact &amp; Grievance Officers"
    >
      <p>
        Watchlistd is operated by{' '}
        <a
          href={OPERATOR_GITHUB}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
        >
          {OPERATOR_GITHUB}
        </a>{' '}
        as a college project from {INSTITUTION_LOCATION}. For personal
        inquiries, archive corrections, accessibility reports, or formal data
        protection grievances under India&rsquo;s DPDP Act, 2023 and IT Rules,
        2021, correspond directly with our designated Grievance Officers below.
      </p>

      <dl className="grid gap-6 border-y border-[#DDD7CC] py-8 sm:grid-cols-2 dark:border-[#2B518A]">
        <div>
          <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Grievance Officer · Tushar Das
          </dt>
          <dd className="mt-2 font-mono-tabular text-sm">
            <a
              href={`mailto:${CONTACT_EMAILS.tushar}`}
              className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
            >
              {CONTACT_EMAILS.tushar}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Grievance Officer · Khungur Boro
          </dt>
          <dd className="mt-2 font-mono-tabular text-sm">
            <a
              href={`mailto:${CONTACT_EMAILS.khungur}`}
              className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
            >
              {CONTACT_EMAILS.khungur}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Project Operator &amp; Source
          </dt>
          <dd className="mt-2 font-mono-tabular text-sm">
            <a
              href={OPERATOR_GITHUB}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
            >
              {OPERATOR_GITHUB}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
            Academic Institution
          </dt>
          <dd className="mt-2 text-sm text-[#161514] dark:text-[#F3F1EC]">
            {INSTITUTION_LOCATION}
          </dd>
        </div>
      </dl>

      <p className="text-xs leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
        Verified Data Principal requests and grievances are acknowledged
        promptly and addressed within statutory timelines under the Digital
        Personal Data Protection Act, 2023. Unresolved data protection
        grievances may be escalated to the Data Protection Board of India.
      </p>
    </LegalLayout>
  );
}

export function AccessibilityPage() {
  return (
    <LegalLayout
      kicker="Governance · Inclusive Design (India)"
      title="Accessibility Statement"
      updated="December 2026"
    >
      <p>
        Watchlistd is engineered to conform with the Web Content Accessibility
        Guidelines (WCAG) 2.2 Level AA, in alignment with India&rsquo;s Rights
        of Persons with Disabilities Act, 2016 (RPwD Act) and the Guidelines for
        Indian Government Websites (GIGW 3.0).
      </p>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          Implemented Measures
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            Minimum 4.5:1 foreground-to-background contrast across both the
            default Cobalt Screening dark theme and the Light Archive theme.
          </li>
          <li>
            Complete keyboard operability with visible brass{' '}
            <span className="font-mono-tabular">:focus-visible</span> outlines
            and skip-to-content navigation.
          </li>
          <li>
            Star rating controls implemented as native semantic radio groups
            with descriptive screen-reader labels and arrow-key control.
          </li>
          <li>
            Full observance of{' '}
            <span className="font-mono-tabular">prefers-reduced-motion</span>{' '}
            media preferences and descriptive alternative text on all artwork.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          Reporting a Barrier
        </h2>
        <p className="mt-2">
          If you encounter any obstacle while navigating Watchlistd, please
          write to{' '}
          <a
            href={`mailto:${CONTACT_EMAILS.tushar}`}
            className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
          >
            {CONTACT_EMAILS.tushar}
          </a>{' '}
          or{' '}
          <a
            href={`mailto:${CONTACT_EMAILS.khungur}`}
            className="underline underline-offset-4 hover:text-[#8C6834] dark:hover:text-[#E6C690]"
          >
            {CONTACT_EMAILS.khungur}
          </a>
          .
        </p>
      </section>
    </LegalLayout>
  );
}

export function NotFoundPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-24 text-center">
      <p className="font-mono-tabular text-xs tracking-[0.2em] text-[#8C6834] dark:text-[#E6C690]">
        404 · UNCATALOGUED PATH
      </p>
      <h1 className="mt-4 font-editorial text-5xl font-medium text-[#161514] dark:text-[#F3F1EC]">
        This folio does not exist.
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
        The address you requested is not indexed in the watchlistd archive.
        Return to the permanent catalogue to resume your inquiry.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="mt-8 bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
      >
        Return to Catalogue
      </button>
    </div>
  );
}
