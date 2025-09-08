import { Card, CardBody, CardHeader, Divider } from "@heroui/react";

export function Panel({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Card radius="none" shadow="none">
      <CardHeader className="flex gap-3 justify-between">
        <h1 className="text-lg tracking-tight font-semibold">{title}</h1>
        {actions && <div className="flex gap-2 -my-1">{actions}</div>}
      </CardHeader>
      <Divider />
      <CardBody>{children}</CardBody>
    </Card>
  );
}
