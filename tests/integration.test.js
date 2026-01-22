const axios = require('axios');

const API_URL = 'http://localhost:3000/events/publish';

async function runIntegrationTest() {
    console.log("🔵 Starting Integration Test...");

    try {
        // --- TEST 1: The Happy Path ---
        console.log("1️⃣  Sending Normal Event...");
        const response = await axios.post(API_URL, {
            event_type: "INTEGRATION_TEST",
            payload: { sku: "999", price: 100 }
        });

        if (response.status === 202) {
            console.log("✅ SUCCESS: Producer accepted the event (202 Accepted)");
            console.log(`   Event ID: ${response.data.event_id}`);
        } else {
            console.error("❌ FAILED: Unexpected status code:", response.status);
            process.exit(1);
        }

        // --- TEST 2: Rate Limiting (Optional but good to verify) ---
        // (If you implemented the rate limiter in the producer, this checks it)
        // console.log("\n2️⃣  Testing Rate Limiter...");
        // ... code to spam requests ...

    } catch (error) {
        console.error("❌ CRITICAL FAILURE: Is Docker running?");
        console.error("   Error details:", error.message);
        if (error.code === 'ECONNREFUSED') {
            console.log("   👉 Hint: Run 'docker-compose up' in another terminal first!");
        }
        process.exit(1);
    }
}

runIntegrationTest();