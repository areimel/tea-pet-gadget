import { lazy } from "react";
import type { AppDefinition } from "../types";

export const device: AppDefinition = {
  id: "device",
  group: "gadget",
  name: "Device",
  icon: "usb",
  summary: "Install firmware on the Tea Pet Gadget over USB",
  component: lazy(() => import("./DeviceApp")),
};
