# About page: show device info

Approved by the owner 2026-12-18.

## Context

About shows six lines today: project, version, art credit, battery, WiFi and the last self-test event. The owner wants it to show memory fitted and used, the sensors, and other useful facts.

Owner's decisions:
- **Audience:** both curious owners and the developer. Plain facts first, then one diagnostics view.
- **Paging:** A = next, B = previous, as on Demo. The self-test moves to its own last view.
- **Sensors:** list them, and check that the motion sensor and clock chip answer. No sensor readings.

Constraints found:
- The round screen fits about nine text lines, and a 2x title of at most about 8 characters.
- The font has no `%` or `_`. Slot text is at most 20 characters.
- The PRD puts *using* the motion sensor and clock out of scope. A presence check is not use, but FR-47 must be revised.

## Design

Five theme screens, one `AboutPage`. A and B wrap. Long B returns to the menu from every view.

```
 ABOUT (1/5)         MEMORY (2/5)            HARDWARE (3/5)
 Tea Pet Gadget      (caption: USED)         CHIP   ESP32-S3
 v0.1.0-12-gabc      RAM   92K OF 341K       SPEED  240MHZ
 ART: CUP NOOBLE     PSRAM 0.2M OF 8.0M      SCREEN 466X466
 BATTERY 87          APP   1.3M OF 6.3M      TOUCH  CST820
 192.168.1.20        FLASH 16M FITTED        MOTION BMI270 OK
 A NEXT  B BACK                              CLOCK  RX8130 OK
                                             MIC    ES8311
 HEALTH (4/5)        SELF TEST (5/5)
 UPTIME  1D 04:12    A BEEP
 LOW RAM 240K        B BUZZ
 BLOCK   200K        HOLD A LIGHT
 STACK   5.1K        <last event>
 BATTERY 4.12V       2XB BACK
 RESET   POWER ON
```
(Values are examples, not measurements.)

- **Look:** keep the theme's font, ink and cream outline. Labels are right-aligned and values left-aligned on one shared axis, so rows scan like a spec plate. Every view has a small `n/5` footer. No new art. The theme owns all coordinates and labels; C++ supplies values only.
- **Battery line:** `CHARGING 87` while charging, otherwise `BATTERY 87`.
- **Sensor check:** runs once when About opens. Shows `BMI270 OK` or `NOT FOUND`. Touch and mic are listed, not checked, so they never say OK.
- **Self-test view:** A, long A and B behave as today, and a touch shows `TOUCH`. Double B goes to the previous view. Every other gesture still shows as the last event; button logs on serial are unchanged.
- Leaving the self-test stops the motor. Fast-changing values refresh once a second; fixed facts are read once on entry.

**Approaches considered**
1. *Separate theme screens with named slots* (chosen): matches "the theme owns layout" and needs no renderer change.
2. *One screen with generic line slots:* fewer slots, but labels and layout would move into C++.
3. *Scrolling list:* needs new renderer and input code for little gain.

## Amendment: global device layout (plan item 6.2a)

Work on the global layout (`2026-12-18-device-global-layout-design.md`) began on the base
branch at the same time. This design builds on it:
- This is plan item 6.2b, and the PRD revision is 1.4.
- The button labels and the notice say what A and B do, so the views carry no hint lines of
  their own. Views 1-4: A `NEXT`, B `PREV`, `HOLD B MENU`. Self-test: A `BEEP`, B `BUZZ`,
  with `HOLD A LIGHT` and `2X B BACK` in the two-line notice.
- Rows and the `n/5` position keep clear of the label band and the notice.
