"use client";

import Link from "next/link";
import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import s from "./ui.module.css";
import { Icon } from "@/components/icons/Icon";

type Variant = "primary" | "secondary" | "quiet";
type Size = "md" | "sm" | "lg";

export function btnClass(variant: Variant = "secondary", size: Size = "md", extra = "") {
  return [s.btn, variant === "primary" && s.primary, variant === "quiet" && s.quiet, size === "sm" && s.small, size === "lg" && s.lg, extra]
    .filter(Boolean)
    .join(" ");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; icon?: string; iconOnly?: boolean };

export function Button({ variant = "secondary", size = "md", icon, iconOnly, className, children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={btnClass(variant, size, [iconOnly && s.iconOnly, className].filter(Boolean).join(" "))} {...rest}>
      {icon ? <Icon name={icon} size={size === "sm" ? 16 : 18} /> : null}
      {iconOnly ? null : children}
    </button>
  );
}

type LinkButtonProps = { href: string; variant?: Variant; size?: Size; children: ReactNode; arrow?: boolean; external?: boolean; className?: string; onClick?: () => void };

export function LinkButton({ href, variant = "secondary", size = "md", children, arrow, external, className, onClick }: LinkButtonProps) {
  const inner = (
    <>
      {children}
      {arrow ? <Icon name="arrow-right" size={18} className={s.arrow} /> : null}
      {external ? <Icon name="external" size={16} /> : null}
    </>
  );
  if (external) {
    return (
      <a href={href} className={btnClass(variant, size, className)} target="_blank" rel="noreferrer" onClick={onClick}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={btnClass(variant, size, className)} onClick={onClick}>
      {inner}
    </Link>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  const onKey = (e: React.KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const n = options[(i + 1) % options.length];
      onChange(n.value);
      (e.currentTarget.querySelector(`[data-v="${n.value}"]`) as HTMLElement | null)?.focus();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = options[(i - 1 + options.length) % options.length];
      onChange(n.value);
      (e.currentTarget.querySelector(`[data-v="${n.value}"]`) as HTMLElement | null)?.focus();
    }
  };
  return (
    <div role="radiogroup" aria-label={label} className={[s.segmented, className].filter(Boolean).join(" ")} onKeyDown={onKey}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          data-v={o.value}
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={s.segment}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, checked, onChange, hideLabel }: { label: string; checked: boolean; onChange: (v: boolean) => void; hideLabel?: boolean }) {
  const id = useId();
  return (
    <span className={s.switchRow}>
      <button id={id} type="button" role="switch" aria-checked={checked} className={s.switch} onClick={() => onChange(!checked)} aria-label={hideLabel ? label : undefined} />
      {hideLabel ? null : (
        <label htmlFor={id} className={s.switchLabel}>
          {label}
        </label>
      )}
    </span>
  );
}

export function SampleTag({ children = "Sample data" }: { children?: ReactNode }) {
  return (
    <span className={s.sample}>
      <Icon name="info" size={14} />
      {children}
    </span>
  );
}

export function Tag({ children, accent }: { children: ReactNode; accent?: boolean }) {
  return <span className={[s.tag, accent && s.tagAccent].filter(Boolean).join(" ")}>{children}</span>;
}

export const uiStyles = s;
