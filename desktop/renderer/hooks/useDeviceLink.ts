import { useEffect, useState } from "react";
import { DEVICE_USB_ID } from "../../shared/firmware/usbId";

/** How many ports with the device's USB id are plugged in; "unknown" until (or unless) the browser can say. */
export type DeviceLink = "none" | "one" | "several" | "unknown";

const isDevice = (port: SerialPort): boolean => {
  const info = port.getInfo();
  return info.usbVendorId === DEVICE_USB_ID.vendorId && info.usbProductId === DEVICE_USB_ID.productId;
};

/**
 * Watches for the device without opening a port or showing a chooser. getPorts() lists it before anyone has
 * picked it, because main's device permission handler (features/flash/serialPorts.ts) grants its USB id.
 */
export function useDeviceLink(): DeviceLink {
  const [link, setLink] = useState<DeviceLink>("unknown");
  useEffect(() => {
    const serial = "serial" in navigator ? navigator.serial : null;
    if (!serial) return;
    let alive = true;
    let latest = 0;
    const look = () => {
      const mine = ++latest;
      serial.getPorts().then(
        (ports) => {
          if (!alive || mine !== latest) return;
          const count = ports.filter(isDevice).length;
          setLink(count === 0 ? "none" : count === 1 ? "one" : "several");
        },
        (e: unknown) => {
          if (!alive || mine !== latest) return;
          console.warn("Listing serial ports failed:", e);
          setLink("unknown");
        },
      );
    };
    serial.addEventListener("connect", look);
    serial.addEventListener("disconnect", look);
    look();
    return () => {
      alive = false;
      serial.removeEventListener("connect", look);
      serial.removeEventListener("disconnect", look);
    };
  }, []);
  return link;
}
