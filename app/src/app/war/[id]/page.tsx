import type { Metadata } from "next";
import { WarRoomView } from "./WarRoomView";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: `War #${id}` };
}

export default async function WarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return <p className="text-mute">Unknown war.</p>;
  return <WarRoomView id={BigInt(id)} />;
}
