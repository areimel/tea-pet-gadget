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
    "tea_temp",    # e.g. 95C
    "tea_steeps",  # e.g. 7 STEEPS
    "tea_index",   # e.g. 2/6
    "steep",       # e.g. STEEP 2/6
    "time_left",   # e.g. 0:25
    "next_time",   # next steep's duration, e.g. 0:30
    "status",      # page status: PAUSED, the last self-test event
    "anim_name",   # animation shown on the Demo page
    "anim_index",  # e.g. 3/7
    "project",     # project name
    "version",     # firmware version
    "battery",     # e.g. BATTERY 87
    "wifi",        # WiFi state or IP address
    "mute",        # MUTED while sound is off, else empty
    "about_index",  # position in the About views, e.g. 2/5
    "ram",          # internal memory, e.g. 92K OF 341K
    "psram",        # extra memory, e.g. 0.2M OF 8.0M
    "app",          # firmware size of its flash partition, e.g. 1.3M OF 6.2M
    "flash",        # fitted flash, e.g. 16M FITTED
    "chip",         # chip and speed, e.g. ESP32-S3 240MHZ
    "screen",       # e.g. 466X466
    "touch",        # touch chip (listed, not checked), e.g. CST820
    "motion",       # motion sensor and whether it answers: BMI270 OK or NOT FOUND
    "clock",        # clock chip and whether it answers: RX8130 OK or NOT FOUND
    "microphone",   # microphone codec (listed, not checked), e.g. ES8311
    "uptime",       # e.g. 4:12:09 or 1D 04:12
    "ram_low",      # least free internal memory since boot, e.g. 240K
    "ram_block",    # largest free block, e.g. 200K
    "stack",        # least free stack of the main loop, e.g. 5.1K
    "volts",        # battery voltage, e.g. 4.12V
    "reset",        # why it last started, e.g. POWER ON
    "update_hint",  # Start Menu: UPDATE V0.1.1 when a newer release is known, else empty
    "update_new",   # About update view: NEW V0.1.1 when a newer release is known, else empty
    "update_status",  # About update view: CHECKING, UP TO DATE, NO WIFI, ...
    "progress",     # firmware transfer, e.g. 0.6M OF 1.3M
    "website",      # About website view: the address the QR code encodes (constant text)
]

# What a button element may send with `action`.
ACTIONS = ["open_timer", "open_demo", "open_about", "back"]

MAX_SLOT_CHARS = 20   # longest text a slot may supply; `chars` on a bound text is 1..this
MAX_ELEMENTS = 16     # per screen
MAX_LABEL_CHARS = 7   # longest curved button label a page supplies; `layout.buttons.chars` is this or more
MAX_NOTICE_CHARS = 25  # longest notice line; `layout.notice.chars` is this or more
NOTICE_LINES = 2      # the notice at the bottom has two centred lines
