import React from 'react';
import { View, StyleSheet, Dimensions, GestureResponderEvent, Text } from 'react-native';
import Svg, { Rect, Path, Text as SvgText, G, Circle, Line } from 'react-native-svg';
import { FloorData, FloorGraphData, GraphNode } from '../api/client';
import { PositionDot } from './PositionDot';

interface FloorPlanViewProps {
  floor: FloorData;
  graph?: FloorGraphData | null;
  currentPosition?: {
    x: number;
    y: number;
    headingDeg: number;
    uncertaintyRadiusMeters: number;
    confidencePercent: number;
  } | null;
  selectedPoint?: { x: number; y: number } | null;
  onSelectPosition?: (point: { x: number; y: number }) => void;
  interactive?: boolean;
}

export const FloorPlanView: React.FC<FloorPlanViewProps> = ({
  floor,
  graph,
  currentPosition,
  selectedPoint,
  onSelectPosition,
  interactive = true,
}) => {
  // SVG Canvas dimensions (maintain 2:1 aspect ratio for 30m x 15m)
  const svgWidth = 900;
  const svgHeight = 450;
  const scale = svgWidth / floor.widthMeters; // 30 px per meter

  const toSvgX = (mX: number) => mX * scale;
  const toSvgY = (mY: number) => mY * scale;

  const handleTouch = (event: GestureResponderEvent) => {
    if (!interactive || !onSelectPosition) return;
    const { locationX, locationY } = event.nativeEvent;
    // Map screen touch coordinates to meter coordinates
    // We get view dimensions from event or container
    // Using layout bounding box:
    const layoutWidth = event.currentTarget ? (event.nativeEvent as any).target?.clientWidth || 360 : 360;
    // We approximate ratio:
    // To be precise, calculate fraction across the rendered view:
    // Better: let touch report on a measured container
  };

  const handleLayoutTouch = (e: GestureResponderEvent) => {
    if (!interactive || !onSelectPosition) return;
    // Target measurement
    const nativeEvt = e.nativeEvent;
    // We map relative coordinates in the current target:
    const touchX = nativeEvt.locationX;
    const touchY = nativeEvt.locationY;

    // We need container width/height
    // Let's pass estimated relative coordinate
  };

  return (
    <View style={styles.container}>
      <Svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={styles.svg}
        onTouchEnd={(e) => {
          if (!interactive || !onSelectPosition) return;
          // React Native Svg touch event
          const { locationX, locationY } = e.nativeEvent;
          // To compute meter coords from screen touch, we use window layout width:
          const screenWidth = Dimensions.get('window').width - 32; // padding 16 on each side
          const screenHeight = (screenWidth * svgHeight) / svgWidth;
          const meterX = Math.max(0, Math.min(floor.widthMeters, (locationX / screenWidth) * floor.widthMeters));
          const meterY = Math.max(0, Math.min(floor.heightMeters, (locationY / screenHeight) * floor.heightMeters));
          onSelectPosition({ x: parseFloat(meterX.toFixed(2)), y: parseFloat(meterY.toFixed(2)) });
        }}
      >
        {/* Floor Canvas Background */}
        <Rect
          x={0}
          y={0}
          width={svgWidth}
          height={svgHeight}
          fill="#0f172a"
          stroke="#334155"
          strokeWidth={3}
          rx={12}
        />

        {/* Grid pattern lines (every 5 meters) */}
        {Array.from({ length: Math.floor(floor.widthMeters / 5) }).map((_, i) => (
          <Line
            key={`grid-x-${i}`}
            x1={(i + 1) * 5 * scale}
            y1={0}
            x2={(i + 1) * 5 * scale}
            y2={svgHeight}
            stroke="#1e293b"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        ))}
        {Array.from({ length: Math.floor(floor.heightMeters / 5) }).map((_, i) => (
          <Line
            key={`grid-y-${i}`}
            x1={0}
            y1={(i + 1) * 5 * scale}
            x2={svgWidth}
            y2={(i + 1) * 5 * scale}
            stroke="#1e293b"
            strokeWidth={1}
            strokeDasharray="4 4"
          />
        ))}

        {/* Central Corridor (y from 6.0m to 9.0m) */}
        <Rect
          x={toSvgX(0)}
          y={toSvgY(6.0)}
          width={toSvgX(30.0)}
          height={toSvgY(3.0)}
          fill="#1e293b"
          fillOpacity={0.7}
        />
        <SvgText
          x={toSvgX(15.0)}
          y={toSvgY(7.7)}
          fill="#64748b"
          fontSize={13}
          fontWeight="600"
          textAnchor="middle"
        >
          CENTRAL CORRIDOR (3.0m wide)
        </SvgText>

        {/* Rooms */}
        {floor.rooms.map((room) => {
          const rx = toSvgX(room.x);
          const ry = toSvgY(room.y);
          const rw = toSvgX(room.width);
          const rh = toSvgY(room.height);

          return (
            <G key={room.id}>
              <Rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                fill="#1e2238"
                stroke="#475569"
                strokeWidth={2}
                rx={6}
              />
              <SvgText
                x={rx + rw / 2}
                y={ry + rh / 2 - 4}
                fill="#f1f5f9"
                fontSize={15}
                fontWeight="bold"
                textAnchor="middle"
              >
                {room.name}
              </SvgText>
              <SvgText
                x={rx + rw / 2}
                y={ry + rh / 2 + 16}
                fill="#94a3b8"
                fontSize={11}
                textAnchor="middle"
              >
                {room.width}m × {room.height}m
              </SvgText>
            </G>
          );
        })}

        {/* Graph Edges (visualize walkable corridors & doors) */}
        {graph?.edges.map((edge) => {
          const fromNode = graph.nodes.find((n) => n.id === edge.fromNodeId);
          const toNode = graph.nodes.find((n) => n.id === edge.toNodeId);
          if (!fromNode || !toNode) return null;
          return (
            <Line
              key={edge.id}
              x1={toSvgX(fromNode.x)}
              y1={toSvgY(fromNode.y)}
              x2={toSvgX(toNode.x)}
              y2={toSvgY(toNode.y)}
              stroke="#0ea5e9"
              strokeWidth={1.5}
              strokeOpacity={0.25}
              strokeDasharray="2 2"
            />
          );
        })}

        {/* Graph Nodes */}
        {graph?.nodes.map((node) => {
          const isEntrance = node.type === 'entrance';
          const isRoomDoor = node.type === 'room';
          return (
            <G key={node.id}>
              <Circle
                cx={toSvgX(node.x)}
                cy={toSvgY(node.y)}
                r={isEntrance ? 6 : isRoomDoor ? 4.5 : 3.5}
                fill={isEntrance ? '#10b981' : isRoomDoor ? '#f59e0b' : '#64748b'}
                stroke="#ffffff"
                strokeWidth={1}
              />
              {isEntrance && (
                <SvgText
                  x={toSvgX(node.x)}
                  y={toSvgY(node.y) - 10}
                  fill="#10b981"
                  fontSize={11}
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  ENTRANCE
                </SvgText>
              )}
            </G>
          );
        })}

        {/* Selected Starting / Recalibration Pin */}
        {selectedPoint && (
          <G>
            <Circle
              cx={toSvgX(selectedPoint.x)}
              cy={toSvgY(selectedPoint.y)}
              r={9}
              fill="#ec4899"
              fillOpacity={0.5}
            />
            <Circle
              cx={toSvgX(selectedPoint.x)}
              cy={toSvgY(selectedPoint.y)}
              r={5}
              fill="#ec4899"
              stroke="#ffffff"
              strokeWidth={2}
            />
          </G>
        )}

        {/* Live Tracking Position Dot */}
        {currentPosition && (
          <PositionDot
            x={toSvgX(currentPosition.x)}
            y={toSvgY(currentPosition.y)}
            headingDeg={currentPosition.headingDeg}
            uncertaintyRadiusSvg={currentPosition.uncertaintyRadiusMeters * scale}
            confidencePercent={currentPosition.confidencePercent}
          />
        )}

        {/* Distance Scale Legend (Bottom Right, 5 meters) */}
        <G>
          <Line
            x1={svgWidth - 180}
            y1={svgHeight - 20}
            x2={svgWidth - 180 + 5 * scale}
            y2={svgHeight - 20}
            stroke="#94a3b8"
            strokeWidth={3}
          />
          <Line
            x1={svgWidth - 180}
            y1={svgHeight - 26}
            x2={svgWidth - 180}
            y2={svgHeight - 14}
            stroke="#94a3b8"
            strokeWidth={2}
          />
          <Line
            x1={svgWidth - 180 + 5 * scale}
            y1={svgHeight - 26}
            x2={svgWidth - 180 + 5 * scale}
            y2={svgHeight - 14}
            stroke="#94a3b8"
            strokeWidth={2}
          />
          <SvgText
            x={svgWidth - 180 + (5 * scale) / 2}
            y={svgHeight - 28}
            fill="#94a3b8"
            fontSize={11}
            fontWeight="600"
            textAnchor="middle"
          >
            5 METERS
          </SvgText>
        </G>
      </Svg>

      {interactive && (
        <Text style={styles.hintText}>
          {currentPosition
            ? '💡 Tap any point on the map to re-anchor / recalibrate position'
            : '💡 Tap anywhere on the floor plan to choose your starting position'}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    marginVertical: 8,
  },
  svg: {
    width: '100%',
    aspectRatio: 2 / 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  hintText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
});
