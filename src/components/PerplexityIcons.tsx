import React, { useId } from 'react';
import { BotAvatar } from 'bot-avatars';
import {
  Activity as RuneActivitySvg,
  AlarmClock as RuneAlarmClockSvg,
  Archive as RuneArchiveSvg,
  ArrowDown as RuneArrowDownSvg,
  ArrowLeft as RuneArrowLeftSvg,
  ArrowUp as RuneArrowUpSvg,
  ArrowUpDown as RuneArrowUpDownSvg,
  ArrowUpRight as RuneArrowUpRightSvg,
  BookBookmark as RuneBookBookmarkSvg,
  Bookmark as RuneBookmarkSvg,
  Box as RuneBoxSvg,
  Calendar as RuneCalendarSvg,
  Check as RuneCheckSvg,
  ChevronDown as RuneChevronDownSvg,
  ChevronLeft as RuneChevronLeftSvg,
  ChevronRight as RuneChevronRightSvg,
  ChevronUp as RuneChevronUpSvg,
  CircleAlert as RuneCircleAlertSvg,
  CircleCheck as RuneCircleCheckSvg,
  CircleQuestionMark as RuneCircleQuestionMarkSvg,
  CircleStop as RuneCircleStopSvg,
  CircleUser as RuneCircleUserSvg,
  ClipboardList as RuneClipboardListSvg,
  Clock as RuneClockSvg,
  CloudDownload as RuneCloudDownloadSvg,
  CloudUpload as RuneCloudUploadSvg,
  Code as RuneCodeSvg,
  CodeXml as RuneCodeXmlSvg,
  Compass as RuneCompassSvg,
  Copy as RuneCopySvg,
  CreditCard as RuneCreditCardSvg,
  Earth as RuneEarthSvg,
  Eye as RuneEyeSvg,
  EyeOff as RuneEyeOffSvg,
  FileText as RuneFileTextSvg,
  Film as RuneFilmSvg,
  Folder as RuneFolderSvg,
  FolderOpen as RuneFolderOpenSvg,
  FolderPlus as RuneFolderPlusSvg,
  GitBranch as RuneGitBranchSvg,
  Globe as RuneGlobeSvg,
  Grid2x2 as RuneGrid2x2Svg,
  Heart as RuneHeartSvg,
  History as RuneHistorySvg,
  Image as RuneImageSvg,
  Info as RuneInfoSvg,
  Laptop as RuneLaptopSvg,
  Layers2 as RuneLayers2Svg,
  LayoutGrid as RuneLayoutGridSvg,
  Library as RuneLibrarySvg,
  ListFilter as RuneListFilterSvg,
  Lock as RuneLockSvg,
  LogOut as RuneLogOutSvg,
  Mail as RuneMailSvg,
  MapPin as RuneMapPinSvg,
  MessageSquare as RuneMessageSquareSvg,
  Mic as RuneMicSvg,
  MicOff as RuneMicOffSvg,
  Moon as RuneMoonSvg,
  Package as RunePackageSvg,
  PanelLeft as RunePanelLeftSvg,
  PanelRightClose as RunePanelRightCloseSvg,
  Paperclip as RunePaperclipSvg,
  Pause as RunePauseSvg,
  Pencil as RunePencilSvg,
  Play as RunePlaySvg,
  Plus as RunePlusSvg,
  Pointer as RunePointerSvg,
  Puzzle as RunePuzzleSvg,
  RefreshCw as RuneRefreshCwSvg,
  RotateCcw as RuneRotateCcwSvg,
  Search as RuneSearchSvg,
  Send as RuneSendSvg,
  Server as RuneServerSvg,
  ServerCog as RuneServerCogSvg,
  Settings as RuneSettingsSvg,
  Settings2 as RuneSettings2Svg,
  Share2 as RuneShare2Svg,
  ShieldCheck as RuneShieldCheckSvg,
  SlidersHorizontal as RuneSlidersHorizontalSvg,
  SlidersVertical as RuneSlidersVerticalSvg,
  Sparkles as RuneSparklesSvg,
  SquareArrowOutUpRight as RuneExternalLinkSvg,
  SquareCheck as RuneSquareCheckSvg,
  SquareStop as RuneSquareStopSvg,
  Star as RuneStarSvg,
  Sun as RuneSunSvg,
  Tablet as RuneTabletSvg,
  Terminal as RuneTerminalSvg,
  ThumbsDown as RuneThumbsDownSvg,
  ThumbsUp as RuneThumbsUpSvg,
  Trash2 as RuneTrash2Svg,
  TrendingUp as RuneTrendingUpSvg,
  TriangleAlert as RuneTriangleAlertSvg,
  Tv as RuneTvSvg,
  UnfoldHorizontal as RuneUnfoldHorizontalSvg,
  UserCog as RuneUserCogSvg,
  Users as RuneUsersSvg,
  Video as RuneVideoSvg,
  Volume2 as RuneVolume2Svg,
  VolumeOff as RuneVolumeOffSvg,
  X as RuneXSvg,
  Zap as RuneZapSvg,
  type IconComponent as RuneIconComponent,
} from 'runeicons-react';
import { BrandLogo as RuneBrandLogoSvg } from 'runeicons-react/brands';

type IconProps = {
  className?: string;
  strokeWidth?: number;
  fill?: string;
  fillOpacity?: number;
};

export function wrapRuneIcon(Icon: RuneIconComponent, defaultSize = 16) {
  return function WrappedRuneIcon({ className = 'w-4 h-4' }: IconProps) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full ${className}`}
      >
        <Icon size={defaultSize} />
      </span>
    );
  };
}

export const RuneActivityIcon = wrapRuneIcon(RuneActivitySvg);
export const RuneAlarmClockIcon = wrapRuneIcon(RuneAlarmClockSvg);
export const RuneArchiveIcon = wrapRuneIcon(RuneArchiveSvg);
export const RuneArrowDownIcon = wrapRuneIcon(RuneArrowDownSvg);
export const RuneArrowLeftIcon = wrapRuneIcon(RuneArrowLeftSvg);
export const RuneArrowUpIcon = wrapRuneIcon(RuneArrowUpSvg);
export const RuneArrowUpDownIcon = wrapRuneIcon(RuneArrowUpDownSvg);
export const RuneArrowUpRightIcon = wrapRuneIcon(RuneArrowUpRightSvg);
export const RuneBookBookmarkIcon = wrapRuneIcon(RuneBookBookmarkSvg);
export const RuneBookmarkIcon = wrapRuneIcon(RuneBookmarkSvg);
export const RuneBoxIcon = wrapRuneIcon(RuneBoxSvg);
export const RuneCalendarIcon = wrapRuneIcon(RuneCalendarSvg);
export const RuneCheckIcon = wrapRuneIcon(RuneCheckSvg);
export const RuneChevronDownIcon = wrapRuneIcon(RuneChevronDownSvg);
export const RuneChevronLeftIcon = wrapRuneIcon(RuneChevronLeftSvg);
export const RuneChevronRightIcon = wrapRuneIcon(RuneChevronRightSvg);
export const RuneChevronUpIcon = wrapRuneIcon(RuneChevronUpSvg);
export const RuneCircleAlertIcon = wrapRuneIcon(RuneCircleAlertSvg);
export const RuneCircleCheckIcon = wrapRuneIcon(RuneCircleCheckSvg);
export const RuneCircleQuestionIcon = wrapRuneIcon(RuneCircleQuestionMarkSvg);
export const RuneCircleStopIcon = wrapRuneIcon(RuneCircleStopSvg);
export const RuneClipboardListIcon = wrapRuneIcon(RuneClipboardListSvg);
export const RuneClockIcon = wrapRuneIcon(RuneClockSvg);
export const RuneCloudDownloadIcon = wrapRuneIcon(RuneCloudDownloadSvg);
export const RuneCloudUploadIcon = wrapRuneIcon(RuneCloudUploadSvg);
export const RuneCodeIcon = wrapRuneIcon(RuneCodeSvg);
export const RuneCodeXmlIcon = wrapRuneIcon(RuneCodeXmlSvg);
export const RuneCopyIcon = wrapRuneIcon(RuneCopySvg);
export const RuneCreditCardIcon = wrapRuneIcon(RuneCreditCardSvg);
export const RuneEarthIcon = wrapRuneIcon(RuneEarthSvg);
export const RuneExternalLinkIcon = wrapRuneIcon(RuneExternalLinkSvg);
export const RuneEyeIcon = wrapRuneIcon(RuneEyeSvg);
export const RuneEyeOffIcon = wrapRuneIcon(RuneEyeOffSvg);
export const RuneFileTextIcon = wrapRuneIcon(RuneFileTextSvg);
export const RuneFilmIcon = wrapRuneIcon(RuneFilmSvg);
export const RuneFolderOpenIcon = wrapRuneIcon(RuneFolderOpenSvg);
export const RuneFolderPlusIcon = wrapRuneIcon(RuneFolderPlusSvg);
export const RuneGitBranchIcon = wrapRuneIcon(RuneGitBranchSvg);
export const RuneGlobeIcon = wrapRuneIcon(RuneGlobeSvg);
export const RuneGrid2x2Icon = wrapRuneIcon(RuneGrid2x2Svg);
export const RuneHeartIcon = wrapRuneIcon(RuneHeartSvg);
export const RuneHistoryIcon = wrapRuneIcon(RuneHistorySvg);
export const RuneImageIcon = wrapRuneIcon(RuneImageSvg);
export const RuneInfoIcon = wrapRuneIcon(RuneInfoSvg);
export const RuneLaptopIcon = wrapRuneIcon(RuneLaptopSvg);
export const RuneLayers2Icon = wrapRuneIcon(RuneLayers2Svg);
export const RuneLayoutGridIcon = wrapRuneIcon(RuneLayoutGridSvg);
export const RuneLibraryIcon = wrapRuneIcon(RuneLibrarySvg);
export const RuneListFilterIcon = wrapRuneIcon(RuneListFilterSvg);
export const RuneLockIcon = wrapRuneIcon(RuneLockSvg);
export const RuneLogOutIcon = wrapRuneIcon(RuneLogOutSvg);
export const RuneMailIcon = wrapRuneIcon(RuneMailSvg);
export const RuneMapPinIcon = wrapRuneIcon(RuneMapPinSvg);
export const RuneMessageSquareIcon = wrapRuneIcon(RuneMessageSquareSvg);
export const RuneMicIcon = wrapRuneIcon(RuneMicSvg);
export const RuneMicOffIcon = wrapRuneIcon(RuneMicOffSvg);
export const RuneMoonIcon = wrapRuneIcon(RuneMoonSvg);
export const RunePackageIcon = wrapRuneIcon(RunePackageSvg);
export const RunePanelLeftIcon = wrapRuneIcon(RunePanelLeftSvg);
export const RunePanelRightOpenIcon = wrapRuneIcon(RunePanelRightCloseSvg);
export const RunePaperclipIcon = wrapRuneIcon(RunePaperclipSvg);
export const RunePauseIcon = wrapRuneIcon(RunePauseSvg);
export const RunePencilIcon = wrapRuneIcon(RunePencilSvg);
export const RunePlayIcon = wrapRuneIcon(RunePlaySvg);
export const RunePlusIcon = wrapRuneIcon(RunePlusSvg);
export const RunePointerIcon = wrapRuneIcon(RunePointerSvg);
export const RunePuzzleIcon = wrapRuneIcon(RunePuzzleSvg);
export const RuneRefreshIcon = wrapRuneIcon(RuneRefreshCwSvg);
export const RuneRotateCcwIcon = wrapRuneIcon(RuneRotateCcwSvg);
export const RuneSendIcon = wrapRuneIcon(RuneSendSvg);
export const RuneServerCogIcon = wrapRuneIcon(RuneServerCogSvg);
export const RuneServerIcon = wrapRuneIcon(RuneServerSvg);
export const RuneSettingsIcon = wrapRuneIcon(RuneSettingsSvg);
export const RuneSettings2Icon = wrapRuneIcon(RuneSettings2Svg);
export const RuneShareIcon = wrapRuneIcon(RuneShare2Svg);
export const RuneShieldCheckIcon = wrapRuneIcon(RuneShieldCheckSvg);
export const RuneSlidersIcon = wrapRuneIcon(RuneSlidersHorizontalSvg);
export const RuneSlidersVerticalIcon = wrapRuneIcon(RuneSlidersVerticalSvg);
export const RuneSparklesIcon = wrapRuneIcon(RuneSparklesSvg);
export const RuneSquareCheckIcon = wrapRuneIcon(RuneSquareCheckSvg);
export const RuneSquareStopIcon = wrapRuneIcon(RuneSquareStopSvg);
export const RuneStarIcon = wrapRuneIcon(RuneStarSvg);
export const RuneSunIcon = wrapRuneIcon(RuneSunSvg);
export const RuneTabletIcon = wrapRuneIcon(RuneTabletSvg);
export const RuneTerminalIcon = wrapRuneIcon(RuneTerminalSvg);
export const RuneThumbsDownIcon = wrapRuneIcon(RuneThumbsDownSvg);
export const RuneThumbsUpIcon = wrapRuneIcon(RuneThumbsUpSvg);
export const RuneTrashIcon = wrapRuneIcon(RuneTrash2Svg);
export const RuneTriangleAlertIcon = wrapRuneIcon(RuneTriangleAlertSvg);
export const RuneTvIcon = wrapRuneIcon(RuneTvSvg);
export const RuneUnfoldHorizontalIcon = wrapRuneIcon(RuneUnfoldHorizontalSvg);
export const RuneUserCogIcon = wrapRuneIcon(RuneUserCogSvg);
export const RuneUsersIcon = wrapRuneIcon(RuneUsersSvg);
export const RuneVideoIcon = wrapRuneIcon(RuneVideoSvg);
export const RuneVolume2Icon = wrapRuneIcon(RuneVolume2Svg);
export const RuneVolumeOffIcon = wrapRuneIcon(RuneVolumeOffSvg);
export const RuneXIcon = wrapRuneIcon(RuneXSvg);
export const RuneZapIcon = wrapRuneIcon(RuneZapSvg);
export const RuneFileCodeIcon = wrapRuneIcon(RuneCodeXmlSvg);

export function RuneKeyboardIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7 14h10" />
    </svg>
  );
}

export function RunePinIcon({ className = 'w-3.5 h-3.5', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

export function RuneLoaderIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className={`animate-spin ${className}`}>
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

export function RuneTrendingDownIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m22 17-8.5-8.5-5 5L2 7" />
      <path d="M16 17h6v-6" />
    </svg>
  );
}

export function RuneCpuIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </svg>
  );
}

export function RuneZoomInIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5M11 8v6M8 11h6" />
    </svg>
  );
}

export function RuneZoomOutIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5M8 11h6" />
    </svg>
  );
}

export function RuneMaximizeIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

export function RuneMinimizeIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
    </svg>
  );
}

export function RuneBellIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

export function RuneDatabaseIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </svg>
  );
}

export function RuneLightbulbIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6M10 21h4" />
    </svg>
  );
}

export function RuneListIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}

export function RuneSmartphoneIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M11.5 18h1" />
    </svg>
  );
}

export function RuneChevronsUpDownIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
    </svg>
  );
}

export function RuneHeadphonesIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

export function RuneBrandLogo({
  slug,
  className = 'w-4 h-4',
  title,
}: {
  slug: string;
  className?: string;
  title?: string;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 [&>svg]:w-full [&>svg]:h-full ${className}`}
    >
      <RuneBrandLogoSvg name={slug} size={20} title={title} />
    </span>
  );
}

export function PerfelynixLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="perfelyniX's"
      className={className}
    >
      <defs>
        <linearGradient id={`plx-accent-${uid}`} x1="5" y1="5" x2="23" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E3835E" />
          <stop offset="100%" stopColor="#C96442" />
        </linearGradient>
      </defs>
      {/* Pure unboxed orbital signal aperture — zero background frame */}
      <path
        d="M5.5 21.5C5.5 12.9 12.1 6.2 21.5 6.2"
        stroke={`url(#plx-accent-${uid})`}
        strokeWidth="2.55"
        strokeLinecap="round"
      />
      <path
        d="M11.2 22.2C14.8 17.8 18.4 14.2 22.8 11.4"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <path
        d="M7.2 8.2L12.8 13.8"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <circle cx="21.5" cy="6.2" r="2.35" fill={`url(#plx-accent-${uid})`} />
      <circle cx="7.2" cy="20.8" r="2" fill="currentColor" />
    </svg>
  );
}

export function PerfelynixLogoWord({ className = 'h-[19px] w-auto' }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="perfelyniX's"
      className={`inline-flex items-center gap-1.5 select-none leading-none text-current ${className}`}
    >
      <PerfelynixLogoMark className="w-[18px] h-[18px] shrink-0" />
      <span className="font-semibold tracking-[-0.03em] text-[16.5px] leading-none">
        perfelyni<span className="text-[var(--pplx-accent)] font-bold">X</span>&#39;s
      </span>
    </span>
  );
}

export const PerplexityLogoMark = PerfelynixLogoMark;
export const PerplexityLogoWord = PerfelynixLogoWord;

/* Crisp computer mark for Computer Mode */
export function PplxIconComputerMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" role="img" aria-label="perfelyniX's Computer" className={className}>
      <path d="M10.1997 9.3V11.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.7999 9.3V11.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 19.1994H21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M17.3999 4.8H6.59993C5.60581 4.8 4.79993 5.60589 4.79993 6.6V13.8C4.79993 14.7941 5.60581 15.6 6.59993 15.6H17.3999C18.394 15.6 19.1999 14.7941 19.1999 13.8V6.6C19.1999 5.60589 18.394 4.8 17.3999 4.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Exact pplx-icon-custom-computer from live Perplexity */
export function PplxIconComputer({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M9.875 7.813v2.124m4.25-2.124v2.124M1.375 20.5h21.25m-4.25-17H5.625A2.125 2.125 0 0 0 3.5 5.625v8.5c0 1.174.951 2.125 2.125 2.125h12.75a2.125 2.125 0 0 0 2.125-2.125v-8.5A2.125 2.125 0 0 0 18.375 3.5Z" />
    </svg>
  );
}

/* Exact pplx-icon-custom-perplexity-v2v */
export function VoiceWaveformIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M0 12.6663C0 13.4018 0.59792 13.9997 1.33333 13.9997C2.06875 13.9997 2.66667 13.4018 2.66667 12.6663V11.333C2.66667 10.5975 2.06875 9.99967 1.33333 9.99967C0.59792 9.99967 0 10.5975 0 11.333V12.6663ZM6.66667 5.33301C7.40213 5.33301 8 5.93087 8 6.66634V17.333C8 18.0685 7.40213 18.6663 6.66667 18.6663C5.9312 18.6663 5.33333 18.0685 5.33333 17.333V6.66634C5.33333 5.93087 5.9312 5.33301 6.66667 5.33301ZM10.6667 21.333C10.6667 22.0685 11.2645 22.6663 12 22.6663C12.7355 22.6663 13.3333 22.0685 13.3333 21.333V2.66634C13.3333 1.93093 12.7355 1.33301 12 1.33301C11.2645 1.33301 10.6667 1.93093 10.6667 2.66634V21.333ZM17.3333 5.33301C18.0688 5.33301 18.6667 5.93087 18.6667 6.66634V17.333C18.6667 18.0685 18.0688 18.6663 17.3333 18.6663C16.5979 18.6663 16 18.0685 16 17.333V6.66634C16 5.93087 16.5979 5.33301 17.3333 5.33301ZM24 11.333C24 10.5975 23.4021 9.99967 22.6667 9.99967C21.9312 9.99967 21.3333 10.5975 21.3333 11.333V12.6663C21.3333 13.4018 21.9312 13.9997 22.6667 13.9997C23.4021 13.9997 24 13.4018 24 12.6663V11.333Z"
      />
    </svg>
  );
}

/* Exact pplx-icon-clock-bolt (Automations) */
export function PplxIconClockBolt({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M20.984 12.53a9 9 0 1 0 -7.552 8.355 M12 7v5l3 3 M19 16l-2 3h4l-2 3" />
    </svg>
  );
}

/* Exact pplx-icon-layout-collage (Artifacts) */
export function PplxIconLayoutCollage({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12 M10 4l4 16 M12 12l-8 2" />
    </svg>
  );
}

/* Exact pplx-icon-plug (Plugins) */
export function PplxIconPlug({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M9.785 6l8.215 8.215l-2.054 2.054a5.81 5.81 0 1 1 -8.215 -8.215l2.054 -2.054 M4 20l3.5 -3.5 M15 4l-3.5 3.5 M20 9l-3.5 3.5" />
    </svg>
  );
}

/* Exact pplx-icon-dots (More) */
export function PplxIconDots({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    </svg>
  );
}

/* Exact pplx-icon-layout-sidebar */
export function PplxIconLayoutSidebar({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12 M9 4l0 16" />
    </svg>
  );
}

/* Unified Runeicons Search, Plus, and User icons */
export const PplxIconSearch = wrapRuneIcon(RuneSearchSvg);
export const PplxIconPlus = wrapRuneIcon(RunePlusSvg);
export const PplxIconPlusLarge = wrapRuneIcon(RunePlusSvg);
export const PplxIconUserCircle = wrapRuneIcon(RuneCircleUserSvg);

/* Claude.ai Ghost Emblem for Incognito ("Chat samaran") */
export function IncognitoIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.5C7.858 2.5 4.5 5.858 4.5 10v8.85c0 .93 1.078 1.445 1.802.861l1.79-1.444a1 1 0 0 1 1.257 0l1.973 1.592a1.1 1.1 0 0 0 1.356 0l1.973-1.592a1 1 0 0 1 1.257 0l1.79 1.444c.724.584 1.802.07 1.802-.86V10c0-4.142-3.358-7.5-7.5-7.5Zm-2.75 8a1.35 1.35 0 1 1 0-2.7 1.35 1.35 0 0 1 0 2.7Zm5.5 0a1.35 1.35 0 1 1 0-2.7 1.35 1.35 0 0 1 0 2.7Z"
      />
    </svg>
  );
}

/* Claude.ai terracotta starburst mark for Incognito stage */
export function ClaudeStarburstIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <g stroke="#d97757" strokeWidth="2.4" strokeLinecap="round">
        <path d="M16 3.5V11" />
        <path d="M16 21V28.5" />
        <path d="M3.5 16H11" />
        <path d="M21 16H28.5" />
        <path d="M7.16 7.16L12.46 12.46" />
        <path d="M19.54 19.54L24.84 24.84" />
        <path d="M24.84 7.16L19.54 12.46" />
        <path d="M12.46 19.54L7.16 24.84" />
        <path d="M11.2 4.45L14.08 11.39" />
        <path d="M17.92 20.61L20.8 27.55" />
        <path d="M4.45 20.8L11.39 17.92" />
        <path d="M20.61 14.08L27.55 11.2" />
      </g>
    </svg>
  );
}

export function ModelLogoIcon({
  modelId,
  className = 'w-3.5 h-3.5',
}: {
  modelId?: string;
  className?: string;
}) {
  const m = (modelId || '').toLowerCase();

  // 1. LYNIX Swift 4.1: Supersonic twin aerodynamic delta blades
  if (m.includes('swift') || m.includes('deepseek')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <path
          d="M4 17.5L13.5 4.5H18.5L11.5 13.5H19.5L9.5 21.5L11.5 17.5H4Z"
          fill="currentColor"
        />
        <circle cx="18.5" cy="6.5" r="2.1" fill="var(--pplx-accent, #C96442)" />
      </svg>
    );
  }

  // 2. LYNIX Core 5.3: Isometric precision hexagonal crystal core
  if (m.includes('core') || m.includes('glm') || m.includes('zai')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <path
          d="M12 2.5L20.2 7.25V16.75L12 21.5L3.8 16.75V7.25L12 2.5Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M12 7.5L15.9 9.75V14.25L12 16.5L8.1 14.25V9.75L12 7.5Z"
          fill="var(--pplx-accent, #C96442)"
        />
      </svg>
    );
  }

  // 3. LYNIX Instant: Radial kinetic 4-ray diamond spark
  if (m.includes('instant') || m.includes('fast') || m.includes('lite')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <path
          d="M12 2.2L14.4 9.6L21.8 12L14.4 14.4L12 21.8L9.6 14.4L2.2 12L9.6 9.6L12 2.2Z"
          fill="currentColor"
        />
        <circle cx="12" cy="12" r="2.2" fill="var(--pplx-accent, #C96442)" />
      </svg>
    );
  }

  // 4. LYNIX Balanced: Dual harmonic orbital rings & offset focal node
  if (m.includes('balanced')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.75" strokeDasharray="3.2 2.4" />
        <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="16.5" cy="7.5" r="2.1" fill="var(--pplx-accent, #C96442)" />
      </svg>
    );
  }

  // 5. LYNIX Deep Pro: Multi-layer architectural prism stack
  if (m.includes('deep') || m.includes('pro')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <path d="M12 3L20.5 7.5L12 12L3.5 7.5L12 3Z" fill="var(--pplx-accent, #C96442)" />
        <path
          d="M4 12L12 16.3L20 12"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M4 16.5L12 20.8L20 16.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // 6. LYNIX Studio / minimax / custom media slot: Quad aperture frame
  if (m.includes('studio') || m.includes('minimax')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
        <rect x="3.8" y="3.8" width="16.4" height="16.4" rx="4.2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 7.5L16.5 12L12 16.5L7.5 12L12 7.5Z" fill="var(--pplx-accent, #C96442)" />
      </svg>
    );
  }

  // Default ('best' / perfelyniX's Auto): Architectural aperture prism emblem
  return <PerfelynixLogoMark className={className} />;
}

export function ProviderLogoIcon({
  provider,
  modelId,
  className = 'w-3.5 h-3.5',
}: {
  provider: 'deepseek' | 'glm' | 'gemini' | 'minimax' | 'perfelynix';
  modelId?: string;
  className?: string;
}) {
  if (modelId) {
    return <ModelLogoIcon modelId={modelId} className={className} />;
  }
  if (provider === 'deepseek') {
    return <ModelLogoIcon modelId="lynix-swift" className={className} />;
  }
  if (provider === 'glm') {
    return <ModelLogoIcon modelId="lynix-core" className={className} />;
  }
  if (provider === 'gemini') {
    return <ModelLogoIcon modelId="lynix-deep" className={className} />;
  }
  if (provider === 'minimax') {
    return <ModelLogoIcon modelId="lynix-studio" className={className} />;
  }
  return <PerfelynixLogoMark className={className} />;
}

/* Kimi.ai style minimal left sidebar rail icon (zero burger lines) */
export function KimiSidebarRailIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.2" />
      <path d="M9.5 4.5v15" />
      <path d="M6.2 9.5h.8M6.2 13h.8" />
    </svg>
  );
}

/* Unified Runeicons Folder, Microphone, Chevron, Close & Hub Vertical icons */
export const PplxIconFolder = wrapRuneIcon(RuneFolderSvg);
export const PplxIconMicrophone = wrapRuneIcon(RuneMicSvg);
export const PplxIconChevronDown = wrapRuneIcon(RuneChevronDownSvg);
export const PplxIconX = wrapRuneIcon(RuneXSvg);
export const PplxIconCompass = wrapRuneIcon(RuneCompassSvg);
export const PplxIconTrendingUp = wrapRuneIcon(RuneTrendingUpSvg);
export const PplxIconHeart = wrapRuneIcon(RuneHeartSvg);

export function PplxIconFlask({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M9 3l6 0 M10 9l4 0 M10 3v6l-4 11a.7 .7 0 0 0 .5 1h11a.7 .7 0 0 0 .5 -1l-4 -11v-6" />
    </svg>
  );
}

export function PplxIconScale({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M7 20l10 0 M6 6l6 -1l6 1 M12 3l0 17 M9 12l-3 -6l-3 6a3 3 0 0 0 6 0 M21 12l-3 -6l-3 6a3 3 0 0 0 6 0" />
    </svg>
  );
}

export function PplxIconGavel({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M13 10l7.383 7.418c.823 .82 .823 2.148 0 2.967a2.11 2.11 0 0 1 -2.976 0l-7.407 -7.385 M6 9l4 4 M13 10l-4 -4 M3 21h7 M6.793 15.793l-3.586 -3.586a1 1 0 0 1 0 -1.414l2.293 -2.293l.5 .5l3 -3l-.5 -.5l2.293 -2.293a1 1 0 0 1 1.414 0l3.586 3.586a1 1 0 0 1 0 1.414l-2.293 2.293l-.5 -.5l-3 3l.5 .5l-2.293 2.293a1 1 0 0 1 -1.414 0" />
    </svg>
  );
}

export function PplxIconGraph({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M18.76,8.44c-1.24-2.1-3.3-3.66-5.76-4.22 M2,13c0,4.98,4.02,9,9,9s9-4.02,9-9c0-.34,0-.66-.06-1 M2.6,10h15.4 M10,16h9.4 M6,16h-3.4 M8.64,17.9c.42,1.42,1.04,2.8,1.86,4.1 M9.66,5.5c-1.32,2.68-1.88,5.6-1.72,8.5 M12.34,5.5c2.58,5.24,2.3,11.48-.84,16.5 M6,16 a2,2 0 1,0 4,0 a2,2 0 1,0 -4,0Z M18,10 a2,2 0 1,0 4,0 a2,2 0 1,0 -4,0Z M9,4.22c-4,.9-7,4.5-7,8.78 M9,4 a2,2 0 1,0 4,0 a2,2 0 1,0 -4,0Z" />
    </svg>
  );
}

/* 3x3 effort dot grid seen next to "Light v" / "Select effort v" in Computer mode */
export function PplxIconEffortGrid({ level = 'light', className = 'w-3.5 h-3.5' }: { level?: 'light' | 'standard' | 'max'; className?: string }) {
  const activeCount = level === 'light' ? 3 : level === 'standard' ? 6 : 9;
  const dots: Array<[number, number]> = [
    [5, 19], [12, 19], [19, 19],
    [5, 12], [12, 12], [19, 12],
    [5, 5], [12, 5], [19, 5],
  ];
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      {dots.map(([cx, cy], idx) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="2"
          opacity={idx < activeCount ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

export function GoogleGLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return <RuneBrandLogo slug="google" title="Google" className={className} />;
}

export function GitHubLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
      />
    </svg>
  );
}

export function TeammatesClusterArt() {
  return (
    <div aria-hidden="true" className="relative flex w-14 h-11 shrink-0 items-center justify-center">
      <div className="absolute left-0 bottom-0.5 rounded-full bg-[var(--pplx-surface)] border border-[var(--pplx-border)] p-0.5 shadow-xs">
        <BotAvatar type="flower" seed={11} size={22} shading="crisp" interactive={false} />
      </div>
      <div className="absolute right-0.5 top-0 rounded-full bg-[var(--pplx-surface)] border border-[var(--pplx-border)] p-0.5 shadow-xs">
        <BotAvatar type="droid" seed={24} size={22} shading="crisp" interactive={false} />
      </div>
      <div className="relative z-10 mt-3 rounded-full bg-[var(--pplx-surface)] p-0.5 shadow-sm ring-1 ring-[var(--pplx-border-strong)]">
        <BotAvatar type="alien" state="working" seed={7} size={24} shading="crisp" interactive={false} />
      </div>
    </div>
  );
}

/* Claude Android Two-Bar Asymmetric Drawer Trigger */
export function ClaudeDrawerMenuIcon({ className = 'w-4 h-4', strokeWidth = 1.9 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M5 9.25h14" />
      <path d="M5 14.75h9.5" />
    </svg>
  );
}

/* 4-Tab Claude Android Bottom Bar Icons */
export function ClaudeChatTabIcon({ className = 'w-5 h-5', active = false }: { className?: string; active?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path
        d="M8.5 14.5H5.5L3 17V6.5A2.5 2.5 0 0 1 5.5 4h8A2.5 2.5 0 0 1 16 6.5v5a2.5 2.5 0 0 1-2.5 2.5h-5Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path d="M16 9.5h2.5A2.5 2.5 0 0 1 21 12v7.5L18.5 17H11a2.5 2.5 0 0 1-2.5-2.5v-.5" />
    </svg>
  );
}

export function ClaudeProjectTabIcon({ className = 'w-5 h-5', active = false }: { className?: string; active?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M8.2 4.5h7.6" />
      <path d="M6.4 7.75h11.2" />
      <rect
        x="4.5"
        y="11"
        width="15"
        height="8.5"
        rx="2.4"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.16 : 0}
      />
    </svg>
  );
}

export function ClaudeCodeTabIcon({ className = 'w-5 h-5', active = false }: { className?: string; active?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect
        x="3.5"
        y="5.5"
        width="17"
        height="13"
        rx="2.6"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
      <path d="M9.5 9.5L7 12l2.5 2.5" />
      <path d="M14.5 9.5L17 12l-2.5 2.5" />
    </svg>
  );
}

export function ClaudeArtifactTabIcon({ className = 'w-5 h-5', active = false }: { className?: string; active?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 1.9 : 1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="4" y="6.5" width="9.5" height="12.5" rx="2" transform="rotate(-8 8.75 12.75)" />
      <rect
        x="10"
        y="5"
        width="9.5"
        height="12.5"
        rx="2"
        transform="rotate(7 14.75 11.25)"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
      />
    </svg>
  );
}

export function ClaudeCameraIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M4.5 8.5A2 2 0 0 1 6.5 6.5h2l1.2-2h4.6l1.2 2h2a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V8.5Z" />
      <circle cx="12" cy="12.5" r="3" />
    </svg>
  );
}

export function ClaudeComposePenIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M12 4.5H6.5A2 2 0 0 0 4.5 6.5v11A2 2 0 0 0 6.5 19.5h11a2 2 0 0 0 2-2V12" />
      <path d="M18.3 3.7a1.9 1.9 0 0 1 2.7 2.7L12 15.4l-3.6.9.9-3.6 9-9Z" />
    </svg>
  );
}

export function ClaudePaletteIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.2" cy="9.2" r="1" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="13" r="1" fill="currentColor" stroke="none" />
      <path d="M12 20.5c-2.2 0-3-1.4-2-2.7.9-1.2 2.4-1 3.2-2.1" />
    </svg>
  );
}

export function ClaudeMemoryIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M12 4.5v15" />
      <path d="M12 6.5a3.5 3.5 0 0 0-6.2 1.2 3.3 3.3 0 0 0-.6 5.4A3.4 3.4 0 0 0 8.5 19H12" />
      <path d="M12 6.5a3.5 3.5 0 0 1 6.2 1.2 3.3 3.3 0 0 1 .6 5.4A3.4 3.4 0 0 1 15.5 19H12" />
    </svg>
  );
}

export function ClaudeWellbeingIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 13.8a4.2 4.2 0 0 0 7 0" />
      <path d="M9 9.5h.01M15 9.5h.01" />
    </svg>
  );
}

export function ClaudeBellIcon({ className = 'w-4 h-4', strokeWidth = 1.75 }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M6.5 9.5a5.5 5.5 0 1 1 11 0c0 4.5 2 6 2 6H4.5s2-1.5 2-6Z" />
      <path d="M10.2 18.5a2 2 0 0 0 3.6 0" />
    </svg>
  );
}

/* Warm geometric line-art emblem for Claude-inspired Auth welcome panel */
export function ClaudeAuthShowcaseIllustration({ className = 'w-44 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 140" fill="none" aria-hidden="true" className={className}>
      <rect x="20" y="22" width="92" height="92" rx="22" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.2" />
      <rect x="136" y="18" width="104" height="64" rx="14" stroke="var(--pplx-accent)" strokeOpacity="0.45" strokeWidth="1.3" />
      <path d="M154 44h68M154 58h46" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" strokeLinecap="round" />
      <circle cx="66" cy="68" r="24" stroke="var(--pplx-accent)" strokeOpacity="0.65" strokeWidth="1.4" strokeDasharray="3 4" />
      <path d="M136 102h88" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 5" />
      <circle cx="228" cy="102" r="5" fill="var(--pplx-accent)" fillOpacity="0.7" />
    </svg>
  );
}

/* 12 Minimalist Grok-Bot Character Glyphs for Bot Customization Studio & Roster */
export const GROK_BOT_GLYPH_IDS = [
  'droid',
  'sparkles',
  'code',
  'terminal',
  'globe',
  'shield',
  'chart',
  'compass',
  'layers',
  'zap',
  'brain',
  'atom',
] as const;

export type GrokBotGlyphId = (typeof GROK_BOT_GLYPH_IDS)[number];

export function GrokBotGlyphIcon({
  glyphId,
  color = '#C96442',
  className = 'w-5 h-5',
}: {
  glyphId?: string;
  color?: string;
  className?: string;
}) {
  const clean = (glyphId || 'droid').toLowerCase();
  const stroke = color || '#C96442';

  switch (clean) {
    case 'sparkles':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
          <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
        </svg>
      );
    case 'code':
    case 'mech':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M8.5 7.5L4 12l4.5 4.5" />
          <path d="M15.5 7.5L20 12l-4.5 4.5" />
          <path d="M13.5 5.5l-3 13" />
        </svg>
      );
    case 'terminal':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
          <path d="M7.5 10l2.5 2-2.5 2" />
          <path d="M12.5 14h4" />
        </svg>
      );
    case 'globe':
    case 'star':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.8 12h16.4" />
          <path d="M12 3.5a12.5 12.5 0 0 1 0 17a12.5 12.5 0 0 1 0-17Z" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 3.5l7 3v5c0 4.6-2.9 7.8-7 9-4.1-1.2-7-4.4-7-9v-5l7-3Z" />
          <path d="M9.5 12.2l1.8 1.8 3.6-3.8" />
        </svg>
      );
    case 'chart':
    case 'hexagon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M4.5 18.5h15" />
          <path d="M7 14l3.5-3.5 3 2.5L18.5 7" />
          <path d="M15.5 7h3v3" />
        </svg>
      );
    case 'compass':
    case 'clover':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8" />
        </svg>
      );
    case 'layers':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 4l8 4-8 4-8-4 8-4Z" />
          <path d="M4 12l8 4 8-4" />
          <path d="M4 16l8 4 8-4" />
        </svg>
      );
    case 'zap':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M13 3L5.5 13H12l-1 8 7.5-10H12l1-8Z" />
        </svg>
      );
    case 'brain':
    case 'cat':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 5v14" />
          <path d="M12 6.5a3.2 3.2 0 0 0-5.8 1.3 3 3 0 0 0-.5 5 3.1 3.1 0 0 0 3.1 5.2H12" />
          <path d="M12 6.5a3.2 3.2 0 0 1 5.8 1.3 3 3 0 0 1 .5 5 3.1 3.1 0 0 1-3.1 5.2H12" />
        </svg>
      );
    case 'atom':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="1.5" fill={stroke} stroke="none" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(35 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-35 12 12)" />
        </svg>
      );
    case 'droid':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <rect x="4.5" y="7" width="15" height="11.5" rx="4" />
          <path d="M12 3.5V7" />
          <circle cx="9.2" cy="12.5" r="1.1" fill={stroke} stroke="none" />
          <circle cx="14.8" cy="12.5" r="1.1" fill={stroke} stroke="none" />
        </svg>
      );
  }
}

