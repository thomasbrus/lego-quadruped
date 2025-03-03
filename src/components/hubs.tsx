import { Battery0Icon, Battery50Icon, Battery100Icon } from "@heroicons/react/16/solid";
import { Button, Chip, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@heroui/react";
import { Panel } from "./dashboard";

export function HubsPanel() {
  const items = [
    { name: "Technic Hub A", batteryLevel: 98 },
    { name: "Technic Hub B", batteryLevel: 48 },
    { name: "Technic Hub C", batteryLevel: 18 },
  ];

  function batteryLevelColor(batteryLevel: number) {
    if (batteryLevel > 50) return "success";
    if (batteryLevel > 25) return "warning";
    return "danger";
  }

  function batteryLevelIcon(batteryLevel: number) {
    let Component;

    if (batteryLevel > 50) {
      Component = Battery100Icon;
    } else if (batteryLevel > 25) {
      Component = Battery50Icon;
    } else {
      Component = Battery0Icon;
    }

    return <Component className="w-4 ml-1" />;
  }

  return (
    <Panel
      title="Hubs"
      actions={
        <Button variant="faded" size="sm" color="danger">
          Shutdown
        </Button>
      }
    >
      <Table hideHeader removeWrapper aria-label="Hubs">
        <TableHeader>
          <TableColumn>Name</TableColumn>
          <TableColumn>Status</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody items={items}>
          {({ name, batteryLevel }) => (
            <TableRow key={name}>
              <TableCell>{name}</TableCell>
              <TableCell>
                <Chip
                  className="capitalize"
                  color={batteryLevelColor(batteryLevel)}
                  size="sm"
                  variant="dot"
                  endContent={batteryLevelIcon(batteryLevel)}
                >
                  {batteryLevel}%
                </Chip>
              </TableCell>
              <TableCell className="w-px">
                <Button variant="faded" size="sm">
                  Disconnect
                </Button>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Panel>
  );
}
