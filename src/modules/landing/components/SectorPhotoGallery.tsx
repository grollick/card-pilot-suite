import plumbing from "@/assets/sectors/plumbing.webp.asset.json";
import electrical from "@/assets/sectors/electrical.webp.asset.json";
import landscaping from "@/assets/sectors/landscaping.webp.asset.json";
import barber from "@/assets/sectors/barber.webp.asset.json";
import nailSalon from "@/assets/sectors/nail-salon.webp.asset.json";
import instructor from "@/assets/sectors/instructor.webp.asset.json";

const sectors = [
  { name: "Plumbing", image: plumbing, person: "plumber" },
  { name: "Electrical", image: electrical, person: "electrician" },
  { name: "Landscaping", image: landscaping, person: "landscaping professional" },
  { name: "Barbers", image: barber, person: "barber" },
  { name: "Nail salons", image: nailSalon, person: "nail salon professional" },
  { name: "Instructors", image: instructor, person: "fitness instructor" },
];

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
        {sectors.map(({ name, image, person }) => (
          <figure key={name} className="landing-card rounded-2xl overflow-hidden">
            <div className="relative">
              <img
                src={image.url}
                alt={`Example: a ${person} using guzzl.pro on a phone`}
                width={960}
                height={720}
                loading="lazy"
                decoding="async"
                className="w-full aspect-[4/3] object-cover"
              />
              <span className="absolute top-3 left-3 rounded-full bg-background/95 border border-border px-2.5 py-1 text-xs font-medium text-foreground">Example</span>
            </div>
            <figcaption className="px-4 py-3 text-sm font-semibold text-foreground">{name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}