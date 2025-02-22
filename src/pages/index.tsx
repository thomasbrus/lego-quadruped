import { Scene } from "@/components/scene";
import DefaultLayout from "@/layouts/default";
import { Card, CardBody, CardHeader, Divider } from "@heroui/react";

export default function IndexPage() {
  return (
    <DefaultLayout>
      <div className="grid grid-cols-3">
        <Card className="mt-4">
          <CardHeader className="flex gap-3">
            <div className="flex flex-col">
              <p className="text-md">Preview</p>
            </div>
          </CardHeader>
          <Divider />
          <CardBody>
            <div style={{ width: 400, height: 400 }}>
              <Scene />
            </div>
          </CardBody>
        </Card>
      </div>
    </DefaultLayout>
  );
}
