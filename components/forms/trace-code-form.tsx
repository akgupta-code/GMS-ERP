"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, type FormEvent, useCallback, useId, useState } from "react";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { resolveTraceCode } from "@/lib/trace/open-by-code";

/** Opens any traceable code in the trace: Enter navigates to its address, and an unknown form shows the error inline. */
export function TraceCodeForm() {
  const router = useRouter();
  const errorId = useId();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDraft(event.target.value);
    setError(null);
  }, []);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const resolved = resolveTraceCode(draft);
      if (!resolved.ok) {
        setError(resolved.message);
        return;
      }
      setDraft("");
      setError(null);
      router.push(resolved.href, { scroll: false });
    },
    [draft, router]
  );

  return (
    <form className="min-w-0 shrink-0" noValidate onSubmit={submit}>
      <Field data-invalid={error !== null}>
        <Input
          aria-describedby={error === null ? undefined : errorId}
          aria-invalid={error !== null}
          aria-label="Open by code"
          autoComplete="off"
          className="h-8 w-44 text-xs max-md:h-11 max-md:text-sm md:w-48"
          onChange={change}
          placeholder="Open by code…"
          spellCheck={false}
          value={draft}
        />
        {error === null ? null : <FieldError id={errorId}>{error}</FieldError>}
      </Field>
    </form>
  );
}
