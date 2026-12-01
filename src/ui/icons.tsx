type Props = { d: string };

function Svg({ d }: Props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export const IconHome = () => <Svg d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />;
export const IconDm = () => <Svg d="M5 6h14a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1H9l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" />;
export const IconBell = () => <Svg d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6zM10 19a2 2 0 0 0 4 0" />;
export const IconTasks = () => <Svg d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />;
export const IconFiles = () => <Svg d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v6h6" />;
export const IconLater = () => <Svg d="M12 7v6l4 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />;
export const IconMore = () => <Svg d="M6 12h.01M12 12h.01M18 12h.01" />;
export const IconSearch = () => <Svg d="M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-3.5-3.5" />;
export const IconVideo = () => <Svg d="M4 8h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15 11l5-3v8l-5-3z" />;
