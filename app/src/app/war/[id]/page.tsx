import { Suspense } from "react";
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
  // parseWarKey lives in a client module, so the key is parsed in WarRoomView.
  return <WarRoomView warKey={id} />;
}
