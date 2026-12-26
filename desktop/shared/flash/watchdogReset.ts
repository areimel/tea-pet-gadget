// Restarts an ESP32-S3 left in its download mode, by arming the RTC watchdog. esptool-js has no
// such reset. Ported from esptool 5.4.0, esptool/targets/esp32s3.py (ESP32S3ROM.watchdog_reset,
// the register constants above it, and the force-download clear at the top of hard_reset), as
// installed by PlatformIO in packages/tool-esptoolpy. These registers exist on this chip only.

/** The chip whose registers these are. */
export const WATCHDOG_CHIP = "ESP32-S3";

const RTC_CNTL_BASE = 0x60008000;
const WDT_CONFIG0 = RTC_CNTL_BASE + 0x0098;
const WDT_CONFIG1 = RTC_CNTL_BASE + 0x009c;
const WDT_WPROTECT = RTC_CNTL_BASE + 0x00b0;
const WDT_WKEY = 0x50d83aa1;
const OPTION1 = 0x6000812c;
const FORCE_DOWNLOAD_BOOT_MASK = 0x1;
const WDT_TIMEOUT = 2000;
/** (1 << 31) | (5 << 28) | (1 << 8) | 2: enabled, stage 0 resets the system. */
const WDT_ENABLE = ((1 << 31) | (5 << 28) | (1 << 8) | 2) >>> 0;
const SETTLE_MS = 500;

export type WriteReg = (address: number, value: number, mask?: number) => Promise<void>;

/** True when the reset was sent. The port may vanish once the watchdog is armed; that is expected. */
export async function resetByWatchdog(writeReg: WriteReg, sleep: (ms: number) => Promise<void>): Promise<boolean> {
  try {
    await writeReg(OPTION1, 0, FORCE_DOWNLOAD_BOOT_MASK);
  } catch {
    // esptool carries on when this one fails.
  }
  try {
    await writeReg(WDT_WPROTECT, WDT_WKEY);
    await writeReg(WDT_CONFIG1, WDT_TIMEOUT);
  } catch {
    return false;
  }
  try {
    await writeReg(WDT_CONFIG0, WDT_ENABLE);
    await writeReg(WDT_WPROTECT, 0);
  } catch {
    // The chip is restarting and no longer answers.
  }
  await sleep(SETTLE_MS);
  return true;
}
