/**
 * The rows inside a Settings card: ruled apart, and from 760px window width a Field puts its label and hint on
 * the left and its control at the right edge, unless it is `stacked`. Also shown in the styleguide's Field entry.
 */
export const SETTINGS_ROWS = [
  "flex flex-col [&>*]:py-4 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 [&>*+*]:border-t-2 [&>*+*]:border-sand",
  "[&_.field-control]:flex-wrap [&_.field-control]:items-start",
  "min-[760px]:[&_.field:not(.field-stacked)]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:[&_.field:not(.field-stacked)]:grid-rows-[auto_1fr]",
  "min-[760px]:[&_.field:not(.field-stacked)]:gap-x-6 min-[760px]:[&_.field:not(.field-stacked)>*]:col-start-1",
  "min-[760px]:[&_.field:not(.field-stacked)>.field-control]:col-start-2 min-[760px]:[&_.field:not(.field-stacked)>.field-control]:row-start-1",
  "min-[760px]:[&_.field:not(.field-stacked)>.field-control]:row-span-2 min-[760px]:[&_.field:not(.field-stacked)>.field-control]:justify-end",
].join(" ");
