import type { ReactNode } from "react";
import { IconBell, IconChevronDown, IconHelp, IconSearch } from "./icons";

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
        <button type="button" className="topbar-space" onClick={props.onSearch} title={props.spaceName}>
          <span className="topbar-space-name">{props.spaceName}</span>
          <IconChevronDown size={14} />
        </button>
      </div>
      <form
        className="topbar-search"
        onSubmit={(event) => {
          event.preventDefault();
          props.onSearch();
        }}
      >
        <IconSearch size={15} />
        <input
          value={props.query}
          onChange={(event) => props.onQuery(event.target.value)}
          onFocus={props.onSearch}
          placeholder="Buscar…"
          aria-label="Buscar"
        />
      </form>
      <div className="topbar-right">
        <button type="button" className="topbar-nav" title="Ayuda" onClick={props.onHelp} aria-label="Ayuda">
          <IconHelp size={18} />
        </button>
        <button type="button" className="topbar-nav" title="Notificaciones" aria-label="Notificaciones" onClick={props.onSearch}>
          <IconBell size={18} />
        </button>
        <button type="button" className="topbar-profile" onClick={props.onProfile} title="Tu perfil" aria-label="Tu perfil">
          {props.profile}
        </button>
      </div>
    </header>
  );
}
