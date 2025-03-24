import { Slider } from "@heroui/react";

export function ControlSlider({
  label,
  endContent,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  endContent?: React.ReactNode;
}) {
  return (
    <Slider
      label={label}
      endContent={endContent}
      color="foreground"
      value={value}
      onChange={(value) => onChange(unwrapSliderValue(value))}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${Math.round(unwrapSliderValue(value))}%`}
    />
  );
}

export function unwrapSliderValue(value: number | number[]) {
  return Array.isArray(value) ? value[0] : value;
}
