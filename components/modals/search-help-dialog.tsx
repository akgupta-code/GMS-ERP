"use client";

import {
  BackDismissibleDialog,
  BackDismissibleDialogContent,
} from "@/components/modals/shared/back-dismissible-dialog";
import { useRole } from "@/components/providers/role-provider";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SearchHelpEntry } from "@/constants/search-help";

interface SearchHelpDialogProps {
  entry: SearchHelpEntry;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

/** What a module's search matches and the rules every search follows. */
export function SearchHelpDialog({ entry, onOpenChange, open }: SearchHelpDialogProps) {
  const { role } = useRole();
  const fields = entry.fields.filter((field) => role === "admin" || !field.adminOnly);
  return (
    <BackDismissibleDialog onOpenChange={onOpenChange} open={open}>
      <BackDismissibleDialogContent className="erp-mobile-overlay max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Search {entry.label}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Matching fields</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
              {fields.map((field) => (
                <li key={field.label}>{field.label}</li>
              ))}
            </ul>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-medium">Rules</h3>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {entry.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </section>
        </div>
      </BackDismissibleDialogContent>
    </BackDismissibleDialog>
  );
}
