import type { ReactNode, SVGProps } from "react";

type IconProps = {
  size?: number | string;
  className?: string;
  title?: string;
};

function Icon({
  children,
  size = 20,
  className,
  title,
  ...rest
}: IconProps & { children: ReactNode } & Omit<SVGProps<SVGSVGElement>, "children">) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

function Path({ d }: { d: string }) {
  return <path d={d} />;
}

export const IconHome = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" /></Icon>
);
export const IconDm = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M5 6h14a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1H9l-4 3v-3H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" /></Icon>
);
export const IconBell = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" />
    <Path d="M10 19a2 2 0 0 0 4 0" />
  </Icon>
);
export const IconTasks = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></Icon>
);
export const IconFiles = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v6h6" /></Icon>
);
export const IconLater = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M12 7v6l4 2M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" /></Icon>
);
export const IconClock = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M12 7v5l3.2 1.8" />
  </Icon>
);
export const IconMore = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M6 12h.01M12 12h.01M18 12h.01" /></Icon>
);
export const IconSearch = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-3.5-3.5" /></Icon>
);
export const IconVideo = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M4 8h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15 11l5-3v8l-5-3z" /></Icon>
);
export const IconVideoOff = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 4l16 16" />
    <Path d="M9.2 8H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8.2" />
    <Path d="M14 10.2V9a1 1 0 0 0-1-1h-.8M15 11.4l5-3v8l-3.4-2" />
  </Icon>
);

export const IconLock = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    <Path d="M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" />
  </Icon>
);
export const IconUnlock = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M8 11V8a4 4 0 0 1 7.5-1.8" />
    <Path d="M7 11h10a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" />
  </Icon>
);
export const IconKey = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9.5 14.5a4 4 0 1 1 3.2-6.4L21 12.4v2.6h-2.2v2.2H16.6v-2.1l-2.8-.1" />
    <Path d="M8.2 10.2h.01" />
  </Icon>
);
export const IconShield = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M12 3 5 6v6c0 4.2 2.9 7.2 7 8.5 4.1-1.3 7-4.3 7-8.5V6l-7-3z" /></Icon>
);
export const IconShieldOff = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 3 5 6v6c0 1.4.3 2.7.9 3.8" />
    <Path d="M19 10.2V6l-7-3" />
    <Path d="M12 20.5c2.2-.7 4-2.1 5.1-3.9" />
    <Path d="M4 4l16 16" />
  </Icon>
);
export const IconEye = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z" />
    <Path d="M12 14.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z" />
  </Icon>
);
export const IconEyeOff = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M3 3l18 18" />
    <Path d="M10.2 10.3a2.2 2.2 0 0 0 3.5 2.7" />
    <Path d="M6.1 6.4C4.1 7.8 2.5 12 2.5 12S6 17.5 12 17.5c1.7 0 3.2-.4 4.5-1" />
    <Path d="M14.1 7C13.4 6.7 12.7 6.5 12 6.5 6 6.5 2.5 12 2.5 12" />
    <Path d="M17.7 14.2C19.5 12.8 21.5 12 21.5 12s-1.2-2-3.1-3.7" />
  </Icon>
);
export const IconCopy = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 9h10v11H9z" />
    <Path d="M5 15V4h10v3" />
  </Icon>
);
export const IconCheck = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M5 12.5 10 17.5 19 7" /></Icon>
);
export const IconPlus = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M12 5v14M5 12h14" /></Icon>
);
export const IconClose = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M6 6l12 12M18 6 6 18" /></Icon>
);
export const IconTrash = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 8h14" />
    <Path d="M10 4h4" />
    <Path d="M7 8l1 12h8l1-12" />
  </Icon>
);
export const IconEdit = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 20h4l11-11-4-4L4 16v4z" />
    <Path d="M13 7l4 4" />
  </Icon>
);
export const IconLink = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9.5 14.5 14.5 9.5" />
    <Path d="M11 17.5 8.8 19.7a3.2 3.2 0 0 1-4.5-4.5L6.5 13" />
    <Path d="M13 6.5l2.2-2.2a3.2 3.2 0 0 1 4.5 4.5L17.5 11" />
  </Icon>
);
export const IconExternal = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M14 5h5v5" />
    <Path d="M10 14 19 5" />
    <Path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
  </Icon>
);
export const IconStar = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M12 4.5 14.4 9.4 20 10.2 16 14l.9 5.5L12 17.2 7.1 19.5 8 14 4 10.2 9.6 9.4z" /></Icon>
);
export const IconStarFilled = (props: IconProps = {}) => (
  <Icon {...props} stroke="currentColor" fill="currentColor">
    <Path d="M12 4.5 14.4 9.4 20 10.2 16 14l.9 5.5L12 17.2 7.1 19.5 8 14 4 10.2 9.6 9.4z" />
  </Icon>
);
export const IconHash = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M9 4 7 20M17 4l-2 16M5 9h15M4 15h15" /></Icon>
);
export const IconPaperclip = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M15 7.5 8.8 13.7a2.8 2.8 0 0 0 4 4L18 8.5a4.5 4.5 0 0 0-6.4-6.4L5.8 7.9a6.2 6.2 0 0 0 8.8 8.8L20 11.3" /></Icon>
);
export const IconPeople = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 12a3.2 3.2 0 1 0-3.2-3.2A3.2 3.2 0 0 0 12 12z" />
    <Path d="M6 19.2a6 6 0 0 1 12 0" />
  </Icon>
);
export const IconUser = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 12a3.4 3.4 0 1 0-3.4-3.4A3.4 3.4 0 0 0 12 12z" />
    <Path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
  </Icon>
);
export const IconSettings = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" />
    <Path d="M19.4 13.2a1.4 1.4 0 0 0 .3-1.5l-1-1.8 1.2-1.7-1.8-1.8-1.8 1-.9-1.5h-2.2L12 4.4l-1.2 1.5H8.6L7.7 7.4l-1.8-1L4.1 8.2l1.2 1.7-1 1.8a1.4 1.4 0 0 0 .3 1.5l1.4 1.1-.3 2.1 2.3 1 1.2 1.4h2.2l1.2-1.4 2.3-1-.3-2.1z" />
  </Icon>
);
export const IconAdmin = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 3 5 6v6c0 4.2 2.9 7.2 7 8.5 4.1-1.3 7-4.3 7-8.5V6l-7-3z" />
    <Path d="M9.5 12.2 11.2 14l3.5-3.8" />
  </Icon>
);
export const IconList = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M9 7h11M9 12h11M9 17h11M5 7h.01M5 12h.01M5 17h.01" /></Icon>
);
export const IconCanvas = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M6 4h9l5 5v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
    <Path d="M15 4v6h6M8 14h8M8 18h5" />
  </Icon>
);
export const IconWorkflow = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M7 7h4v4H7zM13 13h4v4h-4z" />
    <Path d="M11 9h4M15 9v4" />
  </Icon>
);
export const IconClip = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v9A2.5 2.5 0 0 1 16.5 19h-9A2.5 2.5 0 0 1 5 16.5z" />
    <Path d="M10 9.5v5l5-2.5-5-2.5z" />
  </Icon>
);
export const IconVault = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M7 10V8a5 5 0 0 1 10 0v2" />
    <Path d="M6 10h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z" />
    <Path d="M12 14v2" />
  </Icon>
);
export const IconPrefs = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 8h14M5 16h14" />
    <Path d="M9 8a2 2 0 1 0 0-.01M15 16a2 2 0 1 0 0-.01" />
  </Icon>
);
export const IconMail = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 7h16v10H4z" />
    <Path d="M4 8l8 6 8-6" />
  </Icon>
);
export const IconCloud = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M8 18h9a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.5 1.7A3.5 3.5 0 0 0 8 18z" /></Icon>
);
export const IconBank = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 10h16" />
    <Path d="M12 5 4 10h16L12 5z" />
    <Path d="M6 10v7M10 10v7M14 10v7M18 10v7M5 17h14" />
  </Icon>
);
export const IconAt = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M16.5 12a4.5 4.5 0 1 1-1.4-3.2" />
    <Path d="M16.5 8.5V14a3 3 0 0 0 5.2 1.8A9 9 0 1 1 12 3a8.7 8.7 0 0 1 6.5 2.8" />
  </Icon>
);
export const IconCode = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M9 8 5 12l4 4M15 8l4 4-4 4M13 6l-2 12" /></Icon>
);
export const IconServer = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 6h14v4H5zM5 14h14v4H5z" />
    <Path d="M8 8h.01M8 16h.01" />
  </Icon>
);
export const IconFolder = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M4 7.5A1.5 1.5 0 0 1 5.5 6H10l2 2h6.5A1.5 1.5 0 0 1 20 9.5v7A1.5 1.5 0 0 1 18.5 18h-13A1.5 1.5 0 0 1 4 16.5z" /></Icon>
);
export const IconMenu = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M5 7h14M5 12h14M5 17h14" /></Icon>
);
export const IconWait = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 7v5l3 2" />
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
  </Icon>
);
export const IconDeny = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M7.8 7.8l8.4 8.4" />
  </Icon>
);
export const IconRefresh = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M20 11a8 8 0 1 1-2.3-5.6" />
    <Path d="M20 4v5h-5" />
  </Icon>
);
export const IconQuote = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M8 17h3l1-4H9V8h5v5l-1 4H8zm7 0h3l1-4h-3V8h5v5l-1 4h-5z" /></Icon>
);
export const IconBlock = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M6 5h12v14H6zM9 9h6M9 12h6M9 15h4" /></Icon>
);
export const IconSmile = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M8.5 10h.01M15.5 10h.01M8.8 14.2a4.2 4.2 0 0 0 6.4 0" />
  </Icon>
);
export const IconSlash = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M9.2 15.5 14.8 8.5" />
  </Icon>
);
export const IconMic = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 4.5a2.6 2.6 0 0 1 2.6 2.6v5.2a2.6 2.6 0 0 1-5.2 0V7.1A2.6 2.6 0 0 1 12 4.5z" />
    <Path d="M7.5 11.5a4.5 4.5 0 0 0 9 0M12 16v3.5" />
  </Icon>
);
export const IconSend = (props: IconProps = {}) => (
  <Icon {...props} fill="currentColor" stroke="none"><Path d="M3.5 11.2 20 4.5l-6.2 16.2-1.6-7z" /></Icon>
);
export const IconHelp = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M9.6 9a2.4 2.4 0 1 1 3.4 2.2c-.8.5-1.2 1.1-1.2 2V14" />
    <Path d="M12 17h.01" />
  </Icon>
);
export const IconTheme = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 3a9 9 0 1 0 9 9h-9z" />
    <Path d="M12 3a9 9 0 0 1 0 18" />
  </Icon>
);
export const IconSidebar = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
    <Path d="M9 5v14" />
  </Icon>
);
export const IconLabels = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 8h8l6 4-6 4H5z" />
    <Path d="M8 12h.01" />
  </Icon>
);
export const IconGrid = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z" /></Icon>
);
export const IconGenerate = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 4v3M12 17v3M4 12h3M17 12h3" />
    <Path d="M7.2 7.2l2.1 2.1M14.7 14.7l2.1 2.1M16.8 7.2l-2.1 2.1M9.3 14.7l-2.1 2.1" />
  </Icon>
);
export const IconDownload = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 4v11" />
    <Path d="M8 11l4 4 4-4" />
    <Path d="M5 19h14" />
  </Icon>
);
export const IconUpload = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 15V4" />
    <Path d="M8 8l4-4 4 4" />
    <Path d="M5 19h14" />
  </Icon>
);
export const IconChevronLeft = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M14.5 5 8.5 12l6 7" /></Icon>
);
export const IconChevronRight = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M9.5 5 15.5 12l-6 7" /></Icon>
);
export const IconChevronDown = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M6 9l6 6 6-6" /></Icon>
);
export const IconReply = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 14 4 9l5-5" />
    <Path d="M4 9h9a6 6 0 0 1 6 6v2" />
  </Icon>
);
export const IconPin = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 3.5h6l-1 6 3 3v1.5H7V12.5l3-3z" />
    <Path d="M12 14v6.5" />
  </Icon>
);
export const IconSplit = (props: IconProps = {}) => (
  <Icon {...props}><Path d="M5 5h6v14H5zM13 5h6v14h-6z" /></Icon>
);
export const IconWindow = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 6h10v10H5z" />
    <Path d="M9 10h10v10H9" />
  </Icon>
);
export const IconBellOff = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 4l16 16" />
    <Path d="M9.2 5.4A6 6 0 0 1 18 9c0 3.2 1.1 4.4 1.6 5" />
    <Path d="M6.2 9.8C6.5 12.8 5 14.5 5 14.5h9.2" />
    <Path d="M10 19a2 2 0 0 0 4 0" />
  </Icon>
);
export const IconMicOff = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 4l16 16" />
    <Path d="M9 9.2V7.1A2.6 2.6 0 0 1 14.2 5" />
    <Path d="M14.6 10.2v2.1a2.6 2.6 0 0 1-4.1 2.1" />
    <Path d="M7.5 11.5a4.5 4.5 0 0 0 7.2 3.5M12 16v3.5" />
  </Icon>
);
export const IconScreen = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 5.5h16v10H4z" />
    <Path d="M9 19h6M12 15.5V19" />
  </Icon>
);
export const IconLeave = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4" />
    <Path d="M14 12h7M17.5 8.5 21 12l-3.5 3.5" />
  </Icon>
);
export const IconCompose = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 19h4L20 8l-4-4L5 15v4z" />
    <Path d="M13.5 6.5l4 4" />
  </Icon>
);
export const IconHistory = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 7v5.5l3.5 2" />
    <Path d="M12 21a9 9 0 1 0-9-9" />
    <Path d="M3 8.5V12h3.5" />
  </Icon>
);
export const IconPlay = (props: IconProps = {}) => (
  <Icon {...props} fill="currentColor" stroke="none"><Path d="M8 5.5v13l11-6.5z" /></Icon>
);
export const IconPause = (props: IconProps = {}) => (
  <Icon {...props} fill="currentColor" stroke="none">
    <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
  </Icon>
);
export const IconVolume = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 10h3.2L12 6.5v11L7.2 14H4z" />
    <Path d="M15 9.2a3.2 3.2 0 0 1 0 5.6" />
    <Path d="M17.2 7a5.5 5.5 0 0 1 0 10" />
  </Icon>
);
export const IconVolumeMute = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M4 10h3.2L12 6.5v11L7.2 14H4z" />
    <Path d="M16 10l4 4M20 10l-4 4" />
  </Icon>
);
export const IconMaximize = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  </Icon>
);
export const IconMinimize = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 9H4V4M15 9h5V4M9 15H4v5M15 15h5v5" />
  </Icon>
);
export const IconExpandSidebar = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
    <Path d="M9 5v14M12.5 9.5 15.5 12l-3 2.5" />
  </Icon>
);
export const IconSign = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M7 4h8l4 4v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
    <Path d="M15 4v5h5" />
    <Path d="M8.5 17.5c1.8-3.2 3.4-4.6 5.8-5.2 1.2-.3 1.7.7.8 1.4-1.6 1.2-3.4 2.4-5.1 3.4H8.5z" />
  </Icon>
);
export const IconToday = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M7 4v2M17 4v2" />
    <Path d="M5 8h14v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8z" />
    <Path d="M5 12h14" />
  </Icon>
);
export const IconDirectory = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 5v14" />
    <Path d="M12 8h5v3h-5" />
    <Path d="M12 14H7v3h5" />
    <Path d="M10 5a2 2 0 1 0 4 0 2 2 0 0 0-4 0" />
  </Icon>
);
export const IconAbsence = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M7 4v2M17 4v2" />
    <Path d="M5 8h14v11a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8z" />
    <Path d="M9 14h6M12 11v6" />
  </Icon>
);
export const IconApprove = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 11.5 11 13.5 15.5 9" />
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
  </Icon>
);
export const IconBook = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5z" />
    <Path d="M5 5.5V21.5" />
  </Icon>
);
export const IconAnnounce = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M3 11v2a1 1 0 0 0 1 1h1l7 4V6L5 10H4a1 1 0 0 0-1 1z" />
    <Path d="M14 8.5c1.2.6 2 1.9 2 3.5s-.8 2.9-2 3.5" />
    <Path d="M16.5 6.5c2 1.1 3.3 3.1 3.3 5.5s-1.3 4.4-3.3 5.5" />
  </Icon>
);
export const IconGraduate = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M3 10.5 12 5l9 5.5-9 5.5z" />
    <Path d="M7 13v4.2c0 .4.9 1.5 5 1.5s5-1.1 5-1.5V13" />
    <Path d="M21 10.5V16" />
  </Icon>
);
export const IconBug = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M9 9V7a3 3 0 0 1 6 0v2" />
    <Path d="M8 10h8v7a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" />
    <Path d="M5 12h3M16 12h3M5 16h3M16 16h3M12 10v9" />
  </Icon>
);
export const IconRocket = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 15c2-1 4-4 5.5-7.5C12 4 14.5 2.5 18 3c.5 3.5-1 6-4.5 7.5C10 12 7 14 5 15z" />
    <Path d="M9 15l-3 3M11.5 9.5l1.2 1.2" />
  </Icon>
);
export const IconCake = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 4v3" />
    <Path d="M8 10h8v3H8z" />
    <Path d="M6 13h12v6a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" />
  </Icon>
);
export const IconTarget = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z" />
    <Path d="M12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10z" />
    <Path d="M12 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" />
  </Icon>
);
export const IconPoll = (props: IconProps = {}) => (
  <Icon {...props}>
    <Path d="M5 19V11" />
    <Path d="M10 19V7" />
    <Path d="M15 19v-5" />
    <Path d="M20 19V4" />
  </Icon>
);
