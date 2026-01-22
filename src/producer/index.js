const express = require('express');
const amqp = require('amqplib');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(express.json());

// Use environment variables or defaults
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://rabbitmq';
const QUEUE_NAME = process.env.QUEUE_NAME || 'notifications_queue';
const DLQ_NAME = process.env.DLQ_NAME || 'notifications_dlq'; // <--- Added this

let channel;

async function connect() {
    try {
        const connection = await amqp.connect(RABBITMQ_URL);
        channel = await connection.createChannel();
        
        // --- FIX STARTS HERE ---
        // We must define the queue EXACTLY the same way the Consumer does
        await channel.assertQueue(QUEUE_NAME, { 
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '',
                'x-dead-letter-routing-key': DLQ_NAME
            }
        });
        // --- FIX ENDS HERE ---

        console.log("✅ Producer connected to RabbitMQ");
    } catch (e) {
        console.log("❌ Connection failed, retrying in 5s...", e.message); // Added error message logging
        setTimeout(connect, 5000);
    }
}
connect();

app.post('/events/publish', (req, res) => {
    const { event_type, payload } = req.body;
    const event = {
        event_id: uuidv4(),
        event_type,
        payload,
        timestamp: new Date().toISOString()
    };

    if (channel) {
        channel.sendToQueue(QUEUE_NAME, Buffer.from(JSON.stringify(event)), {
            persistent: true // It's good practice to mark messages as persistent too
        });
        res.status(202).json({ status: "Accepted", event_id: event.event_id });
    } else {
        res.status(500).json({ error: "Queue not ready" });
    }
});

app.listen(3000, () => console.log("🚀 Producer running on port 3000"));