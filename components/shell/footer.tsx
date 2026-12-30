import { LogoMark } from '@/components/brand';

export function Footer() {
  return (
    <footer className="border-hairline mt-auto border-t">
      <div className="page-container flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="size-9" />
          <div>
            <p className="font-semibold tracking-tight">Meeting BaaS</p>
            <p className="text-muted-foreground text-sm">
              Documentation ·{' '}
              <a
                href="https://meetingbaas.com/"
                rel="noreferrer noopener"
                target="_blank"
                className="underline-offset-4 hover:underline"
              >
                meetingbaas.com
              </a>
            </p>
          </div>
        </div>

        <nav
          aria-label="Meeting BaaS"
          className="text-muted-foreground flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"
        >
          <a
            href="https://meetingbaas.com/pricing"
            className="hover:text-foreground"
          >
            Pricing
          </a>
          <a
            href="https://github.com/Meeting-Baas"
            rel="noreferrer noopener"
            target="_blank"
            className="hover:text-foreground"
          >
            GitHub
          </a>
          <a
            href="https://meetingbaas.com/company/contact"
            className="hover:text-foreground"
          >
            Contact
          </a>
          <span>&copy; {new Date().getFullYear()} SAS SPOKE</span>
        </nav>
      </div>
    </footer>
  );
}
