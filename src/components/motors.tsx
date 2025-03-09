import { Button, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
import { useStore } from "@/store";
import { Angles } from "./configurations";
import { PercentageSlider } from "./sliders";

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
                <PercentageSlider label={name} value={value} onChange={(value) => handleChange(index, value)} />
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function MotorsPanel() {
  const { configuration, setConfiguration, resetConfiguration } = useStore();

  return (
    <Panel
      title="Motor control"
      actions={
        <Button variant="faded" size="sm" onPress={resetConfiguration}>
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="center" title="Center">
          <MotorsTable
            values={configuration.shoulderAngles}
            onChange={(values) => setConfiguration(configuration.withShoulderAngles(values))}
          />
        </Tab>
        <Tab key="front" title="Front">
          <MotorsTable
            values={configuration.frontHipAngles}
            onChange={(values) => setConfiguration(configuration.withFrontHipAngles(values))}
          />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable
            values={configuration.backHipAngles}
            onChange={(values) => setConfiguration(configuration.withBackHipAngles(values))}
          />
        </Tab>
      </Tabs>
    </Panel>
  );
}
