#ifndef SHIM_ARDUINO_H
#define SHIM_ARDUINO_H
/*
 * Host-side Arduino mock for rainfall pulse simulation (NOT used by the
 * Arduino IDE build — this lives under esp32/test/). It lets flood_sensors.c
 * compile VERBATIM on the host so the real ISR/aggregation code is what the
 * test exercises. micros() is driven by a test-controlled clock so the
 * debounce window is testable.
 */
#include <stdint.h>
#include <math.h>

#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define OUTPUT_OPEN_DRAIN 3
#define RISING 2
#define ICACHE_RAM_ATTR
#if !defined(NAN)
#define NAN (0.0f / 0.0f)
#endif

/* Test-seeded "now" in microseconds (the real ESP32 uses its own timer). */
extern unsigned long shim_micros_now;

static inline void pinMode(uint8_t pin, uint8_t m) { (void)pin; (void)m; }
static inline void digitalWrite(uint8_t pin, uint8_t v) { (void)pin; (void)v; }
static inline int   digitalRead(uint8_t pin) { (void)pin; return 0; }
static inline int   digitalPinToInterrupt(uint8_t pin) { (void)pin; return 0; }
static inline void  attachInterrupt(int p, void (*fn)(void), int m) { (void)p; (void)fn; (void)m; }
static inline unsigned long micros(void) { return shim_micros_now; }
static inline unsigned long millis(void) { return 0; }
static inline void delayMicroseconds(unsigned long d) { (void)d; }
static inline void delay(unsigned long d) { (void)d; }
static inline long pulseIn(uint8_t pin, uint8_t v, unsigned long tmo) { (void)pin; (void)v; (void)tmo; return -1; }

#endif /* SHIM_ARDUINO_H */