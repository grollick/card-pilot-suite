import { BUSINESS_CONTACT_EMAIL } from "@/lib/contact";
import { FOUNDER } from "@/modules/landing/data/founder";

export const SITE_ORIGIN = "https://guzzl.pro";
export const SITE_TITLE = "guzzl.pro | Digital Business Card with Booking for Local Service Pros";
export const SITE_DESCRIPTION =
  "A smart digital business card with lead capture, booking and estimates for local service pros.";

/** JSON-LD text for a script tag. "<" is escaped so the text can never close its own tag. */
export function schemaText(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "guzzl.pro",
    url: `${SITE_ORIGIN}/`,
    description: SITE_DESCRIPTION,
    email: BUSINESS_CONTACT_EMAIL,
    ...(FOUNDER.name
      ? {
          founder: {
            "@type": "Person",
            name: FOUNDER.name,
            ...(FOUNDER.linkedinUrl ? { sameAs: [FOUNDER.linkedinUrl] } : {}),
          },
        }
      : {}),
    ...(FOUNDER.company ? { parentOrganization: { "@type": "Organization", name: FOUNDER.company } } : {}),
  };
}

/** One Product with a monthly USD offer per plan; names and prices come straight from the plan list. */
export function plansProductSchema(plans: { name: string; price: number; tagline: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "guzzl.pro",
    description: SITE_DESCRIPTION,
    brand: { "@type": "Brand", name: "guzzl.pro" },
    url: `${SITE_ORIGIN}/pricing`,
    offers: plans.map((plan) => ({
      "@type": "Offer",
      name: plan.name,
      description: plan.tagline,
      price: plan.price.toFixed(2),
      priceCurrency: "USD",
      url: `${SITE_ORIGIN}/pricing`,
      availability: "https://schema.org/InStock",
    })),
  };
}

export function faqSchema(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };
}
