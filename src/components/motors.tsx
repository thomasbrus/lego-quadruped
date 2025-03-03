import { Button, NumberInput, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";

function MotorsTable() {
  const motors = [{ port: "A" }, { port: "B" }, { port: "C" }, { port: "D" }];

  return (
    <Table hideHeader removeWrapper aria-label="Motors">
      <TableHeader>
        <TableColumn>Name</TableColumn>
        <TableColumn>Actions</TableColumn>
      </TableHeader>
      <TableBody items={motors}>
        {({ port }) => (
          <TableRow key={port.toLocaleLowerCase()}>
            <TableCell>Port {port}</TableCell>
            <TableCell>
              <div className="flex gap-2">
                <NumberInput
                  className="justify-end"
                  aria-label="Target angle"
                  placeholder="Target angle"
                  variant="flat"
                  size="sm"
                  minValue={-180}
                  maxValue={180}
                  labelPlacement="outside-left"
                />
                <Button variant="faded" size="sm">
                  Apply
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function MotorsPanel() {
  return (
    <Panel
      title="Motor angles"
      actions={
        <Button variant="faded" size="sm">
          Reset
        </Button>
      }
    >
      <Tabs fullWidth>
        <Tab key="center" title="Center">
          <MotorsTable />
        </Tab>
        <Tab key="front" title="Front">
          <MotorsTable />
        </Tab>
        <Tab key="back" title="Back">
          <MotorsTable />
        </Tab>
      </Tabs>
    </Panel>
  );
}
