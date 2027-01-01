import {
  Briefcase, Calculator, Camera, Car, Code, Contact, Droplet, Dumbbell, Flame, GraduationCap, Hammer, Headphones, Home, Leaf, Megaphone,
  Monitor, Paintbrush, Palette, PawPrint, Scale, Scissors, ShieldCheck, Snowflake, Sparkles, Truck, Utensils, Workflow, Wrench, Zap, type LucideIcon,
} from "lucide-react";

/**
 * The small picture beside a service on a card. One list says which icons exist, what each is called
 * in the editor and which words pick it on its own. Words are matched whole (or from their start where
 * a trade word has endings, such as plumb-ing), so "card" or "automation" can never look like "car" or
 * "auto". A service nothing matches gets a neutral briefcase. A pro's own pick always wins.
 */
export interface ServiceIconChoice { key: string; label: string; icon: LucideIcon; match?: RegExp }

const w = (words: string) => new RegExp(`\\b(?:${words})\\b`, "i");
/** Trade words that take endings: plumb, plumber, plumbing. */
const stem = (words: string) => new RegExp(`\\b(?:${words})\\w*`, "i");

// Order matters: the first match wins, so the specific kinds of work come before the general ones.
export const SERVICE_ICON_CHOICES: ServiceIconChoice[] = [
  { key: "card", label: "Business card", icon: Contact, match: /\b(?:business|digital|contact|loyalty)\s+cards?\b|\bvcards?\b/i },
  { key: "support", label: "Support", icon: Headphones, match: stem("support|help\\s?desk|customer\\s+service|call\\s+cent") },
  { key: "automation", label: "Automation", icon: Workflow, match: stem("automation|automate|workflow|integration") },
  { key: "marketing", label: "Marketing", icon: Megaphone, match: stem("marketing|advertis|promotion|social\\s+media|seo|campaign|branding|lead\\s+gen") },
  { key: "software", label: "Software", icon: Code, match: stem("software|coding|programming|web\\s+develop|app\\s+develop") },
  { key: "digital", label: "Web and digital", icon: Monitor, match: w("digital|web|website|websites|online|app|apps|hosting|computer|computers|tech") },
  { key: "design", label: "Design", icon: Palette, match: stem("design|logo|graphic|illustrat") },
  { key: "photo", label: "Photo and video", icon: Camera, match: stem("photo|video|film|shoot|headshot") },
  { key: "legal", label: "Legal", icon: Scale, match: w("legal|law|laws|lawyer|lawyers|notary|notarized|notarization|contract|contracts|paralegal|wills?") },
  { key: "accounting", label: "Accounting", icon: Calculator, match: w("accounting|accountant|accountants|bookkeeping|bookkeeper|payroll|invoicing|tax|taxes") },
  { key: "consulting", label: "Consulting", icon: Briefcase, match: stem("consult|advis|strategy|coaching|planning") },
  { key: "training", label: "Lessons", icon: GraduationCap, match: w("lesson|lessons|tutor|tutoring|class|classes|workshop|workshops|teaching|course|courses") },
  { key: "fitness", label: "Fitness", icon: Dumbbell, match: stem("fitness|personal\\s+train|workout|gym|yoga|pilates") },
  { key: "water", label: "Plumbing and water", icon: Droplet, match: stem("leak|drain|pipe|plumb|water|pool|wash|sewer|faucet|toilet") },
  { key: "heat", label: "Heating", icon: Flame, match: stem("heat|furnace|boiler|fireplace|hvac|chimney") },
  { key: "electric", label: "Electrical", icon: Zap, match: stem("electric|wiring|rewir|lighting|light\\s+fixture|breaker|charger|generator") },
  { key: "paint", label: "Painting", icon: Paintbrush, match: stem("paint|stain|drywall|wallpaper") },
  { key: "clean", label: "Cleaning", icon: Sparkles, match: stem("clean|detailing|polish|janitor|maid|housekeep") },
  { key: "garden", label: "Lawn and garden", icon: Leaf, match: stem("lawn|garden|tree|landscap|yard|mow|hedge|sod") },
  { key: "snow", label: "Snow and ice", icon: Snowflake, match: w("snow|snowplow|snowplowing|snowblowing|ice|plow|plowing|salting|de-icing") },
  { key: "home", label: "Home", icon: Home, match: stem("roof|home|house|renovat|reno|bath|kitchen|deck|basement|siding|window|gutter") },
  { key: "hair", label: "Hair and barber", icon: Scissors, match: stem("hair|haircut|barber|fade|shave|beard|salon") },
  { key: "pets", label: "Pets", icon: PawPrint, match: w("pet|pets|dog|dogs|cat|cats|puppy|puppies|grooming|kennel|kennels") },
  { key: "food", label: "Food", icon: Utensils, match: stem("cater|meal|food|chef|baking|bakery") },
  { key: "moving", label: "Moving and delivery", icon: Truck, match: stem("moving|mover|delivery|haul|junk\\s+removal|towing") },
  { key: "car", label: "Car and truck", icon: Car, match: w("car|cars|auto|autos|automotive|vehicle|vehicles|truck|trucks|tire|tires|tyre|tyres") },
  { key: "safety", label: "Inspection and safety", icon: ShieldCheck, match: stem("inspect|safety|warrant|insur|security|alarm") },
  { key: "build", label: "Building", icon: Hammer, match: stem("build|framing|install|carpent|construct|fenc|concrete|mason") },
  { key: "repair", label: "Repairs", icon: Wrench, match: stem("repair|fix|maintenance|handyman|service\\s+call") },
];

export const DEFAULT_SERVICE_ICON: LucideIcon = Briefcase;
const BY_KEY = new Map(SERVICE_ICON_CHOICES.map((c) => [c.key, c]));

/** The icon key the words of a service pick on their own; null when nothing matches. */
export function serviceIconKey(name: string, about = ""): string | null {
  const hit = (text: string) => (text ? SERVICE_ICON_CHOICES.find((c) => c.match?.test(text)) : undefined);
  return (hit(name) ?? hit(about))?.key ?? null;
}

/** The icon for a service: the pro's own pick when it is one we know, else from its words, else the neutral one. */
export function serviceIcon(name: string, about = "", pick?: string | null): LucideIcon {
  const chosen = pick ? BY_KEY.get(pick) : undefined;
  if (chosen) return chosen.icon;
  const key = serviceIconKey(name, about);
  return key ? BY_KEY.get(key)!.icon : DEFAULT_SERVICE_ICON;
}
