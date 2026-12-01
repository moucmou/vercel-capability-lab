import type { Metadata } from "next";
import { headers } from "next/headers";
import { CapabilityConsole } from "@/components/capability-console";
import { getRuntimeIdentity } from "@/lib/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "能力控制台",
  description:
    "运行 Vercel 能力探针、导出源基线，并在目标平台导入对比。",
};

export default async function ConsolePage() {
  const requestHeaders = await headers();
  const identity = getRuntimeIdentity(requestHeaders);
  return <CapabilityConsole identity={identity} />;
}
