import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import GuzzlLogo from "@/components/brand/GuzzlLogo";
import BlogNavLink from "@/modules/blog/components/BlogNavLink";
import FooterSection from "@/modules/landing/components/FooterSection";
import LeadGuaranteeBanner from "@/components/LeadGuaranteeBanner";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import {
  Check, X, Zap, Users, BarChart3, CalendarCheck,
  ArrowRight, Sparkles, Star, Shield, MessageSquare,
  DollarSign, TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLAN_DISPLAY, PLAN_COMPARISON } from "@/modules/billing/config/planDisplay";
import { Badge } from "@/components/ui/badge";
import { useFoundersSpotsLeft } from "@/modules/billing/hooks";
import { GUARANTEE_LINE, GUARANTEE_ELIGIBILITY } from "@/lib/leadGuarantee";
import { SITE_ORIGIN, faqSchema, plansProductSchema, schemaText } from "@/lib/siteSchema";
import PricingPlanCards from "@/modules/pricing/components/PricingPlanCards";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    q: "Is it really free?",
    a: "Yes. Start free, then pick Pro, Ultra or Agency from the Plans screen in your account. You pay monthly through PayPal and can cancel any time.",
  },
  {
    q: "Do I need a credit card to get started?",
    a: "No. The Free plan requires no payment information at all. Start building your card right away.",
  },
  {
    q: "Does my customer need to install anything?",
    a: "No. They tap your link or scan your QR code and your card opens in their browser.",
  },
  {
    q: "How quickly will I see results?",
    a: "That depends on how much you share your card. The more people see it, the more leads you capture.",
  },
];

const benefits = [
  { icon: DollarSign, title: "Turn views into revenue", desc: "Every card view is a chance to capture a lead that becomes a paying customer." },
  { icon: CalendarCheck, title: "Fill your calendar", desc: "Let clients book directly from your card — even while you're on a job." },
  { icon: MessageSquare, title: "Never lose a lead", desc: "Automated follow-ups ensure every inquiry gets a response, every time." },
  { icon: TrendingUp, title: "Grow on autopilot", desc: "Set it once and watch leads, bookings, and reviews grow month over month." },
];

// ── Component ──

export default function PricingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: spotsLeft = 0 } = useFoundersSpotsLeft();

  const choosePlan = (key: string) => {
    if (key === "free") return handleAuthNav("signup");
    navigate(user ? "/app/plans" : "/auth?mode=signup");
  };

  const handleAuthNav = (mode?: string) => {
    if (user) {
      navigate("/app");
    } else {
      navigate(mode ? `/auth?mode=${mode}` : "/auth");
    }
  };

  return (
    <>
      <Helmet>
        <title>Pricing — guzzl.pro | Grow Your Business Starting Free</title>
        <meta name="description" content="Free to start. Compare Free, Pro, Ultra and Agency, and upgrade when you need more room." />
        <meta property="og:title" content="Pricing — guzzl.pro | Grow Your Business Starting Free" />
        <meta property="og:description" content="Free to start. Compare Free, Pro, Ultra and Agency, and upgrade when you need more room." />
        <meta property="og:url" content={`${SITE_ORIGIN}/pricing`} />
        <meta name="twitter:title" content="Pricing — guzzl.pro | Grow Your Business Starting Free" />
        <meta name="twitter:description" content="Free to start. Compare Free, Pro, Ultra and Agency, and upgrade when you need more room." />
        <link rel="canonical" href={`${SITE_ORIGIN}/pricing`} />
        <script type="application/ld+json">{schemaText(plansProductSchema(PLAN_DISPLAY))}</script>
        <script type="application/ld+json">{schemaText(faqSchema(faqs))}</script>
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Nav */}
        <nav className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
          <div className="mx-auto max-w-6xl flex items-center justify-between px-6 h-14">
            <GuzzlLogo to="/" />
            <div className="flex items-center gap-3">
              <Link to="/marketplace" className="hidden md:inline text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2 whitespace-nowrap">Find a pro</Link>
              <BlogNavLink className="hidden sm:inline text-sm font-medium text-muted-foreground hover:text-foreground transition-colors px-2" />
              <Button variant="ghost" size="sm" onClick={() => handleAuthNav()}>{user ? "Dashboard" : "Sign in"}</Button>
              {!user && <Button size="sm" onClick={() => handleAuthNav("signup")}>Get Started Free</Button>}
            </div>
          </div>
        </nav>

        {/* ── HEADER ── */}
        <section className="pt-16 sm:pt-20 pb-12 text-center px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-3">
            Pricing
          </p>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-display text-3xl sm:text-4xl md:text-5xl text-foreground max-w-3xl mx-auto text-balance"
          >
            Our deal with you: more jobs, less paperwork.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-4 text-lg text-muted-foreground max-w-xl mx-auto"
          >
            Free to start. Upgrade when you need more room.
          </motion.p>

          {/* Trust badges */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15 }}
            className="mt-5 flex flex-wrap items-center justify-center gap-3"
          >
            <Badge variant="secondary" className="gap-1.5 py-1.5 px-3 text-xs">
              <Shield className="h-3 w-3" /> No credit card required
            </Badge>
            <Badge variant="secondary" className="gap-1.5 py-1.5 px-3 text-xs">
              <Check className="h-3 w-3" /> Free plan forever
            </Badge>
            <Badge variant="secondary" className="gap-1.5 py-1.5 px-3 text-xs">
              <Zap className="h-3 w-3" /> Set up in 2 minutes
            </Badge>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-6 max-w-xl mx-auto">
            <a href="#guarantee" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-primary/20 bg-primary/5 text-sm font-semibold text-foreground hover:bg-primary/10 transition-colors">
              <Shield className="h-4 w-4 text-primary shrink-0" /> {GUARANTEE_LINE}
            </a>
            <p className="text-xs text-muted-foreground mt-2">{GUARANTEE_ELIGIBILITY}</p>
          </motion.div>
        </section>

        {/* ── PRICING CARDS ── */}
        <section className="px-4 sm:px-6 pb-14">
          <PricingPlanCards spotsLeft={spotsLeft} onSelectPlan={choosePlan} mode="pricing" />
        </section>

        {/* ── OUR DEAL ── */}
        <section className="px-4 sm:px-6 pb-20">
          <div className="mx-auto max-w-3xl rounded-2xl border border-primary/15 bg-primary/5 px-6 py-9 sm:px-10 text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-2.5 text-balance">
              If guzzl.pro doesn't save you time or make you money, we haven't done our job.
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              We listen, we build the tools local pros actually need, and we keep improving them.
            </p>
          </div>
        </section>

        {/* ── LEAD GUARANTEE ── */}
        <section id="guarantee" className="px-6 pb-20 scroll-mt-20">
          <div className="mx-auto max-w-4xl">
            <LeadGuaranteeBanner variant="pricing" />
          </div>
        </section>


        {/* ── FEATURE COMPARISON ── */}
        <section className="px-6 pb-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-2xl font-bold text-foreground text-center mb-8">Compare plans</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left py-3 px-4 font-medium text-muted-foreground">Feature</th>
                    {PLAN_DISPLAY.map(plan => (
                      <th key={plan.key} className={`text-center py-3 px-4 font-medium ${plan.highlighted ? "text-primary" : "text-muted-foreground"}`}>
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON.map((row, idx) => (
                    <tr key={row.key} className={idx % 2 === 0 ? "" : "bg-muted/20"}>
                      <td className="py-2.5 px-4 text-foreground">{row.label}</td>
                      {row.values.map((val, ci) => (
                        <td key={ci} className="text-center py-2.5 px-4">
                          {val === true ? (
                            <Check className="h-4 w-4 text-primary mx-auto" />
                          ) : val === false ? (
                            <X className="h-4 w-4 text-muted-foreground/30 mx-auto" />
                          ) : (
                            <span className="text-foreground font-medium">{val}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── VALUE STATEMENT ── */}
        <section className="px-6 pb-20">
          <div className="mx-auto max-w-5xl text-center">
            <h2 className="text-2xl font-bold text-foreground mb-3">
              Stop chasing customers. Let them come to you.
            </h2>
            <p className="text-muted-foreground max-w-lg mx-auto mb-10">
              guzzl.pro turns every interaction into a potential booking.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {benefits.map((b) => (
                <div key={b.title} className="rounded-xl border border-border p-5 text-left">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                    <b.icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-foreground text-sm">{b.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="px-6 pb-20">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-bold text-foreground text-center mb-8">
              Frequently asked questions
            </h2>
            <Accordion type="single" collapsible className="space-y-2">
              {faqs.map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`} className="border border-border rounded-lg px-4">
                  <AccordionTrigger className="text-sm font-medium text-foreground hover:no-underline">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* ── FINAL CTA ── */}
        <section className="px-6 pb-24">
          <div className="mx-auto max-w-3xl rounded-2xl bg-gradient-to-br from-primary/10 via-background to-accent/10 border border-primary/20 p-10 text-center">
            <Shield className="h-10 w-10 text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-foreground mb-2">
              Your next customer is one link away.
            </h2>
            <p className="text-muted-foreground max-w-md mx-auto mb-6">
              Create your free card in 2 minutes. No credit card, no commitment.
            </p>
            <Button size="lg" className="shadow-glow gap-2" onClick={() => handleAuthNav("signup")}>
              <Sparkles className="h-4 w-4" />
              Create Your Free Card
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </section>

        <FooterSection />
      </div>
    </>
  );
}
