import { useEffect, useState } from "react";

export type AppPrefs = { compact: boolean; notify: boolean; labels: boolean };
export type NotifyDefaults = {
  desktop: boolean;
  mentionsOnly: boolean;
  dnd: boolean;
};

export function PrefsPanel(props: {
  prefs: AppPrefs;
  notify: NotifyDefaults;
  onPrefs: (next: AppPrefs) => void;
  onNotify: (next: NotifyDefaults) => void;
  hubUrl?: string;
  onHubUrl?: (url: string) => void;
}) {
  const [hubDraft, setHubDraft] = useState(props.hubUrl || "ws://127.0.0.1:47910");
  useEffect(() => {
    setHubDraft(props.hubUrl || "ws://127.0.0.1:47910");
  }, [props.hubUrl]);

  return (
    <section className="panel">
      <h2>Preferencias</h2>
      <p className="lead">Ajustes de productividad, avisos y servidor del grupo.</p>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ margin: "0 0 8px" }}>Servidor Finext Community</h3>
        <p className="meta" style={{ marginBottom: 8 }}>Varios PCs se conectan al mismo hub en la nube. Usa <code>ws://</code> o <code>wss://</code>.</p>
        <form
          style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          onSubmit={(e) => {
            e.preventDefault();
            props.onHubUrl?.(hubDraft.trim());
          }}
        >
          <input className="search-input" style={{ flex: 1, minWidth: 240 }} value={hubDraft} onChange={(e) => setHubDraft(e.target.value)} placeholder="ws://2.25.7.126:47910" />
          <button className="primary-btn" type="submit">Conectar</button>
          <button className="ghost-btn" type="button" onClick={() => { setHubDraft("ws://127.0.0.1:47910"); props.onHubUrl?.("ws://127.0.0.1:47910"); }}>Local</button>
        </form>
      </div>
      <div className="prefs-grid">
        <label className="member"><input type="checkbox" checked={props.prefs.compact} onChange={(e) => props.onPrefs({ ...props.prefs, compact: e.target.checked })} /> Densidad compacta</label>
        <label className="member"><input type="checkbox" checked={props.prefs.labels} onChange={(e) => props.onPrefs({ ...props.prefs, labels: e.target.checked })} /> Iconos con texto en la barra</label>
        <label className="member"><input type="checkbox" checked={props.prefs.notify} onChange={(e) => props.onPrefs({ ...props.prefs, notify: e.target.checked })} /> Avisos de Calendar (OAuth)</label>
        <label className="member"><input type="checkbox" checked={props.notify.desktop} onChange={(e) => props.onNotify({ ...props.notify, desktop: e.target.checked })} /> Notificaciones de escritorio</label>
        <label className="member"><input type="checkbox" checked={props.notify.mentionsOnly} onChange={(e) => props.onNotify({ ...props.notify, mentionsOnly: e.target.checked })} /> Solo menciones y mensajes directos</label>
        <label className="member"><input type="checkbox" checked={props.notify.dnd} onChange={(e) => props.onNotify({ ...props.notify, dnd: e.target.checked })} /> No molestar</label>
      </div>
      <div className="block" style={{ marginTop: 16 }}>
        <h3>Atajos</h3>
        <ul className="prefs-shortcuts">
          <li><kbd>Ctrl</kbd>+<kbd>K</kbd> Buscar</li>
          <li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd> Actividad</li>
          <li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> Nuevo mensaje</li>
          <li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> Explorar canales</li>
          <li><kbd>Esc</kbd> Cerrar paneles</li>
        </ul>
      </div>
    </section>
  );
}
