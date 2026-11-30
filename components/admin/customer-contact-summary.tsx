import { Badge } from "@/components/ui/badge";
import type { CustomerContact } from "@/lib/masters/customers";

interface CustomerContactSummaryProps {
  contacts?: CustomerContact[];
}

export function CustomerContactSummary({ contacts = [] }: CustomerContactSummaryProps) {
  if (contacts.length === 0) {
    return <span className="text-muted-foreground text-xs">No contacts added</span>;
  }
  return (
    <ul className="flex min-w-48 flex-col gap-2">
      {contacts.map((contact) => (
        <li className="flex flex-col gap-1" key={contact.id}>
          <div className="flex items-center gap-2">
            <span>{contact.name}</span>
            {!contact.isActive && <Badge variant="outline">Inactive</Badge>}
          </div>
          {contact.phones.length > 0 ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground text-xs">
              {contact.phones.map((phone) => (
                <li className="break-all" key={phone.id}>
                  {phone.number}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground text-xs">No phone numbers</span>
          )}
        </li>
      ))}
    </ul>
  );
}
