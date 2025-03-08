import { Button, Slider, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";
import { Angles } from "./poses";

function MotorsTable({ values, onChange }: { values: Angles; onChange: (value: number[]) => void }) {
  const motors = [
    { name: "Port A", value: values[0], index: 0 },
    { name: "Port B", value: values[1], index: 1 },
    { name: "Port C", value: values[2], index: 2 },
    { name: "Port D", value: values[3], index: 3 },
  ];

  function handleChange(index: number, value: number) {
    const newValues = [...values];
    newValues[index] = value;
    onChange(newValues);
  }

  return (
    <Table hideHeader removeWrapper aria-label="Motors">
      <TableHeader>
        <TableColumn>Name</TableColumn>
      </TableHeader>
      <TableBody items={motors}>
        {({ name, value, index }) => (
          <TableRow key={name}>
            <TableCell>
              <div className="flex gap-2">
                <MotorAngleSlider label={name} value={value} onChange={(value) => handleChange(index, value)} />
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

function MotorAngleSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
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
    />
  );
}

export function MotorsPanel() {
  const { shoulderAngles, frontHipAngles, backHipAngles, setShoulderAngles, setFrontHipAngles, setBackHipAngles, resetPose } = useStore();

  return (
    <Panel
      title="Motor control"
      actions={
        <Button variant="faded" size="sm" onPress={resetPose}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="center" title="Center">
          <MotorsTable values={shoulderAngles} onChange={(values) => setShoulderAngles(values)} />
        </Tab>
        <Tab key="front" title="Front">
          <MotorsTable values={frontHipAngles} onChange={(values) => setFrontHipAngles(values)} />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable values={backHipAngles} onChange={(values) => setBackHipAngles(values)} />
        </Tab>
      </Tabs>
    </Panel>
  );
}
