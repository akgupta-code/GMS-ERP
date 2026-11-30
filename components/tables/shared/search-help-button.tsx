"use client";

import { CircleHelpIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { SearchHelpDialog } from "@/components/modals/search-help-dialog";
import { InputGroupAddon, InputGroupButton } from "@/components/ui/input-group";
import type { SearchHelpEntry } from "@/constants/search-help";

interface SearchHelpButtonProps {
  entry: SearchHelpEntry;
}

/** The `?` at the end of a search box, opening what that module's search covers. */
export function SearchHelpButton({ entry }: SearchHelpButtonProps) {
  const [open, setOpen] = useState(false);
  const openHelp = useCallback(() => setOpen(true), []);
  const changeOpen = useCallback((next: boolean) => setOpen(next), []);
  return (
    <>
      <InputGroupAddon align="inline-end" className="hidden md:flex">
        <InputGroupButton
          aria-label="Search help"
          onClick={openHelp}
          size="icon-xs"
          variant="ghost"
        >
          <CircleHelpIcon />
        </InputGroupButton>
      </InputGroupAddon>
      <SearchHelpDialog entry={entry} onOpenChange={changeOpen} open={open} />
    </>
  );
}
