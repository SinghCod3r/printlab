import provider from "@/lib/provider";
import { PipelinesClient } from "./PipelinesClient";

export default async function CIPage() {
  const pipelines = await provider.getCIPipelines();
  const snapshotDate = pipelines[0]?.triggeredAt ?? null;
  return <PipelinesClient pipelines={pipelines} snapshotDate={snapshotDate} />;
}
