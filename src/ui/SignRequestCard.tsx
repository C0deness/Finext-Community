import type { Attachment, SignDocument, User } from "../types";
import { FileThumb } from "./FileThumb";
import { IconEdit } from "./icons";

function mySigner(doc: SignDocument, me: User) {
  const email = String(me.email || "").toLowerCase();
  return (doc.signers || []).find((item) => item.userId === me.id || (email && item.email === email)) || null;
}

export function SignRequestCard(props: {
  doc: SignDocument;
  me: User;
  attachment?: Attachment | null;
  onOpen: (docId: string) => void;
}) {
  const signer = mySigner(props.doc, props.me);
  const pending = props.doc.status === "sent" && signer?.status === "pending";
  const preview = props.attachment || {
    id: props.doc.id,
    name: props.doc.fileName,
    mime: props.doc.mime,
    dataUrl: props.doc.dataUrl,
  };

  return (
    <div className="sign-request-card">
      <div className="sign-request-preview" aria-hidden>
        <FileThumb file={preview} />
      </div>
      <div className="sign-request-copy">
        <strong>{props.doc.title}</strong>
        <span className="meta">{props.doc.fileName}</span>
        {pending ? (
          <button className="sign-request-btn" type="button" onClick={() => props.onOpen(props.doc.id)}>
            <IconEdit size={15} /> Firmar documento
          </button>
        ) : (
          <button className="ghost-btn sign-request-open" type="button" onClick={() => props.onOpen(props.doc.id)}>
            Abrir en Firmas
          </button>
        )}
      </div>
    </div>
  );
}

export function resolveSignDocFromMessage(params: {
  text: string;
  attachments: Attachment[];
  signatures: SignDocument[];
  me: User;
}): SignDocument | null {
  const { text, attachments, signatures, me } = params;
  const marked = /\[\[sign:([a-zA-Z0-9_-]+)\]\]/.exec(text || "")?.[1];
  if (marked) {
    return signatures.find((doc) => doc.id === marked) || null;
  }
  if (!/para firmar/i.test(text || "")) return null;
  const titled = /«([^»]+)»/.exec(text || "")?.[1]?.trim();
  const fileName = attachments[0]?.name;
  const email = String(me.email || "").toLowerCase();
  const candidates = signatures.filter((doc) => {
    const signer = (doc.signers || []).find((item) => item.userId === me.id || (email && item.email === email));
    if (!signer) return false;
    if (titled && doc.title === titled) return true;
    if (fileName && doc.fileName === fileName) return true;
    return false;
  });
  return candidates[0] || null;
}
