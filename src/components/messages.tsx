import { Chip, Tab, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow, Tabs } from "@heroui/react";
import { Panel } from "./dashboard";
type Message = { direction: "incoming" | "outgoing"; content: string; timestamp: Date };

export function MessagesTable({ messages }: { messages: Message[] }) {
  return (
    <Table hideHeader removeWrapper aria-label="Messages">
      <TableHeader>
        <TableColumn>Direction</TableColumn>
        <TableColumn>Timestamp</TableColumn>
        <TableColumn>Content</TableColumn>
      </TableHeader>
      <TableBody items={messages}>
        {({ direction, content }) => (
          <TableRow key={content}>
            <TableCell>
              {
                {
                  incoming: (
                    <Chip size="sm" color="primary" variant="flat">
                      Incoming
                    </Chip>
                  ),
                  outgoing: (
                    <Chip size="sm" color="secondary" variant="flat">
                      Outgoing
                    </Chip>
                  ),
                }[direction]
              }
            </TableCell>
            <TableCell>{new Date().toLocaleTimeString()}</TableCell>
            <TableCell className="w-full">{content}</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function MessagesPanel() {
  const messages: Message[] = [
    { direction: "incoming", content: "Hello, World!", timestamp: new Date() },
    { direction: "outgoing", content: "Hi, there!", timestamp: new Date() },
    { direction: "incoming", content: "How are you?", timestamp: new Date() },
    { direction: "outgoing", content: "I'm good, thanks!", timestamp: new Date() },
  ];

  return (
    <Panel title="Messages">
      <Tabs fullWidth>
        <Tab key="all" title="All">
          <MessagesTable messages={messages} />
        </Tab>
        <Tab key="incoming" title="Incoming">
          <MessagesTable messages={messages.filter(({ direction }) => direction === "incoming")} />
        </Tab>
        <Tab key="outgoing" title="Outgoing">
          <MessagesTable messages={messages.filter(({ direction }) => direction === "outgoing")} />
        </Tab>
      </Tabs>
    </Panel>
  );
}
