/** The virtual gadget: the firmware's tea timer and tea picker, for the app to show and try. */
export { downA, doubleA, holdB, pressA, pressB, pressBoth, tick } from "./events";
export { canShow, selectTea, show, trySteep, type Jump, type JumpProblem } from "./jumps";
export { newGadget, remainingMs, type GadgetState, type NotSimulated, type SessionState } from "./state";
export { gadgetTeas, type GadgetTea } from "./teas";
export { gadgetView, type GadgetPetState, type GadgetView, type Moment } from "./view";
