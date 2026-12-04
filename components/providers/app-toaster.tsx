"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  toast,
  useToastManager,
} from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * The app's toaster. It mounts the shadcn toast parts with one difference: the swipe-to-dismiss
 * direction follows the breakpoint, because mobile toasts stack from the top and dismiss upward.
 * Placement, sizes and colours are in app/globals.css (the "Toasts" section).
 */
export function AppToaster({ children }: { children: ReactNode }) {
  return (
    <ToastProvider toastManager={toast}>
      {children}
      <ToastPortal>
        <ToastViewport>
          <ToastList />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  );
}

function ToastList() {
  const isMobile = useIsMobile();
  const { toasts } = useToastManager();

  return toasts.map((toastItem) => (
    <Toast
      key={toastItem.id}
      swipeDirection={isMobile ? "up" : ["down", "right"]}
      toast={toastItem}
    >
      <ToastContent>
        <ToastIcon type={toastItem.type} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <ToastTitle />
          <ToastDescription />
        </div>
        <ToastAction />
        <ToastClose />
      </ToastContent>
    </Toast>
  ));
}

function ToastIcon({ type }: { type: string | undefined }) {
  let icon: ReactNode = null;

  if (type === "success") {
    icon = <CircleCheckIcon aria-hidden="true" />;
  }
  if (type === "info") {
    icon = <InfoIcon aria-hidden="true" />;
  }
  if (type === "warning") {
    icon = <TriangleAlertIcon aria-hidden="true" />;
  }
  if (type === "error") {
    icon = <OctagonXIcon aria-hidden="true" className="text-destructive" />;
  }
  if (type === "loading") {
    icon = <Loader2Icon aria-hidden="true" className="animate-spin" />;
  }

  if (!icon) {
    return null;
  }

  return (
    <span
      className="shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none"
      data-slot="toast-icon"
    >
      {icon}
    </span>
  );
}
