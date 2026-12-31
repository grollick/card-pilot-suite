import { Share, SquarePlus, EllipsisVertical } from "lucide-react";

/** How to add the app by hand, where the browser has no one-tap install. */
export default function InstallSteps({ ios, what = "guzzl.pro" }: { ios: boolean; what?: string }) {
  const steps = ios
    ? [
        { icon: Share, text: <>Tap <strong>Share</strong> at the bottom of Safari.</> },
        { icon: SquarePlus, text: <>Scroll down and tap <strong>Add to Home Screen</strong>.</> },
        { icon: null, text: <>Tap <strong>Add</strong>. {what} is now on your home screen.</> },
      ]
    : [
        { icon: EllipsisVertical, text: <>Open your browser's menu.</> },
        { icon: SquarePlus, text: <>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</> },
        { icon: null, text: <>Confirm. {what} is now on your home screen.</> },
      ];
  return (
    <ol className="space-y-2 text-sm text-foreground">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
          <span className="leading-snug">
            {step.text} {step.icon && <step.icon className="inline h-4 w-4 align-text-bottom text-muted-foreground" aria-hidden="true" />}
          </span>
        </li>
      ))}
    </ol>
  );
}
