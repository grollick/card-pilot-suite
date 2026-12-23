import { capServices } from "@/modules/onboarding/lib/serviceCap";
import { useState, useEffect } from "react";
import { ArrowLeft, ArrowRight, Eye, Sparkles, Check, User, Palette, Zap, Pencil } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import OnboardingStepWrapper from "./OnboardingStepWrapper";

interface Props {
  name: string;
  company: string;
  phone: string;
  city: string;
  tagline?: string;
  about?: string;
  aiWritten?: boolean;
  avatarUrl?: string | null;
  onTaglineChange?: (value: string) => void;
  onAboutChange?: (value: string) => void;
  services: string[];
  aiLoading: boolean;
  onNext: () => void;
  onBack: () => void;
}

const PROGRESS_STEPS = [
  { label: "Setting up your profile", icon: User },
  { label: "Designing your card", icon: Palette },
  { label: "Getting you ready for leads", icon: Zap },
];

export default function StepCardPreview({ name, company, phone, city, tagline, about, aiWritten = true, avatarUrl, onTaglineChange, onAboutChange, services, aiLoading, onNext, onBack }: Props) {
  const [activeStep, setActiveStep] = useState(0);
  const [editingText, setEditingText] = useState(false);

  useEffect(() => {
    if (!aiLoading) return;
    setActiveStep(0);
    const interval = setInterval(() => {
      setActiveStep((prev) => Math.min(prev + 1, PROGRESS_STEPS.length - 1));
    }, 2200);
    return () => clearInterval(interval);
  }, [aiLoading]);

  if (aiLoading) {
    const progress = ((activeStep + 1) / PROGRESS_STEPS.length) * 100;

    return (
      <OnboardingStepWrapper stepKey="card-loading">
        <div className="py-6 space-y-8">
          {/* Animated icon */}
          <div className="text-center space-y-3">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="mx-auto h-16 w-16 rounded-2xl flex items-center justify-center bg-primary/10"
            >
              <Sparkles className="h-8 w-8 text-primary" />
            </motion.div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Creating your card…</h2>
              <p className="text-sm text-muted-foreground mt-1">This only takes a moment</p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-3">
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: "5%" }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>

            {/* Steps */}
            <div className="space-y-2">
              {PROGRESS_STEPS.map((step, i) => {
                const Icon = step.icon;
                const done = i < activeStep;
                const active = i === activeStep;
                return (
                  <motion.div
                    key={step.label}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.15 }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                      active ? "bg-primary/5 border border-primary/20" :
                      done ? "border border-border bg-muted/30" :
                      "border border-transparent"
                    }`}
                  >
                    {done ? (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 15 }}
                      >
                        <Check className="h-4 w-4 text-primary" />
                      </motion.div>
                    ) : active ? (
                      <motion.div
                        animate={{ scale: [1, 1.15, 1] }}
                        transition={{ duration: 1.2, repeat: Infinity }}
                      >
                        <Icon className="h-4 w-4 text-primary" />
                      </motion.div>
                    ) : (
                      <Icon className="h-4 w-4 text-muted-foreground/30" />
                    )}
                    <span className={`text-sm font-medium ${
                      active ? "text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/30"
                    }`}>
                      {step.label}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </OnboardingStepWrapper>
    );
  }

  // Card reveal with animation
  return (
    <OnboardingStepWrapper stepKey="card-preview">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="text-center mb-3">
          <h2 className="text-lg font-semibold flex items-center justify-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            Your card preview
          </h2>
          <p className="text-sm text-muted-foreground">Here's what your digital card looks like</p>
        </div>

        {/* Mini card preview with reveal */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="rounded-2xl border border-border bg-card overflow-hidden shadow-lg"
        >
          <div className="h-24 bg-gradient-to-br from-primary to-accent relative">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.4, type: "spring", stiffness: 200, damping: 15 }}
              className="absolute -bottom-7 left-4 h-14 w-14 rounded-full overflow-hidden bg-card border-3 border-card flex items-center justify-center text-primary font-bold text-xl shadow-md"
            >
              {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : name ? name[0].toUpperCase() : "?"}
            </motion.div>
          </div>
          <div className="pt-10 px-4 pb-4 space-y-2">
            <div>
              <p className="font-bold text-base text-foreground">{name || "Your Name"}</p>
              {company && company.trim().toLowerCase() !== name.trim().toLowerCase() && <p className="text-sm text-muted-foreground">{company}</p>}
            </div>

            {/* The pro checks the written text before it goes on their card */}
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2">
              <div className="flex items-start gap-2">
                <p className="flex-1 text-xs text-foreground leading-snug">
                  {aiWritten ? "AI wrote this from your trade." : "We wrote this from your trade."} Make sure it's true for you.
                </p>
                {!editingText && (
                  <Button type="button" variant="outline" size="sm" className="h-11 shrink-0 gap-1.5" onClick={() => setEditingText(true)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit text
                  </Button>
                )}
              </div>
              {editingText ? (
                <div className="space-y-2">
                  <div>
                    <label htmlFor="onboarding-tagline" className="text-[11px] font-medium text-muted-foreground block mb-1">Tagline</label>
                    <Input id="onboarding-tagline" value={tagline ?? ""} maxLength={60} className="h-11 text-base" onChange={(e) => onTaglineChange?.(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="onboarding-about" className="text-[11px] font-medium text-muted-foreground block mb-1">About</label>
                    <Textarea id="onboarding-about" value={about ?? ""} maxLength={300} rows={4} className="text-base" onChange={(e) => onAboutChange?.(e.target.value)} />
                  </div>
                  <Button type="button" size="sm" className="h-11 w-full" onClick={() => setEditingText(false)}>Done</Button>
                </div>
              ) : (
                <>
                  {tagline && <p className="text-xs text-primary font-medium">{tagline}</p>}
                  {about && <p className="text-xs text-muted-foreground leading-relaxed">{about}</p>}
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {city && <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">📍 {city}</span>}
              {phone && <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">📞 {phone}</span>}
            </div>
            {capServices(services).length > 0 && (
              <div className="pt-2 space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Services</p>
                <div className="flex flex-wrap gap-1">
                  {capServices(services).map(s => (
                    <span key={s} className="px-2 py-0.5 rounded-full bg-muted text-[11px] font-medium text-muted-foreground">{s}</span>
                  ))}
                </div>
              </div>
            )}
            <div className="pt-2 flex gap-2">
              <span className="flex-1 text-center py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold">Get Estimate</span>
              <span className="flex-1 text-center py-2 rounded-lg bg-secondary text-secondary-foreground text-xs font-semibold">Call Now</span>
            </div>
          </div>
        </motion.div>

        <p className="text-xs text-muted-foreground text-center mt-3">You can customize everything later in the card builder</p>

        <div className="flex gap-2 mt-4">
          <Button variant="outline" onClick={onBack} className="flex-1">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back
          </Button>
          <Button onClick={onNext} className="flex-1">
            Continue <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </motion.div>
    </OnboardingStepWrapper>
  );
}
