"use client";

import { useContext } from "react";
import { FormDraftContext } from "@/components/providers/form-draft-provider";
import { Button } from "@/components/ui/button";

interface DraftCancelButtonProps {
  onCancel: () => void;
}

export function DraftCancelButton({ onCancel }: DraftCancelButtonProps) {
  const recovery = useContext(FormDraftContext);
  return (
    <Button onClick={recovery?.requestCancel ?? onCancel} type="button" variant="outline">
      Cancel
    </Button>
  );
}
