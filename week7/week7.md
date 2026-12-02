# 7주차 — 전역 조명과 ray tracing·path tracing
- 이름: 김규완
- 저장소: https://github.com/kyuwan-kim/cg-2026-solar

- 실행: [Task 1](task1/task1.html) · [Task 2](task2/task2.html)

## Task 1 — 기본 Ray Tracing

픽셀마다 카메라에서 광선을 보내 물체 표면을 찾고, 빛이 닿는 방향과 다른 물체에 가려지는지를 계산했습니다.

### TODO 1 — 카메라 광선

![TODO 1: 카메라 광선과 관측실](images/task1-1.png)

### TODO 2 — 구 교차

![TODO 2: 구 교차 결과](images/task1-2.png)

### TODO 3 — 직접광과 그림자

![TODO 3: 조명과 그림자 결과](images/task1-3.png)

## 일식·월식 — 공전 위치와 그림자 광선

공전 위치를 바꾸면 별·행성·위성의 일직선 배치가 달라집니다. 

일식: 0°에서는 위성이 별과 행성 사이에 놓여 행성에 그림자를 만듭니다. 

월식: 180°에서는 행성이 별빛을 가려 위성이 어두워집니다.

| 일식 — 공전 위치 0° | 월식 — 공전 위치 180° |
| --- | --- |
| ![일식: 위성이 행성에 드리운 그림자](images/task1-eclipse.png) | ![월식: 행성 그림자에 들어가 어두워진 위성](images/task1-lunar-eclipse.png) |

공전 위치 조절은 위성을 행성 주위로 이동시켜 두 현상의 배치를 비교합니다. 

그림자 광선은 표면에서 별을 향해 나아가며, 별에 도달하기 전에 다른 천체와 만나면 직접광을 차단합니다.

