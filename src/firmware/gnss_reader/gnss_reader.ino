// ESP32-C3, internal USB CDC on boot; compatible LC86G GNSS module on UART0.
#include "gps.h"

void setup() {
  Serial.begin(115200);
  gps::init(millis());
}

void loop() {
  gps::feed();
  static uint32_t lastReport = 0;
  const uint32_t now = millis();
  if (now - lastReport >= 5000) {
    lastReport = now;
    Serial.printf("fix=%s satellites=%d hdop=%.2f antenna=%s batch=%u\n",
      gps::hasFix() ? "valid" : "pending", gps::satellites(), gps::hdop(),
      gps::antennaStatus(), static_cast<unsigned>(gps::batchCount()));
  }
  delay(1);
}
