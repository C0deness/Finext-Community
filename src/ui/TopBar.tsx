import type { ReactNode } from "react";
import { IconSearch } from "./icons";

type Props = {
  query: string;
  onQuery: (value: string) => void;
  onSearch: () => void;
  onHelp: () => void;
  onProfile: () => void;
  profile: ReactNode;
  spaceName: string;
};

export function TopBar(props: Props) {
  return (
    <header className="topbar" role="banner">
      <div className="topbar-left">
        <button type="button" className="topbar-nav" title="Atrás" disabled aria-label="Atrás">
          <svg viewBox="0 0 20 20" aria-hidden><path d="M12.5 5 7.5 10l5 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="topbar-nav" title="Adelante" disabled aria-label="Adelante">
          <svg viewBox="0 0 20 20" aria-hidden><path d="M7.5 5 12.5 10l-5 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="topbar-nav" title="Historial" aria-label="Historial" onClick={props.onSearch}>
          <svg viewBox="0 0 20 20" aria-hidden><path d="M10 4.5v5.2l3.2 1.9M10 17.5a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>
      <form
        className="topbar-search"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSearch();
        }}
      >
        <IconSearch />
        <input
          value={props.query}
          onChange={(event) => props.onQuery(event.target.value)}
          onFocus={props.onSearch}
          placeholder={`Buscar en ${props.spaceName}`}
          aria-label="Buscar"
        />
      </form>
      <div className="topbar-right">
        <button type="button" className="topbar-nav" title="Ayuda" onClick={props.onHelp} aria-label="Ayuda">
          <svg viewBox="0 0 20 20" aria-hidden><path d="M10 17.5a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM10 14.2v.1M8.2 7.8a1.9 1.9 0 1 1 2.7 1.7c-.6.4-1 .9-1 1.6V12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <button type="button" className="topbar-profile" onClick={props.onProfile} title="Tu perfil">
          {props.profile}
        </button>
      </div>
    </header>
  );
}
