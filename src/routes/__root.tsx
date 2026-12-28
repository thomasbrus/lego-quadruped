import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";

import { TooltipProvider } from "@/components/ui/tooltip";
import { DualHubProvider } from "@/hubs";
import appCss from "@/styles/globals.css?url";

import { m } from "../paraglide/messages";
import { getLocale } from "../paraglide/runtime";

export const Route = createRootRoute({
  component: RootLayout,
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        name: "color-scheme",
        content: "dark",
      },
      {
        title: m.app_name(),
      },
      {
        name: "description",
        content: m.app_tagline(),
      },
    ],
    links: [
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/favicon.svg",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  notFoundComponent: () => (
    <main className="container mx-auto p-4 pt-16">
      <h1>{m.app_not_found_code()}</h1>
      <p>{m.app_not_found_description()}</p>
    </main>
  ),
  shellComponent: RootDocument,
});

function RootLayout() {
  return (
    <TooltipProvider>
      <DualHubProvider>
        <Outlet />
      </DualHubProvider>
    </TooltipProvider>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang={getLocale()} className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
