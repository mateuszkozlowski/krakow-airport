import type { CSSProperties } from "react";
import { AirplaneLandingIcon } from "@phosphor-icons/react/dist/ssr/AirplaneLanding";
import { AirplaneTakeoffIcon } from "@phosphor-icons/react/dist/ssr/AirplaneTakeoff";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { ArrowBendRightUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowBendRightUp";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ArrowUUpLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowUUpLeft";
import { BellIcon } from "@phosphor-icons/react/dist/ssr/Bell";
import { BinocularsIcon } from "@phosphor-icons/react/dist/ssr/Binoculars";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { CloudIcon } from "@phosphor-icons/react/dist/ssr/Cloud";
import { CloudFogIcon } from "@phosphor-icons/react/dist/ssr/CloudFog";
import { CloudLightningIcon } from "@phosphor-icons/react/dist/ssr/CloudLightning";
import { CloudRainIcon } from "@phosphor-icons/react/dist/ssr/CloudRain";
import { CloudSnowIcon } from "@phosphor-icons/react/dist/ssr/CloudSnow";
import { ClockIcon } from "@phosphor-icons/react/dist/ssr/Clock";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { InfoIcon } from "@phosphor-icons/react/dist/ssr/Info";
import { LinkIcon } from "@phosphor-icons/react/dist/ssr/Link";
import { RoadHorizonIcon } from "@phosphor-icons/react/dist/ssr/RoadHorizon";
import { SnowflakeIcon } from "@phosphor-icons/react/dist/ssr/Snowflake";
import { TimerIcon } from "@phosphor-icons/react/dist/ssr/Timer";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { WindIcon } from "@phosphor-icons/react/dist/ssr/Wind";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";

const icons = {
  wind: WindIcon,
  variable: ArrowsLeftRightIcon,
  visibility: EyeIcon,
  "visibility-good": BinocularsIcon,
  cloud: CloudIcon,
  runway: RoadHorizonIcon,
  arrival: AirplaneLandingIcon,
  departure: AirplaneTakeoffIcon,
  change: ArrowBendRightUpIcon,
  temporary: TimerIcon,
  refresh: ArrowsClockwiseIcon,
  calendar: CalendarBlankIcon,
  link: LinkIcon,
  clock: ClockIcon,
  return: ArrowUUpLeftIcon,
  fog: CloudFogIcon,
  rain: CloudRainIcon,
  snow: CloudSnowIcon,
  storm: CloudLightningIcon,
  left: CaretLeftIcon,
  right: CaretRightIcon,
  close: XIcon,
  info: InfoIcon,
  bell: BellIcon,
  check: CheckCircleIcon,
  warning: WarningCircleIcon,
  frost: SnowflakeIcon,
  "up-right": ArrowUpRightIcon,
};
export type IconName = keyof typeof icons;
export function Icon({
  name,
  style,
  weather = false,
}: {
  name: IconName;
  style?: CSSProperties;
  weather?: boolean;
}) {
  const Component = icons[name];
  return (
    <Component
      className="icon"
      style={style}
      size={24}
      weight={weather ? "duotone" : "regular"}
      aria-hidden="true"
      focusable="false"
    />
  );
}
