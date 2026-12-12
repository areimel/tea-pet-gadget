#pragma once
#include <stdint.h>

#include "AlertSchedule.h"
#include "StepPlayer.h"

// The tea-ready alert on the hardware: each play is the jingle (unless muted) and the
// vibration pattern, repeated by AlertSchedule until dismissed or the configured number of
// plays is reached (config.yaml `alert`). Non-blocking: update() runs every loop tick.
// The timing is the pure lib/alert code; this class only turns steps into board calls.
class AlertOutput {
 public:
  void setMuted(bool muted);  // mute silences the speaker only; vibration stays
  bool muted() const { return muted_; }
  void start(uint32_t now);   // the first play starts on the next update()
  void dismiss();             // stops the repeats, the tone and the motor
  void update(uint32_t now);
  // True from start() until the last play has finished sounding, or dismiss().
  bool ringing() const {
    return (schedule_.active() && schedule_.played() < schedule_.plays()) || melody_.active() || buzz_.active();
  }

 private:
  AlertSchedule schedule_;
  StepPlayer melody_, buzz_;
  bool muted_ = false;
  bool motorOn_ = false;
};
