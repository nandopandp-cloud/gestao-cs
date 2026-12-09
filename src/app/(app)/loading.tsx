import { ViewTransition } from "react";
import { RouteLoading } from "@/components/client/route-loading";

export default function Loading() {
  return (
    <ViewTransition exit="skeleton-exit" default="none">
      <RouteLoading />
    </ViewTransition>
  );
}
