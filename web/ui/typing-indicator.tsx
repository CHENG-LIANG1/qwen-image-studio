"use client";
// Assistant UI, bare variant with a localized status label. See LICENSE.assistant-ui.
// https://github.com/assistant-ui/assistant-ui/blob/main/packages/ui/src/components/react/assistant-ui/elements/typing-indicator.tsx
const DOT_DELAYS = ["-0.32s", "-0.16s", "0s"];

export function TypingIndicator({ label }: { label: string }) {
  const dots = DOT_DELAYS.map((delay) => (
    <span
      key={delay}
      aria-hidden
      className="bg-current size-1.5 animate-bounce rounded-full motion-reduce:animate-none"
      style={{ animationDelay: delay, animationDuration: "1.1s" }}
    />
  ));

  return (
    <div
      data-slot="typing-indicator"
      data-variant="bare"
      role="status"
      aria-label={label}
      className="flex gap-1"
    >
      {dots}
    </div>
  );
}
