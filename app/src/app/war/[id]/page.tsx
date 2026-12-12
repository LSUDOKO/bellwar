import { Suspense } from "react";
import { parseWarKey } from "@/lib/wars";
import { WarRoomView } from "./WarRoomView";

export default function WarPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="card h-96 animate-pulse" />}>
      <War params={params} />
    </Suspense>
  );
}

async function War({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ref = parseWarKey(id);
  if (!ref) return <p className="text-mute">Unknown war.</p>;
  return <WarRoomView room={ref.room} id={ref.id} />;
}
