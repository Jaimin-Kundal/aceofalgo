"use client";

import { gsap, useGsap } from "./motion";

/**
 * Children marked [data-reveal] fade in once as they enter view.
 * Content is visible by default: without JS or with reduced motion it simply shows.
 */
export function Reveal({
  children,
  className,
  as: Tag = "div",
  x = 0,
  line,
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section";
  x?: number;
  /** Selector of a line that grows with the scroll (key dates). */
  line?: string;
} & React.HTMLAttributes<HTMLElement>) {
  const ref = useGsap((root) => {
    root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: x ? 0 : 18,
        x,
        duration: 0.7,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    });
    if (line) {
      const el = root.querySelector<HTMLElement>(line);
      if (el)
        gsap.fromTo(
          el,
          { scaleY: 0 },
          { scaleY: 1, ease: "none", transformOrigin: "top", scrollTrigger: { trigger: el.parentElement, start: "top 75%", end: "bottom 60%", scrub: 0.5 } },
        );
    }
  });
  return (
    <Tag ref={ref as React.RefObject<HTMLDivElement>} className={className} {...rest}>
      {children}
    </Tag>
  );
}
