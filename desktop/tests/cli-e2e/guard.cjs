// Preloaded into every spawned tea-pet (NODE_OPTIONS=--require). It keeps the suite harmless even if the program
// has a bug: no network connection and no serial port can be opened. It also notes which outside packages were
// loaded, in the file TEA_PET_E2E_MODULES names.
const Module = require("node:module");
const net = require("node:net");
const { writeFileSync } = require("node:fs");

const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const local = typeof first === "string" ? Number.isNaN(Number(first)) : Boolean(first && first.path);
  if (!local) throw new Error("tea-pet e2e: the network is blocked");
  return connect.apply(this, args);
};

// The serial port's native part, however it comes to be loaded: opening is replaced before anyone can call it.
const dlopen = process.dlopen;
process.dlopen = function (module, ...rest) {
  dlopen.call(this, module, ...rest);
  if (typeof module.exports?.open === "function" && String(rest[0]).includes("serialport")) {
    module.exports.open = () => { throw new Error("tea-pet e2e: serial ports are blocked"); };
  }
};

// Module._cache holds every CommonJS module that was loaded, by require() or by import().
const out = process.env.TEA_PET_E2E_MODULES;
if (out) process.on("exit", () => writeFileSync(out, JSON.stringify(Object.keys(Module._cache))));
