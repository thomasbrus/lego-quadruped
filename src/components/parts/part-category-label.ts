import { m } from "@/paraglide/messages";
import type { PartCategory } from "@/parts";

export function getPartCategoryLabel(category: PartCategory): string {
  switch (category) {
    case "axle":
      return m.parts_category_axle();
    case "pin":
      return m.parts_category_pin();
    case "liftarm":
      return m.parts_category_liftarm();
    case "frame":
      return m.parts_category_frame();
    case "gear":
      return m.parts_category_gear();
    case "motor":
      return m.parts_category_motor();
    case "hub":
      return m.parts_category_hub();
    case "turntable":
      return m.parts_category_turntable();
    case "connector":
      return m.parts_category_connector();
    case "wheel":
      return m.parts_category_wheel();
    case "tire":
      return m.parts_category_tire();
  }
}
