import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { ArrowRight, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import BlogLayout from "@/modules/blog/components/BlogLayout";
import FounderBlock from "@/modules/landing/components/FounderBlock";
import SectorPhotoGallery from "@/modules/landing/components/SectorPhotoGallery";
import { FOUNDER } from "@/modules/landing/data/founder";
import { BUSINESS_CONTACT_EMAIL, BUSINESS_CONTACT_MAILTO } from "@/lib/contact";
import { SITE_ORIGIN, organizationSchema, schemaText } from "@/lib/siteSchema";

export default function AboutPage() {
  const description = `Who is behind guzzl.pro: ${FOUNDER.name}, ${FOUNDER.role.toLowerCase()}. A digital business card that books jobs for local service pros.`;
  return (
    <BlogLayout>
      <Helmet>
        <title>About guzzl.pro | Who Is Behind It</title>
        <meta name="description" content={description} />
        <meta property="og:title" content="About guzzl.pro | Who Is Behind It" />
        <meta property="og:description" content={description} />
        <link rel="canonical" href={`${SITE_ORIGIN}/about`} />
        <script type="application/ld+json">{schemaText(organizationSchema())}</script>
      </Helmet>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 md:py-20">
        <p className="text-sm font-semibold text-primary mb-3 uppercase tracking-wider">About</p>
        <h1 className="text-display text-3xl md:text-4xl lg:text-5xl mb-5">Who is behind guzzl.pro</h1>
        <p className="text-lg text-muted-foreground leading-relaxed mb-10">
          guzzl.pro is a digital business card that captures leads, books jobs and sends estimates.
          It is built for local service pros: plumbers, electricians, landscapers, painters, barbers, cleaners and more.
        </p>

        <section className="landing-card rounded-2xl p-6 md:p-8 mb-8">
          <FounderBlock variant="full" />
        </section>

        <div className="py-8 mb-8">
          <SectorPhotoGallery />
        </div>

        <section className="landing-card rounded-2xl p-6 md:p-8 mb-10">
          <h2 className="text-lg font-bold text-foreground mb-2">Get in touch</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            Questions, problems or ideas? Email us and a real person will answer.
            {FOUNDER.company ? ` guzzl.pro is run by ${FOUNDER.company}, the name you will see on a PayPal receipt.` : ""}
          </p>
          <a href={BUSINESS_CONTACT_MAILTO} className="inline-flex items-center gap-2 min-h-11 text-sm font-medium text-primary hover:underline">
            <Mail className="h-4 w-4" /> {BUSINESS_CONTACT_EMAIL}
          </a>
        </section>

        <Link to="/onboarding">
          <Button size="lg" className="rounded-xl">
            Get Your Free Card <ArrowRight className="h-4 w-4 ml-1.5" />
          </Button>
        </Link>
      </div>
    </BlogLayout>
  );
}
