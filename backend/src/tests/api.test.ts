import request from 'supertest';
import { createApp } from '../app';
import { prisma } from '../db';
import { DEMO_FLOOR_ID } from '../../prisma/seed';

const app = createApp();

describe('Backend API Integration Tests', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('GET /api/health', () => {
    it('should return status ok and 200 code', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  describe('GET /api/floors/:floorId', () => {
    it('should return floor metadata and rooms for existing demo floor', async () => {
      const res = await request(app).get(`/api/floors/${DEMO_FLOOR_ID}`);
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(DEMO_FLOOR_ID);
      expect(res.body.widthMeters).toBe(30.0);
      expect(res.body.heightMeters).toBe(15.0);
      expect(res.body.isDemoData).toBe(true);
      expect(Array.isArray(res.body.rooms)).toBe(true);
      expect(res.body.rooms.length).toBeGreaterThan(0);
      expect(res.body.building).toBeDefined();
    });

    it('should return 404 for unknown floorId', async () => {
      const res = await request(app).get('/api/floors/unknown-nonexistent-floor');
      expect(res.status).toBe(404);
      expect(res.body.error).toContain('not found');
    });
  });

  describe('GET /api/floors/:floorId/graph', () => {
    it('should return nodes and edges for existing demo floor', async () => {
      const res = await request(app).get(`/api/floors/${DEMO_FLOOR_ID}/graph`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.nodes)).toBe(true);
      expect(Array.isArray(res.body.edges)).toBe(true);
      expect(res.body.nodes.length).toBeGreaterThanOrEqual(8);
      expect(res.body.edges.length).toBeGreaterThanOrEqual(8);

      // Verify node schema
      const firstNode = res.body.nodes[0];
      expect(firstNode).toHaveProperty('id');
      expect(firstNode).toHaveProperty('x');
      expect(firstNode).toHaveProperty('y');
      expect(firstNode).toHaveProperty('label');

      // Verify edge schema
      const firstEdge = res.body.edges[0];
      expect(firstEdge).toHaveProperty('fromNodeId');
      expect(firstEdge).toHaveProperty('toNodeId');
      expect(firstEdge).toHaveProperty('weightMeters');
    });

    it('should return 404 for unknown floor graph', async () => {
      const res = await request(app).get('/api/floors/unknown-floor-123/graph');
      expect(res.status).toBe(404);
      expect(res.body.error).toContain('not found');
    });
  });

  describe('Invalid routes', () => {
    it('should return 404 for undefined endpoints', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
    });
  });
});
