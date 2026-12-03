import { Suspense } from "react";
import { ExpiryView } from "@/components/expiry-view";

export default function Page() {
  return <Suspense><ExpiryView /></Suspense>;
}
