"use client";

import { ArrowRightIcon, SearchIcon } from "lucide-react";
import { type ChangeEvent, type FormEvent, useCallback, useRef, useState } from "react";
import { SearchHelpButton } from "@/components/tables/shared/search-help-button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import type { SearchHelpEntry } from "@/constants/search-help";

interface RecordSearchFormProps {
  /** The `?` entry; omitted where the module has no help. */
  help?: SearchHelpEntry;
  /** The module's name, used for the input's label and placeholder. */
  label: string;
  onSearch: (value: string) => void;
  /** The search the table shows; the draft follows it when it changes outside the form. */
  value: string;
}

/** The record tables' search box: it holds a draft and searches only on submit. */
export function RecordSearchForm({ help, label, onSearch, value }: RecordSearchFormProps) {
  const [draft, setDraft] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  // A submitted search or an outside reset (clear all, a filter reset, another table) moves the
  // committed value; the draft follows it during render, without an effect.
  if (value !== shownValue) {
    setShownValue(value);
    setDraft(value);
  }

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const next = event.target.value;
      setDraft(next);
      if (next === "" && value !== "") {
        onSearch("");
      }
    },
    [onSearch, value]
  );

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (draft.trim() === value.trim()) {
        return;
      }
      // On touch devices the on-screen keyboard would cover the results the search just revealed.
      if (window.matchMedia("(pointer: coarse)").matches) {
        inputRef.current?.blur();
      }
      onSearch(draft);
    },
    [draft, onSearch, value]
  );

  // The submit only appears while the draft holds a search the table has not run yet, so the idle
  // input keeps the addon's muted look instead of showing a disabled block.
  const search = draft.trim();
  const showSubmit = search !== "" && search !== value.trim();

  return (
    <search className="block w-full min-w-0 sm:w-80">
      <form onSubmit={handleSubmit}>
        <InputGroup className="erp-record-search max-md:pl-[5px]">
          <InputGroupAddon className="hidden md:flex">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-label={`Search ${label.toLowerCase()}`}
            enterKeyHint="search"
            onChange={handleChange}
            placeholder={`Search ${label.toLowerCase()}…`}
            ref={inputRef}
            value={draft}
          />
          {showSubmit ? (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                aria-label="Search"
                className="p-0 md:px-2"
                type="submit"
                variant="default"
              >
                <ArrowRightIcon className="md:hidden" />
                <span className="hidden md:inline">Search</span>
              </InputGroupButton>
            </InputGroupAddon>
          ) : null}
          {help === undefined || draft !== "" ? null : <SearchHelpButton entry={help} />}
        </InputGroup>
      </form>
    </search>
  );
}
