"use client";

import { type ComponentProps, useContext } from "react";
import { FormDraftContext } from "@/components/providers/form-draft-provider";

interface RecoverableFormProps extends ComponentProps<"form"> {}

export function RecoverableForm({ children, ...props }: RecoverableFormProps) {
  const recovery = useContext(FormDraftContext);
  return (
    <>
      {recovery?.messages}
      {recovery?.interruption ?? <form {...props}>{children}</form>}
    </>
  );
}
