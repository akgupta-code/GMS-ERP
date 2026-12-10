import { UserRoundIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarColorClass, avatarInitials } from "@/lib/profiles/avatar";

interface UserAvatarProps {
  /** The name the member is shown by. The initials and the colour both come from this text. */
  name: string;
  /** A signed picture link, or `null` to show the initials. */
  photoUrl: string | null;
  size?: "default" | "sm" | "lg";
}

/** A member's picture, or else their initials on a colour picked from their name, or an icon with no name. */
export function UserAvatar({ name, photoUrl, size }: UserAvatarProps) {
  return (
    <Avatar aria-hidden="true" size={size}>
      {photoUrl ? <AvatarImage alt="" src={photoUrl} /> : null}
      <AvatarFallback className={avatarColorClass(name)}>
        {avatarInitials(name) || <UserRoundIcon aria-hidden="true" />}
      </AvatarFallback>
    </Avatar>
  );
}
