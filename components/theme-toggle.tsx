"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const themeOptions = [
  { icon: MonitorIcon, label: "Device", value: "system" },
  { icon: SunIcon, label: "Light", value: "light" },
  { icon: MoonIcon, label: "Dark", value: "dark" },
] as const;

const subscribeToNothing = () => () => undefined;
const getMountedSnapshot = (): boolean => true;
const getServerMountedSnapshot = (): boolean => false;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isMounted = useSyncExternalStore(
    subscribeToNothing,
    getMountedSnapshot,
    getServerMountedSnapshot
  );
  const currentOption = themeOptions.find((option) => option.value === theme) ?? themeOptions[0];
  const CurrentIcon = currentOption.icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={isMounted ? `Theme: ${currentOption.label}` : "Theme"}
            size="icon"
            title="Appearance"
            variant="ghost"
          />
        }
      >
        {isMounted ? (
          <CurrentIcon aria-hidden="true" />
        ) : (
          <span aria-hidden="true" className="size-4" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="theme-menu w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            aria-label="Appearance"
            onValueChange={setTheme}
            value={theme ?? "system"}
          >
            {themeOptions.map((option) => (
              <DropdownMenuRadioItem closeOnClick key={option.value} value={option.value}>
                <option.icon aria-hidden="true" />
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
