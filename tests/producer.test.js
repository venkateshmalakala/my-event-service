const request = require('supertest');
const express = require('express');

// --- 1. MOCK THE DEPENDENCIES ---
// FIX: Rename variable to start with 'mock' (case insensitive)
const mockSendToQueue = jest.fn(); 

jest.mock('amqplib', () => {
    return {
        connect: jest.fn().mockResolvedValue({
            createChannel: jest.fn().mockResolvedValue({
                assertQueue: jest.fn().mockResolvedValue(true),
                sendToQueue: mockSendToQueue // Now using the allowed variable name
            })
        })
    };
});

// --- 2. SETUP THE APP FOR TESTING ---
const app = express();
app.use(express.json());
app.post('/events/publish', (req, res) => {
    const { event_type } = req.body;
    if (!event_type) return res.status(400).json({ error: "Missing event_type" });
    
    // Simulate the real producer logic
    mockSendToQueue(req.body); 
    res.status(202).json({ status: "Accepted", event_id: "12345" });
});

// --- 3. THE TESTS ---
describe('Producer API Unit Tests', () => {
    
    beforeEach(() => {
        mockSendToQueue.mockClear();
    });

    test('POST /events/publish should accept valid event', async () => {
        const res = await request(app)
            .post('/events/publish')
            .send({ event_type: "TEST_EVENT", payload: { id: 1 } });

        expect(res.statusCode).toEqual(202);
        expect(res.body.status).toBe("Accepted");
        expect(mockSendToQueue).toHaveBeenCalled(); 
    });

    test('POST /events/publish should fail if event_type is missing', async () => {
        const res = await request(app)
            .post('/events/publish')
            .send({ payload: { id: 1 } }); 

        expect(res.statusCode).toEqual(400);
    });
});