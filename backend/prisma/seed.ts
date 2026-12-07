import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const DEMO_BUILDING_ID = 'demo-building-001';
export const DEMO_FLOOR_ID = 'demo-floor-ground-001';

async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing demo data if any
  await prisma.edge.deleteMany({ where: { isDemoData: true } });
  await prisma.node.deleteMany({ where: { isDemoData: true } });
  await prisma.room.deleteMany({ where: { isDemoData: true } });
  await prisma.floor.deleteMany({ where: { isDemoData: true } });
  await prisma.building.deleteMany({ where: { isDemoData: true } });

  // 1. Create Building
  const building = await prisma.building.create({
    data: {
      id: DEMO_BUILDING_ID,
      name: 'Engineering Block A (Demo)',
      isDemoData: true,
    },
  });

  // 2. Create Floor (30m x 15m)
  const floor = await prisma.floor.create({
    data: {
      id: DEMO_FLOOR_ID,
      buildingId: building.id,
      level: 0,
      originNote: 'North-West corner (0,0), x points East (meters), y points South (meters)',
      widthMeters: 30.0,
      heightMeters: 15.0,
      isDemoData: true,
    },
  });

  // 3. Create Rooms
  const roomsData = [
    {
      id: 'demo-room-101',
      floorId: floor.id,
      name: 'Computer Lab 101',
      x: 2.0,
      y: 0.5,
      width: 10.0,
      height: 5.5,
      isDemoData: true,
    },
    {
      id: 'demo-room-102',
      floorId: floor.id,
      name: 'IoT Robotics Lab 102',
      x: 16.0,
      y: 0.5,
      width: 10.0,
      height: 5.5,
      isDemoData: true,
    },
    {
      id: 'demo-room-103',
      floorId: floor.id,
      name: 'Faculty Office 103',
      x: 2.0,
      y: 9.0,
      width: 10.0,
      height: 5.5,
      isDemoData: true,
    },
    {
      id: 'demo-room-104',
      floorId: floor.id,
      name: 'Seminar Hall 104',
      x: 16.0,
      y: 9.0,
      width: 10.0,
      height: 5.5,
      isDemoData: true,
    },
  ];

  for (const r of roomsData) {
    await prisma.room.create({ data: r });
  }

  // 4. Create Nodes
  const nodesData = [
    {
      id: 'node-entrance',
      floorId: floor.id,
      label: 'Main Entrance (West)',
      type: 'entrance',
      x: 1.0,
      y: 7.5,
      isDemoData: true,
    },
    {
      id: 'node-j1',
      floorId: floor.id,
      label: 'Corridor Junction 1',
      type: 'junction',
      x: 7.0,
      y: 7.5,
      isDemoData: true,
    },
    {
      id: 'node-j2',
      floorId: floor.id,
      label: 'Corridor Midpoint',
      type: 'junction',
      x: 14.0,
      y: 7.5,
      isDemoData: true,
    },
    {
      id: 'node-j3',
      floorId: floor.id,
      label: 'Corridor Junction 2',
      type: 'junction',
      x: 21.0,
      y: 7.5,
      isDemoData: true,
    },
    {
      id: 'node-east-end',
      floorId: floor.id,
      label: 'East Hallway End',
      type: 'junction',
      x: 28.0,
      y: 7.5,
      isDemoData: true,
    },
    {
      id: 'node-room-101',
      floorId: floor.id,
      label: 'Lab 101 Door',
      type: 'room',
      x: 7.0,
      y: 6.0,
      isDemoData: true,
    },
    {
      id: 'node-room-102',
      floorId: floor.id,
      label: 'Lab 102 Door',
      type: 'room',
      x: 21.0,
      y: 6.0,
      isDemoData: true,
    },
    {
      id: 'node-room-103',
      floorId: floor.id,
      label: 'Office 103 Door',
      type: 'room',
      x: 7.0,
      y: 9.0,
      isDemoData: true,
    },
    {
      id: 'node-room-104',
      floorId: floor.id,
      label: 'Seminar 104 Door',
      type: 'room',
      x: 21.0,
      y: 9.0,
      isDemoData: true,
    },
  ];

  for (const n of nodesData) {
    await prisma.node.create({ data: n });
  }

  // 5. Create Edges (bidirectional pairs for navigation)
  const edgeConnections = [
    { from: 'node-entrance', to: 'node-j1', weight: 6.0 },
    { from: 'node-j1', to: 'node-j2', weight: 7.0 },
    { from: 'node-j2', to: 'node-j3', weight: 7.0 },
    { from: 'node-j3', to: 'node-east-end', weight: 7.0 },
    { from: 'node-j1', to: 'node-room-101', weight: 1.5 },
    { from: 'node-j1', to: 'node-room-103', weight: 1.5 },
    { from: 'node-j3', to: 'node-room-102', weight: 1.5 },
    { from: 'node-j3', to: 'node-room-104', weight: 1.5 },
  ];

  let edgeCounter = 1;
  for (const conn of edgeConnections) {
    // Forward edge
    await prisma.edge.create({
      data: {
        id: `edge-${edgeCounter++}`,
        floorId: floor.id,
        fromNodeId: conn.from,
        toNodeId: conn.to,
        weightMeters: conn.weight,
        wheelchairAccessible: true,
        isDemoData: true,
      },
    });
    // Reverse edge
    await prisma.edge.create({
      data: {
        id: `edge-${edgeCounter++}`,
        floorId: floor.id,
        fromNodeId: conn.to,
        toNodeId: conn.from,
        weightMeters: conn.weight,
        wheelchairAccessible: true,
        isDemoData: true,
      },
    });
  }

  console.log('========================================================================');
  console.log('⚠️  Seeded DEMO data only — not the real campus. Replace before production use.');
  console.log('========================================================================');
  console.log(`Building: ${building.id} (${building.name})`);
  console.log(`Floor: ${floor.id} (30m x 15m, Level ${floor.level})`);
  console.log(`Rooms seeded: ${roomsData.length}`);
  console.log(`Nodes seeded: ${nodesData.length}`);
  console.log(`Edges seeded: ${edgeConnections.length * 2}`);
}

if (require.main === module) {
  main()
    .catch((e) => {
      console.error('Error during seeding:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
