# ESP32-C3 GNSS 직렬 진단

필드 펌웨어의 GNSS 수신부를 독립 Arduino 스케치로 구성했습니다. UART에서 NMEA를 처리하고, 안테나 상태 변화, 첫 위치 수신 시간, 최근 흔들림과 배치 버퍼를 관리합니다. 시리얼 모니터에는 위성 수·품질·안테나 상태·버퍼 건수를 표시합니다.

- ESP32-C3와 PAIR 명령을 지원하는 LC86G 계열 수신기 기준입니다. 이 버전의 연결은 수신기 TX → ESP GPIO20, 수신기 RX ← ESP GPIO21, 공통 GND입니다. 배선과 전원 전압은 보드 사양에 맞추세요.
- Arduino IDE에서 ESP32C3 Dev Module, USB CDC On Boot를 활성화하고 TinyGPSPlus 라이브러리를 설치합니다. 직렬 모니터는 115200, GNSS UART는 9600 baud입니다.
- 스케치는 GNSS 계층만 구동합니다. 배치는 RAM에서 오래된 표본부터 교체되며 통신 모뎀이나 운영 계정을 사용하지 않습니다.

```sh
arduino-cli compile --fqbn esp32:esp32:esp32c3:CDCOnBoot=cdc src/firmware/gnss_reader
```
