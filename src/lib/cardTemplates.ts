/**
 * Card Template System
 *
 * Templates define the layout, section order, CTA priorities, and visual emphasis
 * for different types of business cards. They are purely data-driven and extensible.
 */

export interface CardTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  style: "Modern" | "Elegant" | "Bold" | "Minimal";
  /** Whether this template requires a paid plan */
  premium?: boolean;
  /** Ordered section IDs with enabled state */
  sections: Array<{ id: string; enabled: boolean }>;
  /** CTA buttons in priority order */
  ctaPriority: string[];
  /** Visual emphasis hints */
  emphasis: {
    heroStyle: "cover" | "split" | "classic" | "hero";
    showGallery: boolean;
    showBooking: boolean;
    showQuote: boolean;
    showTestimonials: boolean;
  };
  /** Preview sample data for template browser */
  preview: {
    tagline: string;
    sampleServices: string[];
    sampleReview: string;
  };
  /** Which profession categories this template is recommended for */
  recommendedFor: string[];
}

// ── Style Presets ──
export interface StylePreset {
  id: string;
  name: string;
  description: string;
  premium?: boolean;
  palette: { primary: string; secondary: string; accent: string; background: string };
  fonts: { primary: string; secondary: string };
  borderRadius: string;
}

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "modern",
    name: "Modern",
    description: "Clean and professional with sharp accents",
    palette: { primary: "#2563eb", secondary: "#0f172a", accent: "#14b8a6", background: "#f8fafc" },
    fonts: { primary: "Inter", secondary: "Inter" },
    borderRadius: "12px",
  },
  {
    id: "bold",
    name: "Bold",
    description: "High-contrast and attention-grabbing",
    premium: true,
    palette: { primary: "#dc2626", secondary: "#111827", accent: "#f59e0b", background: "#fff7ed" },
    fonts: { primary: "DM Sans", secondary: "Inter" },
    borderRadius: "16px",
  },
  {
    id: "luxury",
    name: "Luxury",
    description: "Refined elegance with gold accents",
    premium: true,
    palette: { primary: "#9f1239", secondary: "#3f1d2e", accent: "#d4a017", background: "#fffaf3" },
    fonts: { primary: "Playfair Display", secondary: "Inter" },
    borderRadius: "8px",
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Less is more — quiet confidence",
    palette: { primary: "#374151", secondary: "#111827", accent: "#6b7280", background: "#f9fafb" },
    fonts: { primary: "Inter", secondary: "Inter" },
    borderRadius: "10px",
  },
];

export type TemplateCategory =
  | "general"
  | "trades"
  | "real_estate"
  | "beauty_wellness"
  | "creative"
  | "consulting";

export const TEMPLATE_CATEGORIES: Array<{ id: TemplateCategory; label: string }> = [
  { id: "general", label: "All Templates" },
  { id: "trades", label: "Trades" },
  { id: "real_estate", label: "Real Estate" },
  { id: "beauty_wellness", label: "Beauty & Wellness" },
  { id: "creative", label: "Creative Services" },
  { id: "consulting", label: "Consulting" },
];

// ── Template Definitions ──

export const CARD_TEMPLATES: CardTemplate[] = [
  // ── General Templates ──
  {
    id: "modern_professional",
    name: "Pro Business — Growth Engine",
    description: "A polished, conversion-optimized card for any industry. Strong CTA placement, trust signals, and a clean layout that turns visitors into clients.",
    category: "general",
    style: "Modern",
    sections: [
      { id: "hero", enabled: true },
      { id: "about", enabled: true },
      { id: "services", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "gallery", enabled: false },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
    ],
    ctaPriority: ["call", "book", "email"],
    emphasis: {
      heroStyle: "cover",
      showGallery: false,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Quality work, fair prices",
      sampleServices: ["Free Consultation", "Custom Solutions", "Priority Support"],
      sampleReview: "Hands down the most professional service I've experienced. Will absolutely hire again.",
    },
    recommendedFor: ["sales_advising", "legal_finance", "education_services"],
  },
  {
    id: "service_pro",
    name: "Service Pro — Quote Machine",
    description: "Built for service businesses that close deals fast. Quote calculator, instant booking, and before/after galleries front and center.",
    category: "general",
    style: "Modern",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "services", enabled: true },
      { id: "projects", enabled: true },
      { id: "quote_calculator", enabled: false },
      { id: "quote_request", enabled: true },
      { id: "about", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "gallery", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: false },
    ],
    ctaPriority: ["call", "quote", "book"],
    emphasis: {
      heroStyle: "hero",
      showGallery: true,
      showBooking: true,
      showQuote: true,
      showTestimonials: true,
    },
    preview: {
      tagline: "Quality craftsmanship, transparent pricing",
      sampleServices: ["Full Installation", "Emergency Repair", "Annual Maintenance Plan"],
      sampleReview: "Got a detailed quote within minutes. Work was done perfectly and on schedule.",
    },
    recommendedFor: ["home_trade", "automotive_services"],
  },
  {
    id: "portfolio_showcase",
    name: "Creative Portfolio — Visual Impact",
    description: "Gallery-first layout that lets your work do the talking. Large visuals, elegant typography, and seamless booking for creative professionals.",
    category: "creative",
    style: "Elegant",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "gallery", enabled: true },
      { id: "projects", enabled: true },
      { id: "about", enabled: true },
      { id: "services", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
    ],
    ctaPriority: ["book", "quote", "email"],
    emphasis: {
      heroStyle: "cover",
      showGallery: true,
      showBooking: true,
      showQuote: true,
      showTestimonials: true,
    },
    preview: {
      tagline: "Creating moments that last a lifetime",
      sampleServices: ["Wedding Coverage", "Portrait Sessions", "Commercial Shoots"],
      sampleReview: "Absolutely breathtaking work. Every single photo was frame-worthy.",
    },
    recommendedFor: ["creative_media"],
  },
  {
    id: "booking_first",
    name: "Wellness Pro — Appointment Magnet",
    description: "Designed for appointment-based businesses. One-tap booking, service menu, and client reviews positioned to fill your calendar.",
    category: "beauty_wellness",
    style: "Modern",
    sections: [
      { id: "hero", enabled: true },
      { id: "booking", enabled: true },
      { id: "services", enabled: true },
      { id: "gallery", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "about", enabled: true },
      { id: "contact", enabled: false },
      { id: "social", enabled: true },
    ],
    ctaPriority: ["book", "call", "text"],
    emphasis: {
      heroStyle: "split",
      showGallery: true,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Your next appointment is one tap away",
      sampleServices: ["Premium Cut & Style", "Color Treatment", "Full Grooming Package"],
      sampleReview: "Best experience I've had. Booking was instant and the service was flawless.",
    },
    recommendedFor: ["beauty_personal_care", "health_wellness"],
  },
  {
    id: "minimal_contact",
    name: "Executive Card — Clean & Direct",
    description: "Minimalist sophistication. Your name, your brand, and one clear call to action. Nothing more, nothing less.",
    category: "general",
    style: "Minimal",
    sections: [
      { id: "hero", enabled: true },
      { id: "about", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
      { id: "services", enabled: false },
      { id: "testimonials", enabled: false },
      { id: "gallery", enabled: false },
      { id: "booking", enabled: false },
    ],
    ctaPriority: ["call", "email", "text"],
    emphasis: {
      heroStyle: "classic",
      showGallery: false,
      showBooking: false,
      showQuote: false,
      showTestimonials: false,
    },
    preview: {
      tagline: "Let's build something together",
      sampleServices: [],
      sampleReview: "",
    },
    recommendedFor: [],
  },

  // ── Profession-Specific Templates ──
  {
    id: "contractor_template",
    name: "Pro Contractor — Lead Generator",
    description: "Purpose-built for contractors who want more jobs. Instant quote calculator, before/after project gallery, and verified reviews that close deals.",
    category: "trades",
    style: "Bold",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "services", enabled: true },
      { id: "projects", enabled: true },
      { id: "quote_calculator", enabled: false },
      { id: "quote_request", enabled: true },
      { id: "gallery", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "about", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: false },
    ],
    ctaPriority: ["call", "quote", "book"],
    emphasis: {
      heroStyle: "hero",
      showGallery: true,
      showBooking: true,
      showQuote: true,
      showTestimonials: true,
    },
    preview: {
      tagline: "Built right, on time, on budget",
      sampleServices: ["Kitchen Renovation", "Basement Finishing", "Custom Deck Build"],
      sampleReview: "Incredible attention to detail. Project came in on time and under budget. Already planning our next one.",
    },
    recommendedFor: ["home_trade"],
  },
  {
    id: "landscaper_template",
    name: "Elite Landscaper — Transformation Showcase",
    description: "Show off stunning outdoor transformations with side-by-side galleries. Built to turn curb appeal into booked contracts.",
    category: "trades",
    style: "Modern",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "projects", enabled: true },
      { id: "gallery", enabled: true },
      { id: "services", enabled: true },
      { id: "quote_calculator", enabled: false },
      { id: "quote_request", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "about", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: false },
    ],
    ctaPriority: ["call", "quote", "book"],
    emphasis: {
      heroStyle: "cover",
      showGallery: true,
      showBooking: true,
      showQuote: true,
      showTestimonials: true,
    },
    preview: {
      tagline: "From vision to reality — your outdoor space transformed",
      sampleServices: ["Complete Landscape Design", "Paver Patios & Walkways", "Seasonal Maintenance Plans"],
      sampleReview: "They completely transformed our backyard. The neighbors keep asking for their number!",
    },
    recommendedFor: ["home_trade"],
  },
  {
    id: "realtor_template",
    name: "Premium Realtor — Client Capture",
    description: "Trust-forward design for real estate professionals. Testimonials, market expertise, and instant scheduling that converts browsers into buyers.",
    category: "real_estate",
    style: "Elegant",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "about", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "services", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
      { id: "gallery", enabled: false },
    ],
    ctaPriority: ["call", "text", "book"],
    emphasis: {
      heroStyle: "split",
      showGallery: false,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Your trusted partner in finding the perfect home",
      sampleServices: ["Buyer Representation", "Seller Strategy", "Comparative Market Analysis"],
      sampleReview: "Found us our dream home in under three weeks. Incredible negotiation skills and always available.",
    },
    recommendedFor: ["sales_advising"],
  },
  {
    id: "photographer_template",
    name: "Studio Pro — Visual Storyteller",
    description: "Let your images speak volumes. Full-bleed gallery, elegant presentation, and seamless booking designed for visual artists.",
    category: "creative",
    style: "Elegant",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "gallery", enabled: true },
      { id: "services", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "booking", enabled: true },
      { id: "about", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
    ],
    ctaPriority: ["book", "quote", "email"],
    emphasis: {
      heroStyle: "cover",
      showGallery: true,
      showBooking: true,
      showQuote: true,
      showTestimonials: true,
    },
    preview: {
      tagline: "Every frame tells your story",
      sampleServices: ["Wedding Day Coverage", "Brand Photography", "Family Portraits"],
      sampleReview: "The photos exceeded every expectation. Pure artistry — we'll treasure these forever.",
    },
    recommendedFor: ["creative_media"],
  },
  {
    id: "barber_template",
    name: "Elite Barber — Booking Focused",
    description: "Bold, confident, and built to fill your chair. One-tap booking, style gallery, and 5-star reviews that keep clients coming back.",
    category: "beauty_wellness",
    style: "Bold",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "booking", enabled: true },
      { id: "services", enabled: true },
      { id: "gallery", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "about", enabled: true },
      { id: "social", enabled: true },
      { id: "contact", enabled: false },
    ],
    ctaPriority: ["book", "call", "text"],
    emphasis: {
      heroStyle: "hero",
      showGallery: true,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Sharp cuts. Clean fades. Walk out confident.",
      sampleServices: ["Signature Haircut", "Beard Sculpt & Hot Towel", "Premium Grooming Package"],
      sampleReview: "Best barber I've ever had. The attention to detail is unreal. Won't go anywhere else.",
    },
    recommendedFor: ["beauty_personal_care"],
  },

  // ── Additional Premium Templates ──
  {
    id: "consultant_authority",
    name: "Authority Consultant — Trust Builder",
    description: "Credibility-first layout for consultants and coaches. Testimonials, expertise badges, and a frictionless booking flow that positions you as the expert.",
    category: "consulting",
    style: "Elegant",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "about", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "services", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: true },
      { id: "gallery", enabled: false },
    ],
    ctaPriority: ["book", "call", "email"],
    emphasis: {
      heroStyle: "split",
      showGallery: false,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Strategic guidance that drives measurable results",
      sampleServices: ["Strategy Session", "Growth Audit", "Executive Coaching"],
      sampleReview: "Doubled our revenue in 6 months following their roadmap. Worth every penny.",
    },
    recommendedFor: ["sales_advising", "education_services"],
  },
  {
    id: "trades_emergency",
    name: "Emergency Pro — Fast Response",
    description: "Urgency-driven design for 24/7 service providers. Giant call button, response time badge, and service area map that converts emergencies into jobs.",
    category: "trades",
    style: "Bold",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "services", enabled: true },
      { id: "about", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "gallery", enabled: true },
      { id: "booking", enabled: true },
      { id: "contact", enabled: true },
      { id: "social", enabled: false },
    ],
    ctaPriority: ["call", "text", "book"],
    emphasis: {
      heroStyle: "hero",
      showGallery: true,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Fast response. Fair pricing. Available 24/7.",
      sampleServices: ["Emergency Repair", "Same-Day Service", "Annual Maintenance"],
      sampleReview: "Called at 11pm, they were here in 30 minutes. Lifesaver!",
    },
    recommendedFor: ["home_trade"],
  },
  {
    id: "beauty_luxe",
    name: "Luxe Beauty — Premium Experience",
    description: "High-end aesthetic for beauty professionals. Elegant gallery, premium service menu, and VIP booking that attracts high-value clients.",
    category: "beauty_wellness",
    style: "Elegant",
    premium: true,
    sections: [
      { id: "hero", enabled: true },
      { id: "gallery", enabled: true },
      { id: "services", enabled: true },
      { id: "booking", enabled: true },
      { id: "testimonials", enabled: true },
      { id: "about", enabled: true },
      { id: "social", enabled: true },
      { id: "contact", enabled: false },
    ],
    ctaPriority: ["book", "call", "text"],
    emphasis: {
      heroStyle: "cover",
      showGallery: true,
      showBooking: true,
      showQuote: false,
      showTestimonials: true,
    },
    preview: {
      tagline: "Elevate your beauty experience",
      sampleServices: ["Signature Facial", "Lash Extensions", "Bridal Package"],
      sampleReview: "The most luxurious experience. I felt like a celebrity. Already rebooked!",
    },
    recommendedFor: ["beauty_personal_care", "health_wellness"],
  },
];

// ── Recommendation Engine ──

/**
 * Given a profession category key, return templates sorted by relevance.
 * Best-fit templates appear first.
 */
export function getRecommendedTemplates(categoryKey?: string): CardTemplate[] {
  if (!categoryKey) return CARD_TEMPLATES;

  return [...CARD_TEMPLATES].sort((a, b) => {
    const aMatch = a.recommendedFor.includes(categoryKey) ? 1 : 0;
    const bMatch = b.recommendedFor.includes(categoryKey) ? 1 : 0;
    return bMatch - aMatch;
  });
}

/**
 * Map profession name to a single best-fit template ID.
 */
const PROFESSION_TEMPLATE_MAP: Record<string, string> = {
  contractor: "contractor_template",
  "general contractor": "contractor_template",
  plumber: "service_pro",
  electrician: "service_pro",
  hvac: "service_pro",
  roofer: "contractor_template",
  painter: "contractor_template",
  handyman: "service_pro",
  landscaper: "landscaper_template",
  carpenter: "contractor_template",
  cleaner: "service_pro",
  "pressure washer": "service_pro",
  realtor: "realtor_template",
  "real estate agent": "realtor_template",
  "insurance agent": "modern_professional",
  "financial advisor": "modern_professional",
  photographer: "photographer_template",
  videographer: "photographer_template",
  designer: "portfolio_showcase",
  artist: "portfolio_showcase",
  dj: "portfolio_showcase",
  barber: "barber_template",
  stylist: "booking_first",
  "hair stylist": "booking_first",
  esthetician: "beauty_luxe",
  "nail tech": "beauty_luxe",
  "massage therapist": "booking_first",
  "personal trainer": "booking_first",
  "yoga instructor": "booking_first",
  therapist: "booking_first",
  consultant: "consultant_authority",
  coach: "consultant_authority",
  tutor: "modern_professional",
  chef: "portfolio_showcase",
  caterer: "service_pro",
  "event planner": "portfolio_showcase",
  florist: "portfolio_showcase",
  baker: "portfolio_showcase",
  "wedding planner": "portfolio_showcase",
  mechanic: "trades_emergency",
  "auto detailer": "service_pro",
  "lash tech": "beauty_luxe",
  "makeup artist": "beauty_luxe",
};

/**
 * Get the best template for a specific profession name.
 */
export function getBestTemplateForProfession(professionName?: string): string {
  if (!professionName) return "modern_professional";
  const lower = professionName.toLowerCase();

  // Exact match
  if (PROFESSION_TEMPLATE_MAP[lower]) return PROFESSION_TEMPLATE_MAP[lower];

  // Partial match
  for (const [key, templateId] of Object.entries(PROFESSION_TEMPLATE_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return templateId;
  }

  return "modern_professional";
}

/**
 * Get a template by ID.
 */
export function getTemplate(id: string): CardTemplate | undefined {
  return CARD_TEMPLATES.find(t => t.id === id);
}

// ══════════════════════════════════════════════════════════════════════════
//  Whole-card templates
//
//  The eight looks a pro picks in the card editor's Templates picker. Each one
//  sets the hero layout, section order, section style, button treatment, fonts
//  and corners together. Nothing new is stored: a template writes the same
//  palette / fonts / tokens fields a style preset writes into the card's
//  theme_json (plus `template_id`), and reorders the card's sections_json.
//  Applying one never touches a section's content.
// ══════════════════════════════════════════════════════════════════════════

type Palette = { primary: string; secondary: string; accent: string; background: string };

export interface WholeCardTemplate {
  id: string;
  name: string;
  /** One line: who it suits. */
  description: string;
  /** Sections switched on, in this order, after the hero. Every other section is kept, switched off. */
  sectionOrder: string[];
  palette: Palette;
  fonts: { primary: string; secondary: string };
  tokens: {
    header: { layout: string; avatarShape: "circle" | "rounded" | "square" };
    button: { shape: "rounded" | "pill"; style: "filled" | "outline"; size: "md" | "lg"; layout: string };
    section: { cardStyle: string; divider: "none" | "hairline"; headingStyle: string };
    radius: { card: number; button: number };
    shadow: { card: string; button: string };
    spacingScale: "compact" | "comfortable" | "airy";
  };
}

const BRAND_BLUE = "#1D4ED8";
const BRAND_ORANGE = "#C2410C";

export const WHOLE_CARD_TEMPLATES: WholeCardTemplate[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Best for any trade: photo up top, name in the middle",
    sectionOrder: ["about", "services", "testimonials", "booking", "contact"],
    palette: { primary: BRAND_BLUE, secondary: "#334155", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Inter", secondary: "Inter" },
    tokens: {
      header: { layout: "classic", avatarShape: "circle" },
      button: { shape: "rounded", style: "filled", size: "md", layout: "icons" },
      section: { cardStyle: "solid", divider: "none", headingStyle: "caps" },
      radius: { card: 20, button: 14 },
      shadow: { card: "soft", button: "subtle" },
      spacingScale: "comfortable",
    },
  },
  {
    id: "split_pro",
    name: "Split Pro",
    description: "Best for contractors and consultants who quote jobs",
    sectionOrder: ["services", "quote_calculator", "testimonials", "about", "contact"],
    palette: { primary: "#1E40AF", secondary: "#1F2937", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "DM Sans", secondary: "Inter" },
    tokens: {
      header: { layout: "split_pro", avatarShape: "square" },
      button: { shape: "rounded", style: "filled", size: "lg", layout: "stack" },
      section: { cardStyle: "outlined", divider: "none", headingStyle: "bar" },
      radius: { card: 8, button: 6 },
      shadow: { card: "none", button: "none" },
      spacingScale: "comfortable",
    },
  },
  {
    id: "full_photo",
    name: "Full Photo",
    description: "Best for landscapers, photographers and deck builders",
    sectionOrder: ["gallery", "services", "testimonials", "booking", "contact"],
    palette: { primary: BRAND_BLUE, secondary: "#334155", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Playfair Display", secondary: "Inter" },
    tokens: {
      header: { layout: "photo", avatarShape: "circle" },
      button: { shape: "pill", style: "filled", size: "lg", layout: "row" },
      section: { cardStyle: "solid", divider: "none", headingStyle: "bold" },
      radius: { card: 28, button: 20 },
      shadow: { card: "soft", button: "subtle" },
      spacingScale: "comfortable",
    },
  },
  {
    id: "bold_banner",
    name: "Bold Banner",
    description: "Best for businesses with a strong logo and name",
    sectionOrder: ["quote_calculator", "services", "about", "testimonials", "contact"],
    palette: { primary: "#1E3A8A", secondary: "#0F172A", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Montserrat", secondary: "Inter" },
    tokens: {
      header: { layout: "banner", avatarShape: "rounded" },
      button: { shape: "pill", style: "filled", size: "lg", layout: "pills" },
      section: { cardStyle: "elevated", divider: "none", headingStyle: "bold" },
      radius: { card: 16, button: 12 },
      shadow: { card: "strong", button: "soft" },
      spacingScale: "comfortable",
    },
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Best for advisors and anyone who wants it simple",
    sectionOrder: ["about", "services", "contact", "social"],
    palette: { primary: BRAND_BLUE, secondary: "#374151", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Space Grotesk", secondary: "Inter" },
    tokens: {
      header: { layout: "minimal", avatarShape: "circle" },
      button: { shape: "rounded", style: "outline", size: "md", layout: "links" },
      section: { cardStyle: "plain", divider: "none", headingStyle: "plain" },
      radius: { card: 0, button: 6 },
      shadow: { card: "none", button: "none" },
      spacingScale: "airy",
    },
  },
  {
    id: "booking_first",
    name: "Booking First",
    description: "Best for barbers, nail techs and salons",
    sectionOrder: ["booking", "services", "testimonials", "about", "contact"],
    palette: { primary: BRAND_BLUE, secondary: "#334155", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Poppins", secondary: "Inter" },
    tokens: {
      header: { layout: "compact", avatarShape: "circle" },
      button: { shape: "pill", style: "filled", size: "md", layout: "icons" },
      section: { cardStyle: "soft", divider: "none", headingStyle: "bold" },
      radius: { card: 18, button: 14 },
      shadow: { card: "subtle", button: "subtle" },
      spacingScale: "compact",
    },
  },
  {
    id: "showcase",
    name: "Showcase",
    description: "Best for contractors and renovators with photos of their work",
    sectionOrder: ["projects", "gallery", "testimonials", "services", "contact"],
    palette: { primary: "#1E40AF", secondary: "#1F2937", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Sora", secondary: "Inter" },
    tokens: {
      header: { layout: "mosaic", avatarShape: "rounded" },
      button: { shape: "rounded", style: "filled", size: "lg", layout: "row" },
      section: { cardStyle: "elevated", divider: "none", headingStyle: "bar" },
      radius: { card: 14, button: 10 },
      shadow: { card: "soft", button: "subtle" },
      spacingScale: "comfortable",
    },
  },
  {
    id: "on_call",
    name: "On Call",
    description: "Best for plumbers, electricians, snow removal and emergency trades",
    sectionOrder: ["contact", "quote_request", "services", "testimonials", "about"],
    palette: { primary: BRAND_BLUE, secondary: "#0F172A", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Barlow", secondary: "Inter" },
    tokens: {
      header: { layout: "oncall", avatarShape: "rounded" },
      button: { shape: "rounded", style: "filled", size: "lg", layout: "call" },
      section: { cardStyle: "outlined", divider: "none", headingStyle: "caps" },
      radius: { card: 12, button: 10 },
      shadow: { card: "none", button: "soft" },
      spacingScale: "compact",
    },
  },
];

export function getWholeTemplate(id: string | null | undefined): WholeCardTemplate | undefined {
  return WHOLE_CARD_TEMPLATES.find((t) => t.id === id);
}

/** The template a card is wearing now, or null once a preset or the theme editor changed its hero layout. */
export function activeWholeTemplateId(themeJson: Record<string, any> | null | undefined): string | null {
  const tpl = getWholeTemplate(themeJson?.template_id);
  if (!tpl) return null;
  return themeJson?.tokens?.header?.layout === tpl.tokens.header.layout ? tpl.id : null;
}

/** True once the pro picked their own colours, so "Keep my colours" starts switched on. */
export function hasCustomColours(themeJson: Record<string, any> | null | undefined): boolean {
  const p = themeJson?.palette;
  if (!p || typeof p !== "object" || Object.keys(p).length === 0) return false;
  // Colours that came with a template are that template's, not the pro's own.
  const same = (a: Record<string, any>, b: Record<string, any>) =>
    ["primary", "secondary", "accent", "background"].every((k) => String(a[k] ?? "").toLowerCase() === String(b[k] ?? "").toLowerCase());
  return !WHOLE_CARD_TEMPLATES.some((t) => same(p, t.palette));
}

/** The theme_json fields a template touches. Undo puts exactly these back. */
export const TEMPLATE_LOOK_FIELDS = ["palette", "fonts", "tokens", "cardLayout", "template_id", "style_preset_id"] as const;

export function pickTemplateLookFields(themeJson: Record<string, any> | null | undefined): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k of TEMPLATE_LOOK_FIELDS) out[k] = themeJson?.[k];
  return out;
}

/**
 * The theme_json fields to save when a template is applied. Everything else in theme_json
 * (photos, logo, wording, button list) is left alone, and so are settings inside tokens
 * that a template does not own, such as the photo badge.
 */
export function buildTemplateLook(
  tpl: WholeCardTemplate,
  themeJson: Record<string, any> | null | undefined,
  opts: { keepColours: boolean },
): Record<string, any> {
  const cur = themeJson ?? {};
  const curTokens = (cur.tokens ?? {}) as Record<string, any>;
  return {
    palette: opts.keepColours && cur.palette ? cur.palette : { ...tpl.palette },
    fonts: { ...(cur.fonts ?? {}), ...tpl.fonts },
    tokens: {
      ...curTokens,
      header: { ...(curTokens.header ?? {}), ...tpl.tokens.header },
      button: { ...(curTokens.button ?? {}), ...tpl.tokens.button },
      section: { ...(curTokens.section ?? {}), ...tpl.tokens.section },
      radius: { ...(curTokens.radius ?? {}), ...tpl.tokens.radius },
      shadow: { ...(curTokens.shadow ?? {}), ...tpl.tokens.shadow },
      spacingScale: tpl.tokens.spacingScale,
    },
    // Templates are drawn by the standard card page, which follows the editor's section order.
    cardLayout: "classic",
    template_id: tpl.id,
    style_preset_id: null,
  };
}

const SECTION_LABELS: Record<string, string> = {
  hero: "Hero", about: "About", video_intro: "Video Introduction", services: "Services",
  projects: "Before / After Projects", quote_calculator: "Instant Quote Calculator",
  testimonials: "Testimonials", gallery: "Gallery", contact: "Contact Form",
  quote_request: "Quote Request", booking: "Booking", social: "Social Links",
};

/**
 * The card's sections in the template's order. The template's sections are switched on and
 * come first; every other section the card has is kept after them, switched off, with its
 * content untouched, so it can be switched back on.
 */
export function applyTemplateSections<S extends { id: string; label: string; enabled: boolean; content?: any }>(
  tpl: WholeCardTemplate,
  sections: S[],
): S[] {
  const byId = new Map(sections.map((s) => [s.id, s]));
  const wanted = ["hero", ...tpl.sectionOrder];
  const out: S[] = wanted.map((id) => {
    const existing = byId.get(id);
    return existing
      ? { ...existing, enabled: true }
      : ({ id, label: SECTION_LABELS[id] ?? id, enabled: true } as S);
  });
  for (const s of sections) if (!wanted.includes(s.id)) out.push({ ...s, enabled: false });
  return out;
}

/** Earlier profession templates, mapped to the two whole-card templates that suit the same trades. */
const SUGGESTED_BY_PROFESSION_TEMPLATE: Record<string, [string, string]> = {
  modern_professional: ["classic", "split_pro"],
  service_pro: ["on_call", "split_pro"],
  portfolio_showcase: ["full_photo", "showcase"],
  booking_first: ["booking_first", "classic"],
  minimal_contact: ["minimal", "classic"],
  contractor_template: ["showcase", "split_pro"],
  landscaper_template: ["full_photo", "showcase"],
  realtor_template: ["classic", "full_photo"],
  photographer_template: ["full_photo", "minimal"],
  barber_template: ["booking_first", "full_photo"],
  consultant_authority: ["split_pro", "minimal"],
  trades_emergency: ["on_call", "bold_banner"],
  beauty_luxe: ["booking_first", "full_photo"],
};

/** Trade words the profession map above does not list. */
const EXTRA_TRADE_WORDS: Array<[string, [string, string]]> = [
  ["snow", ["on_call", "bold_banner"]],
  ["plow", ["on_call", "bold_banner"]],
  ["towing", ["on_call", "bold_banner"]],
  ["locksmith", ["on_call", "split_pro"]],
  ["salon", ["booking_first", "full_photo"]],
  ["nail", ["booking_first", "full_photo"]],
  ["deck", ["full_photo", "showcase"]],
  ["renovat", ["showcase", "split_pro"]],
];

/** The two templates that get the "Suggested for your trade" badge. */
export function suggestedWholeTemplateIds(professionName?: string | null): [string, string] {
  const lower = (professionName ?? "").toLowerCase();
  for (const [word, ids] of EXTRA_TRADE_WORDS) if (lower.includes(word)) return ids;
  return SUGGESTED_BY_PROFESSION_TEMPLATE[getBestTemplateForProfession(professionName ?? undefined)] ?? ["classic", "split_pro"];
}
