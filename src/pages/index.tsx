import { title } from "@/components/primitives";
import DefaultLayout from "@/layouts/default";

export default function IndexPage() {
  return (
    <DefaultLayout>
      <span className={title()}>Hello world</span>
    </DefaultLayout>
  );
}
