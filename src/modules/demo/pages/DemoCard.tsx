import { useState } from "react";
import { CalendarCheck, MapPin, MessageSquare, Pencil, Phone, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ExampleRating from "@/modules/landing/components/ExampleRating";
import { DEMO_PRO } from "../data";
import { DemoPageHeader } from "../components/DemoParts";
import { useDemoAction } from "../useDemoAction";

export default function DemoCard() {
  const demoAction = useDemoAction();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  return (
    <>
      <DemoPageHeader
        title="Card"
        subtitle="This is what customers see when they open your link."
        actions={<>
          <Button className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Share2 className="h-4 w-4" /> Share card</Button>
          <Button variant="outline" className="h-11 sm:h-9 gap-1.5" onClick={demoAction}><Pencil className="h-4 w-4" /> Edit card</Button>
        </>}
      />

      <article aria-label={`${DEMO_PRO.company} card`} className="mx-auto max-w-md overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
        <div className="relative h-36">
          <img src={DEMO_PRO.coverUrl} alt="" className="h-full w-full object-cover" />
          <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-foreground">Example card</span>
          <img src={DEMO_PRO.avatarUrl} alt={DEMO_PRO.name} className="absolute -bottom-10 left-5 h-20 w-20 rounded-full border-4 border-card object-cover shadow-md" />
        </div>

        <div className="px-5 pb-5 pt-12">
          <h2 className="text-xl font-bold text-foreground">{DEMO_PRO.name}</h2>
          <p className="text-sm text-muted-foreground">{DEMO_PRO.trade} · {DEMO_PRO.company}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {DEMO_PRO.area}</span>
            <span className="inline-flex items-center gap-1.5">
              <ExampleRating rating={DEMO_PRO.rating} starClassName="h-3.5 w-3.5" />
              <span className="font-semibold text-foreground">{DEMO_PRO.rating.toFixed(1)}</span>
              <span>Example rating</span>
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-foreground/80">{DEMO_PRO.about}</p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Button variant="outline" className="h-11 gap-1.5" onClick={demoAction}><Phone className="h-4 w-4" /> Call</Button>
            <Button variant="outline" className="h-11 gap-1.5" onClick={demoAction}><MessageSquare className="h-4 w-4" /> Text</Button>
            <Button className="h-11 gap-1.5" onClick={demoAction}><CalendarCheck className="h-4 w-4" /> Book</Button>
          </div>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Services</h3>
          <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
            {DEMO_PRO.services.map((service) => (
              <li key={service.name} className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm">
                <span className="font-medium text-foreground">{service.name}</span>
                <span className="font-semibold tabular-nums text-primary">{service.price}</span>
              </li>
            ))}
          </ul>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Request a quote</h3>
          <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); demoAction(); }}>
            <Input aria-label="Your name" placeholder="Your name" className="h-11 text-base" value={name} onChange={(e) => setName(e.target.value)} />
            <Input aria-label="Your phone" placeholder="Your phone" className="h-11 text-base" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Textarea aria-label="What do you need done?" placeholder="What do you need done?" rows={3} className="text-base" value={message} onChange={(e) => setMessage(e.target.value)} />
            <Button type="submit" className="h-11 w-full">Send quote request</Button>
          </form>
        </div>
      </article>
    </>
  );
}
