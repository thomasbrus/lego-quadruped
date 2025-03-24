import { Select, SelectItem } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";

export function SettingsPanel() {
  const { settings, setSettings } = useStore();

  return (
    <Panel title="Settings">
      <Select
        label="Motor speed"
        description="The maximum speed of the motors."
        selectedKeys={[settings.motorSpeed.toString()]}
        onChange={(e) => setSettings({ motorSpeed: Number(e.target.value) })}
      >
        <SelectItem key={"250"}>25%</SelectItem>
        <SelectItem key={"500"}>50%</SelectItem>
        <SelectItem key={"750"}>75%</SelectItem>
        <SelectItem key={"1000"}>100%</SelectItem>
      </Select>
    </Panel>
  );
}
