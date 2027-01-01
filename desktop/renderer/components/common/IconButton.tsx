import type { ComponentProps } from "react";
import { cn } from "../../utils/cn";
import { Button } from "../ui/button";
import { Icon, type IconName } from "./Icon";

interface Props extends ComponentProps<"button"> {
  icon: IconName;
  label: string;
  active?: boolean;
  /** 36 square, or 44 for navigation. */
  size?: "sm" | "lg";
}

export function IconButton({ icon, label, active, size = "sm", className, ...rest }: Props) {
  return (
    <Button
      variant="ghost" size={size === "lg" ? "icon-lg" : "icon"} title={label} aria-label={label}
      // `icon-btn` and `is-active` are hooks for the shell's style sheet.
      className={cn("icon-btn", active && "is-active bg-amber-selected text-ink", className)} {...rest}
    >
      <Icon name={icon} />
    </Button>
  );
}
