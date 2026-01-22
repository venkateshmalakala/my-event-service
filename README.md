# Event-Driven Notification Service

A robust, containerized backend system demonstrating an asynchronous **Producer-Consumer** architecture using **Node.js** and **RabbitMQ**.

## 📖 Project Overview

This service simulates a real-world notification system where:
1.  **Producer (API):** Accepts high-volume HTTP requests (e.g., "User Signed Up") and offloads them to a queue.
2.  **Message Broker (RabbitMQ):** buffers messages to ensure no data is lost during traffic spikes.
3.  **Consumer (Worker):** Asynchronously processes messages, handling errors with **Retries** and a **Dead-Letter Queue (DLQ)**.

### Architecture

**[Client]** -> (HTTP POST) -> **[Producer Service]** -> (AMQP) -> **[RabbitMQ]** -> (AMQP) -> **[Consumer Service]**

---

## 🚀 Quick Start

### Prerequisites
* Docker & Docker Compose
* Node.js (only for running local tests)

### 1. Start the System
Run the following command to build and start all services:
```bash
docker-compose up --build
Wait until you see the log: Consumer waiting for messages...
```

### 2. Trigger an Event (Test the API)
Open a new terminal and run:

```bash
curl -X POST http://localhost:3000/events/publish \
  -H "Content-Type: application/json" \
  -d '{"event_type": "USER_SIGNUP", "payload": {"user_id": 101, "email": "test@example.com"}}'
  ```
### Expected Output:

API: {"status":"Accepted", "event_id":"..."}

Consumer Logs: Processing Event: USER_SIGNUP

### 🧪 Automated Testing
Unit Tests (Jest)
Tests the Producer logic in isolation by mocking RabbitMQ.

```bash
cd tests
npm install
npx jest producer.test.js
```
### Integration Tests
Verifies the full flow (Producer -> Queue -> Consumer) against the running Docker containers.

```bash
# Ensure 'docker-compose up' is running first!
cd tests
node integration.test.js
```
## 🛠️ Design Decisions & Resilience
### 1. Asynchronous Processing
We use RabbitMQ to decouple the API from the processing logic. This allows the API to respond instantly (202 Accepted) even if the processing takes time.

### 2. Retry Mechanism (Exponential Backoff)
If the Consumer fails to process a message (e.g., database glitch), it does not crash.

It waits (1s, 2s, 4s...).

It increments a retry counter in the message headers.

It re-queues the message.

### 3. Dead-Letter Queue (DLQ)
If a message fails processing 3 times, it is rejected and automatically moved to the notifications_dlq. This prevents "poison messages" from blocking the queue forever and allows developers to inspect failed data later.

## 📂 Project Structure
```bash
my-event-service/
├── .env.example
├── docker-compose.yml
├── README.md
├── src/
│   ├── producer/
│   │   ├── Dockerfile
│   │   ├── app.py          # Flask/FastAPI app, event publishing logic
│   │   └── requirements.txt
│   └── consumer/
│       ├── Dockerfile
│       ├── consumer.py     # Event consumption and processing logic
│       └── requirements.txt
└── tests/
    ├── unit/             # Unit tests for serialization, retry logic
    ├── integration/      # Integration tests for queue interaction
    └── conftest.py       # (Optional) pytest fixtures
```