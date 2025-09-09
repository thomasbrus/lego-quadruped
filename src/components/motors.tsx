import { Button, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./panel";
import { useStore } from "@/store";
import { ControlSlider } from "./control-slider";
import { zeroPose } from "@/lib/poses/presets";

function MotorsTable({ values, onChange }: { values: number[]; onChange: (value: number[]) => void }) {
  const motors = [
    { name: "Port A", value: values[0], index: 0 },
    { name: "Port B", value: values[1], index: 1 },
    { name: "Port C", value: values[2], index: 2 },
    { name: "Port D", value: values[3], index: 3 },
    { name: "Port E", value: values[4], index: 4 },
    { name: "Port F", value: values[5], index: 5 },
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
                <ControlSlider label={name} value={value} onChange={(value) => handleChange(index, value)} />
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function MotorsPanel() {
  const { targetPose, setTargetPose } = useStore();

  return (
    <Panel
      title="Motors"
      actions={
        <Button variant="faded" size="sm" onPress={() => setTargetPose(zeroPose())}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="front" title="Front">
          <MotorsTable values={targetPose.frontLegAngles} onChange={(values) => setTargetPose(targetPose.withFrontLegAngles(values))} />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable values={targetPose.backLegAngles} onChange={(values) => setTargetPose(targetPose.withBackLegAngles(values))} />
        </Tab>
      </Tabs>
    </Panel>
  );
}
