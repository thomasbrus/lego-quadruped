import { Slider } from "@heroui/react";

export function PercentageSlider({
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
      showSteps
      step={10}
      value={value}
      onChange={(value) => onChange([value].flat()[0])}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${value}%`}
    />
  );
}
