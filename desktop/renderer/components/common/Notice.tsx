import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils/cn";
import { Icon, type IconName } from "./Icon";

export type NoticeTone = "plain" | "danger" | "success";

const TONES: Record<NoticeTone, { icon: IconName; border: string; mark: string }> = {
  plain: { icon: "info", border: "border-bark", mark: "text-bark" },
  danger: { icon: "warning", border: "border-danger", mark: "text-danger" },
  success: { icon: "check", border: "border-success", mark: "text-success" },
};

export interface NoticeProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: NoticeTone;
  /** A bold first line. */
  title?: string;
  /** The message: text, or a list. */
  children: ReactNode;
  /** One button that answers the message, under it. */
  action?: ReactNode;
}

/**
 * A boxed message with an icon, for something that stays on the screen. It announces nothing by itself: pass
 * `role="status"` or `role="alert"` when it appears because of something that just happened.
 */
export function Notice({ tone = "plain", title, children, action, className, ...rest }: NoticeProps) {
  const t = TONES[tone];
  return (
    <div className={cn("flex items-start gap-3 border-3 bg-sand p-3 text-bark", t.border, className)} {...rest}>
      <span className={t.mark}><Icon name={t.icon} size={24} /></span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 wrap-anywhere">
        {title && <p className="font-extrabold">{title}</p>}
        <div className="self-stretch font-semibold">{children}</div>
        {action}
      </div>
    </div>
  );
}
