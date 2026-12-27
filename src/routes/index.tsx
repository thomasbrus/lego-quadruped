import { createFileRoute } from "@tanstack/react-router";

import { Text } from "@/components/ui/text";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center gap-2 px-6 py-12">
      <Text as="h1" variant="title">
        {m.home_heading()}
      </Text>
      <Text tone="muted">{m.home_description()}</Text>
    </main>
  );
}
