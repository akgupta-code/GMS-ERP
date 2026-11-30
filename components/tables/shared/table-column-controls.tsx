"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  Columns3Icon,
  GripVerticalIcon,
  RotateCcwIcon,
} from "lucide-react";
import { type PointerEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { useTableColumns } from "@/hooks/use-table-columns";
import type { TableColumn } from "@/types/table-columns";

interface TableColumnControlsProps {
  columnControlsTargetId?: string;
  label: string;
  layout: ReturnType<typeof useTableColumns>;
}

interface ColumnDragSession {
  columnId: string;
  height: number;
  offsetX: number;
  offsetY: number;
  placement: "before" | "after" | null;
  pointerId: number;
  targetId: string | null;
  width: number;
  x: number;
  y: number;
}

export function TableColumnControls({
  columnControlsTargetId,
  layout,
  label,
}: TableColumnControlsProps) {
  const [announcement, setAnnouncement] = useState("");
  const [open, setOpen] = useState(false);
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const [draftHidden, setDraftHidden] = useState<string[]>([]);
  const [dragSession, setDragSession] = useState<ColumnDragSession | null>(null);
  const dragSessionRef = useRef<ColumnDragSession | null>(null);
  const [toolbarTarget, setToolbarTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!columnControlsTargetId) return;
    setToolbarTarget(document.getElementById(columnControlsTargetId));
  }, [columnControlsTargetId]);
  const ordered = useMemo(
    () =>
      [...layout.ordered].sort(
        (left, right) => draftOrder.indexOf(left.id) - draftOrder.indexOf(right.id)
      ),
    [draftOrder, layout.ordered]
  );
  const visibleIds = useMemo(
    () =>
      new Set(layout.ordered.map((column) => column.id).filter((id) => !draftHidden.includes(id))),
    [draftHidden, layout.ordered]
  );
  const move = useCallback(
    (id: string, direction: -1 | 1) => {
      const current = ordered.filter((column) => !column.lock);
      const index = current.findIndex((column) => column.id === id);
      if (index < 0 || index + direction < 0 || index + direction >= current.length) return;
      [current[index], current[index + direction]] = [current[index + direction], current[index]];
      const movableIds = current.map((column) => column.id);
      let movableIndex = 0;
      const allIds = ordered.map((column) => column.id);
      for (let position = 0; position < allIds.length; position += 1) {
        if (!ordered[position].lock) {
          allIds[position] = movableIds[movableIndex];
          movableIndex += 1;
        }
      }
      setDraftOrder(allIds);
      setAnnouncement(
        `${current[index + direction].label} moved to position ${index + direction + 1}.`
      );
    },
    [ordered]
  );
  const moveTo = useCallback(
    (id: string, destinationId: string, placement: "before" | "after") => {
      const current = ordered.filter((column) => !column.lock);
      const sourceIndex = current.findIndex((column) => column.id === id);
      const targetIndex = current.findIndex((column) => column.id === destinationId);
      if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return;
      const [moving] = current.splice(sourceIndex, 1);
      const insertionIndex = current.findIndex((column) => column.id === destinationId);
      const finalIndex = insertionIndex + (placement === "after" ? 1 : 0);
      current.splice(finalIndex, 0, moving);
      const movableIds = current.map((column) => column.id);
      let movableIndex = 0;
      const allIds = ordered.map((column) => column.id);
      for (let position = 0; position < allIds.length; position += 1) {
        if (!ordered[position].lock) {
          allIds[position] = movableIds[movableIndex];
          movableIndex += 1;
        }
      }
      setDraftOrder(allIds);
      setAnnouncement(`${moving.label} moved to position ${finalIndex + 1}.`);
    },
    [ordered]
  );
  const handlePointerDown = useCallback((id: string, event: PointerEvent<HTMLButtonElement>) => {
    const row = event.currentTarget.closest<HTMLElement>("[data-column-id]");
    if (!row) return;
    event.preventDefault();
    const bounds = row.getBoundingClientRect();
    const session: ColumnDragSession = {
      columnId: id,
      height: bounds.height,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
      placement: null,
      pointerId: event.pointerId,
      targetId: null,
      width: bounds.width,
      x: event.clientX,
      y: event.clientY,
    };
    dragSessionRef.current = session;
    setDragSession(session);
    event.currentTarget.setPointerCapture(event.pointerId);
  }, []);
  const isDragging = dragSession !== null;
  useEffect(() => {
    if (!isDragging) return;
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      const { current } = dragSessionRef;
      if (!current || current.pointerId !== event.pointerId) return;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-column-id]");
      const destinationId = target?.dataset.columnId ?? null;
      const isValidTarget =
        target?.dataset.movable === "true" && destinationId !== current.columnId;
      let placement: ColumnDragSession["placement"] = null;
      if (isValidTarget && target) {
        const bounds = target.getBoundingClientRect();
        placement = event.clientY < bounds.top + bounds.height / 2 ? "before" : "after";
      }
      const next: ColumnDragSession = {
        ...current,
        placement,
        targetId: isValidTarget ? destinationId : null,
        x: event.clientX,
        y: event.clientY,
      };
      dragSessionRef.current = next;
      setDragSession(next);
    };
    const finishDrag = (event: globalThis.PointerEvent) => {
      const { current } = dragSessionRef;
      if (!current || current.pointerId !== event.pointerId) return;
      if (event.type === "pointerup" && current.targetId && current.placement) {
        moveTo(current.columnId, current.targetId, current.placement);
      }
      dragSessionRef.current = null;
      setDragSession(null);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [isDragging, moveTo]);
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setDraftOrder(layout.ordered.map((column) => column.id));
        setDraftHidden(
          layout.ordered
            .filter((column) => !layout.visibleIds.has(column.id))
            .map((column) => column.id)
        );
      }
      setOpen(nextOpen);
    },
    [layout.ordered, layout.visibleIds]
  );
  const toggleDraft = useCallback((id: string, checked: boolean) => {
    setDraftHidden((hidden) => (checked ? hidden.filter((item) => item !== id) : [...hidden, id]));
  }, []);
  const resetDraft = useCallback(() => {
    setDraftOrder([...layout.ordered].sort((a, b) => a.index - b.index).map((column) => column.id));
    setDraftHidden([...layout.defaultHiddenIds]);
  }, [layout.defaultHiddenIds, layout.ordered]);
  const saveDraft = useCallback(() => {
    layout.apply(draftHidden, draftOrder);
    setOpen(false);
  }, [draftHidden, draftOrder, layout]);
  const draggedColumn = dragSession
    ? layout.ordered.find((column) => column.id === dragSession.columnId)
    : undefined;
  const controls = (
    <div
      className={
        columnControlsTargetId
          ? "erp-desktop-only flex items-center justify-end gap-2"
          : "erp-desktop-only flex shrink-0 items-center justify-end gap-2 border-b p-2"
      }
    >
      {layout.error ? (
        <p className="text-destructive text-xs" role="status">
          {layout.error}
        </p>
      ) : null}
      <Popover onOpenChange={handleOpenChange} open={open}>
        <PopoverTrigger
          render={
            <Button
              aria-label={`Customize columns for ${label}`}
              size="sm"
              type="button"
              variant="outline"
            />
          }
        >
          <Columns3Icon data-icon="inline-start" />
          Columns
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
          <PopoverHeader>
            <PopoverTitle>Customize columns</PopoverTitle>
          </PopoverHeader>
          <FieldSet className="min-w-0 gap-2">
            <FieldLegend className="sr-only">Visible columns in display order</FieldLegend>
            <FieldGroup className="max-h-80 gap-1 overflow-y-auto">
              {ordered.map((column, index) => (
                <ColumnOption
                  checked={visibleIds.has(column.id)}
                  column={column}
                  dragging={dragSession?.columnId === column.id}
                  dropPlacement={dragSession?.targetId === column.id ? dragSession.placement : null}
                  first={ordered.slice(0, index).every((item) => item.lock) && !column.lock}
                  key={column.id}
                  last={ordered.slice(index + 1).every((item) => item.lock) && !column.lock}
                  lastVisible={
                    visibleIds.has(column.id) &&
                    ordered.filter((item) => visibleIds.has(item.id) && !item.lock).length <= 1
                  }
                  onMove={move}
                  onPointerDown={handlePointerDown}
                  onToggle={toggleDraft}
                />
              ))}
            </FieldGroup>
          </FieldSet>
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>
          <div className="flex items-center justify-between gap-2">
            <Button onClick={resetDraft} size="sm" type="button" variant="ghost">
              <RotateCcwIcon data-icon="inline-start" />
              Reset to default
            </Button>
            <Button onClick={saveDraft} size="sm" type="button">
              Save
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {dragSession
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[100] flex items-center gap-2 bg-popover text-popover-foreground text-xs leading-snug"
              style={{
                height: dragSession.height,
                left: dragSession.x - dragSession.offsetX,
                top: dragSession.y - dragSession.offsetY,
                width: dragSession.width,
              }}
            >
              <GripVerticalIcon className="size-4 shrink-0 text-muted-foreground" />
              <span
                className={
                  draggedColumn && visibleIds.has(draggedColumn.id)
                    ? "flex size-4 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-foreground"
                    : "size-4 shrink-0 rounded-sm border border-input"
                }
              >
                {draggedColumn && visibleIds.has(draggedColumn.id) ? (
                  <CheckIcon className="size-3" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1 truncate">{draggedColumn?.label}</span>
            </div>,
            document.body
          )
        : null}
    </div>
  );
  if (columnControlsTargetId) return toolbarTarget ? createPortal(controls, toolbarTarget) : null;
  return controls;
}

interface ColumnOptionProps {
  checked: boolean;
  column: TableColumn;
  dragging: boolean;
  dropPlacement: ColumnDragSession["placement"];
  first: boolean;
  last: boolean;
  lastVisible: boolean;
  onMove: (id: string, direction: -1 | 1) => void;
  onPointerDown: (id: string, event: PointerEvent<HTMLButtonElement>) => void;
  onToggle: (id: string, checked: boolean) => void;
}

function ColumnOption({
  checked,
  column,
  dragging,
  dropPlacement,
  first,
  last,
  lastVisible,
  onMove,
  onPointerDown,
  onToggle,
}: ColumnOptionProps) {
  const id = useId();
  const locked = Boolean(column.lock);
  const toggle = useCallback((value: boolean) => onToggle(column.id, value), [column.id, onToggle]);
  const moveEarlier = useCallback(() => onMove(column.id, -1), [column.id, onMove]);
  const moveLater = useCallback(() => onMove(column.id, 1), [column.id, onMove]);
  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => onPointerDown(column.id, event),
    [column.id, onPointerDown]
  );
  return (
    <div
      className="relative flex min-h-9 items-center gap-2 border-transparent border-y-2 bg-popover data-[drop-placement=before]:border-t-primary data-[drop-placement=after]:border-b-primary data-[dragging=true]:opacity-40"
      data-column-id={column.id}
      data-dragging={dragging}
      data-drop-placement={dropPlacement ?? undefined}
      data-movable={!locked}
    >
      {locked ? null : (
        <Button
          aria-label={`Drag ${column.label} to reorder`}
          className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <GripVerticalIcon className="size-4" />
        </Button>
      )}
      <Field
        className="min-w-0 flex-1"
        data-disabled={locked || lastVisible}
        orientation="horizontal"
      >
        <Checkbox
          checked={checked}
          disabled={locked || lastVisible}
          id={id}
          onCheckedChange={toggle}
        />
        <FieldLabel className="wrap-break-word min-w-0" htmlFor={id}>
          {column.label}
        </FieldLabel>
      </Field>
      {locked ? (
        <span className="w-16 shrink-0 text-right text-muted-foreground text-xs">Required</span>
      ) : (
        <div className="flex w-16 shrink-0 justify-end">
          <Button
            aria-label={`Move ${column.label} earlier`}
            disabled={first}
            onClick={moveEarlier}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowUpIcon />
          </Button>
          <Button
            aria-label={`Move ${column.label} later`}
            disabled={last}
            onClick={moveLater}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <ArrowDownIcon />
          </Button>
        </div>
      )}
    </div>
  );
}
