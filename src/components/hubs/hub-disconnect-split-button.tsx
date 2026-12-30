import { ChevronDownIcon, PowerIcon, UnplugIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { m } from "@/paraglide/messages";

interface HubDisconnectSplitButtonProps {
  onDisconnect: () => void;
  onShutdown: () => void;
}

export function HubDisconnectSplitButton({
  onDisconnect,
  onShutdown,
}: HubDisconnectSplitButtonProps) {
  return (
    <div className="inline-flex">
      <Button
        variant="outline"
        size="sm"
        className="rounded-r-none"
        onClick={onDisconnect}
      >
        <UnplugIcon className="size-3.5" aria-hidden="true" />
        {m.hubs_disconnect_button()}
      </Button>
      <Menu>
        <Tooltip>
          <TooltipTrigger
            render={
              <MenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon-sm"
                    className="-ml-px rounded-l-none"
                  />
                }
                aria-label={m.hubs_more_power_options()}
              >
                <ChevronDownIcon className="size-3.5" aria-hidden="true" />
              </MenuTrigger>
            }
          />
          <TooltipContent side="bottom" align="end">
            {m.common_more_options()}
          </TooltipContent>
        </Tooltip>
        <MenuContent side="bottom" align="end">
          <MenuItem onClick={onShutdown}>
            <PowerIcon className="size-4" aria-hidden="true" />
            {m.hubs_shutdown_button()}
          </MenuItem>
        </MenuContent>
      </Menu>
    </div>
  );
}
