import { Link } from "@heroui/link";
import { Navbar as HeroUINavbar, NavbarBrand, NavbarContent, NavbarItem } from "@heroui/navbar";
import { link as linkStyles } from "@heroui/theme";
import clsx from "clsx";

export const Navbar = () => {
  return (
    <HeroUINavbar maxWidth="full" position="sticky" className="border-b border-neutral-700 bg-neutral-950">
      <NavbarContent className="basis-1/5 sm:basis-full" justify="start">
        <NavbarBrand className="gap-3 max-w-fit">
          <Link className="flex justify-start items-center gap-1" color="foreground" href="/">
            <p className="font-bold text-inherit">LEGO Quadruped</p>
          </Link>
        </NavbarBrand>
        <div className="flex gap-4 justify-start ml-2">
          <NavbarItem>
            <Link
              className={clsx(linkStyles({ color: "foreground" }), "data-[active=true]:text-primary data-[active=true]:font-medium")}
              color="foreground"
              href="/"
            >
              Dashboard
            </Link>
          </NavbarItem>
        </div>
      </NavbarContent>
    </HeroUINavbar>
  );
};
