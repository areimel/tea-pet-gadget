/** Holds every fact the virtual gadget mirrors to the C++ and YAML it comes from. */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { gadgetHints, NOTICE_CHARS, NOTICE_LINES } from "../../shared/gadget/hints";
import { ALERT_PLAY_MS, ALMOST_READY_MS, newGadget, type GadgetState, type SessionState } from "../../shared/gadget/state";
import { gadgetView, petStateOf } from "../../shared/gadget/view";
import { body, firmware, snake, teas, T } from "./helpers";

const SESSIONS: Record<string, SessionState> = {
  Idle: "idle", Steeping: "steeping", Paused: "paused", SteepDone: "steepDone", Between: "between", Done: "done",
};
const timerPage = firmware("src/screens/TimerPage.cpp");
const pickerPage = firmware("src/screens/TeaPickerPage.cpp");
const contract = firmware("scripts/config/ui_contract.py");
const at = (session: SessionState, page: "timer" | "picker" = "timer"): GadgetState => ({ ...newGadget(0), session, page });

/** The words each `case SessionState::X` of TimerPage::hints() sets. */
function timerWords(state: string): Record<string, string> {
  const source = body(timerPage, "ButtonHints TimerPage::hints() const {");
  const [cases, after = ""] = source.split(/\n  \}\n/);
  const out: Record<string, string> = {};
  const assign = (text: string) => {
    for (const [, key, value] of text.matchAll(/h\.([ab]\.\w+) = ([^;]+);/g)) {
      const words = [...value!.matchAll(/"([^"]*)"/g)].map((m) => m[1]!);
      const paused = value!.includes("SessionState::Paused ?");
      out[key!] = words.length === 1 ? words[0]! : words[paused && state === "Paused" ? 0 : 1]!;
    }
  };
  const blocks = cases!.split(/(?=(?:\n\s*case SessionState::\w+:)+)/);
  let labels: string[] = [];
  for (const block of blocks) {
    labels.push(...[...block.matchAll(/case SessionState::(\w+):/g)].map((m) => m[1]!));
    if (!block.includes("=")) continue;
    if (labels.includes(state)) {
      assign(block);
      if (!block.includes("return h;")) assign(after);
      return out;
    }
    labels = [];
  }
  throw new Error(`TimerPage::hints() has no case for ${state}`);
}

/** App::hints() and buttonhints::noticeLines applied to a page's words. */
function composed(words: Record<string, string>) {
  const app = body(firmware("src/App.cpp"), "ButtonHints App::hints() const {");
  const all: Record<string, string> = {
    "b.hold": /h\.b\.hold = "([^"]+)"/.exec(app)![1]!, both: /h\.both = "([^"]+)"/.exec(app)![1]!, ...words,
  };
  const hintsH = firmware("lib/ui/src/ButtonHints.h");
  const notice = [...hintsH.matchAll(/detail::add\(out, count, "([^"]+)", h\.([\w.]+)\);/g)]
    .flatMap(([, prefix, key]) => (all[key!] ? [`${prefix}${all[key!]}`.slice(0, NOTICE_CHARS)] : []));
  return { a: all["a.click"] ?? "", b: all["b.click"] ?? "", notice: notice.slice(0, NOTICE_LINES) };
}

describe("the words by the buttons", () => {
  it("are TimerPage's in every state", () => {
    for (const [cpp, session] of Object.entries(SESSIONS)) expect(gadgetHints(at(session)), cpp).toEqual(composed(timerWords(cpp)));
  });
  it("are TeaPickerPage's in the picker", () => {
    const source = body(pickerPage, "ButtonHints TeaPickerPage::hints() const {");
    const words = Object.fromEntries([...source.matchAll(/h\.([ab]\.\w+) = "([^"]+)"/g)].map((m) => [m[1]!, m[2]!]));
    expect(gadgetHints(at("idle", "picker"))).toEqual(composed(words));
  });
  it("keep the contract's notice limits", () => {
    expect(NOTICE_LINES).toBe(Number(/^NOTICE_LINES = (\d+)/m.exec(contract)![1]));
    expect(NOTICE_CHARS).toBe(Number(/^MAX_NOTICE_CHARS = (\d+)/m.exec(contract)![1]));
  });
});

describe("screens, slots and the pet", () => {
  it("maps each session state to TimerPage's screen", () => {
    const source = body(timerPage, "Ui::Screen TimerPage::screen() const {");
    const screens = /^SCREENS = \[([\s\S]*?)^\]/m.exec(contract)![1]!;
    let labels: string[] = [];
    const seen: string[] = [];
    for (const [, label, screen] of source.matchAll(/case SessionState::(\w+):|return Ui::Screen::(\w+);/g)) {
      if (label) labels.push(label);
      else {
        for (const cpp of labels.length ? labels : ["Idle"]) {
          seen.push(cpp);
          expect(gadgetView(at(SESSIONS[cpp]!), teas, 0, "P")!.screen, cpp).toBe(snake(screen!));
          expect(screens).toContain(`"${snake(screen!)}"`);
        }
        labels = [];
      }
    }
    expect(seen.sort()).toEqual(Object.keys(SESSIONS).sort());
    expect(pickerPage + firmware("src/screens/TeaPickerPage.h")).toContain("Ui::Screen::TeaPicker");
    expect(gadgetView(at("idle", "picker"), teas, 0, "P")!.screen).toBe("tea_picker");
  });
  it("fills exactly the slots each page fills", () => {
    const slots = (source: string) => [...source.matchAll(/isSlot\(slot, Ui::Slot::(\w+)\)/g)].map((m) => snake(m[1]!)).sort();
    expect(Object.keys(gadgetView(at("idle"), teas, 0, "P")!.slots).sort()).toEqual(slots(timerPage));
    expect(Object.keys(gadgetView(at("idle", "picker"), teas, 0, "P")!.slots).sort()).toEqual(slots(pickerPage));
  });
  it("maps the session to the pet state as petstate::of", () => {
    const source = firmware("lib/pet/src/PetState.h");
    const of = body(source, "inline PetState of(");
    const names = Object.fromEntries([...source.matchAll(/case PetState::(\w+): return "(\w+)";/g)].map((m) => [m[1]!, m[2]!]));
    for (const [cpp, session] of Object.entries(SESSIONS)) {
      const line = new RegExp(`case SessionState::${cpp}: return (.+);`).exec(of)?.[1] ?? /default: return (.+);/.exec(of)![1]!;
      const states = [...line.matchAll(/PetState::(\w+)/g)].map((m) => names[m[1]!]!);
      for (const flag of [true, false]) {
        const want = states.length === 1 ? states[0] : states[flag ? 0 : 1];
        const got = line.startsWith("asleep") ? petStateOf(session, false, flag) : petStateOf(session, flag, false);
        expect(got, `${cpp} ${flag}`).toBe(want);
      }
    }
  });
});

describe("timings", () => {
  it("has the firmware's nearly-ready time", () => {
    expect(ALMOST_READY_MS).toBe(Number(/kAlmostReadyMs = (\d+);/.exec(firmware("lib/timer/src/Session.h"))![1]));
  });
  it("has the length of one play of the alert", () => {
    const jingles = firmware("lib/alert/src/Jingles.h");
    const total = (name: string) => {
      const steps = new RegExp(`Step ${name}\\[\\] = \\{([\\s\\S]*?)\\};`).exec(jingles)![1]!;
      return [...steps.matchAll(/\{\w+, (\d+)\}/g)].reduce((sum, m) => sum + Number(m[1]), 0);
    };
    expect(ALERT_PLAY_MS).toBe(Math.max(total("TEA_READY"), total("BUZZ")));
  });
  it("takes the other timings from config.yaml", () => {
    const c = parse(firmware("config.yaml"));
    expect(T).toEqual({
      doubleClickMs: c.gestures.double_click_ms, longPressMs: c.gestures.long_press_ms,
      alertRepeatMs: c.alert.repeat_s * 1000, alertPlays: c.alert.plays, idleTimeoutMs: c.idle.timeout_s * 1000,
      brightness: c.display.brightness, dimBrightness: c.idle.dim_brightness,
    });
  });
  it("has a double click on A only, as main.cpp sets the buttons up", () => {
    expect(firmware("src/main.cpp")).toContain("setAssigned(i == 0, true)");
  });
});

/** File to what to re-check in shared/gadget when it changes. */
const MIRRORED: Record<string, [check: string, sha: string]> = {
  "lib/timer/src/Session.h": ["the transitions and the nearly-ready rule (state.ts)", "799c1542584f6f3c4b0b256d948a76b951e7edaf1d74d7c6f2481fed016280c1"],
  "src/screens/TimerPage.cpp": ["buttons, screens, slots, hints and busy() (state.ts, view.ts, hints.ts)", "b38497324dfe4fb87d770bb666a507c83d676b1085ac587a9adc9bd6fe93d116"],
  "src/screens/TeaPickerPage.cpp": ["the picker (state.ts, view.ts, hints.ts)", "b9f3458a0741e31be67a69d9ec274cc8330e1b99dc68aba9954f4e019259219e"],
  "src/App.cpp": ["idle, wake, A+B, Back and default hint words (events.ts, hints.ts)", "435574a80bbc36df300355bfdc1b77dc4eab738223aa6e1ca6db33c90ff6ec13"],
  "lib/input/src/Gesture.h": ["click, double click and long press (events.ts)", "6c96bc1ac105b9f777bf46b8fc3dad1350e8ecae3e1c4a125fdccc258dc49374"],
  "lib/input/src/Controls.h": ["which gesture does what (events.ts)", "034c02f1da445811a2c9a2e962a38cb9ade64b620f2548272c33bfc3f38b2d29"],
  "lib/input/src/IdleTimer.h": ["the idle timeout (events.ts)", "dc41506a636881aa685eaf1f6e87d41250fe5a5c25b942584e5dbda9d5a41f26"],
  "lib/pet/src/PetState.h": ["petStateOf (view.ts)", "56e1330db6f3df13864f088f46d2065f48286d518a5775b2fdb9960b1fd03b71"],
  "src/AlertOutput.h": ["when the alert is ringing (state.ts)", "6061d5c9035fc9b2cb7bd98a8fd9191fdbf2e58a0a9fa42227f58fed38c314f0"],
};

describe("the mirrored firmware sources", () => {
  it.each(Object.entries(MIRRORED))("%s has not changed since the model was checked", (file, [check, sha]) => {
    const now = createHash("sha256").update(firmware(file)).digest("hex");
    expect(now, `${file} changed: re-check ${check} in desktop/shared/gadget, then pin ${now} here`).toBe(sha);
  });
});
