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
    "about",         # device facts and the hardware self-test
    "updating",      # firmware transfer in progress (OTA)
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
]

# What a button element may send with `action`.
ACTIONS = ["open_timer", "open_demo", "open_about", "back"]

MAX_SLOT_CHARS = 20   # longest text a slot may supply; `chars` on a bound text is 1..this
MAX_ELEMENTS = 16     # per screen
MAX_LABEL_CHARS = 7   # longest curved button label a page supplies; `layout.buttons.chars` is this or more
MAX_NOTICE_CHARS = 12  # longest notice line; `layout.notice.chars` is this or more
NOTICE_LINES = 2      # the notice at the bottom has two centred lines
