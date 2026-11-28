import type { ReactNode } from "react";

export type AuthTemplateProps = {
  title: string;
  description?: string;
  /** The form (or a success message). */
  children: ReactNode;
  /** Secondary links under the card, e.g. "New here? Create an account". */
  footer?: ReactNode;
};

/** Template: centred single-card layout for login, signup and password pages. */
export function AuthTemplate({ title, description, children, footer }: AuthTemplateProps) {
  return (
    <main className="flex flex-1 items-start justify-center px-5 py-12 sm:items-center">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="text-sm text-ink-muted">{description}</p>}
        </div>
        <div className="rounded-card border border-line bg-paper-raised p-6 shadow-sm">
          {children}
        </div>
        {footer && <div className="text-center text-sm text-ink-muted">{footer}</div>}
      </div>
    </main>
  );
}
