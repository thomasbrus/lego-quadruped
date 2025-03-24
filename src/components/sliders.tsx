import { Slider } from "@heroui/react";

export function PercentageSlider({
  label,
  endContent,
  value,
  onChange,
  onChangeEnd = () => {},
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onChangeEnd?: (value: number) => void;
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
      onChange={(value) => onChange(unwrapSliderValue(value))}
      onChangeEnd={(value) => onChangeEnd(unwrapSliderValue(value))}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${Math.round(unwrapSliderValue(value))}%`}
    />
  );
}

export function unwrapSliderValue(value: number | number[]) {
  return Array.isArray(value) ? value[0] : value;
}
