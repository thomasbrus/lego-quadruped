import { cn } from "cn";
import { Gamepad2Icon } from "lucide-react";
import { useId } from "react";

import { Text } from "@/components/ui/text";
import {
  detectGamepadLayout,
  formatGamepadName,
  getGamepadButtonLabel,
  getGamepadButtonShortLabel,
  readButtonValue,
  type GamepadInputRef,
  type GamepadLayout,
  type GamepadSnapshot,
} from "@/lib/gamepad";
import { m } from "@/paraglide/messages";

export interface GamepadVisualizerProps {
  gamepad: GamepadSnapshot | null;
  mappedInputs?: readonly GamepadInputRef[];
  active?: boolean;
  className?: string;
}

const MONO_FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";

function isButtonHighlighted(
  gamepad: GamepadSnapshot | null,
  index: number
): boolean {
  const btn = gamepad?.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value > 0.15;
}

function hasInput(
  list: readonly GamepadInputRef[] | undefined,
  kind: "axis" | "button",
  index: number
): boolean {
  if (!list) return false;
  return list.some((item) => item.kind === kind && item.index === index);
}

function buttonFill(pressed: boolean): string {
  return pressed ? "var(--primary)" : "var(--card)";
}

function buttonStroke(pressed: boolean, mapped: boolean): string {
  if (pressed) return "var(--primary)";
  if (mapped) return "color-mix(in oklab, var(--primary) 65%, var(--border))";
  return "var(--border)";
}

function buttonText(pressed: boolean): string {
  return pressed ? "var(--primary-foreground)" : "var(--foreground)";
}

function TriggerControl({
  x,
  textX,
  clipId,
  value,
  label,
  mapped,
}: {
  x: number;
  textX: number;
  clipId: string;
  value: number;
  label: string;
  mapped: boolean;
}) {
  const active = value > 0.05;
  return (
    <g>
      <rect
        x={x}
        y="10"
        width="72"
        height="22"
        rx="7"
        fill="var(--card)"
        stroke={buttonStroke(active, mapped)}
        strokeWidth={active ? 2 : 1.5}
      />
      <g clipPath={`url(#${clipId})`}>
        <rect
          x={x}
          y={10 + 22 * (1 - value)}
          width="72"
          height={22 * value}
          fill="var(--primary)"
        />
      </g>
      <text
        x={textX}
        y="25"
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fontFamily={MONO_FONT}
        fill={value > 0.55 ? "var(--primary-foreground)" : "var(--foreground)"}
      >
        {value > 0.02 ? `${label} ${Math.round(value * 100)}%` : label}
      </text>
    </g>
  );
}

function BumperControl({
  d,
  textX,
  label,
  pressed,
  mapped,
}: {
  d: string;
  textX: number;
  label: string;
  pressed: boolean;
  mapped: boolean;
}) {
  return (
    <g>
      <path
        d={d}
        fill={buttonFill(pressed)}
        stroke={buttonStroke(pressed, mapped)}
        strokeWidth={pressed ? 2 : 1.5}
        strokeLinejoin="round"
      />
      <text
        x={textX}
        y="52"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fontFamily={MONO_FONT}
        fill={buttonText(pressed)}
      >
        {label}
      </text>
    </g>
  );
}

function AnalogStick({
  cx,
  cy,
  axisX,
  axisY,
  clicked,
  mapped,
  label,
}: {
  cx: number;
  cy: number;
  axisX: number;
  axisY: number;
  clicked: boolean;
  mapped: boolean;
  label: "L" | "R";
}) {
  const moved = Math.hypot(axisX, axisY) > 0.12;
  const active = moved || clicked;
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle
        cx="0"
        cy="0"
        r="34"
        fill="var(--background)"
        stroke={buttonStroke(active, mapped)}
        strokeWidth={active ? 2 : 1.5}
      />
      <line
        x1="-26"
        y1="0"
        x2="26"
        y2="0"
        stroke="var(--border)"
        strokeWidth="1"
        opacity="0.6"
      />
      <line
        x1="0"
        y1="-26"
        x2="0"
        y2="26"
        stroke="var(--border)"
        strokeWidth="1"
        opacity="0.6"
      />
      {moved && (
        <line
          x1="0"
          y1="0"
          x2={axisX * 15}
          y2={axisY * 15}
          stroke="var(--primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      <g transform={`translate(${axisX * 15}, ${axisY * 15})`}>
        <circle
          cx="0"
          cy="0"
          r="18"
          fill={
            clicked
              ? "var(--primary)"
              : moved
                ? "color-mix(in oklab, var(--primary) 24%, var(--card))"
                : "var(--card)"
          }
          stroke={active ? "var(--primary)" : "var(--border)"}
          strokeWidth="2"
        />
        <circle
          cx="0"
          cy="0"
          r="11"
          fill="none"
          stroke={clicked ? "var(--primary-foreground)" : "var(--border)"}
          strokeWidth="1.2"
          opacity="0.65"
        />
        <text
          x="0"
          y="4"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fontFamily={MONO_FONT}
          fill={clicked ? "var(--primary-foreground)" : "var(--foreground)"}
        >
          {label}
        </text>
      </g>
    </g>
  );
}

function FaceButtonGlyph({
  index,
  layout,
  color,
}: {
  index: 0 | 1 | 2 | 3;
  layout: GamepadLayout;
  color: string;
}) {
  if (layout === "playstation") {
    const ariaLabel = getGamepadButtonLabel(index, layout);
    const strokeProps = {
      fill: "none",
      stroke: color,
      strokeWidth: 1.85,
      strokeLinecap: "round" as const,
      strokeLinejoin: "round" as const,
    };
    switch (index) {
      case 0:
        return (
          <g role="img" aria-label={ariaLabel} {...strokeProps}>
            <line x1="-5.2" y1="-5.2" x2="5.2" y2="5.2" />
            <line x1="5.2" y1="-5.2" x2="-5.2" y2="5.2" />
          </g>
        );
      case 1:
        return (
          <g role="img" aria-label={ariaLabel} {...strokeProps}>
            <circle cx="0" cy="0" r="5.6" />
          </g>
        );
      case 2:
        return (
          <g role="img" aria-label={ariaLabel} {...strokeProps}>
            <rect x="-5" y="-5" width="10" height="10" rx="0.8" />
          </g>
        );
      case 3:
        return (
          <g role="img" aria-label={ariaLabel} {...strokeProps}>
            <polygon points="0,-6.1 5.7,4.3 -5.7,4.3" />
          </g>
        );
    }
  }

  return (
    <text
      x="0"
      y="0.5"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize="12.5"
      fontWeight="700"
      fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
      fill={color}
    >
      {getGamepadButtonShortLabel(index, layout)}
    </text>
  );
}

function FaceButton({
  x,
  y,
  index,
  layout,
  pressed,
  mapped,
  pulsePrompt = false,
}: {
  x: number;
  y: number;
  index: 0 | 1 | 2 | 3;
  layout: GamepadLayout;
  pressed: boolean;
  mapped: boolean;
  pulsePrompt?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {pulsePrompt && (
        <circle
          cx="0"
          cy="0"
          r="19"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          className="animate-pulse"
          opacity="0.7"
        />
      )}
      <circle
        cx="0"
        cy="0"
        r="14"
        fill={buttonFill(pressed)}
        stroke={pulsePrompt ? "var(--primary)" : buttonStroke(pressed, mapped)}
        strokeWidth={pressed || pulsePrompt ? 2 : 1.5}
      />
      <FaceButtonGlyph
        index={index}
        layout={layout}
        color={buttonText(pressed)}
      />
    </g>
  );
}

export function GamepadVisualizer({
  gamepad,
  mappedInputs,
  active = false,
  className,
}: GamepadVisualizerProps) {
  const idPrefix = useId();
  const connected = gamepad !== null;
  const layout = detectGamepadLayout(gamepad?.id);

  const isMappedBtn = (idx: number) => hasInput(mappedInputs, "button", idx);
  const isMappedStick = (axA: number, axB: number, clickIdx: number) =>
    hasInput(mappedInputs, "axis", axA) ||
    hasInput(mappedInputs, "axis", axB) ||
    hasInput(mappedInputs, "button", clickIdx);

  const dpadUp = isButtonHighlighted(gamepad, 12);
  const dpadDown = isButtonHighlighted(gamepad, 13);
  const dpadLeft = isButtonHighlighted(gamepad, 14);
  const dpadRight = isButtonHighlighted(gamepad, 15);
  const btnBack = isButtonHighlighted(gamepad, 8);
  const btnStart = isButtonHighlighted(gamepad, 9);
  const btnHome = isButtonHighlighted(gamepad, 16);

  const ltClipId = `${idPrefix}-lt-clip`;
  const rtClipId = `${idPrefix}-rt-clip`;
  const shellGradId = `${idPrefix}-shell-grad`;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-border bg-background/60 p-2.5 transition-all",
        active && "border-primary/50 ring-1 ring-primary/30",
        className
      )}
    >
      <div className="mx-auto w-full">
        <svg
          viewBox="0 0 560 310"
          className={cn(
            "block h-auto w-full transition-opacity duration-300 select-none",
            !connected && "opacity-75"
          )}
          role="img"
          aria-label={
            connected
              ? m.gamepad_visualizer_preview_aria({
                  name: formatGamepadName(gamepad.id),
                })
              : m.gamepad_visualizer_waiting_aria()
          }
        >
          <defs>
            <linearGradient id={shellGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--card)" />
              <stop offset="100%" stopColor="var(--secondary)" />
            </linearGradient>
            <clipPath id={ltClipId}>
              <rect x="124" y="10" width="72" height="22" rx="7" />
            </clipPath>
            <clipPath id={rtClipId}>
              <rect x="364" y="10" width="72" height="22" rx="7" />
            </clipPath>
          </defs>

          <TriggerControl
            x={124}
            textX={160}
            clipId={ltClipId}
            value={readButtonValue(gamepad, 6)}
            label={getGamepadButtonShortLabel(6, layout)}
            mapped={isMappedBtn(6)}
          />
          <TriggerControl
            x={364}
            textX={400}
            clipId={rtClipId}
            value={readButtonValue(gamepad, 7)}
            label={getGamepadButtonShortLabel(7, layout)}
            mapped={isMappedBtn(7)}
          />

          <BumperControl
            d="M 108 70 C 111 59, 117 51, 125 46 Q 139 40, 160 40 L 194 40 Q 202 40, 202 48 L 202 64 L 108 72 Z"
            textX={160}
            label={getGamepadButtonShortLabel(4, layout)}
            pressed={isButtonHighlighted(gamepad, 4)}
            mapped={isMappedBtn(4)}
          />
          <BumperControl
            d="M 452 70 C 449 59, 443 51, 435 46 Q 421 40, 400 40 L 366 40 Q 358 40, 358 48 L 358 64 L 452 72 Z"
            textX={400}
            label={getGamepadButtonShortLabel(5, layout)}
            pressed={isButtonHighlighted(gamepad, 5)}
            mapped={isMappedBtn(5)}
          />

          {/* Main Controller Shell */}
          <path
            d="M 152 58 L 408 58 C 448 58, 476 80, 488 124 L 508 214 C 516 252, 498 292, 464 294 C 436 296, 414 274, 396 244 C 384 226, 368 224, 344 224 L 216 224 C 192 224, 176 226, 164 244 C 146 274, 124 296, 96 294 C 62 292, 44 252, 52 214 L 72 124 C 84 80, 112 58, 152 58 Z"
            fill={`url(#${shellGradId})`}
            stroke="var(--border)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M 154 66 L 406 66 C 441 66, 468 85, 479 127 L 498 214 C 505 247, 490 282, 463 284 C 440 286, 421 267, 404 238 C 390 216, 372 214, 344 214 L 216 214 C 188 214, 170 216, 156 238 C 139 267, 120 286, 97 284 C 70 282, 55 247, 62 214 L 81 127 C 92 85, 119 66, 154 66 Z"
            fill="none"
            stroke="var(--border)"
            strokeWidth="1"
            opacity="0.45"
          />

          <AnalogStick
            cx={154}
            cy={130}
            axisX={gamepad?.axes[0] ?? 0}
            axisY={gamepad?.axes[1] ?? 0}
            clicked={isButtonHighlighted(gamepad, 10)}
            mapped={isMappedStick(0, 1, 10)}
            label="L"
          />

          {/* D-Pad (Up=12, Down=13, Left=14, Right=15) */}
          <g transform="translate(216, 174)">
            <circle
              cx="0"
              cy="0"
              r="30"
              fill="var(--background)"
              stroke="var(--border)"
              strokeWidth="1.2"
              opacity="0.7"
            />
            <rect
              x="-8"
              y="-8"
              width="16"
              height="16"
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <path
              d="M -8 -8 L -8 -23 C -8 -25, -6 -26, -4 -26 L 4 -26 C 6 -26, 8 -25, 8 -23 L 8 -8 Z"
              fill={buttonFill(dpadUp)}
              stroke={buttonStroke(dpadUp, isMappedBtn(12))}
              strokeWidth="1.5"
            />
            <path
              d="M -8 8 L 8 8 L 8 23 C 8 25, 6 26, 4 26 L -4 26 C -6 26, -8 25, -8 23 Z"
              fill={buttonFill(dpadDown)}
              stroke={buttonStroke(dpadDown, isMappedBtn(13))}
              strokeWidth="1.5"
            />
            <path
              d="M -8 -8 L -23 -8 C -25 -8, -26 -6, -26 -4 L -26 4 C -26 6, -25 8, -23 8 L -8 8 Z"
              fill={buttonFill(dpadLeft)}
              stroke={buttonStroke(dpadLeft, isMappedBtn(14))}
              strokeWidth="1.5"
            />
            <path
              d="M 8 -8 L 23 -8 C 25 -8, 26 -6, 26 -4 L 26 4 C 26 6, 25 8, 23 8 L 8 8 Z"
              fill={buttonFill(dpadRight)}
              stroke={buttonStroke(dpadRight, isMappedBtn(15))}
              strokeWidth="1.5"
            />
          </g>

          {/* Center System Buttons (View=8, Home=16, Menu=9) */}
          <g>
            <rect
              x="232"
              y="108"
              width="20"
              height="12"
              rx="6"
              fill={buttonFill(btnBack)}
              stroke={buttonStroke(btnBack, isMappedBtn(8))}
              strokeWidth="1.5"
            />
            <circle
              cx="280"
              cy="114"
              r="13"
              fill={buttonFill(btnHome)}
              stroke={buttonStroke(btnHome, isMappedBtn(16))}
              strokeWidth="1.8"
            />
            <circle
              cx="280"
              cy="114"
              r="5"
              fill={
                btnHome
                  ? "var(--primary-foreground)"
                  : connected
                    ? "var(--primary)"
                    : "var(--muted-foreground)"
              }
            />
            <rect
              x="308"
              y="108"
              width="20"
              height="12"
              rx="6"
              fill={buttonFill(btnStart)}
              stroke={buttonStroke(btnStart, isMappedBtn(9))}
              strokeWidth="1.5"
            />
          </g>

          <AnalogStick
            cx={344}
            cy={174}
            axisX={gamepad?.axes[2] ?? 0}
            axisY={gamepad?.axes[3] ?? 0}
            clicked={isButtonHighlighted(gamepad, 11)}
            mapped={isMappedStick(2, 3, 11)}
            label="R"
          />

          {/* Face Buttons (A=0, B=1, X=2, Y=3) */}
          <g transform="translate(406, 130)">
            <FaceButton
              x={0}
              y={-26}
              index={3}
              layout={layout}
              pressed={isButtonHighlighted(gamepad, 3)}
              mapped={isMappedBtn(3)}
            />
            <FaceButton
              x={26}
              y={0}
              index={1}
              layout={layout}
              pressed={isButtonHighlighted(gamepad, 1)}
              mapped={isMappedBtn(1)}
            />
            <FaceButton
              x={0}
              y={26}
              index={0}
              layout={layout}
              pressed={isButtonHighlighted(gamepad, 0)}
              mapped={isMappedBtn(0)}
              pulsePrompt={!connected}
            />
            <FaceButton
              x={-26}
              y={0}
              index={2}
              layout={layout}
              pressed={isButtonHighlighted(gamepad, 2)}
              mapped={isMappedBtn(2)}
            />
          </g>
        </svg>

        {!connected && (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-md bg-primary/10 px-2.5 py-2">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Gamepad2Icon className="size-3.5" aria-hidden="true" />
            </div>
            <Text variant="body" tone="default" className="min-w-0">
              {m.gamepad_visualizer_wakeup()}
            </Text>
          </div>
        )}
      </div>
    </div>
  );
}
