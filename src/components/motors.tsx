import { Button, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";
import { ControlSlider } from "./controls";
import { Pose } from "@/lib/poses/pose";

function MotorsTable({ values, onChange }: { values: number[]; onChange: (value: number[]) => void }) {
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
        <Button variant="faded" size="sm" onPress={() => setTargetPose(Pose.zero())}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="center" title="Center">
          <MotorsTable values={targetPose.shoulderAngles} onChange={(values) => setTargetPose(targetPose.withShoulderAngles(values))} />
        </Tab>
        <Tab key="front" title="Front">
          <MotorsTable values={targetPose.frontHipAngles} onChange={(values) => setTargetPose(targetPose.withFrontHipAngles(values))} />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable values={targetPose.backHipAngles} onChange={(values) => setTargetPose(targetPose.withBackHipAngles(values))} />
        </Tab>
      </Tabs>
    </Panel>
  );
}
