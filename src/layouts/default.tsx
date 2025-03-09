import { Navbar } from "@/components/navbar";

export default function DefaultLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col fixed inset-0">
      <Navbar />
      <main className="flex-grow min-h-0">{children}</main>
    </div>
  );
}
