const amqp = require('amqplib');
const express = require('express'); // For health check
require('dotenv').config();

const app = express();
const QUEUE_NAME = process.env.QUEUE_NAME || 'notifications_queue';
const DLQ_NAME = process.env.DLQ_NAME || 'notifications_dlq';
const RABBITMQ_URL = `amqp://${process.env.RABBITMQ_HOST || 'rabbitmq'}`;
const MAX_RETRIES = 3;

async function startConsumer() {
    try {
        const connection = await amqp.connect(RABBITMQ_URL);
        const channel = await connection.createChannel();

        // 1. Setup Dead Letter Queue (DLQ)
        await channel.assertQueue(DLQ_NAME, { durable: true });

        // 2. Setup Main Queue with logic to send failed items to DLQ
        await channel.assertQueue(QUEUE_NAME, {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': '',
                'x-dead-letter-routing-key': DLQ_NAME
            }
        });

        console.log("Consumer waiting for messages...");

        channel.consume(QUEUE_NAME, async (msg) => {
            if (msg !== null) {
                const content = JSON.parse(msg.content.toString());
                
                // Get Retry Count from headers (or 0 if new)
                const headers = msg.properties.headers || {};
                const retryCount = headers['x-retry-count'] || 0;

                try {
                    console.log(`Processing: ${content.event_type}`);
                    
                    // SIMULATE ERROR: Uncomment next line to test retries
                    // if(content.event_type === "FAIL") throw new Error("Boom");

                    // If success, acknowledge!
                    channel.ack(msg);

                } catch (error) {
                    console.error(`Error processing: ${error.message}`);

                    if (retryCount < MAX_RETRIES) {
                        // RETRY LOGIC: Wait, then send back to queue with count + 1
                        const waitTime = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s...
                        
                        setTimeout(() => {
                            channel.sendToQueue(QUEUE_NAME, msg.content, {
                                persistent: true,
                                headers: { 'x-retry-count': retryCount + 1 }
                            });
                            channel.ack(msg); // Ack the old failed one
                        }, waitTime);
                        
                    } else {
                        // MAX RETRIES HIT: Reject (Nack). 
                        // Because 'requeue' is false, it goes to DLQ automatically.
                        console.log("Max retries hit. Moving to DLQ.");
                        channel.nack(msg, false, false);
                    }
                }
            }
        });

    } catch (error) {
        console.log("RabbitMQ connection error, retrying...", error);
        setTimeout(startConsumer, 5000);
    }
}

startConsumer();

// Simple Health Check Server
app.get('/health', (req, res) => res.send('OK'));
app.listen(3001);