import { Suspense } from "react";
import AdminApp from "@/components/admin/AdminApp";
export default async function AdminSection(props: {
  params: Promise<{ section: string }>;
}) {
  const params = await props.params;
  return (
    <Suspense fallback={<p>Đang tải…</p>}>
      <AdminApp section={params.section} />
    </Suspense>
  );
}
