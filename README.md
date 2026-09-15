# 🌐 Environmental Intelligence Network

> **Distributed Edge-AI infrastructure for real-time, multi-hazard environmental intelligence and early warning and detection.**

<div align="center">

![Status](https://img.shields.io/badge/Status-Prototype%20Ready-00D084?style=for-the-badge)
![SIH](https://img.shields.io/badge/SIH%202026-Environmental%20Intelligence-6C5CE7?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript)
![Edge AI](https://img.shields.io/badge/AI-Edge%20Inference-FF6B35?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)

<br />

**Detect locally. Decide intelligently. Alert early.**

</div>

---

## ⚡ Overview

Environmental disasters rarely begin as disasters.

They begin with small, localized changes:

- 🌊 water levels gradually rising
- 🌧️ rainfall intensity increasing
- 🔥 temperature and smoke patterns changing
- 🌫️ particulate matter deteriorating
- 🌡️ extreme heat developing
- 🪨 soil moisture and ground vibration shifting
- 🏭 industrial gas concentrations deviating from normal

Traditional monitoring architectures often send raw sensor data to a centralized server before meaningful analysis can happen.

That creates a critical dependency:

> **What happens when connectivity fails exactly when the system is needed most?**

The **Environmental Intelligence Network (EIN)** addresses this problem by moving intelligence closer to the sensors.

Instead of continuously transmitting raw telemetry, distributed sensor nodes perform **local preprocessing, anomaly detection, risk estimation, and event classification at the edge**.

Only meaningful information needs to travel upstream.

```text
┌───────────────────────────────────────────────────────────────┐
│                    ENVIRONMENTAL WORLD                        │
│                                                               │
│  Rivers   Forests   Cities   Industries   Villages   Roads   │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                     EDGE SENSOR NODES                         │
│                                                               │
│  Water Level │ Rainfall │ Smoke │ PM2.5 │ Gas │ Temperature  │
│  Humidity    │ Soil     │ Vibration │ Air Quality │ etc.     │
│                                                               │
│                 ↓ LOCAL PROCESSING ↓                          │
│                                                               │
│       Feature Extraction + ML Inference + Anomaly Detection   │
└──────────────────────────────┬────────────────────────────────┘
                               │
                 Critical events / summaries
                               │
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                  REGIONAL INTELLIGENCE LAYER                  │
│                                                               │
│       Risk Aggregation │ Geospatial Analysis │ Forecasting    │
│       Historical Data  │ Cross-node Correlation              │
└──────────────────────────────┬────────────────────────────────┘
                               │
                               ▼
┌───────────────────────────────────────────────────────────────┐
│                    COMMAND DASHBOARD                          │
│                                                               │
│  Live Map │ Risk Scores │ Alerts │ Trends │ Node Health       │
│                                                               │
│              Authorities / Emergency Teams / Community        │
└───────────────────────────────────────────────────────────────┘
````

---

# 🎯 Problem

India faces a wide range of environmental and climate-related hazards:

| Hazard                 | Potential Indicators                    |
| ---------------------- | --------------------------------------- |
| 🌊 Flood               | Water level, rainfall, rate of rise     |
| 🔥 Forest Fire         | Temperature, smoke, humidity            |
| 🌫️ Air Pollution      | PM2.5, PM10, gas concentrations         |
| 🌡️ Extreme Heat       | Temperature, humidity, heat index       |
| 🪨 Landslide           | Soil moisture, vibration, rainfall      |
| 🏭 Industrial Incident | Gas concentration, temperature          |
| 💧 Water Quality       | Environmental and chemical measurements |

The challenge is not simply **collecting sensor data**.

The challenge is turning distributed sensor measurements into **actionable intelligence quickly enough to matter**.

### Conventional pipeline

```text
Sensor
  │
  ▼
Internet / Network
  │
  ▼
Central Server
  │
  ▼
Processing
  │
  ▼
AI Model
  │
  ▼
Risk Decision
  │
  ▼
Alert
```

This architecture can introduce:

* network dependency
* higher latency
* unnecessary bandwidth consumption
* centralized processing bottlenecks
* reduced resilience during outages
* transmission of large volumes of raw telemetry

### Proposed architecture

```text
Sensor
  │
  ▼
Edge Device
  │
  ├── Preprocessing
  ├── Feature Extraction
  ├── Anomaly Detection
  ├── Local ML Inference
  └── Risk Estimation
          │
          ▼
     Critical Event
          │
          ▼
   Regional Platform
          │
          ▼
      Dashboard
```

The system is therefore designed around a simple principle:

> **Process as close to the environment as possible.**

---

# 🧠 Core Concept

The platform combines:

* **IoT sensor networks**
* **Edge AI**
* **Machine learning**
* **Multi-hazard detection**
* **Geospatial intelligence**
* **Real-time telemetry**
* **Risk scoring**
* **Early warning**
* **Offline resilience**
* **Centralized historical analytics**

The system is not designed to replace existing disaster-management infrastructure.

Instead, it acts as a **distributed environmental intelligence layer** capable of detecting localized changes and forwarding only the information that requires attention.

---

# 🛰️ System Architecture

```text
                         ┌─────────────────────┐
                         │   Environmental     │
                         │      Sensors        │
                         └──────────┬──────────┘
                                    │
                                    ▼
                     ┌──────────────────────────┐
                     │      Edge Controller     │
                     │                          │
                     │  Data Validation         │
                     │  Filtering               │
                     │  Feature Extraction      │
                     │  Local Storage           │
                     └────────────┬─────────────┘
                                  │
                                  ▼
                     ┌──────────────────────────┐
                     │       Edge AI Layer      │
                     │                          │
                     │  Anomaly Detection       │
                     │  Risk Classification     │
                     │  Confidence Estimation   │
                     │  Event Detection         │
                     └────────────┬─────────────┘
                                  │
                         ┌────────┴────────┐
                         │                 │
                    Normal Data       Critical Event
                         │                 │
                         ▼                 ▼
                    Local Buffer      Alert Message
                                           │
                                           ▼
                              ┌──────────────────────┐
                              │ Communication Layer  │
                              │                      │
                              │ LoRaWAN / Wi-Fi      │
                              │ NB-IoT / 4G / 5G    │
                              └──────────┬───────────┘
                                         │
                                         ▼
                              ┌──────────────────────┐
                              │ Regional Backend     │
                              │                      │
                              │ API                  │
                              │ Database             │
                              │ Risk Aggregation     │
                              │ Historical Analytics │
                              └──────────┬───────────┘
                                         │
                                         ▼
                              ┌──────────────────────┐
                              │ Intelligence         │
                              │ Dashboard            │
                              │                      │
                              │ GIS Map              │
                              │ Risk Panels          │
                              │ Alerts               │
                              │ Trends               │
                              │ Node Health          │
                              └──────────────────────┘
```

---

# 🤖 Edge AI

## Why Edge AI?

A disaster-response system cannot assume that the internet will always be available.

Edge AI allows the sensor node to continue performing essential intelligence locally.

### Cloud-only approach

```text
Sensor
  ↓
Network
  ↓
Cloud
  ↓
AI
  ↓
Decision
```

If the network disappears:

```text
Sensor ──X── Cloud
          ❌
```

The intelligence pipeline is interrupted.

### Edge-first approach

```text
Sensor
  ↓
Edge Device
  ↓
Local AI
  ↓
Decision
```

Network availability becomes useful for:

* synchronization
* centralized analytics
* dashboards
* historical storage
* remote monitoring
* authority notifications

rather than being a hard dependency for every inference.

---

# 🧩 Multi-Hazard Intelligence

The platform is designed around a common sensor infrastructure that can support multiple hazard models.

## 🌊 Flood Detection

Potential inputs:

```text
Water Level
Rainfall
Rate of Water-Level Rise
Historical Water Level
Temperature
```

Example derived features:

```text
rate_of_rise
rainfall_intensity
water_level_change
rolling_average
trend_direction
```

The model can classify the current situation into categories such as:

```text
NORMAL
WATCH
WARNING
CRITICAL
```

---

## 🔥 Fire / Smoke Detection

Potential inputs:

```text
Temperature
Humidity
Smoke
Air Quality
Gas Concentration
```

The system can identify unusual combinations such as:

```text
High temperature
      +
Low humidity
      +
Rapid smoke increase
      ↓
Potential fire event
```

---

## 🌫️ Air Quality

Potential inputs:

```text
PM2.5
PM10
CO
NO₂
Other available gas measurements
Temperature
Humidity
```

The system can detect:

* sudden pollution spikes
* abnormal trends
* persistent deterioration
* localized pollution hotspots

---

## 🪨 Landslide Risk

Potential indicators:

```text
Rainfall
Soil Moisture
Ground Vibration
Temperature
Historical measurements
```

The objective is not simply to detect a single abnormal sensor value.

Instead, the system can identify **multi-sensor patterns** associated with increasing instability.

---

# 🧠 Machine Learning Pipeline

The ML pipeline is designed to operate in stages.

```text
Raw Sensor Data
      │
      ▼
Data Validation
      │
      ▼
Noise Filtering
      │
      ▼
Feature Engineering
      │
      ▼
Feature Vector
      │
      ▼
ML / AI Model
      │
      ▼
Prediction
      │
      ├───────────────┐
      ▼               ▼
Risk Score       Confidence
      │               │
      └───────┬───────┘
              ▼
       Decision Layer
              │
       ┌──────┴──────┐
       ▼             ▼
    Normal        Alert
```

---

# 📊 Feature Engineering

Raw sensor measurements are not always sufficient.

The system can derive temporal and statistical features such as:

### Rate of Rise

```text
rate_of_rise =
(current_value - previous_value)
/
time_difference
```

### Moving Average

```text
moving_average =
mean(values within time window)
```

### Trend Direction

```text
RISING
FALLING
STABLE
```

### Other potential features

* rolling standard deviation
* rate of change
* acceleration of change
* sensor deviation from baseline
* rainfall accumulation
* temperature anomaly
* cross-sensor correlation

Importantly:

> **Missing data should remain missing.**

The system should not fabricate sensor measurements merely to produce a prediction.

---

# 🧪 Prototype ML Strategy

The prototype can use a lightweight architecture suitable for edge deployment.

Potential model families include:

```text
Decision Tree
Random Forest
Gradient Boosting
Isolation Forest
Small Neural Network
TinyML / TensorFlow Lite model
```

The final model should be selected based on:

* accuracy
* inference latency
* memory footprint
* power consumption
* explainability
* deployment constraints

The goal is **not** to deploy the largest possible model.

The goal is:

> **The smallest reliable model that can make useful decisions locally.**

---

# 🔌 Sensor Layer

The proposed system can use commercially available environmental sensors.

Possible sensor categories include:

| Sensor                   | Measurement                   |
| ------------------------ | ----------------------------- |
| Water-level sensor       | Water height                  |
| Rain sensor / rain gauge | Rainfall                      |
| Temperature sensor       | Temperature                   |
| Humidity sensor          | Relative humidity             |
| PM2.5 / PM10 sensor      | Particulate matter            |
| Gas sensor               | Gas concentration             |
| Smoke sensor             | Smoke / combustion indicators |
| Soil moisture sensor     | Soil saturation               |
| Vibration sensor         | Ground movement               |
| GPS module               | Node location                 |

The hardware architecture remains modular.

A node can therefore be configured depending on its deployment environment.

---

# 🔋 Edge Node

A typical prototype node can contain:

```text
┌───────────────────────────────┐
│        SENSOR ARRAY           │
│                               │
│ Water │ Rain │ Temp │ Air     │
│ Smoke │ Gas  │ Soil │ Motion  │
└───────────────┬───────────────┘
                │
                ▼
┌───────────────────────────────┐
│       EDGE CONTROLLER         │
│                               │
│ ESP32 / Raspberry Pi /        │
│ other capable edge hardware   │
└───────────────┬───────────────┘
                │
       ┌────────┴────────┐
       ▼                 ▼
 Local AI           Local Storage
       │                 │
       └────────┬────────┘
                ▼
        Communication
                │
                ▼
      Regional Intelligence
```

---

# 📡 Communication

The system is designed to support different connectivity technologies depending on deployment requirements.

### Short-range

```text
Wi-Fi
```

Useful for:

* campus prototypes
* laboratory testing
* controlled deployments

### Long-range low-power

```text
LoRa / LoRaWAN
```

Useful for:

* villages
* forests
* agricultural areas
* distributed sensor networks

### Cellular

```text
NB-IoT
4G
5G
```

Useful when cellular coverage is available and longer-range connectivity is required.

The architecture intentionally separates **communication** from **intelligence**.

The AI should not stop functioning merely because the network is unavailable.

---

# 📴 Offline Operation

One of the key design principles is **graceful degradation**.

When connectivity is available:

```text
Sensor
 ↓
Edge AI
 ↓
Risk Assessment
 ↓
Regional Backend
 ↓
Dashboard
```

When connectivity is unavailable:

```text
Sensor
 ↓
Edge AI
 ↓
Local Risk Assessment
 ↓
Local Storage
```

When connectivity returns:

```text
Local Buffer
      ↓
Synchronization
      ↓
Regional Backend
```

This makes the architecture suitable for environments where connectivity is intermittent.

---

# 🗺️ Regional Intelligence Dashboard

The web platform provides centralized situational awareness.

### Dashboard capabilities

* live environmental telemetry
* geospatial node visualization
* hazard severity
* risk scores
* active alerts
* historical trends
* node connectivity
* simulation controls
* system status
* prediction explanations

---

# 🖥️ Frontend Architecture

The current frontend is implemented using:

```text
Next.js
TypeScript
Tailwind CSS
shadcn/ui
Recharts
WebSocket
```

### Application structure

```text
frontend/
│
├── src/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── nodes/
│   │   ├── analytics/
│   │   └── alerts/
│   │
│   ├── components/
│   │   ├── dashboard/
│   │   ├── alerts/
│   │   ├── shared/
│   │   └── ui/
│   │
│   ├── lib/
│   │   ├── api/
│   │   ├── evaluation/
│   │   ├── features/
│   │   └── websocket/
│   │
│   └── types/
│       └── api.ts
│
└── public/
```

---

# 🔄 Real-Time Data Flow

The frontend uses a centralized WebSocket client for real-time updates.

```text
Sensor / Backend
       │
       ▼
   WebSocket
       │
       ▼
WebSocketClient
       │
       ├───────────────┐
       ▼               ▼
Telemetry          Predictions
       │               │
       └───────┬───────┘
               ▼
            UI State
               │
       ┌───────┼────────┐
       ▼       ▼        ▼
      Map    Charts    Alerts
```

If the WebSocket connection fails:

```text
WebSocket
    ↓
Reconnect
    ↓
Exponential Backoff
    ↓
Polling Fallback
```

The interface also exposes connection state and data staleness rather than silently presenting old information as live.

---

# 🧪 Simulation Mode

The platform includes a simulation environment for demonstrating hazard scenarios without requiring physical disasters.

Available scenarios include:

```text
NORMAL
FLOOD ESCALATION
CRITICAL
FIRE / SMOKE
POLLUTION
```

Example:

```text
NORMAL
  │
  ▼
Rainfall increases
  │
  ▼
Water level rises
  │
  ▼
Rate of rise increases
  │
  ▼
ML risk increases
  │
  ▼
WARNING
  │
  ▼
CRITICAL
  │
  ▼
Alert generated
```

This allows the complete system pipeline to be demonstrated safely and repeatably.

---

# 🛡️ Reliability Principles

The platform follows several important reliability rules.

### No invented telemetry

Missing sensor values remain unavailable.

```text
null → "N/A"
```

rather than:

```text
null → 0
```

### No fake predictions

If the evaluation system fails:

```text
Evaluation unavailable
```

is shown instead of generating an arbitrary risk score.

### Validation

Prediction outputs are validated before submission.

Expected fields include:

```text
risk_score
severity
hazard
reason
recommended_action
```

### Debouncing

Repeated evaluations are avoided when there has been no meaningful change.

### Reconnection

Network interruptions trigger automatic reconnection with backoff.

---

# 📈 Risk Evaluation

A prediction is represented conceptually as:

```json
{
  "risk_score": 0.82,
  "severity": "HIGH",
  "hazard": "FLOOD",
  "reason": "Rapid water-level increase detected",
  "recommended_action": "Monitor downstream areas and prepare local warning procedures"
}
```

The system distinguishes between:

```text
Sensor Data
     ↓
Derived Features
     ↓
Model Prediction
     ↓
Risk Assessment
     ↓
Operational Alert
```

This separation helps keep raw observations, model outputs, and operational decisions distinct.

---

# 🔐 Security & Data Principles

The architecture is designed with clear ownership boundaries.

### Frontend

Responsible for:

* visualization
* interaction
* API communication
* simulation controls

### Backend

Responsible for:

* persistence
* APIs
* validation
* authentication/authorization where required
* centralized analytics

### Edge

Responsible for:

* sensor acquisition
* preprocessing
* local inference
* local risk detection
* offline operation

### AI

Responsible for:

* classification
* anomaly detection
* risk estimation
* pattern recognition

Sensitive credentials and model secrets should never be exposed in client-side code.

---

# 🚀 Current Prototype

The current frontend prototype supports:

* ✅ Next.js application
* ✅ TypeScript
* ✅ Dashboard
* ✅ Node management
* ✅ Node detail views
* ✅ Analytics
* ✅ Alert interface
* ✅ Telemetry cards
* ✅ Risk panel
* ✅ Trend charts
* ✅ Hazard visualization
* ✅ Simulation controls
* ✅ Mock API layer
* ✅ WebSocket client
* ✅ Prediction evaluation layer
* ✅ Loading states
* ✅ Empty states
* ✅ Error states
* ✅ Offline/disconnected states
* ✅ Accessibility considerations

The frontend can operate in **mock mode** without requiring the backend.

---

# 🧪 Running the Frontend

## Requirements

* Node.js
* npm

## Installation

```bash
cd frontend
npm install
```

## Development

```bash
npm run dev
```

The application will be available at:

```text
http://localhost:3000
```

---

# ⚙️ Configuration

The frontend supports a mock/real API switch.

### Mock mode

```env
NEXT_PUBLIC_MOCK_MODE=true
```

This allows development without a running backend.

### Backend integration

```env
NEXT_PUBLIC_MOCK_MODE=false
NEXT_PUBLIC_API_URL=<backend-url>
```

The intended integration boundary allows the UI to switch between mock and backend data without rewriting individual dashboard components.

---

# 🧱 Repository Structure

```text
SIH2026/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── README.md
│
├── backend/
│   └── ...
│
├── ml/
│   └── ...
│
├── src/
│   └── ...
│
└── README.md
```

### `frontend/`

Web-based environmental intelligence dashboard.

### `backend/`

Central API, persistence, aggregation, and system services.

### `ml/`

Machine-learning and edge-intelligence experimentation, training, evaluation, and deployment pipeline.

### `src/`

Additional project-level components and supporting implementation.

---

# 🧭 Development Roadmap

```text
[✓] Frontend Foundation
        │
        ▼
[✓] API Client + Mock Layer
        │
        ▼
[✓] Dashboard
        │
        ▼
[✓] Feature Engineering
        │
        ▼
[✓] Evaluation Service
        │
        ▼
[✓] Prediction Submission
        │
        ▼
[✓] WebSocket Layer
        │
        ▼
[✓] Simulation Environment
        │
        ▼
[→] ML Dataset Preparation
        │
        ▼
[→] Hazard-Specific Models
        │
        ▼
[→] Edge Model Optimization
        │
        ▼
[→] Hardware Sensor Integration
        │
        ▼
[→] Offline Edge Deployment
        │
        ▼
[→] End-to-End Field Prototype
```

---

# 🧠 Future Intelligence Layer

The long-term architecture can evolve toward a hierarchical intelligence system.

```text
                    ┌─────────────────┐
                    │ Regional / Cloud│
                    │ Intelligence    │
                    └────────┬────────┘
                             │
                    Long-term analytics
                             │
          ┌──────────────────┼──────────────────┐
          │                  │                  │
          ▼                  ▼                  ▼
      Edge Node          Edge Node          Edge Node
          │                  │                  │
       Local AI           Local AI           Local AI
          │                  │                  │
       Sensors            Sensors            Sensors
```

This creates a hierarchy:

### Level 1 — Sensor

Observe the physical environment.

### Level 2 — Edge AI

Interpret local conditions.

### Level 3 — Regional Intelligence

Correlate information across nodes.

### Level 4 — Command Dashboard

Provide human operators with actionable situational awareness.

---

# 🌍 Deployment Vision

The architecture is intentionally modular.

The same system can conceptually scale from:

```text
1 Sensor Node
      ↓
1 Village
      ↓
Multiple Villages
      ↓
District
      ↓
City
      ↓
State
      ↓
Multi-State Environmental Network
```

Different locations can use different sensor configurations while sharing the same intelligence and monitoring architecture.

### Example deployments

🌊 **River monitoring**

Water-level nodes distributed along vulnerable river sections.

🔥 **Forest monitoring**

Temperature, humidity, smoke, and air-quality nodes distributed through high-risk zones.

🏙️ **Urban monitoring**

Air-quality and heat-monitoring nodes across city neighborhoods.

🏭 **Industrial monitoring**

Gas, temperature, smoke, and air-quality sensors around industrial zones.

🪨 **Landslide monitoring**

Soil moisture, rainfall, and vibration sensors across vulnerable slopes.

---

# 🏆 Why This Architecture?

The key innovation is not simply:

> "Put sensors on the internet."

It is:

> **Build a distributed environmental intelligence system where sensing, inference, communication, and decision support work together.**

The architecture prioritizes:

```text
LOCAL INTELLIGENCE
        +
LOW LATENCY
        +
OFFLINE RESILIENCE
        +
MULTI-HAZARD DETECTION
        +
SCALABILITY
        +
ACTIONABLE ALERTS
```

---

# 👥 Team

Built as a **Smart India Hackathon 2026** project.

### Focus Areas

```text
Artificial Intelligence
Edge Computing
IoT
Machine Learning
Environmental Monitoring
Geospatial Intelligence
Disaster Management
Real-Time Systems
```

---

# 📌 Project Status

> **🚧 Active Development**

The frontend foundation and simulation environment are operational.

The next major engineering stage is the integration of:

**sensor hardware → edge preprocessing → ML inference → backend → real-time dashboard**

---

<div align="center">

## 🌐 Environmental Intelligence Network

### **Sense → Understand → Predict → Alert**

**Turning distributed environmental data into actionable intelligence.**

</div>
```

### One important change I recommend

Don't claim things like **“fully functional edge AI”** in the README yet if you haven't actually deployed the trained model onto the hardware. Right now, describe that as the **architecture/roadmap** and clearly separate what is already implemented from what is being integrated. That will make the SIH presentation look substantially more credible.
