import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface BookingChangeTableProps {
  rows: [string, string, string][];
}

export function BookingChangeTable({ rows }: BookingChangeTableProps) {
  if (rows.length === 0) return null;
  return (
    <Table>
      <TableCaption className="sr-only">Changes to the saved booking</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Changed field</TableHead>
          <TableHead>Current</TableHead>
          <TableHead>Proposed</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([label, before, after]) => (
          <TableRow key={label}>
            <TableCell className="whitespace-normal text-muted-foreground">{label}</TableCell>
            <TableCell className="wrap-break-word whitespace-normal tabular-nums">
              {before}
            </TableCell>
            <TableCell className="wrap-break-word whitespace-normal font-medium tabular-nums">
              {after}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
