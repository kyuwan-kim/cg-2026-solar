# 6주차 — 재질을 읽고, 재질 변화를 코딩하기

- 이름: 김규완
- 저장소: https://github.com/kyuwan-kim/cg-2026-solar

- 실행: [Task 1](task1/task1.html) · [Task 2](task2/task2.html)

## Task 1 — 같은 물건이 다른 재료로 보이게 만들기

### 1단계 — 색 맵을 읽습니다

```json
  base = srgbToLinear(texture(uColor, vUV).rgb) * uTint;
```
- 1단계 결과 캡쳐
![1단계 결과](images/task1_todo1-1.png)

### 2단계 — Phong을 D·F·G 직접광으로 바꿉니다

```json
  base = srgbToLinear(texture(uColor, vUV).rgb) * uTint;
```

```json
  vec3 color = directPBR(N,V,L,base,rough,metal);
  vec3 F0 = mix(vec3(0.04),base,metal);
  color += uAmbient * ao * (base*(1.0-metal)*(1.0-F0)+F0);
```

### 3단계 — 한 픽셀 안의 세 재질 값을 읽습니다

```json
  vec3 arm = texture(uARM, vUV).rgb;
  ao = arm.r;
  rough = max(arm.g*uRough, 0.045);
  metal = arm.b*uMetal;
```
- 3단계 결과 캡쳐
![3단계 결과](images/task1_todo3-1.png)

### 4단계 — normal map을 조명 방향으로 바꿉니다

```json
  if (uNormalStrength > 0.0) {
  vec3 dp1=dFdx(vP), dp2=dFdy(vP);
  vec2 du1=dFdx(vUV), du2=dFdy(vUV);
  vec3 T=cross(dp2,N)*du1.x+cross(N,dp1)*du2.x;
  vec3 B=cross(dp2,N)*du1.y+cross(N,dp1)*du2.y;
  float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-8));
  vec3 mapN=texture(uNormal,vUV).xyz*2.0-1.0;
  mapN.xy *= uNormalStrength;
  N=normalize(mat3(T*inv,B*inv,N)*normalize(mapN));
  }
```
- 4단계 결과 캡쳐
![4단계 결과](images/task1_todo4-1.png)

### 5단계 — 반사 방향으로 환경 이미지를 읽습니다 (TODO 5)

```json
vec3 reflected = reflect(-V,N);
vec2 envUV = vec2(atan(reflected.z,reflected.x)/(2.0*PI)+0.5,
                  asin(clamp(reflected.y,-1.0,1.0))/PI+0.5);
vec3 envColor = srgbToLinear(textureLod(uEnv,envUV,rough*7.0).rgb);
vec3 envF0 = mix(vec3(0.04),base,metal);
color += uEnvPower * ao * envColor * envF0;

```
- 5단계 결과 캡쳐
![5단계 결과](images/task1_todo5-1.png)

## Task 1 — 단계별 비교 및 확인

### 1·3·4단계 같은 시점 비교

아래는 같은 재질을 거의 같은 정면 시점에서 비교한 캡처입니다. 

| 재질 | 1단계 | 3단계 | 4단계 |
| --- | --- | --- | --- |
| 녹슨 금속 | ![1단계 녹슨 금속](images/task1_todo1-1.png) | ![3단계 녹슨 금속](images/task1_todo3-1.png) | ![4단계 녹슨 금속](images/task1_todo4-1.png) |
| 나무 | ![1단계 나무](images/task1_todo1-2.png) | ![3단계 나무](images/task1_todo3-2.png) | ![4단계 나무](images/task1_todo4-2.png) |
| 돌 | ![1단계 돌](images/task1_todo1-3.png) | ![3단계 돌](images/task1_todo3-3.png) | ![4단계 돌](images/task1_todo4-3.png) |

- **1단계:** 색 맵의 색을 조명 계산에 맞게 바꾸어 적용하면 금속의 녹, 나무의 나뭇결, 돌의 무늬를 구분할 수 있습니다.
- **3단계:** ARM 맵으로 표면의 어두운 정도, 거칠기, 금속성을 표현하며, 화면이 1단계보다 어두운 이유는 조명 계산도 바뀌었기 때문에 ARM 맵만의 효과로 볼 수 없습니다.
- **4단계:** normal map으로 표면에 빛이 닿는 방향을 바꾸지만 물체의 실제 모양은 바꾸지 않으며, 이 캡처만으로는 그 효과를 따로 비교하기 어렵습니다.

### 금속 영역과 녹 영역

녹슨 금속 캡처에서 밝은 회색 부분은 금속이 드러난 영역이고, 갈색 부분은 녹 영역입니다.

- 회색 금속 부분은 녹보다 금속성이 높고 덜 거칠어서 기본색이 반사에 더 많이 나타나고 빛도 더 선명하게 반사되기 쉽습니다.
- 갈색 녹 부분은 금속성이 낮고 더 거칠어서 빛이 넓고 흐릿하게 반사되며, 이는 색뿐 아니라 ARM 맵과 셰이더를 함께 살펴본 결과입니다.
- AO 값이 낮은 곳은 주변광과 환경 반사가 어두워지지만 직접광에는 영향을 주지 않으며, ARM 맵은 색이 아닌 숫자 정보라 sRGB 변환을 하지 않습니다.

### 직접광·ambient·환경맵을 모두 끈 경우

두 캡처 모두 직접광과 ambient를 0으로 설정했습니다.

| 환경맵 반사 세기 | 결과 |
| --- | --- |
| 1.5 | ![환경맵 반사를 켠 경우](images/task1_todo5-a.png) |
| 0 | ![환경맵 반사를 끈 경우](images/task1_todo5-b.png) |

환경맵 반사가 켜져 있을 때는 주변 이미지의 빛이 반사되어 표면이 조금 보입니다. 세 가지를 모두 끄면 반사할 빛이 없고 물체도 스스로 빛을 내지 않아 검게 보입니다.

## Task 2 — 태양과 식생 암석 행성

### 1. 행성 설정

5주차의 태양, 중앙 행성, 위성의 위치와 크기를 참고했습니다. 중앙 행성은 바위 위에 식생이 자라는 행성으로 설정했습니다. 태양은 스스로 빛나며, 위성은 공전하면서 같은 면으로 행성을 바라봅니다. 바닥과 탐사선은 제외했습니다.

![태양, 행성, 위성과 조절 화면](images/task2-scene.png)

### 2. 표면 변화 규칙과 코드

| 원인 | 위치별 변화 | 코드 |
| --- | --- | --- |
| 태양 거리 | 가까울수록 식생이 적도에서 넓어지고, 멀어지면 바위가 드러납니다. 로컬 좌표의 노이즈로 경계와 녹색을 섞습니다. | [식생 마스크](task2/task2.js#L109), [태양 위치와 거리](task2/task2.js#L257) |
| 충돌 누적 | 고정된 표면 위치에 어두운 충돌 흔적이 늘어납니다. 충돌 흔적은 식생 위에도 표시합니다. | [충돌 마스크](task2/task2.js#L86) |

두 마스크를 [색과 roughness](task2/task2.js#L137)에 적용했습니다. 바위의 색·ARM·normal 맵과 [PBR 직접광](task2/task2.js#L61)을 사용하며, 태양빛을 등진 면과 서로 가리는 곳은 어두워집니다. normal map은 [접선 공간 법선 계산](task2/task2.js#L144)에 사용했습니다.

### 3. 조건별 같은 시점 비교

아래는 **자전·공전을 정지한 동일 시점**에서 행성 부분만 잘라낸 화면입니다. 표의 0·50·100은 각 UI 범위의 최소·중간·최대를 뜻합니다.

**태양 거리:** 충돌은 0으로 고정했습니다. 거리 조절은 태양 위치와 밝기도 함께 바꿉니다.

| 0: 0.70배 | 50: 1.25배 | 100: 1.80배 |
| --- | --- | --- |
| ![거리 최소](images/task2-distance-0.png) | ![거리 중간](images/task2-distance-50.png) | ![거리 최대](images/task2-distance-100.png) |

가까울 때 녹색 영역이 넓고, 멀어질수록 위아래 바위가 더 드러납니다.

**충돌 누적:** 태양 거리는 1.25배로 고정했습니다.

| 0: 0회 | 50: 4회 | 100: 8회 |
| --- | --- | --- |
| ![충돌 0회](images/task2-impact-0.png) | ![충돌 4회](images/task2-impact-50.png) | ![충돌 8회](images/task2-impact-100.png) |

충돌 횟수가 늘면 흔적이 추가됩니다. 현재는 정수 횟수에 따라 **단계적으로** 나타나며 크기는 고정되어 있어, 연속적인 변화로 개선할 여지가 있습니다. 반대편에 있는 흔적은 화면에 보이지 않습니다.

### 4. 흑백 마스크와 기본 표면 비교

거리 1.25배, 충돌 4회에서 각각의 마스크를 표시했습니다. 흰색은 적용 영역, 검정은 적용되지 않는 영역입니다.

| 식생 마스크 | 충돌 마스크 |
| --- | --- |
| ![식생 흑백 마스크](images/task2-mask-vegetation.png) | ![충돌 흑백 마스크](images/task2-mask-impact.png) |

아래는 거리 1배, 충돌 4회에서 **기본 바위 표면과 비교**를 켜고 끈 화면입니다. 체크하면 두 마스크가 0이 되고, 해제하면 이전 설정이 돌아옵니다.

| 기본 바위 표면 | 식생과 충돌 적용 |
| --- | --- |
| ![기본 바위 표면](images/task2-base.png) | ![식생과 충돌 적용](images/task2-comparison.png) |

식생과 충돌에는 각각 roughness 0.95를 적용했습니다. 색과 조명도 함께 달라지므로 위 화면만으로 roughness의 효과를 분리해 판단할 수는 없습니다.

### 5. AI 활용과 수정

Copilot의 제안으로 장면과 PBR 계산을 구성한 뒤, 대화를 통해 얼음 대신 식생을 사용하고 경계와 녹색에 노이즈를 넣도록 수정 요청했습니다. 반질거림을 줄이고 태양 방향의 명암, 위성의 동주기 자전, 마스크 보기와 비교·정지 기능을 추가하도록 조정했습니다. 코드 수정은 Copilot이 수행했습니다.

바탕 텍스처는 [Poly Haven Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry), 환경 이미지는 [Studio Small 09](https://polyhaven.com/a/studio_small_09)이며 둘 다 CC0입니다. ARM은 R=AO, G=roughness, B=metallic이고 normal map은 OpenGL 방향(`nor_gl`)입니다. 환경 반사는 LDR 이미지와 밉맵을 이용한 교육용 근사입니다.