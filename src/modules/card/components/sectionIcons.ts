import { Briefcase, Calendar, FileText, Image, Mail, Play, Share2, Star, User, type LucideIcon } from "lucide-react";

/** The small icon beside a section heading when "Section icons" is on. One list, so the editor preview and the public card agree. */
export const SECTION_ICONS: Record<string, LucideIcon> = {
  about: User,
  video_intro: Play,
  services: Briefcase,
  projects: Image,
  quote_calculator: FileText,
  testimonials: Star,
  gallery: Image,
  social: Share2,
  contact: Mail,
  quote_request: FileText,
  booking: Calendar,
};
