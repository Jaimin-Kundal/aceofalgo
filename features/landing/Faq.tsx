"use client";

import { useId, useState } from "react";
import { event } from "@/config/event";
import { Icon } from "@/components/icons/Icon";
import s from "./landing.module.css";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <section className={s.faq} aria-labelledby="faq-title">
      <div className={`wrap ${s.faqGrid}`}>
        <h2 id="faq-title" className={s.h2}>
          Questions
        </h2>
        <ul className={s.faqList}>
          {event.faqs.map((f, i) => {
            const isOpen = open === i;
            const id = `${base}-${i}`;
            return (
              <li key={f.q} className={s.faqItem} data-open={isOpen || undefined}>
                <h3>
                  <button type="button" className={s.faqQ} aria-expanded={isOpen} aria-controls={id} onClick={() => setOpen(isOpen ? null : i)}>
                    {f.q}
                    <Icon name="plus" size={20} className={s.faqIcon} />
                  </button>
                </h3>
                <div id={id} role="region" aria-label={f.q} className={s.faqA} hidden={!isOpen}>
                  <p>{f.a}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
