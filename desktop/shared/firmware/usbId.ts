// The Stopwatch as USB sees it: Espressif's built-in USB-JTAG/serial port (ARDUINO_USB_MODE=1 in
// firmware/platformio.ini). Observed with esptool `flash-id`: "USB 303a:1001" (TODO.md, 2026-12-11; firmware/docs/boards.md, both in the repository).
// Other Espressif boards share this id, so the page still checks the chip before writing.
// build/60-tea-pet-studio.rules repeats it for udev (tests/main/flashSerial.test.ts keeps them in step).
export const DEVICE_USB_ID = { vendorId: 0x303a, productId: 0x1001 } as const;
