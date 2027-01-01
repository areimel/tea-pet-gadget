import type { ComponentProps } from "react";
import { Button as UiButton } from "../ui/button";
import { Icon, type IconName } from "./Icon";

/** "quiet" is the sand button; "dark" is bark with cream words; "ghost" has no fill until pointed at. */
export type ButtonVariant = "primary" | "quiet" | "dark" | "ghost" | "link" | "danger";
/** 36, 40 or 44 high. A large primary button is set in the display face. */
export type ButtonSize = "sm" | "md" | "lg";

interface Props extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
}

export function Button({ variant = "primary", size = "sm", icon, className, children, ...rest }: Props) {
  return (
    // `btn` and `btn-<variant>` carry no style of their own: screens and tests find buttons by them.
    <UiButton
      variant={variant === "quiet" ? "secondary" : variant} size={variant === "link" ? "inline" : size}
      className={["btn", `btn-${variant}`, className].filter(Boolean).join(" ")} {...rest}
    >
      {icon && <Icon name={icon} size={12} />}
      {children}
    </UiButton>
  );
}
