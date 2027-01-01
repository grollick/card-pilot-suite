import { legibleOn } from "@/lib/cardTokens";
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

export type PhotoBox = [number, number];
export interface TemplatePhotoBoxes { avatar?: PhotoBox; cover?: PhotoBox; gallery?: PhotoBox; compare?: PhotoBox; /** The box the cover video plays in, when it is not the cover photo's box. */ video?: PhotoBox }

/** The same measurement for a card wearing no template: the four original header layouts and the full-width "modern" layout. */
export const ORIGINAL_PHOTO_BOXES: TemplatePhotoBoxes = { avatar: [74, 74], cover: [310, 120], gallery: [151, 120] };
export const MODERN_PHOTO_BOXES: TemplatePhotoBoxes = { avatar: [64, 64], cover: [390, 176], gallery: [175, 120] };
/** Before and after pairs outside the Before and After template: the slider on the project's own page (the largest place they show). */
export const PROJECT_COMPARE_BOX: PhotoBox = [358, 300];

export interface WholeCardTemplate {
  id: string;
  name: string;
  /** One line: who it suits. */
  description: string;
  /** Sections switched on, in this order, after the hero. Every other section keeps its own enabled state. */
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
  // ── Second template set (drawn whole by CardTemplateV2) ──
  /** "free" for every plan, "pro" for Pro and higher. The first set has none and is free. */
  tier?: "free" | "pro";
  /** "motion" templates animate the whole card; the picker shows a Motion filter once one exists. */
  kind?: "still" | "motion";
  /** Sections this template draws itself, in its own style, instead of the standard section below. */
  owns?: string[];
  /** A dark template keeps its own background and text colours when "Keep my colours" is on. */
  dark?: boolean;
  /** The colour of section cards when it differs from the page. */
  surface?: string;
  /** A display font used for one element only (loaded with the template). */
  extraFont?: string;
  /** Pro templates: the free template a card shows if the pro's plan no longer includes this one. */
  fallbackId?: string;
  /** Wording that belongs to this template, edited in the card editor and saved in theme_json.template_text[id]. */
  textFields?: TemplateTextField[];
  /**
   * The picture boxes this template draws, as [width, height] in px on a 390 px wide phone, measured in a browser on the
   * public card: the profile photo, the cover photo, the largest gallery tile and (Before and After) the compare slider.
   * A box left out means the template does not draw that picture. The upload hints in src/lib/photoSizes.ts are worked
   * out from these, so re-measure when a template's layout changes.
   */
  photo?: TemplatePhotoBoxes;
  /** A video template: the top of the card is built round the pro's cover video. `clips` is how many extra clips it shows. */
  video?: { clips?: number; /** What the editor calls the main video on this template. */ label?: string };
  /** What the template shows from the pro's booking hours. */
  needs?: { slots?: boolean; hours?: boolean; /** Several open times on the same day, instead of one per day. */ slotsSameDay?: boolean };
}

export interface TemplateTextField {
  key: string;
  label: string;
  /** Shown in the empty field. Never a fact about the pro. */
  placeholder?: string;
  /** Used until the pro writes their own. Layout words only ("Recent jobs"), never a claim. */
  fallback?: string;
  /** Where the starting text comes from when there is no fallback. */
  from?: "about" | "city" | "service1" | "service2" | "service3" | "lastName" | "company" | "profession" | "hiName";
  max: number;
}

const BRAND_BLUE = "#1D4ED8";
const BRAND_ORANGE = "#C2410C";

export const WHOLE_CARD_TEMPLATES: WholeCardTemplate[] = [
  {
    id: "classic",
    photo: { avatar: [74, 74], cover: [310, 120], gallery: [151, 120] },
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
    photo: { avatar: [76, 76], cover: [308, 56], gallery: [151, 120] },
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
    photo: { avatar: [48, 48], cover: [310, 360], gallery: [151, 120] },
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
    photo: { gallery: [151, 120] },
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
    photo: { avatar: [48, 48], gallery: [143, 120] },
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
    photo: { avatar: [56, 56], gallery: [159, 120] },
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
    photo: { avatar: [64, 64], gallery: [205, 208] },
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
    photo: { avatar: [56, 56], gallery: [159, 120] },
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



// ══════════════════════════════════════════════════════════════════════════
//  Second template set (v2)
//
//  The templates the picker offers. Each is drawn whole by CardTemplateV2 from the pro's own
//  card data, on the public card and in the editor alike. The first set above stays so cards
//  already wearing one keep working; the picker no longer lists it. A new template (the
//  remaining Pro ones, the Motion ones) is one entry here plus one drawing in CardTemplateV2.
// ══════════════════════════════════════════════════════════════════════════

type V2Spec = Omit<WholeCardTemplate, "tokens"> & {
  radius: [number, number];
  cardStyle: string; headingStyle: string; buttonShape?: "rounded" | "pill"; shadow?: string;
  spacing?: "compact" | "comfortable" | "airy";
};

const v2 = ({ radius, cardStyle, headingStyle, buttonShape = "rounded", shadow = "none", spacing = "comfortable", ...t }: V2Spec): WholeCardTemplate => ({
  tier: "free", kind: "still", owns: [], ...t,
  tokens: {
    header: { layout: `v2_${t.id}`, avatarShape: "circle" },
    button: { shape: buttonShape, style: "filled", size: "lg", layout: "row" },
    section: { cardStyle, divider: "none", headingStyle },
    radius: { card: radius[0], button: radius[1] },
    shadow: { card: shadow, button: "none" },
    spacingScale: spacing,
  },
});

const HEADING = (key: string, fallback: string, label: string): TemplateTextField => ({ key, label, fallback, max: 30 });

export const CARD_TEMPLATES_V2: WholeCardTemplate[] = [
  v2({
    id: "horizon", name: "Horizon", description: "Best for any trade: friendly, photo up top",
    photo: { avatar: [104, 104], cover: [358, 250], gallery: [151, 120] },
    sectionOrder: ["about", "services", "testimonials", "gallery", "contact"], owns: ["about", "services"],
    palette: { primary: BRAND_BLUE, secondary: "#334155", accent: BRAND_ORANGE, background: "#F4F7FD" }, surface: "#FFFFFF",
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [20, 16], cardStyle: "solid", headingStyle: "caps", shadow: "subtle",
  }),
  v2({
    id: "panel", name: "Panel", description: "Best for pros who want every way to reach them listed",
    photo: { avatar: [125, 125], gallery: [151, 120] },
    sectionOrder: ["services", "about", "testimonials", "gallery", "contact"], owns: ["services"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Plus Jakarta Sans", secondary: "Plus Jakarta Sans" },
    radius: [14, 14], cardStyle: "outlined", headingStyle: "caps",
    textFields: [HEADING("servicesHeading", "What I do", "Services heading")],
  }),
  v2({
    id: "float", name: "Float", description: "Best for landscapers, cleaners and anyone with a great photo",
    photo: { cover: [358, 340], gallery: [103, 104] },
    sectionOrder: ["gallery", "about", "services", "testimonials", "contact"], owns: ["gallery"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#EEF1F6" }, surface: "#FFFFFF",
    fonts: { primary: "Manrope", secondary: "Manrope" },
    radius: [26, 14], cardStyle: "solid", headingStyle: "bold", shadow: "subtle",
    textFields: [HEADING("galleryHeading", "Recent work", "Photos heading")],
  }),
  v2({
    id: "backdrop", name: "Backdrop", description: "Best for realtors, photographers and personal brands",
    photo: { avatar: [78, 78], cover: [358, 790], gallery: [151, 120] },
    sectionOrder: ["about", "social", "services", "gallery", "testimonials", "contact"], owns: ["about", "social"], dark: true,
    palette: { primary: "#FFFFFF", secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#0B1426" }, surface: "#16213A",
    fonts: { primary: "DM Sans", secondary: "DM Sans" },
    radius: [20, 26], cardStyle: "solid", headingStyle: "bold", buttonShape: "pill",
  }),
  v2({
    id: "ledger", name: "Ledger", description: "Best for advisors, bookkeepers and tidy price lists",
    photo: { avatar: [48, 48], gallery: [143, 120] },
    sectionOrder: ["about", "services", "testimonials", "gallery", "contact"], owns: ["about", "services"],
    palette: { primary: BRAND_BLUE, secondary: "#374151", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Fraunces", secondary: "Inter" },
    radius: [0, 8], cardStyle: "plain", headingStyle: "bold", spacing: "airy", needs: { hours: true },
    textFields: [HEADING("servicesHeading", "Services", "Services heading")],
  }),
  v2({
    id: "storefront", name: "Storefront", description: "Best for barbers, salons and anyone booked by the hour",
    photo: { avatar: [76, 76], cover: [358, 150], gallery: [151, 120] },
    sectionOrder: ["booking", "services", "testimonials", "about", "contact"], owns: ["booking", "services"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#F6F7FB" }, surface: "#FFFFFF",
    fonts: { primary: "Outfit", secondary: "Outfit" },
    radius: [18, 16], cardStyle: "solid", headingStyle: "plain", shadow: "subtle", needs: { slots: true, hours: true },
    textFields: [HEADING("slotsHeading", "Next open times", "Open times heading"), HEADING("servicesHeading", "Services", "Services heading")],
  }),
  v2({
    id: "work_truck", name: "Work Truck", description: "Best for plumbers, electricians, snow removal and urgent calls",
    photo: { avatar: [107, 127], gallery: [101, 92] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: ["services", "gallery"], dark: true,
    palette: { primary: "#FB923C", secondary: "#CBD5E1", accent: "#EA580C", background: "#0B1426" }, surface: "#131F38",
    fonts: { primary: "Barlow Condensed", secondary: "Barlow" },
    radius: [6, 10], cardStyle: "plain", headingStyle: "bold", spacing: "compact",
    textFields: [
      { key: "tagline", label: "Line under your name", placeholder: "For example: your licence, insurance or area", max: 48 },
      HEADING("servicesHeading", "What I handle", "Services heading"),
      HEADING("galleryHeading", "Recent jobs", "Photos heading"),
    ],
  }),
  v2({
    id: "portfolio", name: "Portfolio", description: "Best for contractors and renovators with photos of their work",
    photo: { avatar: [52, 52], cover: [173, 276], gallery: [173, 136] },
    sectionOrder: ["projects", "gallery", "services", "testimonials", "contact"], owns: [],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Space Grotesk", secondary: "Inter" },
    radius: [16, 14], cardStyle: "outlined", headingStyle: "bold",
  }),

  // ── Pro, styling only ──
  v2({
    id: "luxe", name: "Luxe", tier: "pro", fallbackId: "ledger", description: "Best for high-end kitchens, baths and bespoke work",
    photo: { avatar: [390, 470], cover: [390, 470], gallery: [181, 278] }, // the cover shows the cover photo, or the profile photo when there is none
    sectionOrder: ["about", "services", "gallery", "testimonials", "booking", "contact"], owns: [], dark: true,
    palette: { primary: "#E7D6B4", secondary: "#BFB6A6", accent: "#C9B183", background: "#0C0C0E" }, surface: "#0C0C0E",
    fonts: { primary: "Cormorant Garamond", secondary: "Inter" }, extraFont: "Pinyon Script",
    radius: [0, 0], cardStyle: "plain", headingStyle: "bold", spacing: "airy",
    textFields: [{ key: "tagline", label: "Tagline", placeholder: "One line about your work", max: 120 }],
  }),
  v2({
    id: "aurora", name: "Aurora", tier: "pro", fallbackId: "horizon", description: "Best for modern brands that want a glow",
    photo: { avatar: [118, 118], gallery: [250, 190] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "booking", "contact"], owns: [], dark: true,
    palette: { primary: "#FFFFFF", secondary: "#CBD5E1", accent: "#F97316", background: "#05081A" }, surface: "#121833",
    fonts: { primary: "Space Grotesk", secondary: "Inter" },
    radius: [24, 18], cardStyle: "outlined", headingStyle: "bold",
  }),
  v2({
    id: "magazine", name: "Magazine", tier: "pro", fallbackId: "backdrop", description: "Best for bold personalities: you on the cover",
    photo: { cover: [358, 644], gallery: [186, 274] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: [], dark: true,
    palette: { primary: "#FFFFFF", secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#0B1426" }, surface: "#131F38",
    fonts: { primary: "Anton", secondary: "Inter" },
    radius: [0, 0], cardStyle: "plain", headingStyle: "bold",
    textFields: [
      { key: "masthead", label: "Big title", from: "lastName", max: 12 },
      { key: "strip", label: "Top line", from: "city", placeholder: "For example: your town", max: 32 },
      { key: "coverLine", label: "Main cover line", from: "service1", placeholder: "Your main service", max: 28 },
      { key: "line2", label: "Second cover line", from: "service2", placeholder: "Another service", max: 48 },
      { key: "line3", label: "Third cover line", from: "service3", placeholder: "Another service", max: 48 },
      HEADING("storyLabel", "Cover story", "Label above your name"),
    ],
  }),
  v2({
    id: "bento", name: "Bento", tier: "pro", fallbackId: "storefront", description: "Best for busy pros: everything in tidy tiles",
    photo: { avatar: [56, 56], cover: [160, 272], gallery: [176, 252] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: ["services"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#EEF1F6" }, surface: "#FFFFFF",
    fonts: { primary: "Geist", secondary: "Geist" },
    radius: [24, 16], cardStyle: "solid", headingStyle: "plain", needs: { slots: true },
    textFields: [HEADING("servicesHeading", "What I do", "Services heading")],
  }),
  v2({
    id: "blueprint", name: "Blueprint", tier: "pro", fallbackId: "work_truck", description: "Best for builders, engineers and licensed trades",
    photo: { avatar: [111, 128], gallery: [91, 64] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: ["services", "gallery"], dark: true,
    palette: { primary: "#FFFFFF", secondary: "#DBEAFE", accent: "#93C5FD", background: "#0D3B7A" }, surface: "#0D3B7A",
    fonts: { primary: "Archivo Narrow", secondary: "IBM Plex Mono" },
    radius: [0, 0], cardStyle: "outlined", headingStyle: "caps", needs: { hours: true },
    textFields: [
      HEADING("sheet", "Sheet A-01 · Contractor card", "Top label"),
      HEADING("scopeHeading", "Scope of work", "Services heading"),
      { key: "note", label: "Note under your services", placeholder: "For example: how fast you usually reply", max: 40 },
      { key: "license", label: "License number", placeholder: "Add your license number", max: 24 },
    ],
  }),
  v2({
    id: "neon", name: "Neon", tier: "pro", fallbackId: "backdrop", description: "Best for night shifts, bars, DJs and late-call trades",
    photo: { avatar: [143, 143], gallery: [99, 88] },
    sectionOrder: ["about", "gallery", "services", "testimonials", "contact"], owns: ["about", "gallery"], dark: true,
    palette: { primary: "#7DD3FC", secondary: "#BAE6FD", accent: "#FB923C", background: "#07070C" }, surface: "#0F1018",
    fonts: { primary: "Rubik", secondary: "Rubik" }, extraFont: "Monoton",
    radius: [18, 27], cardStyle: "outlined", headingStyle: "bold", buttonShape: "pill",
    textFields: [{ key: "sign", label: "Sign above your photo", placeholder: "Leave empty to show \"On duty\" only while you are on duty", max: 14 }],
  }),
  // ── Pro, each with a feature of its own ──
  v2({
    id: "cinematic", name: "Cinematic", tier: "pro", fallbackId: "backdrop", description: "Best for pros with a great photo or a short video of the work",
    photo: { cover: [358, 529], gallery: [186, 274] }, video: {},
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about"], dark: true,
    palette: { primary: BRAND_BLUE, secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#05080F" }, surface: "#0E1422",
    fonts: { primary: "Sora", secondary: "Sora" },
    radius: [18, 16], cardStyle: "plain", headingStyle: "bold",
    textFields: [
      { key: "watchTitle", label: "Video row title", fallback: "Watch the video", max: 40 },
      { key: "watchNote", label: "Video row note", fallback: "Plays right on the card", max: 50 },
    ],
  }),
  // ── Pro, video heroes: the top of the card is the pro's cover video (their cover photo until they add one) ──
  v2({
    id: "reel", name: "Reel", tier: "pro", fallbackId: "backdrop", description: "Best for pros who film their work: a full-screen vertical video",
    photo: { avatar: [44, 44], cover: [390, 844], gallery: [250, 190] }, video: {},
    sectionOrder: ["about", "services", "gallery", "testimonials", "booking", "contact"], owns: ["about"], dark: true,
    palette: { primary: "#2563EB", secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#000000" }, surface: "#0E1422",
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [18, 16], cardStyle: "plain", headingStyle: "bold",
  }),
  v2({
    id: "video-split", name: "Split Screen", tier: "pro", fallbackId: "float", description: "Best for pros with a few clips: one video up top, more to tap under it",
    photo: { avatar: [56, 56], cover: [390, 470], gallery: [176, 252] }, video: { clips: 3 },
    sectionOrder: ["services", "gallery", "testimonials", "about", "booking", "contact"], owns: [],
    palette: { primary: "#1D4ED8", secondary: "#475569", accent: BRAND_ORANGE, background: "#F4F6FB" }, surface: "#FFFFFF",
    fonts: { primary: "Space Grotesk", secondary: "Inter" },
    radius: [26, 14], cardStyle: "solid", headingStyle: "plain", shadow: "subtle",
    textFields: [
      { key: "nowPlaying", label: "Words before your video's name", fallback: "Now playing", max: 24 },
      { key: "moreHeading", label: "Heading above your other clips", placeholder: "More videos", max: 30 },
    ],
  }),
  v2({
    id: "video-bubble", name: "Video Bubble", tier: "pro", fallbackId: "horizon", description: "Best for a friendly hello: you, talking, in a round video",
    photo: { avatar: [222, 222], gallery: [186, 274], video: [222, 222] }, video: { label: "Intro video" },
    sectionOrder: ["about", "services", "testimonials", "gallery", "booking", "contact"], owns: ["about"],
    palette: { primary: "#1C1917", secondary: "#57534E", accent: BRAND_ORANGE, background: "#FFFAF5" }, surface: "#FFFFFF",
    fonts: { primary: "Fraunces", secondary: "Inter" },
    radius: [22, 999], cardStyle: "solid", headingStyle: "plain", buttonShape: "pill",
    textFields: [
      { key: "hello", label: "Line above your greeting", placeholder: "Leave empty to show your video's real length", max: 40 },
      { key: "greeting", label: "Greeting", from: "hiName", max: 30 },
    ],
  }),
  v2({
    id: "letterbox", name: "Letterbox", tier: "pro", fallbackId: "backdrop", description: "Best for a big name: a widescreen video band and film credits",
    photo: { cover: [390, 164], gallery: [186, 274] }, video: {},
    sectionOrder: ["about", "services", "gallery", "testimonials", "booking", "contact"], owns: ["about"], dark: true,
    palette: { primary: "#F5F5F4", secondary: "#D6D3D1", accent: "#A8A29E", background: "#0A0A0A" }, surface: "#0A0A0A",
    fonts: { primary: "Bebas Neue", secondary: "Inter" }, extraFont: "Cormorant Garamond",
    radius: [0, 0], cardStyle: "plain", headingStyle: "caps", needs: { hours: true },
    textFields: [
      { key: "presents", label: "Word after your business name", fallback: "presents", max: 16 },
      HEADING("starringLabel", "Starring", "First credit label"),
      HEADING("locationLabel", "Location", "Second credit label"),
      HEADING("showingLabel", "Now showing", "Third credit label"),
    ],
  }),
  v2({
    id: "video-showcase", name: "Showcase Wall", tier: "pro", fallbackId: "portfolio", description: "Best for busy job sites: a wall of three clips playing at once",
    photo: { avatar: [60, 60], cover: [186, 336], gallery: [250, 190] }, video: { clips: 3 },
    sectionOrder: ["about", "services", "gallery", "testimonials", "booking", "contact"], owns: ["about"], dark: true,
    palette: { primary: "#2563EB", secondary: "#CBD5E1", accent: "#7C3AED", background: "#0B1020" }, surface: "#141A2E",
    fonts: { primary: "Space Grotesk", secondary: "Inter" },
    radius: [18, 16], cardStyle: "solid", headingStyle: "plain",
  }),
  v2({
    id: "before_after", name: "Before and After", tier: "pro", fallbackId: "portfolio", description: "Best for renovators, detailers, cleaners and landscapers",
    photo: { avatar: [56, 56], cover: [358, 387], gallery: [176, 252], compare: [358, 387] },
    sectionOrder: ["projects", "services", "testimonials", "about", "contact"], owns: ["projects"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [16, 16], cardStyle: "outlined", headingStyle: "bold",
    textFields: [HEADING("kicker", "Latest job", "Line above the job title"), HEADING("moreHeading", "More before and afters", "Heading above the other jobs")],
  }),
  v2({
    id: "brand_studio", name: "Brand Studio", tier: "pro", fallbackId: "panel", description: "Best for businesses with a logo and colours of their own",
    photo: { avatar: [54, 54], gallery: [248, 188] },
    sectionOrder: ["about", "services", "testimonials", "gallery", "contact"], owns: ["about", "services"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#FFF7ED" }, surface: "#FFFFFF",
    fonts: { primary: "Bricolage Grotesque", secondary: "Bricolage Grotesque" },
    radius: [18, 999], cardStyle: "solid", headingStyle: "bold", buttonShape: "pill",
    textFields: [{ key: "headline", label: "Big headline", from: "company", placeholder: "Your business name or your own line", max: 40 }],
  }),
  v2({
    id: "live", name: "Live", tier: "pro", fallbackId: "storefront", description: "Best for on-call pros: who is open, where, and when",
    photo: { avatar: [60, 60], gallery: [176, 252] },
    sectionOrder: ["booking", "quote_request", "services", "testimonials", "about", "contact"], owns: ["booking"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#F3F6FC" }, surface: "#FFFFFF",
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [22, 16], cardStyle: "solid", headingStyle: "plain", shadow: "subtle", needs: { slots: true, slotsSameDay: true },
    textFields: [HEADING("areaHeading", "Service area", "Map heading")],
  }),
  v2({
    id: "story", name: "Story", tier: "pro", fallbackId: "backdrop", description: "Best for showing your work one screen at a time",
    photo: { avatar: [34, 34], cover: [358, 716], gallery: [358, 716] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: [], dark: true,
    palette: { primary: BRAND_BLUE, secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#05080F" }, surface: "#0E1422",
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [18, 999], cardStyle: "plain", headingStyle: "bold", buttonShape: "pill", needs: { slots: true },
    textFields: [
      { key: "introKicker", label: "First slide: small line", from: "hiName", max: 30 },
      { key: "introTitle", label: "First slide: big line", from: "profession", placeholder: "Your trade", max: 40 },
      { key: "introNote", label: "First slide: note", fallback: "Tap the right side to see more.", max: 60 },
      HEADING("servicesTitle", "What I do", "Services slide: title"),
      HEADING("photoKicker", "Recent work", "Photo slide: small line"),
      { key: "photoTitle", label: "Photo slide: title", placeholder: "Leave empty to use the photo's caption", max: 60 },
      HEADING("aboutTitle", "About", "About slide: title"),
      HEADING("bookTitle", "Need a hand?", "Last slide: title"),
    ],
  }),
  v2({
    id: "wallet_pass", name: "Wallet Pass", tier: "pro", fallbackId: "panel", description: "Best for handing out in person: scan and save",
    photo: { avatar: [64, 64], gallery: [99, 80] },
    sectionOrder: ["services", "gallery", "testimonials", "about", "contact"], owns: ["services", "gallery"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#E6EAF1" }, surface: "#FFFFFF",
    fonts: { primary: "Inter", secondary: "Inter" },
    radius: [18, 14], cardStyle: "solid", headingStyle: "plain", needs: { hours: true },
    textFields: [
      HEADING("passLabel", "Service pass", "Small label on the pass"),
      HEADING("scanTitle", "Scan to save", "Line beside the QR code"),
      { key: "scanNote", label: "Note beside the QR code", fallback: "Opens this card on your phone.", max: 60 },
      HEADING("servicesHeading", "What I do", "Services heading"),
    ],
  }),

  // ── Motion: Pro templates where the whole card moves. Drawn by CardTemplateV2Motion.tsx. ──
  v2({
    id: "water", name: "Water", tier: "pro", kind: "motion", fallbackId: "horizon", description: "Best for plumbers, pool and pressure washing pros: waves and rising bubbles",
    photo: { avatar: [128, 128], gallery: [250, 190] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services"],
    palette: { primary: "#0E4D92", secondary: "#1E4F8A", accent: "#0EA5E9", background: "#E0F2FE" }, surface: "#FFFFFF",
    fonts: { primary: "Lexend", secondary: "Lexend" },
    radius: [22, 999], cardStyle: "solid", headingStyle: "plain", buttonShape: "pill",
  }),
  v2({
    id: "kinetic", name: "Kinetic", tier: "pro", kind: "motion", fallbackId: "panel", description: "Best for bold names: big letters that hop in and services that roll past",
    photo: { avatar: [42, 42], gallery: [99, 92] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services", "gallery"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: BRAND_ORANGE, background: "#FFFFFF" },
    fonts: { primary: "Syne", secondary: "Inter" },
    radius: [16, 16], cardStyle: "outlined", headingStyle: "bold",
    textFields: [HEADING("lead", "I do", "Words before your services")],
  }),
  v2({
    id: "tape", name: "Tape", tier: "pro", kind: "motion", fallbackId: "work_truck", description: "Best for urgent trades: caution tape scrolling across the top",
    photo: { avatar: [84, 84], gallery: [101, 84] },
    sectionOrder: ["gallery", "services", "about", "testimonials", "contact"], owns: ["gallery"], dark: true,
    palette: { primary: "#EA580C", secondary: "#D1D5DB", accent: "#FBBF24", background: "#111318" },
    fonts: { primary: "Archivo Black", secondary: "Archivo" },
    radius: [14, 14], cardStyle: "outlined", headingStyle: "caps", needs: { hours: true },
    textFields: [
      { key: "tape", label: "Top tape wording, separated by commas", placeholder: "Your button names", max: 60 },
      HEADING("hoursHeading", "Hours", "Hours heading"),
      HEADING("areaHeading", "Area", "Area heading"),
    ],
  }),
  v2({
    id: "blob", name: "Blob", tier: "pro", kind: "motion", fallbackId: "horizon", description: "Best for friendly, family-run businesses: a soft shape that turns behind your photo",
    photo: { avatar: [265, 265], gallery: [250, 190] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services"],
    palette: { primary: BRAND_BLUE, secondary: "#3730A3", accent: "#FB923C", background: "#EEF2FF" }, surface: "#FFFFFF",
    fonts: { primary: "Fredoka", secondary: "Inter" },
    radius: [24, 999], cardStyle: "solid", headingStyle: "plain", buttonShape: "pill",
  }),
  v2({
    id: "stack", name: "Stack", tier: "pro", kind: "motion", fallbackId: "portfolio", description: "Best for showing recent jobs: your photos shuffle like a deck of cards",
    photo: { avatar: [44, 44], gallery: [302, 322] },
    sectionOrder: ["gallery", "about", "services", "testimonials", "contact"], owns: ["gallery", "about"], dark: true,
    palette: { primary: BRAND_BLUE, secondary: "#CBD5E1", accent: BRAND_ORANGE, background: "#0B1220" },
    fonts: { primary: "Inter Tight", secondary: "Inter Tight" },
    radius: [26, 18], cardStyle: "solid", headingStyle: "caps",
    textFields: [HEADING("galleryHeading", "Recent jobs", "Photos heading")],
  }),
  v2({
    id: "snow", name: "Snow", tier: "pro", kind: "motion", fallbackId: "float", description: "Best for winter work: snow falling behind a frosted card",
    photo: { avatar: [108, 108], gallery: [250, 190] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services"], dark: true,
    palette: { primary: "#60A5FA", secondary: "#DBEAFE", accent: "#EA580C", background: "#0B1733" },
    fonts: { primary: "Outfit", secondary: "Outfit" },
    radius: [28, 18], cardStyle: "solid", headingStyle: "caps",
    textFields: [{ key: "kicker", label: "Small line above your name", from: "profession", max: 30 }],
  }),
  v2({
    id: "spark", name: "Spark", tier: "pro", kind: "motion", fallbackId: "work_truck", description: "Best for electricians and fast call-outs: live wires and a charging Call button",
    photo: { avatar: [126, 126], gallery: [89, 86] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services", "gallery"], dark: true,
    palette: { primary: "#FACC15", secondary: "#CBD5E1", accent: "#60A5FA", background: "#0A0F1F" },
    fonts: { primary: "Chakra Petch", secondary: "Inter" },
    radius: [14, 14], cardStyle: "outlined", headingStyle: "caps",
    textFields: [{ key: "kicker", label: "Small line under your name", from: "profession", max: 30 }],
  }),
  v2({
    id: "pipeline", name: "Pipeline", tier: "pro", kind: "motion", fallbackId: "panel", description: "Best for plumbers and HVAC: water runs down a pipe to each button",
    photo: { avatar: [96, 96], gallery: [168, 264] },
    sectionOrder: ["services", "about", "gallery", "testimonials", "contact"], owns: ["services"],
    palette: { primary: BRAND_BLUE, secondary: "#475569", accent: "#0EA5E9", background: "#F4F7FB" }, surface: "#FFFFFF",
    fonts: { primary: "Rubik", secondary: "Rubik" },
    radius: [14, 14], cardStyle: "solid", headingStyle: "plain", shadow: "subtle", needs: { hours: true },
  }),
  v2({
    id: "terminal", name: "Terminal", tier: "pro", kind: "motion", fallbackId: "ledger", description: "Best for IT, alarm and tech pros: your details type themselves out",
    photo: { avatar: [64, 64], gallery: [168, 264] },
    sectionOrder: ["services", "about", "gallery", "testimonials", "contact"], owns: [], dark: true,
    palette: { primary: BRAND_BLUE, secondary: "#9BA5B1", accent: "#FB923C", background: "#0D1117" },
    fonts: { primary: "JetBrains Mono", secondary: "JetBrains Mono" },
    radius: [12, 10], cardStyle: "outlined", headingStyle: "plain", needs: { slots: true, hours: true },
  }),
  v2({
    id: "holo", name: "Holo", tier: "pro", kind: "motion", fallbackId: "backdrop", description: "Best for personal brands: your photo on a tilting, shimmering trading card",
    photo: { avatar: [229, 213], gallery: [250, 190] },
    sectionOrder: ["services", "about", "gallery", "testimonials", "contact"], owns: ["services"], dark: true,
    palette: { primary: "#6366F1", secondary: "#C7D2FE", accent: BRAND_BLUE, background: "#0C0A1D" },
    fonts: { primary: "Space Grotesk", secondary: "Space Grotesk" },
    radius: [22, 16], cardStyle: "outlined", headingStyle: "plain",
    textFields: [HEADING("tradeLabel", "Trade", "First label on the card"), HEADING("areaLabel", "Area", "Second label on the card"), HEADING("statusLabel", "Status", "Third label on the card")],
  }),
  v2({
    id: "lava", name: "Lava Lamp", tier: "pro", kind: "motion", fallbackId: "horizon", description: "Best for salons, studios and anyone with a retro streak",
    photo: { avatar: [121, 121], gallery: [250, 190] },
    sectionOrder: ["about", "services", "gallery", "testimonials", "contact"], owns: ["about", "services"],
    palette: { primary: "#2B0F24", secondary: "#5B2140", accent: "#FB923C", background: "#FFF1E6" }, surface: "#FFFFFF",
    fonts: { primary: "Righteous", secondary: "DM Sans" },
    radius: [24, 999], cardStyle: "solid", headingStyle: "plain", buttonShape: "pill",
  }),
  v2({
    id: "radar", name: "Radar", tier: "pro", kind: "motion", fallbackId: "storefront", description: "Best for mobile pros who cover an area: a radar sweep around your photo",
    photo: { avatar: [87, 87], gallery: [168, 264] },
    sectionOrder: ["services", "quote_request", "about", "gallery", "testimonials", "contact"], owns: ["services"], dark: true,
    palette: { primary: "#38BDF8", secondary: "#7DD3FC", accent: "#EA580C", background: "#06121F" },
    fonts: { primary: "Sora", secondary: "Sora" },
    radius: [16, 16], cardStyle: "outlined", headingStyle: "plain", needs: { hours: true },
  }),
];

/** The Motion templates, in the mockups' order. */
export const MOTION_TEMPLATE_IDS = ["water", "kinetic", "tape", "blob", "stack", "snow", "spark", "pipeline", "terminal", "holo", "lava", "radar"] as const;

const ALL_WHOLE_TEMPLATES = [...CARD_TEMPLATES_V2, ...WHOLE_CARD_TEMPLATES];

export function getWholeTemplate(id: string | null | undefined): WholeCardTemplate | undefined {
  return ALL_WHOLE_TEMPLATES.find((t) => t.id === id);
}

export const isProTemplate = (tpl: WholeCardTemplate | undefined | null): boolean => tpl?.tier === "pro";

/** The video templates, in the picker's order: Cinematic and the five video heroes. */
export const VIDEO_TEMPLATE_IDS = ["cinematic", "reel", "video-split", "video-bubble", "letterbox", "video-showcase"] as const;
export const isVideoTemplate = (tpl: WholeCardTemplate | undefined | null): boolean => !!tpl?.video;

/** The template a v2 layout token ("v2_horizon") belongs to. */
export function templateForLayout(layout: string | null | undefined): WholeCardTemplate | undefined {
  return typeof layout === "string" && layout.startsWith("v2_") ? CARD_TEMPLATES_V2.find((t) => t.id === layout.slice(3)) : undefined;
}

/** The pro's own wording for a template (theme_json.template_text[id]). */
export function templateTextOf(themeJson: Record<string, any> | null | undefined, id: string): Record<string, string> {
  const all = themeJson?.template_text;
  const mine = all && typeof all === "object" ? all[id] : null;
  return mine && typeof mine === "object" ? mine : {};
}

/** What a template field shows until the pro writes their own: layout words, or text already on their card. Never invented. */
export function templateStartingText(
  field: TemplateTextField | undefined,
  card: { about?: string; city?: string | null; name: string; services: string[]; company?: string | null; profession?: string | null },
): string {
  if (!field) return "";
  if (field.fallback) return field.fallback;
  const words = card.name.trim().split(/\s+/);
  switch (field.from) {
    case "about": return card.about ?? "";
    case "city": return card.city ?? "";
    case "lastName": return words[words.length - 1] ?? "";
    case "company": return (card.company ?? "").trim() || card.name.trim();
    case "profession": return (card.profession ?? "").trim() || (card.company ?? "").trim();
    case "hiName": return words[0] ? `Hi, I'm ${words[0]}` : "";
    case "service1": return card.services[0] ?? "";
    case "service2": return card.services[1] ?? "";
    case "service3": return card.services[2] ?? "";
    default: return "";
  }
}

/** theme_json.template_text with one field of one template changed. Other templates' wording is kept. */
export function withTemplateText(themeJson: Record<string, any> | null | undefined, id: string, key: string, value: string): Record<string, Record<string, string>> {
  const all = themeJson?.template_text && typeof themeJson.template_text === "object" ? themeJson.template_text : {};
  return { ...all, [id]: { ...(all[id] ?? {}), [key]: value } };
}

// ── Settings that belong to one template (theme_json.template_settings[id]) ──

/** A template's own settings: Cinematic's video, Brand Studio's shape, Story's slides. */
export function templateSettingsOf(themeJson: Record<string, any> | null | undefined, id: string): Record<string, any> {
  const all = themeJson?.template_settings;
  const mine = all && typeof all === "object" ? all[id] : null;
  return mine && typeof mine === "object" ? mine : {};
}

/** What a template is handed to draw with: its own settings and, on a video template, the card's videos. */
export function templateSettingsFor(themeJson: Record<string, any> | null | undefined, id: string): Record<string, any> {
  const own = templateSettingsOf(themeJson, id);
  return isVideoTemplate(getWholeTemplate(id)) ? { ...own, video: cardVideoOf(themeJson) } : own;
}

/** theme_json.template_settings with some settings of one template changed. Other templates' settings are kept. */
export function withTemplateSettings(themeJson: Record<string, any> | null | undefined, id: string, patch: Record<string, any>): Record<string, Record<string, any>> {
  const all = themeJson?.template_settings && typeof themeJson.template_settings === "object" ? themeJson.template_settings : {};
  return { ...all, [id]: { ...(all[id] ?? {}), ...patch } };
}

/** A card video (the cover video and each extra clip): what the editor accepts. The storage bucket refuses anything larger. */
export const COVER_VIDEO_LIMITS = { maxBytes: 100 * 1024 * 1024, maxSeconds: 120, types: ["video/mp4", "video/webm"] } as const;

/** How to say the length limit in plain words: "2 minutes" rather than "120 seconds". */
export const videoLengthText = (seconds: number = COVER_VIDEO_LIMITS.maxSeconds): string =>
  seconds % 60 === 0 ? (seconds === 60 ? "1 minute" : `${seconds / 60} minutes`) : `${seconds} seconds`;

// ── Card videos (theme_json.video): one cover video and up to three extra clips, shared by every video template ──

/** The most extra clips a card keeps. Split Screen shows three, Showcase Wall two. */
export const MAX_EXTRA_CLIPS = 3;
export interface CardVideoClip { url: string; /** The pro's own name for the clip. */ label: string; /** Its real length, read when it was uploaded. */ seconds: number | null; fit?: "cover" | "contain" }
export interface CardVideo { cover: CardVideoClip | null; clips: CardVideoClip[]; /** Gallery photos may fill the top's empty clip spots; existing cards keep this on. */ showGalleryPhotos?: boolean }

const clipOf = (raw: any): CardVideoClip | null => {
  const url = typeof raw?.url === "string" ? raw.url.trim() : "";
  if (!url) return null;
  const seconds = Number(raw.seconds);
  return { url, label: typeof raw.label === "string" ? raw.label.trim().slice(0, 40) : "", seconds: Number.isFinite(seconds) && seconds > 0 ? seconds : null, ...(raw.fit === "contain" || raw.fit === "cover" ? { fit: raw.fit } : {}) };
};

/**
 * The card's videos. A cover video saved on Cinematic before the other video templates existed
 * (template_settings.cinematic.video_url) still counts until the pro changes it.
 */
export function cardVideoOf(themeJson: Record<string, any> | null | undefined): CardVideo {
  const v = themeJson?.video && typeof themeJson.video === "object" ? themeJson.video : null;
  const legacy = themeJson?.template_settings?.cinematic?.video_url;
  const cover = v && "cover" in v ? clipOf(v.cover) : clipOf({ url: legacy });
  const clips = (Array.isArray(v?.clips) ? v.clips : []).map(clipOf).filter(Boolean).slice(0, MAX_EXTRA_CLIPS) as CardVideoClip[];
  return { cover, clips, ...(typeof v?.showGalleryPhotos === "boolean" ? { showGalleryPhotos: v.showGalleryPhotos } : {}) };
}

/** theme_json.video with the cover or the clips changed. */
export function withCardVideo(themeJson: Record<string, any> | null | undefined, patch: Partial<CardVideo>): CardVideo {
  return { ...cardVideoOf(themeJson), ...patch };
}

/** Why another clip cannot be added, or null when it can. */
export const clipLimitProblem = (count: number): string | null =>
  count >= MAX_EXTRA_CLIPS ? `You can add up to ${MAX_EXTRA_CLIPS} extra clips. Remove one to add another.` : null;

/** "0:22" for a clip's length or a player's clock. */
export function clipTime(seconds: number | null | undefined): string {
  const n = seconds == null ? NaN : Number(seconds);
  if (!Number.isFinite(n) || n < 0) return "";
  const whole = Math.floor(n);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Brand Studio: the pattern shape used when the pro has no logo. */
export const BRAND_SHAPES = [
  { id: "drop", label: "Drop" }, { id: "circle", label: "Circle" }, { id: "diamond", label: "Diamond" }, { id: "bolt", label: "Bolt" },
] as const;
export type BrandShapeId = (typeof BRAND_SHAPES)[number]["id"];
export const brandShapeOf = (settings: Record<string, any> | null | undefined): BrandShapeId =>
  BRAND_SHAPES.some((x) => x.id === settings?.shape) ? settings!.shape : "drop";

/** Brand Studio: headline and body fonts that go together. Only the pair in use is loaded. */
export const BRAND_FONT_PAIRS: Array<{ id: string; label: string; primary: string; secondary: string }> = [
  { id: "bricolage", label: "Bricolage", primary: "Bricolage Grotesque", secondary: "Bricolage Grotesque" },
  { id: "sora", label: "Sora + Inter", primary: "Sora", secondary: "Inter" },
  { id: "archivo", label: "Archivo Black + Archivo", primary: "Archivo Black", secondary: "Archivo" },
  { id: "playfair", label: "Playfair + Lato", primary: "Playfair Display", secondary: "Lato" },
  { id: "oswald", label: "Oswald + Source Sans", primary: "Oswald", secondary: "Source Sans 3" },
  { id: "space", label: "Space Grotesk", primary: "Space Grotesk", secondary: "Space Grotesk" },
  { id: "dmserif", label: "DM Serif + DM Sans", primary: "DM Serif Display", secondary: "DM Sans" },
  { id: "barlow", label: "Barlow Condensed + Barlow", primary: "Barlow Condensed", secondary: "Barlow" },
  { id: "fraunces", label: "Fraunces + Inter", primary: "Fraunces", secondary: "Inter" },
  { id: "anton", label: "Anton + Roboto", primary: "Anton", secondary: "Roboto" },
  { id: "poppins", label: "Poppins", primary: "Poppins", secondary: "Poppins" },
  { id: "rubik", label: "Rubik", primary: "Rubik", secondary: "Rubik" },
];

/** Story: the slides a card can show, in their starting order. The last two start hidden. */
export const STORY_SLIDES = [
  { id: "intro", label: "Hello", hidden: false },
  { id: "services", label: "Services", hidden: false },
  { id: "photo", label: "Latest job photo", hidden: false },
  { id: "about", label: "About", hidden: true },
  { id: "photo2", label: "Second photo", hidden: true },
  { id: "book", label: "Book or ask", hidden: false },
] as const;
export const STORY_MAX_SLIDES = 6;

/** Story's slides in the pro's order, each on or off. Unknown ids are dropped and new ones are added at the end. */
export function storySlidesOf(settings: Record<string, any> | null | undefined): Array<{ id: string; label: string; hidden: boolean }> {
  const saved = Array.isArray(settings?.slides) ? (settings!.slides as Array<{ id?: string; hidden?: boolean }>) : [];
  const out: Array<{ id: string; label: string; hidden: boolean }> = [];
  for (const sv of saved) {
    const def = STORY_SLIDES.find((d) => d.id === sv?.id);
    if (def && !out.some((o) => o.id === def.id)) out.push({ id: def.id, label: def.label, hidden: sv.hidden === true });
  }
  for (const def of STORY_SLIDES) if (!out.some((o) => o.id === def.id)) out.push({ id: def.id, label: def.label, hidden: def.hidden });
  return out.slice(0, STORY_MAX_SLIDES);
}

/**
 * Wallet buttons on the Wallet Pass template. Neither pass can be made yet (the wallet
 * feature has no Apple or Google credentials), so neither button shows. Switch one on here
 * once its pass really downloads.
 */
export const WALLET_PASS_SUPPORT = { apple: false, google: false };

/** True once at least one wallet's passes really download. Until then no wallet button shows anywhere. */
export const walletPassesReady = (support: { apple: boolean; google: boolean } = WALLET_PASS_SUPPORT): boolean => support.apple || support.google;

/** The wallet buttons to show on this device: none for a wallet that is not switched on, and never the other phone's wallet. */
export function walletButtonsFor(userAgent: string, support: { apple: boolean; google: boolean } = WALLET_PASS_SUPPORT): { apple: boolean; google: boolean } {
  const android = /android/i.test(userAgent);
  const apple = /iphone|ipad|ipod|macintosh/i.test(userAgent);
  return { apple: support.apple && !android, google: support.google && !(apple && !android) };
}

/**
 * The public card is not told the pro's plan today (its database function does not return it),
 * so it cannot switch a downgraded card to the free template. Until it is, the editor does not
 * switch either, so the two always match. Flip this once the public card receives the plan.
 */
export const DOWNGRADE_FALLBACK_LIVE = false;

/**
 * A card wearing a Pro template whose owner is no longer on Pro shows the closest free
 * template instead. Nothing is saved or deleted: the card's own theme_json still holds the
 * Pro template, and it comes back the moment the plan does.
 */
export function themeForPlan(themeJson: Record<string, any> | null | undefined, hasPro: boolean): Record<string, any> {
  const j = themeJson ?? {};
  if (hasPro) return j;
  const tpl = getWholeTemplate(activeWholeTemplateId(j));
  if (!isProTemplate(tpl)) return j;
  const fallback = getWholeTemplate(tpl!.fallbackId) ?? CARD_TEMPLATES_V2[0];
  return { ...j, ...buildTemplateLook(fallback, j, { keepColours: false }) };
}

/** Earlier profession templates, mapped to the two v2 templates that suit the same trades. */
const SUGGESTED_V2: Record<string, [string, string]> = {
  modern_professional: ["horizon", "panel"],
  service_pro: ["work_truck", "storefront"],
  portfolio_showcase: ["portfolio", "float"],
  booking_first: ["storefront", "horizon"],
  minimal_contact: ["ledger", "panel"],
  contractor_template: ["portfolio", "work_truck"],
  landscaper_template: ["float", "portfolio"],
  realtor_template: ["backdrop", "ledger"],
  photographer_template: ["portfolio", "backdrop"],
  barber_template: ["storefront", "backdrop"],
  consultant_authority: ["ledger", "panel"],
  trades_emergency: ["work_truck", "panel"],
  beauty_luxe: ["storefront", "float"],
};
const EXTRA_TRADE_WORDS_V2: Array<[string, [string, string]]> = [
  ["snow", ["work_truck", "panel"]], ["plow", ["work_truck", "panel"]], ["towing", ["work_truck", "panel"]],
  ["locksmith", ["work_truck", "storefront"]], ["salon", ["storefront", "float"]], ["nail", ["storefront", "float"]],
  ["deck", ["float", "portfolio"]], ["renovat", ["portfolio", "work_truck"]],
];

/** The two templates in the picker that get the "Suggested for your trade" badge. Both are free. */
export function suggestedTemplateIdsV2(professionName?: string | null): [string, string] {
  const lower = (professionName ?? "").toLowerCase();
  for (const [word, ids] of EXTRA_TRADE_WORDS_V2) if (lower.includes(word)) return ids;
  return SUGGESTED_V2[getBestTemplateForProfession(professionName ?? undefined)] ?? ["horizon", "panel"];
}

/** The template a card is wearing now, or null once a preset or the theme editor changed its hero layout. */
export function activeWholeTemplateId(themeJson: Record<string, any> | null | undefined): string | null {
  const tpl = getWholeTemplate(themeJson?.template_id);
  if (!tpl) return null;
  return themeJson?.tokens?.header?.layout === tpl.tokens.header.layout ? tpl.id : null;
}

/** Colours a template shipped with before its Premium design. A card saved with them still wears the template's colours, not the pro's own. */
export const FORMER_TEMPLATE_PALETTES: Record<string, Palette[]> = {
  luxe: [{ primary: "#E7D6B4", secondary: "#D6CDBD", accent: "#B89F72", background: "#111214" }],
  aurora: [{ primary: "#FFFFFF", secondary: "#C7D2FE", accent: "#FB923C", background: "#070B1A" }],
};

/** True once the pro picked their own colours, so "Keep my colours" starts switched on. */
export function hasCustomColours(themeJson: Record<string, any> | null | undefined): boolean {
  const p = themeJson?.palette;
  if (!p || typeof p !== "object" || Object.keys(p).length === 0) return false;
  // Colours that came with a template are that template's, not the pro's own.
  const same = (a: Record<string, any>, b: Record<string, any>) =>
    ["primary", "secondary", "accent", "background"].every((k) => String(a[k] ?? "").toLowerCase() === String(b[k] ?? "").toLowerCase());
  return ![...ALL_WHOLE_TEMPLATES.map((t) => t.palette), ...Object.values(FORMER_TEMPLATE_PALETTES).flat()].some((own) => same(p, own));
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
    palette: !opts.keepColours || !cur.palette ? { ...tpl.palette }
      // A dark template keeps its own background and text; the pro's brand colours come along, lightened if they would not read.
      : tpl.dark ? {
          ...tpl.palette,
          primary: legibleOn(cur.palette.primary ?? tpl.palette.primary, tpl.palette.background),
          accent: cur.palette.accent ?? tpl.palette.accent,
        }
      : cur.palette,
    fonts: { ...(cur.fonts ?? {}), ...tpl.fonts },
    tokens: {
      ...curTokens,
      header: { ...(curTokens.header ?? {}), ...tpl.tokens.header },
      button: { ...(curTokens.button ?? {}), ...tpl.tokens.button },
      section: { ...(curTokens.section ?? {}), ...tpl.tokens.section, surface: tpl.surface },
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

/** The sections a card can draw, in their usual order, with the names the editor shows. */
export const SECTION_LABELS: Record<string, string> = {
  hero: "Hero", about: "About", video_intro: "Video Introduction", services: "Services",
  projects: "Before / After Projects", quote_calculator: "Instant Quote Calculator",
  testimonials: "Testimonials", gallery: "Gallery", contact: "Contact Form",
  quote_request: "Quote Request", booking: "Booking", social: "Social Links",
};

/**
 * The card's sections in the template's order. The template's sections are switched on and
 * come first; every other section the card has keeps its enabled state and content and follows
 * in the pro's existing relative order. A template never switches a section off.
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
  // Unlisted sections stay exactly as the pro left them, in their existing relative order.
  for (const s of sections) if (!wanted.includes(s.id)) out.push({ ...s });
  return out;
}

/**
 * The older profession-template chooser uses the same non-destructive rule. Its template
 * entries can turn a section on, but an existing choice is never turned off and unlisted
 * sections keep their content, state and relative order.
 */
export function applyLegacyTemplateSections<S extends { id: string; label: string; enabled: boolean; content?: any }>(
  tpl: CardTemplate,
  sections: S[],
): S[] {
  const byId = new Map(sections.map((s) => [s.id, s]));
  const wanted = tpl.sections.map((s) => s.id);
  const out: S[] = tpl.sections.map((ts) => {
    const existing = byId.get(ts.id);
    return existing
      ? { ...existing, enabled: existing.enabled || ts.enabled }
      : ({ id: ts.id, label: SECTION_LABELS[ts.id] ?? ts.id, enabled: ts.enabled } as S);
  });
  for (const s of sections) if (!wanted.includes(s.id)) out.push({ ...s });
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
