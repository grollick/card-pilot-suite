import type { CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import plumbing from "@/assets/sectors/plumbing-at-work.webp.asset.json";
import electrical from "@/assets/sectors/electrical-at-work.webp.asset.json";
import landscaping from "@/assets/sectors/landscaping-at-work.webp.asset.json";
import barber from "@/assets/sectors/barber-at-work.webp.asset.json";
import nailSalon from "@/assets/sectors/nail-salon-at-work.webp.asset.json";
import instructor from "@/assets/sectors/instructor-at-work.webp.asset.json";

// The earlier "pro holding a phone" photos are still in src/assets/sectors
// (plumbing.webp.asset.json and so on) so they can be switched back.

type Sector = {
  name: string;
  image: { url: string };
  alt: string;
  /** Example notification shown over the photo, on the phone's side and clear of faces. */
  chip: { title: string; detail: string; position: CSSProperties };
};

const sectors: Sector[] = [
  {
    name: "Plumbing",
    image: plumbing,
    alt: "Example: a plumber fixing a sink while a new lead arrives on guzzl.pro",
    chip: { title: "New lead", detail: "Sarah wants a quote for a leaky faucet", position: { right: "3%", bottom: "5%" } },
  },
  {
    name: "Electrical",
    image: electrical,
    alt: "Example: an electrician working at a breaker panel while an estimate is approved on guzzl.pro",
    chip: { title: "Estimate approved", detail: "Panel upgrade · $1,240", position: { right: "3%", bottom: "5%" } },
  },
  {
    name: "Landscaping",
    image: landscaping,
    alt: "Example: a landscaper laying patio stones while a marketplace job arrives on guzzl.pro",
    chip: { title: "Marketplace job near you", detail: "Patio cleanup · 2.1 km away", position: { right: "3%", bottom: "42%" } },
  },
  {
    name: "Barbers",
    image: barber,
    alt: "Example: a barber cutting a client's hair while a booking request arrives on guzzl.pro",
    chip: { title: "Booking request", detail: "Fade + beard trim · Sat 10:30 AM", position: { left: "3%", bottom: "20%" } },
  },
  {
    name: "Nail salons",
    image: nailSalon,
    alt: "Example: a nail technician painting a client's nails while an invoice is sent on guzzl.pro",
    chip: { title: "Invoice sent", detail: "Gel manicure · $55", position: { right: "37%", bottom: "5%" } },
  },
  {
    name: "Instructors",
    image: instructor,
    alt: "Example: a fitness instructor coaching a client through a squat while an invoice is paid on guzzl.pro",
    chip: { title: "Invoice paid", detail: "8-session package · $320", position: { left: "3%", bottom: "24%" } },
  },
];

function NotificationChip({ title, detail, position }: Sector["chip"]) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      data-testid="sector-chip"
      style={position}
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.8 }}
      transition={{ duration: 0.45, delay: 0.25, ease: "easeOut" }}
      className="absolute flex items-start gap-2 max-w-[62%] rounded-xl bg-card text-card-foreground border border-border/60 shadow-lg px-3 py-2"
    >
      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
      <span className="min-w-0 text-xs leading-snug">
        <span className="block font-bold">{title}</span>
        <span className="block text-muted-foreground">{detail}</span>
      </span>
    </motion.div>
  );
}

export default function SectorPhotoGallery() {
  return (
    <section aria-label="Service professional examples">
      <div className="text-center mb-8">
        <p className="text-sm font-semibold text-primary mb-3 uppercase tracking-wider">Made for service pros</p>
        <h2 className="text-display text-2xl md:text-3xl mb-3">Built for the work you do</h2>
        <p className="text-sm text-muted-foreground max-w-xl mx-auto">
          From jobs on-site to appointments in your studio, keep your business close at hand.
        </p>
        <p className="text-xs text-muted-foreground mt-3">Examples · AI-generated illustrations, not customer photos. App screens are illustrative.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {sectors.map(({ name, image, alt, chip }) => (
          <figure key={name} className="landing-card rounded-2xl overflow-hidden">
            <div className="relative">
              <img
                src={image.url}
                alt={alt}
                width={960}
                height={720}
                loading="lazy"
                decoding="async"
                className="w-full aspect-[4/3] object-cover"
              />
              <span className="absolute top-3 left-3 rounded-full bg-background/95 border border-border px-2.5 py-1 text-xs font-medium text-foreground">Example</span>
              <NotificationChip {...chip} />
            </div>
            <figcaption className="px-4 py-3 text-sm font-semibold text-foreground">{name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
