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
      onChange={(value) => onChange(unwrap(value))}
      onChangeEnd={(value) => onChangeEnd(unwrap(value))}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${Math.round(unwrap(value))}%`}
    />
  );
}

function unwrap(value: number | number[]) {
  return Array.isArray(value) ? value[0] : value;
}
