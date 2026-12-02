import type { ReactNode } from "react";
import { IconChevronLeft, IconChevronRight, IconHelp, IconHistory, IconSearch } from "./icons";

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
          <IconChevronLeft size={18} />
        </button>
        <button type="button" className="topbar-nav" title="Adelante" disabled aria-label="Adelante">
          <IconChevronRight size={18} />
        </button>
        <button type="button" className="topbar-nav" title="Historial" aria-label="Historial" onClick={props.onSearch}>
          <IconHistory size={18} />
        </button>
      </div>
      <form
        className="topbar-search"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSearch();
        }}
      >
        <IconSearch size={16} />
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
          <IconHelp size={18} />
        </button>
        <button type="button" className="topbar-profile" onClick={props.onProfile} title="Tu perfil" aria-label="Tu perfil">
          {props.profile}
        </button>
      </div>
    </header>
  );
}
