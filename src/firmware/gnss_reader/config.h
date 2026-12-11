#pragma once
// Reference pins for the field prototype. Enable USB CDC for the serial monitor.
#define PIN_GPS_RX 20
#define PIN_GPS_TX 21
#define GPS_BAUD 9600
#define GPS_HISTORY_N 16
#define BATCH_BUF_N 120
#define GPS_INIT_SETTLE_MS 1500
#define GPS_FIX_MAX_AGE_MS 10000
#define GPS_FIX_MIN_SAT 3
#define GPS_FIX_MAX_HDOP 500
#define GPS_BATCH_MIN_SAT 4
#define GPS_BATCH_MAX_AGE_MS 5000
#define GPS_BATCH_DEDUP_MS 1000
#define GPS_HIST_PUSH_MS 10000
#define DBGP(...) Serial.print(__VA_ARGS__)
#define DBGLN(...) Serial.println(__VA_ARGS__)
