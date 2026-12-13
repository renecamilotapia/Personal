import { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { niceTicks } from '@/lib/progress';
import { useTheme } from '@/theme';

export interface ChartPoint {
  ts: number;
  /** Ya en la unidad de visualización (kg/lb, reps, segundos). */
  value: number;
}

interface Props {
  points: readonly ChartPoint[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  formatTick: (value: number) => string;
  formatDate: (ts: number) => string;
  accessibilityLabel: string;
  height?: number;
}

const PAD = { top: 12, right: 14, bottom: 26, left: 44 };

/**
 * Gráfico de línea de una sola serie. Sigue las especificaciones de la guía
 * de visualización: línea de 2 px, franja al 10 %, cuadrícula de 1 px
 * discreta, marcador final de 8 px con anillo del color de fondo, y una línea
 * vertical que se ajusta a la sesión más cercana al dedo. El eje X es el
 * tiempo real (no el índice), así que los huecos sin entrenar se ven.
 */
export function ProgressChart({
  points,
  selectedIndex,
  onSelect,
  formatTick,
  formatDate,
  accessibilityLabel,
  height = 220,
}: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);

  const geo = useMemo(() => {
    if (!points.length || width === 0) return null;
    const values = points.map((p) => p.value);
    const ticks = niceTicks(Math.min(...values), Math.max(...values));
    const yMin = ticks[0] ?? 0;
    const yMax = ticks[ticks.length - 1] ?? 1;
    const tMin = points[0]!.ts;
    const tMax = points[points.length - 1]!.ts;
    const plotW = width - PAD.left - PAD.right;
    const plotH = height - PAD.top - PAD.bottom;
    const x = (ts: number) => (tMax === tMin ? PAD.left + plotW / 2 : PAD.left + ((ts - tMin) / (tMax - tMin)) * plotW);
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;
    const xy = points.map((p) => ({ x: x(p.ts), y: y(p.value) }));
    const line = xy.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const bottom = PAD.top + plotH;
    const area =
      xy.length > 1 ? `${line} L${xy[xy.length - 1]!.x.toFixed(1)},${bottom} L${xy[0]!.x.toFixed(1)},${bottom} Z` : '';
    return { ticks, xy, line, area, y, bottom, plotW };
  }, [points, width, height]);

  const handleTouch = (locationX: number) => {
    if (!geo) return;
    let best = 0;
    geo.xy.forEach((p, i) => {
      if (Math.abs(p.x - locationX) < Math.abs(geo.xy[best]!.x - locationX)) best = i;
    });
    if (best !== selectedIndex) onSelect(best);
  };

  const sel = selectedIndex != null && geo ? geo.xy[selectedIndex] : null;
  const last = geo?.xy[geo.xy.length - 1];

  return (
    <View
      style={{ height }}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      // Toque y arrastre: la línea vertical busca la sesión más cercana.
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={(e) => handleTouch(e.nativeEvent.locationX)}
      onResponderMove={(e) => handleTouch(e.nativeEvent.locationX)}
      // Mientras arrastras, el ScrollView no se queda con el gesto.
      onResponderTerminationRequest={() => false}
    >
      {geo ? (
        <Svg width={width} height={height} pointerEvents="none">
          {geo.ticks.map((v) => (
            <Line
              key={`g${v}`}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={geo.y(v)}
              y2={geo.y(v)}
              stroke={theme.border}
              strokeWidth={1}
            />
          ))}
          {geo.ticks.map((v) => (
            <SvgText
              key={`t${v}`}
              x={PAD.left - 8}
              y={geo.y(v) + 4}
              fontSize={11}
              fill={theme.textMuted}
              textAnchor="end"
            >
              {formatTick(v)}
            </SvgText>
          ))}
          <SvgText x={PAD.left} y={height - 6} fontSize={11} fill={theme.textMuted} textAnchor="start">
            {formatDate(points[0]!.ts)}
          </SvgText>
          {points.length > 1 ? (
            <SvgText x={width - PAD.right} y={height - 6} fontSize={11} fill={theme.textMuted} textAnchor="end">
              {formatDate(points[points.length - 1]!.ts)}
            </SvgText>
          ) : null}

          {geo.area ? <Path d={geo.area} fill={theme.primary} fillOpacity={0.1} /> : null}
          {points.length > 1 ? (
            <Path d={geo.line} stroke={theme.primary} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}

          {sel ? (
            <Line x1={sel.x} x2={sel.x} y1={PAD.top} y2={geo.bottom} stroke={theme.textMuted} strokeWidth={1} />
          ) : null}
          {/* Marcador: el seleccionado o, si no hay, el último. */}
          {(sel ?? last) ? (
            <Circle
              cx={(sel ?? last)!.x}
              cy={(sel ?? last)!.y}
              r={sel ? 6 : 4}
              fill={theme.primary}
              stroke={theme.surface}
              strokeWidth={2}
            />
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}

