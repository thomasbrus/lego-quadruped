import { Slider } from "@heroui/react";

export function PercentageSlider({
  label,
  icons,
  value,
  onChange,
}: {
  label: string;
  icons?: React.ReactNode[];
  value: number;
  onChange: (value: number) => void;
}) {
  console.log("Rendering PercentageSlider", label, value);

  return (
    <Slider
      color="foreground"
      showSteps
      step={10}
      value={value}
      onChange={(value) => onChange([value].flat()[0])}
      minValue={-100}
      maxValue={100}
      getValue={(value) => `${value}%`}
      label={label}
      endContent={icons && <span className="inline-flex gap-1">{icons}</span>}
    />
  );
}
