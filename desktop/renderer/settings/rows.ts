/**
 * The rows inside a Settings card: ruled apart, and from 760px window width a Field puts its label and hint on
 * the left and its control on the right. Also shown in the styleguide's Field entry.
 */
export const SETTINGS_ROWS = [
  "flex flex-col [&>*]:py-4 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 [&>*+*]:border-t-2 [&>*+*]:border-sand",
  "[&_.field-control]:flex-wrap [&_.field-control]:items-start",
  "min-[760px]:[&_.field]:grid-cols-[13rem_minmax(0,1fr)] min-[760px]:[&_.field]:grid-rows-[auto_1fr] min-[760px]:[&_.field]:gap-x-6",
  "min-[760px]:[&_.field-label]:col-start-1 min-[760px]:[&_.field-hint]:col-start-1",
  "min-[760px]:[&_.field-control]:col-start-2 min-[760px]:[&_.field-control]:row-start-1 min-[760px]:[&_.field-control]:row-span-2",
].join(" ");
