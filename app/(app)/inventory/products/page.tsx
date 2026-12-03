import { Suspense } from "react";
import { ProductsView } from "@/components/products-view";

export default function Page() {
  return <Suspense><ProductsView /></Suspense>;
}
