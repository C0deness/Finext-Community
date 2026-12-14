import type { ReactNode } from "react";

export function ModulePage({
  title,
  lead,
  actions,
  children,
  className = "",
  crumbs,
  tabs,
}: {
  title: string;
  lead?: string;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  crumbs?: string[];
  tabs?: ReactNode;
}) {
  return (
    <section className={`panel module-page ${className}`.trim()}>
      <header className="module-head">
        <div className="module-head-copy">
          {crumbs?.length ? (
            <nav className="cu-crumbs" aria-label="Ruta">
              {crumbs.map((crumb, index) => (
                <span key={`${crumb}-${index}`} className="cu-crumb">
                  {index > 0 ? <span className="cu-crumb-sep">/</span> : null}
                  <span className={index === crumbs.length - 1 ? "cu-crumb-current" : undefined}>{crumb}</span>
                </span>
              ))}
            </nav>
          ) : null}
          <h2>{title}</h2>
          {lead ? <p className="lead">{lead}</p> : null}
          {tabs ? <div className="cu-view-tabs">{tabs}</div> : null}
        </div>
        {actions ? <div className="module-actions">{actions}</div> : null}
      </header>
      <div className="module-body">{children}</div>
    </section>
  );
}

export function ModuleEmpty({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="module-empty">
      {icon ? <div className="module-empty-icon">{icon}</div> : null}
      <strong>{title}</strong>
      <p>{text}</p>
      {action}
    </div>
  );
}
