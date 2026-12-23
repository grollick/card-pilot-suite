// Made-up sample data for the public /demo pages. Nothing here is read from
// or written to the database; every person and number is an example.
import { DEMO_CARDS } from "@/lib/demoCards";

const mike = DEMO_CARDS.find((c) => c.slug === "demo-contractor")!;

export const DEMO_SIGNUP_PATH = "/onboarding";
export const DEMO_ACTION_MESSAGE = "This is a demo. Get your free card to do this for real";
export const DEMO_BANNER_TEXT = "Demo with sample data. Nothing here is real.";

export const DEMO_PRO = {
  name: "Mike Reynolds",
  firstName: "Mike",
  company: "Reynolds Construction",
  trade: "General Contractor",
  area: "Near you",
  rating: 4.9,
  avatarUrl: mike.avatarUrl,
  coverUrl: mike.coverUrl,
  about: "Kitchen remodels, bathroom renovations and deck and patio builds for homeowners.",
  services: [
    { name: "Kitchen Remodel", price: "$15,000+" },
    { name: "Bathroom Renovation", price: "$8,000+" },
    { name: "Deck & Patio Build", price: "$5,000+" },
  ],
};

export type LeadStage = "New" | "Contacted" | "Estimate sent" | "Won";
export const LEAD_STAGES: LeadStage[] = ["New", "Contacted", "Estimate sent", "Won"];

export interface DemoLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  stage: LeadStage;
  service: string;
  note: string;
  when: string;
}

export const DEMO_LEADS: DemoLead[] = [
  { id: "sarah-w", name: "Sarah W.", email: "sarah.w@example.com", phone: "(555) 201-0142", stage: "New", service: "Kitchen Remodel", note: "New quote request. Asked for a walkthrough Wed 10:30 AM.", when: "Wed 10:30 AM" },
  { id: "tom-k", name: "Tom K.", email: "tom.k@example.com", phone: "(555) 201-0177", stage: "Contacted", service: "Deck & Patio Build", note: "Called back. Deck quote visit set for Tue 9:00 AM.", when: "Tue 9:00 AM" },
  { id: "priya-d", name: "Priya D.", email: "priya.d@example.com", phone: "(555) 201-0193", stage: "Estimate sent", service: "Bathroom Renovation", note: "Estimate sent. Site visit Wed 2:00 PM to confirm measurements.", when: "Wed 2:00 PM" },
  { id: "mia-s", name: "Mia S.", email: "mia.s@example.com", phone: "(555) 201-0118", stage: "Won", service: "Deck & Patio Build", note: "Approved estimate EST-1042. Patio build starts Thu 1:00 PM.", when: "Thu 1:00 PM" },
];

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export interface DemoBooking {
  id: string;
  day: WeekDay;
  time: string;
  title: string;
  customer: string;
}

export const DEMO_BOOKINGS: DemoBooking[] = [
  { id: "deck-quote", day: "Tue", time: "9:00 AM", title: "Deck quote", customer: "Tom K." },
  { id: "kitchen-walkthrough", day: "Wed", time: "10:30 AM", title: "Kitchen walkthrough", customer: "Sarah W." },
  { id: "site-visit", day: "Wed", time: "2:00 PM", title: "Site visit", customer: "Priya D." },
  { id: "patio-build", day: "Thu", time: "1:00 PM", title: "Patio build", customer: "Mia S." },
];

function withTotals<T extends { items: { name: string; price: number }[]; taxPercent: number }>(doc: T) {
  const subtotal = doc.items.reduce((sum, item) => sum + item.price, 0);
  const tax = Math.round(subtotal * doc.taxPercent) / 100;
  return { ...doc, subtotal, tax, total: subtotal + tax };
}

export const DEMO_ESTIMATE = withTotals({
  number: "EST-1042",
  status: "Approved" as const,
  customer: "Mia S.",
  customerEmail: "mia.s@example.com",
  title: "Patio build",
  items: [
    { name: "Patio base and levelling", price: 900 },
    { name: "Pavers and edging", price: 600 },
    { name: "Cleanup and haul-away", price: 200 },
  ],
  taxPercent: 8,
});

export const DEMO_INVOICE = withTotals({
  number: "INV-0087",
  status: "Paid" as const,
  customer: "Mia S.",
  customerEmail: "mia.s@example.com",
  title: "Design visit",
  items: [
    { name: "Design visit and measure", price: 65 },
    { name: "Material samples", price: 45 },
  ],
  taxPercent: 0,
});

export const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Dashboard numbers come straight from the sample lists, so they can never disagree with the screens. */
export const DEMO_STATS = {
  views: 128,
  leads: DEMO_LEADS.length,
  bookings: DEMO_BOOKINGS.length,
  paid: DEMO_INVOICE.total,
};

export const DEMO_NAV = [
  { title: "Dashboard", to: "/demo", end: true },
  { title: "Card", to: "/demo/card" },
  { title: "Bookings", to: "/demo/bookings" },
  { title: "Leads", to: "/demo/leads" },
  { title: "Estimates", to: `/demo/estimates/${DEMO_ESTIMATE.number}` },
  { title: "Invoices", to: `/demo/invoices/${DEMO_INVOICE.number}` },
] as const;
