import { Link } from "react-router-dom";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import { Button } from "@/components/ui/button";
import BlogNavLink from "@/modules/blog/components/BlogNavLink";
import { BUSINESS_CONTACT_EMAIL, BUSINESS_CONTACT_MAILTO } from "@/lib/contact";
import PageSocialLinks from "@/modules/landing/components/PageSocialLinks";

type FooterLink = { label: string; to?: string; href?: string };

const PRODUCT: FooterLink[] = [
  { label: "Features", href: "/#features" },
  { label: "Pricing", to: "/pricing" },
  { label: "Examples", href: "/#examples" },
  { label: "Try the demo", to: "/demo" },
];
const CUSTOMERS: FooterLink[] = [{ label: "Find a pro", to: "/marketplace" }];
const COMPANY: FooterLink[] = [
  { label: "About", to: "/about" },
  { label: "Contact", href: BUSINESS_CONTACT_MAILTO },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
];

const linkClass =
  "inline-flex items-center min-h-11 md:min-h-0 md:py-1.5 text-sm text-foreground/70 hover:text-primary transition-colors";

function Group({ title, links, children }: { title: string; links: FooterLink[]; children?: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1 md:mb-2">{title}</h4>
      <ul>
        {links.map((link) => (
          <li key={link.label}>
            {link.to ? (
              <Link to={link.to} className={linkClass}>{link.label}</Link>
            ) : (
              <a href={link.href} className={linkClass}>{link.label}</a>
            )}
          </li>
        ))}
        {children}
      </ul>
    </div>
  );
}

/** The one footer for every public marketing page. */
export default function FooterSection() {
  return (
    <footer className="border-t border-border/40 bg-muted/20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="pt-6 pb-3 md:py-10 grid grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr] gap-x-6 gap-y-4 md:gap-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <GuzzlLogo to={null} size="sm" />
            <p className="text-sm font-medium text-foreground mt-2 max-w-xs">
              Saves you time. Makes you money. Or we're not doing our job.
            </p>
            <div className="mt-1 md:mt-2 flex flex-wrap items-center gap-x-5 md:flex-col md:items-start">
              <a href={BUSINESS_CONTACT_MAILTO} className="inline-flex items-center min-h-11 text-sm font-medium text-primary hover:underline">
                {BUSINESS_CONTACT_EMAIL}
              </a>
              <PageSocialLinks />
            </div>
          </div>

          {/* Link groups: two columns on phones, three on wider screens */}
          <div className="flex flex-col gap-2 md:contents">
            <Group title="Product" links={PRODUCT}>
              <li><BlogNavLink className={linkClass} /></li>
            </Group>
            <Group title="For customers" links={CUSTOMERS} />
          </div>
          <Group title="Company" links={COMPANY} />
        </div>

        {/* Bottom bar */}
        <div className="border-t border-border/40 py-3 flex flex-wrap items-center justify-between gap-x-4">
          <div className="w-full sm:w-auto flex flex-wrap items-center gap-x-4 text-xs text-muted-foreground">
            <p>© {new Date().getFullYear()} guzzl.pro, run by SmackMedia</p>
            <Link to="/about" className="inline-flex items-center min-h-11 hover:text-foreground transition-colors">
              Built by Gary Rollick
            </Link>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/auth" className="inline-flex items-center min-h-11 px-2 text-sm text-foreground/70 hover:text-primary transition-colors">
              Log in
            </Link>
            <Button asChild size="sm" className="h-11 sm:h-9">
              <Link to="/onboarding">Get started free</Link>
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
}
