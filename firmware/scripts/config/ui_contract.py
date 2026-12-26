"""What the firmware expects of every UI theme: the screens it shows, the value slots
its pages fill in, and the actions a button can send. Order is the numbering: these
lists are emitted as the enums Ui::Screen, Ui::Slot and Ui::Action, so the firmware and
the theme validation share one list. Append to add; a new entry needs a theme update
(screens) or a page that supplies it (slots, actions)."""

# Every theme must define each of these under `screens`.
SCREENS = [
    "menu",          # Start Menu: Timer, Demo, About
    "timer_home",    # pet and the selected tea, before a session
    "tea_picker",    # one tea per view
    "steeping",      # countdown running or paused
    "steep_done",    # the alert, until dismissed
    "between",       # waiting to start the next steep
    "session_done",  # after the last steep
    "demo",          # animation browser
    "about",         # project, version, battery and WiFi; first of the About views
    "updating",      # firmware transfer in progress (OTA)
    "about_memory",  # About: memory used and fitted
    "about_parts",   # About: chip, screen and sensors
    "about_health",  # About: diagnostics
    "about_test",    # About: the hardware self-test
    "about_update",  # About: the installed and the newest release; third of the About views
    "about_website",  # About: the QR code of the website; second of the About views
]

# Text a page supplies at run time; a text element names one with `bind`.
SLOTS = [
    "pet_name",    # active pet's name
    "tea_name",    # selected (or browsed) tea
    "tea_temp",
    "tea_steeps",
    "tea_index",
    "steep",
    "time_left",
    "next_time",   # next steep's duration
    "status",      # page status: PAUSED, the last self-test event
    "anim_name",   # animation shown on the Demo page
    "anim_index",
    "project",     # project name
    "version",     # firmware version
    "battery",
    "wifi",        # WiFi state or IP address
    "mute",        # MUTED while sound is off, else empty
    "about_index",  # position in the About views
    "ram",          # internal memory
    "psram",        # extra memory
    "app",          # firmware size of its flash partition
    "flash",        # fitted flash
    "chip",         # chip and speed
    "screen",
    "touch",        # touch chip (listed, not checked)
    "motion",       # motion sensor and whether it answers: BMI270 OK or NOT FOUND
    "clock",        # clock chip and whether it answers: RX8130 OK or NOT FOUND
    "microphone",   # microphone codec (listed, not checked)
    "uptime",
    "ram_low",      # least free internal memory since boot
    "ram_block",    # largest free block
    "stack",        # least free stack of the main loop
    "volts",        # battery voltage
    "reset",        # why it last started
    "update_hint",  # Start Menu: UPDATE V0.1.1 when a newer release is known, else empty
    "update_new",   # About update view: NEW V0.1.1 when a newer release is known, else empty
    "update_status",  # About update view: CHECKING, UP TO DATE, NO WIFI, ...
    "progress",     # firmware transfer
    "website",      # About website view: the address the QR code encodes (constant text)
]

# A realistic text for every slot, for editors that preview a screen without the device.
SLOT_EXAMPLES = {
    "pet_name": "Sprout", "tea_name": "Oolong", "tea_temp": "95C", "tea_steeps": "7 STEEPS",
    "tea_index": "2/6", "steep": "STEEP 2/6", "time_left": "0:25", "next_time": "0:30",
    "status": "PAUSED", "anim_name": "IDLE", "anim_index": "3/7", "project": "Tea Pet Gadget",
    "version": "v0.1.0", "battery": "BATTERY 87", "wifi": "192.168.1.42", "mute": "MUTED",
    "about_index": "2/7", "ram": "92K OF 341K", "psram": "0.2M OF 8.0M", "app": "1.3M OF 6.2M",
    "flash": "16M FITTED", "chip": "ESP32-S3 240MHZ", "screen": "466X466", "touch": "CST820",
    "motion": "BMI270 OK", "clock": "RX8130 OK", "microphone": "ES8311", "uptime": "1D 04:12",
    "ram_low": "240K", "ram_block": "200K", "stack": "5.1K", "volts": "4.12V", "reset": "POWER ON",
    "update_hint": "UPDATE V0.1.1", "update_new": "NEW V0.1.1", "update_status": "UP TO DATE",
    "progress": "0.6M OF 1.3M", "website": "https://example.com",
}

# What a button element may send with `action`.
ACTIONS = ["open_timer", "open_demo", "open_about", "back"]

MAX_SLOT_CHARS = 20   # longest text a slot may supply; `chars` on a bound text is 1..this
MAX_ELEMENTS = 16     # per screen
MAX_LABEL_CHARS = 7   # longest curved button label a page supplies; `layout.buttons.chars` is this or more
MAX_NOTICE_CHARS = 25  # longest notice line; `layout.notice.chars` is this or more
NOTICE_LINES = 2      # the notice at the bottom has two centred lines
