"use client";

import { ArrowRightIcon, SearchIcon } from "lucide-react";
import { type ChangeEvent, type KeyboardEvent, useCallback, useRef, useState } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

interface OptionSearchInputProps {
  /** The option list's name: the input's accessible name and placeholder. */
  label: string;
  /** Runs the search for the draft, trimmed; an empty string runs the empty search. */
  onSearch: (value: string) => void;
  /** The committed search the list shows; the draft follows it when it changes outside. */
  value: string;
}

/**
 * The record tables' search box for an option popover: it holds a draft and searches on Enter or
 * the submit button, and clearing the draft runs the empty search. It is not a form, because the
 * popovers sit inside record forms: Enter is handled here and the submit is a plain button.
 */
export function OptionSearchInput({ label, onSearch, value }: OptionSearchInputProps) {
  const [draft, setDraft] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  // A submitted search or an outside reset moves the committed value; the draft follows it during
  // render, without an effect.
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

  const runSearch = useCallback(() => {
    if (draft.trim() === value.trim()) {
      return;
    }
    // On touch devices the on-screen keyboard would cover the results the search just revealed.
    if (window.matchMedia("(pointer: coarse)").matches) {
      inputRef.current?.blur();
    }
    onSearch(draft.trim());
  }, [draft, onSearch, value]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        // Enter searches here and never submits the record form the popover belongs to.
        event.preventDefault();
        runSearch();
      }
    },
    [runSearch]
  );

  // The submit only appears while the draft holds a search the list has not run yet.
  const search = draft.trim();
  const showSubmit = search !== "" && search !== value.trim();

  return (
    <search className="block w-full min-w-0">
      <InputGroup className="erp-record-search max-md:pl-[5px]">
        <InputGroupAddon className="hidden md:flex">
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          aria-label={`Search ${label.toLowerCase()}`}
          autoComplete="off"
          enterKeyHint="search"
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={`Search ${label.toLowerCase()}…`}
          ref={inputRef}
          spellCheck={false}
          value={draft}
        />
        {showSubmit ? (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label="Search"
              className="p-0 md:px-2"
              onClick={runSearch}
              variant="default"
            >
              <ArrowRightIcon className="md:hidden" />
              <span className="hidden md:inline">Search</span>
            </InputGroupButton>
          </InputGroupAddon>
        ) : null}
      </InputGroup>
    </search>
  );
}
