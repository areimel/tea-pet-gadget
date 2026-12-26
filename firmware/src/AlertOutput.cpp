#include "AlertOutput.h"

#include "Board.h"
#include "Jingles.h"
#include "Log.h"
#include "generated_config.h"

void AlertOutput::setMuted(bool muted) {
  muted_ = muted;
  if (muted && melody_.active()) {
    melody_.stop();
    board::stopTone();
  }
}

void AlertOutput::start(uint32_t now) {
  schedule_.start(now, AppConfig::ALERT_REPEAT_MS, AppConfig::ALERT_PLAYS);
}

void AlertOutput::dismiss() {
  schedule_.dismiss();
  if (melody_.active()) board::stopTone();
  melody_.stop();
  buzz_.stop();
  if (motorOn_) board::vibrate(false);
  motorOn_ = false;
}

void AlertOutput::update(uint32_t now) {
  if (schedule_.update(now)) {
    LOG_I("alert: play %u/%u%s", unsigned(schedule_.played()), unsigned(schedule_.plays()),
          muted_ ? " (muted)" : "");
    if (!muted_) melody_.play(jingles::TEA_READY, jingles::TEA_READY_COUNT, now);
    buzz_.play(jingles::BUZZ, jingles::BUZZ_COUNT, now);
  }
  Step step;
  if (melody_.update(now, step)) {
    if (step.value) board::tone(step.value, step.ms);
    else board::stopTone();
  }
  if (buzz_.update(now, step)) {
    motorOn_ = step.value != 0;
    board::vibrate(motorOn_);
  } else if (motorOn_ && !buzz_.active()) {  // the pattern ended on an "on" step
    motorOn_ = false;
    board::vibrate(false);
  }
}
